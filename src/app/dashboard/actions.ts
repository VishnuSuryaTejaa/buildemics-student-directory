"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { z } from "zod";
import type { Prisma, Profile } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { pingIndexNow } from "@/lib/indexnow";
import { isPubliclyVisible } from "@/lib/profile/public";
import { privacySchema, profileDraftSchema } from "@/lib/profile/schema";
import {
  afterPublicChange,
  draftToData,
  getOrCreateProfile,
  logConsentEvent,
  publishBlockers,
  revalidatePublic,
  syncSlug,
} from "@/lib/profile/service";
import { requireUser } from "@/lib/session";
import { absoluteUrl } from "@/lib/site";

export type ActionResult = { ok: true } | { ok: false; error: string };

async function current() {
  const user = await requireUser();
  const profile = await getOrCreateProfile(user.id, user.name);
  return { user, profile };
}

function done(): ActionResult {
  revalidatePath("/dashboard");
  return { ok: true };
}

/** If a change touches a public profile, fix its URL and refresh every public surface. */
async function syncPublic(before: Profile, after: Profile) {
  const next = isPubliclyVisible(after) ? await syncSlug(after) : after;
  if (isPubliclyVisible(before) || isPubliclyVisible(next)) afterPublicChange(next, before.slug);
  return next;
}

const FIELD_LABELS: Record<string, string> = {
  displayName: "Name",
  headline: "Headline",
  bio: "About",
  school: "School",
  grade: "Grade",
  contactEmail: "Contact email",
  skills: "Skills",
  subjects: "Subjects",
  interests: "Interests",
  research: "Research",
  projects: "Project",
  achievements: "Achievement",
  links: "Link",
  title: "title",
  url: "URL",
  label: "label",
  summary: "summary",
};

function describeIssue(error: z.ZodError) {
  const issue = error.issues[0];
  const where = issue.path
    .map((part) => (typeof part === "number" ? String(part + 1) : (FIELD_LABELS[String(part)] ?? String(part))))
    .join(" ");
  return where ? `${where}: ${issue.message}` : issue.message;
}

export async function updateConsent(input: {
  consentPublic?: boolean;
  age?: "adult" | "guardian";
}): Promise<ActionResult> {
  const { profile } = await current();
  const data: Prisma.ProfileUpdateInput = {};
  const events: [string, string][] = [];

  if (typeof input.consentPublic === "boolean" && input.consentPublic !== profile.consentPublic) {
    data.consentPublic = input.consentPublic;
    if (input.consentPublic) data.consentAt = new Date();
    events.push([
      input.consentPublic ? "consent_on" : "consent_off",
      `“Show my profile in the Buildemics public directory” switched ${input.consentPublic ? "on" : "off"}`,
    ]);
  }
  if (input.age === "adult" || input.age === "guardian") {
    const isAdult = input.age === "adult";
    if (isAdult !== profile.isAdult || !isAdult !== profile.guardianConsent) {
      data.isAdult = isAdult;
      data.guardianConsent = !isAdult;
      events.push([
        "age_confirmed",
        isAdult ? "Confirmed they are 18 or older" : "Under 18: confirmed a parent or guardian agreed",
      ]);
    }
  }
  if (!events.length) return { ok: true };

  const updated = await prisma.profile.update({ where: { id: profile.id }, data });
  for (const [type, detail] of events) await logConsentEvent(profile.id, type, detail);
  await syncPublic(profile, updated);
  return done();
}

export async function saveDraft(input: unknown): Promise<ActionResult> {
  const parsed = profileDraftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: describeIssue(parsed.error) };
  const draft = parsed.data;
  const { profile } = await current();

  if (isPubliclyVisible(profile)) {
    const blockers = publishBlockers({
      ...profile,
      displayName: draft.displayName,
      headline: draft.headline ?? null,
      bio: draft.bio ?? null,
      skills: draft.skills,
      research: draft.research,
      projects: draft.projects,
    } as Profile);
    if (blockers.length) {
      return { ok: false, error: `Your profile is live, so it still needs this: ${blockers[0]}` };
    }
  }

  const updated = await prisma.profile.update({ where: { id: profile.id }, data: draftToData(draft) });
  await syncPublic(profile, updated);
  return done();
}

export async function savePrivacy(input: unknown): Promise<ActionResult> {
  const parsed = privacySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Those privacy settings couldn’t be saved." };
  const { profile } = await current();
  const updated = await prisma.profile.update({ where: { id: profile.id }, data: { privacy: parsed.data } });
  await syncPublic(profile, updated);
  return done();
}

export async function publishProfile(): Promise<ActionResult> {
  const { profile } = await current();
  if (profile.hiddenByAdmin) {
    return { ok: false, error: "A moderator has hidden this profile. Contact Buildemics to restore it." };
  }
  const blockers = publishBlockers(profile);
  if (blockers.length) return { ok: false, error: blockers[0] };

  const published = await prisma.profile.update({
    where: { id: profile.id },
    data: { status: "PUBLISHED", publishedAt: profile.publishedAt ?? new Date() },
  });
  const withSlug = await syncSlug(published);
  await logConsentEvent(profile.id, "published", `Published at /students/${withSlug.slug}`);
  afterPublicChange(withSlug, profile.slug);
  return done();
}

export async function unpublishProfile(): Promise<ActionResult> {
  const { profile } = await current();
  if (profile.status !== "PUBLISHED") return { ok: true };
  const updated = await prisma.profile.update({ where: { id: profile.id }, data: { status: "DRAFT" } });
  await logConsentEvent(profile.id, "unpublished", "Removed from the directory");
  afterPublicChange(updated, profile.slug);
  return done();
}

/** Deletes the account, profile, consent log and AI history. Nothing is kept. */
export async function deleteAccount(formData: FormData) {
  if (formData.get("confirm") !== "delete") return;
  const { user, profile } = await current();
  const requestHeaders = await headers();
  await auth.api.signOut({ headers: requestHeaders }).catch(() => undefined);
  await prisma.aiGeneration.deleteMany({ where: { userId: user.id } });
  await prisma.user.delete({ where: { id: user.id } });
  revalidatePublic([profile.slug]);
  if (profile.slug) {
    const url = absoluteUrl(`/students/${profile.slug}`);
    after(() => pingIndexNow([url]));
  }
  redirect("/?deleted=1");
}
