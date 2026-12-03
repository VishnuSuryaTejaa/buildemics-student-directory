"use client";

import { parsePartialJson } from "ai";
import { CircleCheck, FileText, LoaderCircle, Plus, Sparkles, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/brand";
import { STATUS_SEPARATOR, type ExtractStatus } from "@/lib/ai/stream-protocol";
import { initialsOf } from "@/lib/profile/public";
import { cn } from "@/lib/utils";
import { Notice, Step } from "./ui";

const MAX_TOTAL_BYTES = 4 * 1024 * 1024;
const SLOW_AFTER_MS = 15_000;
const GIVE_UP_AFTER_MS = 100_000;
const MAX_LINKS = 6;
const MAX_PROJECT_FILES = 4;
const ACCEPT = ".pdf,.docx,.png,.jpg,.jpeg,.webp,.txt,.md";

const SAMPLES = [
  { path: "/samples/clean-resume.pdf", label: "Tidy one-page PDF", type: "application/pdf" },
  { path: "/samples/messy-two-column-resume.pdf", label: "Messy two-column PDF", type: "application/pdf" },
  { path: "/samples/phone-photo-resume.jpg", label: "Phone photo of a resume", type: "image/jpeg" },
  {
    path: "/samples/word-resume.docx",
    label: "Word document",
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  },
];

type Live = {
  displayName?: string | null;
  headline?: string | null;
  school?: string | null;
  grade?: number | null;
  skills?: (string | null)[] | null;
  subjects?: (string | null)[] | null;
  research?: ({ title?: string | null } | null)[] | null;
  projects?: ({ title?: string | null } | null)[] | null;
  achievements?: ({ title?: string | null } | null)[] | null;
};

type Phase = "idle" | "reading" | "saving" | "done" | "error";

function formatBytes(bytes: number) {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function FileChip({ file, onRemove }: { file: File; onRemove: () => void }) {
  return (
    <li className="flex items-center gap-3 rounded-xl bg-white px-3 py-2 shadow-[0_0_0_1px_var(--color-hairline)]">
      <FileText className="h-4 w-4 shrink-0 text-spark" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{file.name}</span>
      <span className="text-[13px] text-muted">{formatBytes(file.size)}</span>
      <button type="button" onClick={onRemove} className="rounded-full p-1 text-muted hover:bg-chalk" aria-label={`Remove ${file.name}`}>
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </li>
  );
}

function LivePreview({ live, phase, slow }: { live: Live | null; phase: Phase; slow: boolean }) {
  const name = live?.displayName?.trim();
  const skills = (live?.skills ?? []).filter((s): s is string => Boolean(s));
  const research = (live?.research ?? []).map((r) => r?.title).filter((t): t is string => Boolean(t));
  const projects = (live?.projects ?? []).map((p) => p?.title).filter((t): t is string => Boolean(t));
  const writing = phase === "reading";
  const status =
    phase === "reading"
      ? live
        ? "Writing your profile…"
        : "Reading your files…"
      : phase === "saving"
        ? "Checking and saving your draft…"
        : "Draft saved. Review it below.";

  return (
    <div className="rounded-[22px] bg-night p-6 text-white sm:p-7" aria-live="polite">
      <div className="flex items-center gap-2 text-[13px] font-medium text-lilac">
        {phase === "done" ? (
          <CircleCheck className="h-4 w-4" aria-hidden="true" />
        ) : (
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
        )}
        {status}
      </div>
      {slow && !live && (
        <p className="mt-2 text-[13px] text-night-muted">
          The free AI tier is busy, so this is slower than usual. A backup model takes over automatically.
        </p>
      )}
      <div className="mt-5 flex items-center gap-4">
        {name ? (
          <Avatar name={name} initials={initialsOf(name)} size={56} />
        ) : (
          <span className="h-14 w-14 shrink-0 animate-pulse rounded-full bg-night-soft" />
        )}
        <div className="min-w-0 flex-1">
          {name ? (
            <p className={cn("text-[22px] font-semibold tracking-[-0.02em]", writing && !live?.headline && "caret")}>{name}</p>
          ) : (
            <span className="block h-6 w-44 animate-pulse rounded-md bg-night-soft" />
          )}
          <p className="mt-1 text-sm text-night-muted">
            {[live?.grade ? `Grade ${live.grade}` : null, live?.school].filter(Boolean).join(" · ") || " "}
          </p>
        </div>
      </div>
      {live?.headline ? (
        <p className={cn("mt-5 text-[17px] leading-snug text-white/90", writing && !skills.length && "caret")}>
          {live.headline}
        </p>
      ) : (
        <div className="mt-5 space-y-2">
          <span className="block h-4 w-full animate-pulse rounded bg-night-soft" />
          <span className="block h-4 w-2/3 animate-pulse rounded bg-night-soft" />
        </div>
      )}
      {skills.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-1.5">
          {skills.map((s) => (
            <li key={s} className="chip bg-white/10 text-white">
              {s}
            </li>
          ))}
        </ul>
      )}
      {(research.length > 0 || projects.length > 0) && (
        <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
          {research.length > 0 && (
            <div>
              <p className="font-medium text-lilac">Research</p>
              <ul className="mt-1 space-y-1 text-white/85">
                {research.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
          {projects.length > 0 && (
            <div>
              <p className="font-medium text-lilac">Projects</p>
              <ul className="mt-1 space-y-1 text-white/85">
                {projects.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function UploadCard({
  aiReady,
  hasDraft,
  lastRun,
}: {
  aiReady: boolean;
  hasDraft: boolean;
  lastRun: { at: string; sources: string[] } | null;
}) {
  const router = useRouter();
  const [resume, setResume] = useState<File | null>(null);
  const [projectFiles, setProjectFiles] = useState<File[]>([]);
  const [links, setLinks] = useState<string[]>([""]);
  const [notes, setNotes] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [live, setLive] = useState<Live | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [loadingSample, setLoadingSample] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const resumeInput = useRef<HTMLInputElement>(null);
  const projectInput = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);

  // Leaving the page cancels the request (and the model call on the server).
  useEffect(() => () => request.current?.abort(), []);

  const cleanLinks = links.map((l) => l.trim()).filter(Boolean);
  const totalBytes = (resume?.size ?? 0) + projectFiles.reduce((sum, f) => sum + f.size, 0);
  const tooBig = totalBytes > MAX_TOTAL_BYTES;
  const busy = phase === "reading" || phase === "saving";
  const hasInput = Boolean(resume || projectFiles.length || cleanLinks.length || notes.trim().length >= 20);

  async function loadSample(sample: (typeof SAMPLES)[number]) {
    setLoadingSample(sample.path);
    try {
      const blob = await (await fetch(sample.path)).blob();
      setResume(new File([blob], sample.path.split("/").pop() ?? "resume", { type: sample.type }));
      setError(null);
    } catch {
      setError("Couldn’t load that sample. Please try another.");
    } finally {
      setLoadingSample(null);
    }
  }

  async function run() {
    if (hasDraft && !window.confirm("This replaces your current draft with a new one made from these files. Continue?")) return;
    setPhase("reading");
    setError(null);
    setLive(null);
    setReviewNotes([]);
    setSlow(false);

    const controller = new AbortController();
    request.current = controller;
    let timedOut = false;
    const slowTimer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    const hardTimer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, GIVE_UP_AFTER_MS);

    const body = new FormData();
    if (resume) body.append("resume", resume);
    for (const f of projectFiles) body.append("projectFiles", f);
    for (const l of cleanLinks) body.append("links", l);
    if (notes.trim()) body.append("notes", notes.trim());

    try {
      const res = await fetch("/api/profile/extract", { method: "POST", body, signal: controller.signal });
      if (!res.ok || !res.body) {
        const payload = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(
          payload?.error ??
            (res.status === 413
              ? "Those files are too large. Keep uploads under 4 MB in total."
              : "Something went wrong. Please try again."),
        );
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let text = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += value;
        const cut = text.indexOf(STATUS_SEPARATOR);
        const { value: partial, state } = await parsePartialJson(cut >= 0 ? text.slice(0, cut) : text);
        if (partial && typeof partial === "object") setLive(partial as Live);
        if (state === "successful-parse") setPhase("saving");
      }
      const cut = text.indexOf(STATUS_SEPARATOR);
      if (cut < 0) throw new Error("The connection closed before your draft was saved. Please try again.");
      const status = JSON.parse(text.slice(cut + 1)) as ExtractStatus;
      if (!status.ok) throw new Error(status.error);
      setReviewNotes(status.reviewNotes);
      setPhase("done");
      router.refresh();
    } catch (e) {
      if (controller.signal.aborted && !timedOut) {
        setPhase("idle"); // cancelled by the student
        return;
      }
      setError(
        timedOut
          ? "The AI is taking too long right now. Please try again in a minute, or fill in your profile by hand below."
          : (e as Error).message || "Something went wrong. Please try again.",
      );
      setPhase("error");
    } finally {
      clearTimeout(slowTimer);
      clearTimeout(hardTimer);
      if (request.current === controller) request.current = null;
    }
  }

  function addProjectFiles(list: FileList | null) {
    if (!list) return;
    setProjectFiles((current) => [...current, ...Array.from(list)].slice(0, MAX_PROJECT_FILES));
  }

  return (
    <Step
      n={2}
      id="upload"
      title="Add your work, and let AI draft your profile"
      description="Upload a resume, link your projects, or describe what you’ve done. AI reads it and drafts a structured profile. Your files are read once and never stored."
      aside={
        lastRun ? (
          <span className="chip">
            <Sparkles className="h-3.5 w-3.5 text-spark" aria-hidden="true" />
            Last draft {new Date(lastRun.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
          </span>
        ) : null
      }
    >
      {!aiReady && <Notice tone="error">AI isn’t configured on this deployment, so you can fill in your profile by hand below.</Notice>}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-5">
          <div>
            <p className="label">Resume or CV</p>
            {resume ? (
              <ul>
                <FileChip file={resume} onRemove={() => setResume(null)} />
              </ul>
            ) : (
              <button
                type="button"
                onClick={() => resumeInput.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) setResume(file);
                }}
                className={cn(
                  "flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition",
                  dragging ? "border-spark bg-lavender" : "border-[#d9d4f0] bg-chalk hover:border-lilac hover:bg-lavender",
                )}
              >
                <Upload className="h-6 w-6 text-spark" aria-hidden="true" />
                <span className="text-[15px] font-semibold">Drop your resume here, or choose a file</span>
                <span className="text-[13px] text-muted">PDF, Word, photo or text · up to 4 MB</span>
              </button>
            )}
            <input
              ref={resumeInput}
              type="file"
              accept={ACCEPT}
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => {
                setResume(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
            <div className="mt-3">
              <p className="hint">No resume handy? Try a sample (they’re deliberately messy):</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SAMPLES.map((s) => (
                  <button
                    key={s.path}
                    type="button"
                    className="chip bg-white shadow-[0_0_0_1px_var(--color-hairline)] hover:text-spark"
                    onClick={() => loadSample(s)}
                    disabled={Boolean(loadingSample) || busy}
                  >
                    {loadingSample === s.path && <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <p className="label">Project files (optional)</p>
            {projectFiles.length > 0 && (
              <ul className="mb-2 space-y-2">
                {projectFiles.map((f, i) => (
                  <FileChip key={`${f.name}-${i}`} file={f} onRemove={() => setProjectFiles((fs) => fs.filter((_, j) => j !== i))} />
                ))}
              </ul>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => projectInput.current?.click()}
              disabled={projectFiles.length >= MAX_PROJECT_FILES}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add a report, poster or paper
            </button>
            <input
              ref={projectInput}
              type="file"
              accept={ACCEPT}
              multiple
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => {
                addProjectFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        </div>

        <div className="space-y-5">
          <div>
            <p className="label">Project links (optional)</p>
            <div className="space-y-2">
              {links.map((link, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    type="url"
                    inputMode="url"
                    value={link}
                    onChange={(e) => setLinks((ls) => ls.map((l, j) => (j === i ? e.target.value : l)))}
                    placeholder="https://github.com/you/your-project"
                    className="field"
                    aria-label={`Project link ${i + 1}`}
                  />
                  {links.length > 1 && (
                    <button
                      type="button"
                      className="rounded-full p-2 text-muted hover:bg-chalk"
                      onClick={() => setLinks((ls) => ls.filter((_, j) => j !== i))}
                      aria-label={`Remove link ${i + 1}`}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {links.length < MAX_LINKS && (
              <button type="button" className="mt-2 text-sm font-semibold text-spark hover:underline" onClick={() => setLinks((ls) => [...ls, ""])}>
                + Add another link
              </button>
            )}
            <p className="hint mt-1.5">GitHub READMEs, project pages and papers are read too. LinkedIn is kept as a link only.</p>
          </div>

          <div>
            <label htmlFor="notes" className="label">
              Anything else? (optional)
            </label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={5}
              maxLength={4000}
              className="field resize-y"
              placeholder="Describe a project, competition or research in your own words. Any language is fine."
            />
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className={cn("text-sm", tooBig ? "font-semibold text-[#b42318]" : "text-muted")}>
          {totalBytes > 0 ? `${formatBytes(totalBytes)} of 4 MB` : "Nothing is published until you review it."}
          {tooBig && ": please remove a file"}
        </p>
        <div className="flex flex-wrap gap-2">
          {busy && (
            <button type="button" className="btn btn-ghost" onClick={() => request.current?.abort()}>
              Cancel
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={run} disabled={!aiReady || !hasInput || tooBig || busy}>
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
            {busy ? "Drafting your profile…" : hasDraft ? "Draft my profile again" : "Draft my profile with AI"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-5">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {phase !== "idle" && phase !== "error" && (
        <div className="mt-6">
          <LivePreview live={live} phase={phase} slow={slow} />
        </div>
      )}

      {phase === "done" && (
        <div className="mt-5 space-y-3">
          {reviewNotes.length > 0 && (
            <div className="rounded-2xl bg-lavender p-5">
              <p className="text-sm font-semibold text-deep">Please check before publishing</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] text-ink">
                {reviewNotes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          )}
          <a href="#review" className="btn btn-secondary">
            Review and edit your draft
          </a>
        </div>
      )}
    </Step>
  );
}
