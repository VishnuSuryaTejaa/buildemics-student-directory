import type { Prisma, Profile } from "@/generated/prisma/client";
import {
  achievementSchema,
  linkItemSchema,
  parseList,
  parsePrivacy,
  parseProgramme,
  projectItemSchema,
  researchItemSchema,
  type Achievement,
  type LinkItem,
  type Privacy,
  type ProfileDraft,
  type Programme,
  type ProjectItem,
  type ResearchItem,
} from "./schema";

/**
 * The single rule for "is this profile public". Used by the directory, search,
 * profile pages, sitemap, llms.txt and every machine-readable endpoint.
 */
export const PUBLIC_WHERE = {
  status: "PUBLISHED",
  consentPublic: true,
  hiddenByAdmin: false,
  slug: { not: null },
} satisfies Prisma.ProfileWhereInput;

export function isPubliclyVisible(p: Pick<Profile, "status" | "consentPublic" | "hiddenByAdmin" | "slug">) {
  return p.status === "PUBLISHED" && p.consentPublic && !p.hiddenByAdmin && Boolean(p.slug);
}

/** What the public (people and machines) may see. Privacy toggles are applied here, once. */
export type PublicProfile = {
  slug: string;
  name: string;
  initials: string;
  headline: string | null;
  bio: string | null;
  school: string | null;
  grade: number | null;
  location: string | null;
  email: string | null;
  skills: string[];
  subjects: string[];
  interests: string[];
  projectKinds: string[];
  research: ResearchItem[];
  projects: ProjectItem[];
  achievements: Achievement[];
  links: LinkItem[];
  isResearcher: boolean;
  programme: Programme | null;
  isSample: boolean;
  publishedAt: string | null;
  updatedAt: string;
};

export function publicName(displayName: string, privacy: Privacy) {
  const clean = displayName.trim().replace(/\s+/g, " ");
  if (privacy.nameStyle !== "initial") return clean;
  const [first, ...rest] = clean.split(" ");
  const last = rest.at(-1);
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
}

export function initialsOf(name: string) {
  const parts = name.replace(/[^\p{L}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  const letters = (parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "");
  return letters.toUpperCase() || "B";
}

export function toPublicProfile(p: Profile): PublicProfile {
  const privacy = parsePrivacy(p.privacy);
  const name = publicName(p.displayName || "Buildemics student", privacy);
  const location = [p.city, p.country].filter(Boolean).join(", ") || null;
  return {
    slug: p.slug ?? "",
    name,
    initials: initialsOf(name),
    headline: p.headline,
    bio: p.bio,
    school: privacy.showSchool ? p.school : null,
    grade: privacy.showGrade ? p.grade : null,
    location: privacy.showLocation ? location : null,
    email: privacy.showEmail ? p.contactEmail || null : null,
    skills: p.skills,
    subjects: p.subjects,
    interests: p.interests,
    projectKinds: p.projectKinds,
    research: parseList(researchItemSchema, p.research),
    projects: parseList(projectItemSchema, p.projects),
    achievements: parseList(achievementSchema, p.achievements),
    links: privacy.showLinks ? parseList(linkItemSchema, p.links) : [],
    isResearcher: p.isResearcher,
    programme: p.isResearcher ? parseProgramme(p.programme) : null,
    isSample: p.isSample,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    updatedAt: p.updatedAt.toISOString(),
  };
}

/** Editable draft (dashboard). */
export function toDraft(p: Profile): ProfileDraft {
  return {
    displayName: p.displayName,
    headline: p.headline,
    bio: p.bio,
    school: p.school,
    grade: p.grade,
    city: p.city,
    country: p.country,
    contactEmail: p.contactEmail,
    skills: p.skills,
    subjects: p.subjects as ProfileDraft["subjects"],
    interests: p.interests,
    research: parseList(researchItemSchema, p.research),
    projects: parseList(projectItemSchema, p.projects),
    achievements: parseList(achievementSchema, p.achievements),
    links: parseList(linkItemSchema, p.links),
  };
}

/** Flattened text used for keyword search and as the embedding document. */
export function searchDocument(d: ProfileDraft & { programme?: Programme | null }) {
  const parts = [
    d.displayName,
    d.headline,
    d.bio,
    d.subjects.length ? `Subjects: ${d.subjects.join(", ")}` : null,
    d.skills.length ? `Skills: ${d.skills.join(", ")}` : null,
    d.interests.length ? `Interests: ${d.interests.join(", ")}` : null,
    ...d.research.map((r) =>
      ["Research:", r.title, r.question, r.summary, r.field, r.outcome].filter(Boolean).join(" "),
    ),
    ...d.projects.map((p) =>
      ["Project:", p.title, p.kind, p.summary, p.skills.join(", ")].filter(Boolean).join(" "),
    ),
    ...d.achievements.map((a) => `Achievement: ${a.title}`),
    d.programme ? `Buildemics research programme: ${d.programme.name} ${d.programme.researchTitle ?? ""}` : null,
  ];
  return parts.filter(Boolean).join("\n").slice(0, 8000);
}
