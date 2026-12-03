import "server-only";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import type { Prisma, Profile } from "@/generated/prisma/client";
import { embedDocument, toPgVector } from "@/lib/ai/embeddings";
import { prisma } from "@/lib/db";
import { pingIndexNow } from "@/lib/indexnow";
import { absoluteUrl } from "@/lib/site";
import { isPubliclyVisible, publicName, searchDocument, toDraft, toPublicProfile } from "./public";
import { parsePrivacy, parseProgramme, type ProfileDraft } from "./schema";

export async function getOrCreateProfile(userId: string, name: string) {
  const existing = await prisma.profile.findUnique({ where: { userId } });
  if (existing) return existing;
  return prisma.profile.create({ data: { userId, displayName: name.startsWith("Demo") ? "" : name } });
}

export function draftToData(draft: ProfileDraft): Prisma.ProfileUpdateInput {
  return {
    displayName: draft.displayName,
    headline: draft.headline || null,
    bio: draft.bio || null,
    school: draft.school || null,
    grade: draft.grade ?? null,
    city: draft.city || null,
    country: draft.country || null,
    contactEmail: draft.contactEmail || null,
    skills: draft.skills,
    subjects: draft.subjects,
    interests: draft.interests,
    research: draft.research as Prisma.InputJsonValue,
    projects: draft.projects as Prisma.InputJsonValue,
    achievements: draft.achievements as Prisma.InputJsonValue,
    links: draft.links as Prisma.InputJsonValue,
    projectKinds: [
      ...new Set([...draft.projects.map((p) => p.kind), ...(draft.research.length ? ["Research"] : [])]),
    ],
  };
}

export function slugify(value: string) {
  return (
    value
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "student"
  );
}

export async function uniqueSlug(base: string, profileId: string) {
  const root = slugify(base);
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    const taken = await prisma.profile.findFirst({ where: { slug: candidate, NOT: { id: profileId } }, select: { id: true } });
    if (!taken) return candidate;
  }
  return `${root}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Rebuild the public search index for one profile: keyword text + embedding.
 * Only public information goes in (public name, no school if hidden, etc.).
 */
export async function reindexProfile(profile: Profile) {
  // Index only what the public can see, so search never matches hidden details
  // (for example a surname the student chose to hide).
  const pub = toPublicProfile(profile);
  const doc = searchDocument({
    ...toDraft(profile),
    displayName: pub.name,
    headline: pub.headline,
    bio: pub.bio,
    research: pub.research,
    projects: pub.projects,
    achievements: pub.achievements,
    programme: pub.programme,
  });
  await prisma.profile.update({ where: { id: profile.id }, data: { searchText: doc } });
  const vector = await embedDocument(doc);
  if (vector) {
    await prisma.$executeRaw`UPDATE "Profile" SET embedding = ${toPgVector(vector)}::vector WHERE id = ${profile.id}`;
  }
}

/** Refresh every cached public surface that can show this profile. */
export function revalidatePublic(slugs: (string | null | undefined)[]) {
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
  revalidatePath("/llms.txt");
  revalidatePath("/llms-full.txt");
  for (const slug of slugs) {
    if (!slug) continue;
    revalidatePath(`/students/${slug}`);
    revalidatePath(`/students/${slug}/data.json`);
    revalidatePath(`/students/${slug}/profile.md`);
    revalidatePath(`/students/${slug}/opengraph-image`);
  }
}

/** After a public change: refresh caches now, re-index and ping search engines after the response. */
export function afterPublicChange(profile: Profile, previousSlug?: string | null) {
  revalidatePublic([profile.slug, previousSlug]);
  after(async () => {
    const urls = [profile.slug, previousSlug].filter(Boolean).map((s) => absoluteUrl(`/students/${s}`));
    await Promise.allSettled([reindexProfile(profile), pingIndexNow(urls)]);
  });
}

export async function logConsentEvent(profileId: string, type: string, detail?: string) {
  await prisma.consentEvent.create({ data: { profileId, type, detail } });
}

export function publishBlockers(profile: Profile) {
  const blockers: string[] = [];
  if (!profile.consentPublic) blockers.push("Turn on “Show my profile in the Buildemics public directory”.");
  if (profile.isAdult !== true && !profile.guardianConsent)
    blockers.push("Confirm your age, or that a parent or guardian has agreed.");
  if (!profile.displayName.trim()) blockers.push("Add your name.");
  if (!profile.headline?.trim() && !profile.bio?.trim()) blockers.push("Add a headline or a short bio.");
  const research = Array.isArray(profile.research) ? profile.research.length : 0;
  const projects = Array.isArray(profile.projects) ? profile.projects.length : 0;
  if (!profile.skills.length && !research && !projects) blockers.push("Add at least one skill, project or piece of research.");
  return blockers;
}

export function desiredSlugBase(profile: Profile) {
  return publicName(profile.displayName, parsePrivacy(profile.privacy));
}

/**
 * The URL follows the public name: switching to "First L." also drops the
 * surname from the URL, so a hidden surname never leaks through the slug.
 */
export async function syncSlug(profile: Profile) {
  const base = slugify(desiredSlugBase(profile));
  const current = profile.slug;
  if (current && (current === base || new RegExp(`^${base}-\\d+$`).test(current))) return profile;
  const slug = await uniqueSlug(base, profile.id);
  return prisma.profile.update({ where: { id: profile.id }, data: { slug } });
}

export { parseProgramme };

const DEMO_LIFETIME_MS = 24 * 60 * 60 * 1000;

/**
 * Demo accounts are throwaway. Anyone can start one and publish, so their
 * profiles are tagged "Sample" and deleted (with AI logs) after a day. This
 * runs whenever a new demo starts, so it needs no scheduled job.
 */
export async function purgeExpiredDemoAccounts() {
  const expired = await prisma.user.findMany({
    where: { isDemo: true, createdAt: { lt: new Date(Date.now() - DEMO_LIFETIME_MS) } },
    select: { id: true, profile: { select: { slug: true, status: true, consentPublic: true, hiddenByAdmin: true } } },
  });
  if (!expired.length) return 0;
  const ids = expired.map((u) => u.id);
  await prisma.aiGeneration.deleteMany({ where: { userId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
  const publicSlugs = expired.flatMap((u) => (u.profile && isPubliclyVisible(u.profile) ? [u.profile.slug] : []));
  if (publicSlugs.length) revalidatePublic(publicSlugs);
  return ids.length;
}
