import { createTextStreamResponse, toTextStream } from "ai";
import type { Prisma } from "@/generated/prisma/client";
import { streamProfileExtraction } from "@/lib/ai/extract";
import { aiConfigured, EXTRACTION_MODEL_ID } from "@/lib/ai/models";
import { normalizeExtraction } from "@/lib/ai/normalize";
import {
  MAX_FILES,
  MAX_LINKS,
  prepareFile,
  prepareLink,
  prepareNote,
  SourceError,
  type PreparedSource,
} from "@/lib/ai/sources";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { draftToData, getOrCreateProfile } from "@/lib/profile/service";

export const maxDuration = 60;

const HOURLY_LIMIT = 12;

function jsonError(status: number, message: string) {
  return Response.json({ error: message }, { status });
}

/**
 * POST multipart/form-data: resume (file), projectFiles (files), links (strings), notes (string)
 * Streams the structured profile as JSON text while the model writes it, then
 * saves the validated, normalised draft once the stream completes.
 */
export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return jsonError(401, "Please log in again.");
  if (!aiConfigured()) return jsonError(503, "AI is not configured on this deployment.");

  const userId = session.user.id;
  const recent = await prisma.aiGeneration.count({
    where: { userId, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
  });
  if (recent >= HOURLY_LIMIT) {
    return jsonError(429, "You've generated a lot of profiles in the last hour. Please edit by hand or try again later.");
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonError(413, "Upload too large. Keep files under 4 MB in total.");
  }

  const resume = form.get("resume");
  const projectFiles = form.getAll("projectFiles").filter((f): f is File => f instanceof File && f.size > 0);
  const links = form
    .getAll("links")
    .map(String)
    .map((l) => l.trim())
    .filter(Boolean);
  const notes = String(form.get("notes") ?? "");

  const files: { file: File; role: "resume" | "project" }[] = [
    ...(resume instanceof File && resume.size > 0 ? [{ file: resume, role: "resume" as const }] : []),
    ...projectFiles.map((file) => ({ file, role: "project" as const })),
  ];
  if (files.length > MAX_FILES) return jsonError(400, `Upload at most ${MAX_FILES} files.`);
  if (links.length > MAX_LINKS) return jsonError(400, `Add at most ${MAX_LINKS} links.`);

  let sources: PreparedSource[];
  try {
    const prepared = await Promise.all([
      ...files.map(({ file, role }) => prepareFile(file, role)),
      ...links.map((link) => prepareLink(link)),
    ]);
    const note = prepareNote(notes);
    sources = note ? [...prepared, note] : prepared;
  } catch (error) {
    if (error instanceof SourceError) return jsonError(400, error.message);
    throw error;
  }
  if (!sources.length) return jsonError(400, "Add a resume, a project link or a short description first.");

  const profile = await getOrCreateProfile(userId, session.user.name);
  const startedAt = Date.now();
  const result = streamProfileExtraction(sources, { abortSignal: req.signal });
  const labels = sources.map((s) => s.label);

  // Validate + normalise + save once the model finishes. The response stream stays
  // open until this resolves, so the browser knows the draft is saved when it ends.
  const saving = (async (): Promise<ExtractStatus> => {
    try {
      const output = await result.output;
      const normalized = normalizeExtraction(output, profile.displayName || undefined);
      if (!normalized.containsStudentInfo) {
        throw new UserFacingError(
          "We couldn't find anything about a student in that material. Try your resume, or describe your projects in the box.",
        );
      }
      const aiMeta = {
        model: EXTRACTION_MODEL_ID,
        generatedAt: new Date().toISOString(),
        reviewNotes: normalized.reviewNotes,
        gradeEvidence: normalized.gradeEvidence,
        sources: labels,
      };
      await prisma.profile.update({
        where: { id: profile.id },
        data: { ...draftToData(normalized.draft), aiMeta: aiMeta as Prisma.InputJsonValue },
      });
      await prisma.aiGeneration.create({
        data: { userId, model: EXTRACTION_MODEL_ID, status: "ok", durationMs: Date.now() - startedAt, sources: labels },
      });
      return { ok: true, reviewNotes: normalized.reviewNotes };
    } catch (error) {
      await prisma.aiGeneration
        .create({
          data: {
            userId,
            model: EXTRACTION_MODEL_ID,
            status: "error",
            durationMs: Date.now() - startedAt,
            sources: labels,
            error: String((error as Error)?.message ?? error).slice(0, 500),
          },
        })
        .catch(() => {});
      return {
        ok: false,
        error:
          error instanceof UserFacingError
            ? error.message
            : "The AI couldn't finish reading your files this time. Please try again in a moment.",
      };
    }
  })();

  // Text stream of the JSON as it is written, followed by one status record.
  const body = toTextStream({ stream: result.stream }).pipeThrough(
    new TransformStream<string, string>({
      async flush(controller) {
        controller.enqueue(`${STATUS_SEPARATOR}${JSON.stringify(await saving)}`);
      },
    }),
  );
  return createTextStreamResponse({ stream: body });
}

class UserFacingError extends Error {}

type ExtractStatus = { ok: true; reviewNotes: string[] } | { ok: false; error: string };

/** ASCII record separator: splits the streamed JSON from the trailing status record. */
const STATUS_SEPARATOR = "\u001e";
