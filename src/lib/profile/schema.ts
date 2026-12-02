import { z } from "zod";
import { LINK_KINDS, PROJECT_KINDS, SUBJECTS } from "./taxonomy";

const text = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();

export const researchItemSchema = z.object({
  title: text(160).min(1, "Give the research a title"),
  question: optionalText(240),
  summary: text(900).default(""),
  field: optionalText(80),
  mentor: optionalText(140),
  institution: optionalText(140),
  year: optionalText(20),
  outcome: optionalText(240),
  link: optionalText(500),
});

export const projectItemSchema = z.object({
  title: text(160).min(1, "Give the project a title"),
  summary: text(700).default(""),
  kind: z.enum(PROJECT_KINDS).default("Other"),
  skills: z.array(text(40)).max(10).default([]),
  role: optionalText(100),
  year: optionalText(20),
  link: optionalText(500),
});

export const achievementSchema = z.object({
  title: text(200).min(1),
  year: optionalText(20),
});

export const linkItemSchema = z.object({
  label: text(80).min(1),
  url: text(500).min(1),
  kind: z.enum(LINK_KINDS).default("other"),
});

export const privacySchema = z.object({
  nameStyle: z.enum(["full", "initial"]).default("full"),
  showSchool: z.boolean().default(true),
  showGrade: z.boolean().default(true),
  showLocation: z.boolean().default(false),
  showEmail: z.boolean().default(false),
  showLinks: z.boolean().default(true),
});

export const programmeSchema = z.object({
  name: text(120).min(1),
  cohort: optionalText(60),
  researchTitle: optionalText(200),
  mentorField: optionalText(120),
  completedOn: optionalText(40),
});

/** What the student edits in the dashboard (and what the AI pre-fills). */
export const profileDraftSchema = z.object({
  displayName: text(80).default(""),
  headline: optionalText(120),
  bio: optionalText(900),
  school: optionalText(140),
  grade: z.number().int().min(1).max(12).nullable().optional(),
  city: optionalText(80),
  country: optionalText(80),
  contactEmail: z.union([z.email().max(160), z.literal(""), z.null()]).optional(),
  skills: z.array(text(40).min(1)).max(25).default([]),
  subjects: z.array(z.enum(SUBJECTS)).max(5).default([]),
  interests: z.array(text(60).min(1)).max(12).default([]),
  research: z.array(researchItemSchema).max(8).default([]),
  projects: z.array(projectItemSchema).max(12).default([]),
  achievements: z.array(achievementSchema).max(12).default([]),
  links: z.array(linkItemSchema).max(10).default([]),
});

export type ResearchItem = z.infer<typeof researchItemSchema>;
export type ProjectItem = z.infer<typeof projectItemSchema>;
export type Achievement = z.infer<typeof achievementSchema>;
export type LinkItem = z.infer<typeof linkItemSchema>;
export type Privacy = z.infer<typeof privacySchema>;
export type Programme = z.infer<typeof programmeSchema>;
export type ProfileDraft = z.infer<typeof profileDraftSchema>;

export const DEFAULT_PRIVACY: Privacy = privacySchema.parse({});

/** Safe parsers for JSON columns (bad rows never crash a page). */
export function parseList<T>(schema: z.ZodType<T>, value: unknown): T[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const parsed = schema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}

export function parsePrivacy(value: unknown): Privacy {
  const parsed = privacySchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : DEFAULT_PRIVACY;
}

export function parseProgramme(value: unknown): Programme | null {
  if (!value) return null;
  const parsed = programmeSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
