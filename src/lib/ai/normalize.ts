import { profileDraftSchema, type ProfileDraft } from "@/lib/profile/schema";
import { isProjectKind, isSubject } from "@/lib/profile/taxonomy";
import type { AiProfile } from "./profile-schema";

/**
 * Deterministic clean-up after the LLM. The model is good, but a second,
 * rule-based pass makes the output safe and consistent:
 * - scrubs phone numbers / emails that leaked into free text
 * - canonicalises and de-duplicates skills
 * - validates grade, subjects, project kinds and URLs
 */

const PHONE = /(?:\+?\d[\d\s().-]{7,}\d)/g;
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const AADHAAR_LIKE = /\b\d{4}\s?\d{4}\s?\d{4}\b/g;

export function scrubPii(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = value
    .replace(EMAIL, "[email removed]")
    .replace(AADHAAR_LIKE, "")
    .replace(PHONE, (match) => (match.replace(/\D/g, "").length >= 9 ? "" : match))
    .replace(/\s{2,}/g, " ")
    .trim();
  return cleaned || null;
}

const SKILL_ALIASES: Record<string, string> = {
  ml: "Machine Learning",
  "machine-learning": "Machine Learning",
  ai: "Artificial Intelligence",
  dl: "Deep Learning",
  nlp: "Natural Language Processing",
  cv: "Computer Vision",
  js: "JavaScript",
  javascript: "JavaScript",
  ts: "TypeScript",
  typescript: "TypeScript",
  py: "Python",
  python3: "Python",
  "c plus plus": "C++",
  cpp: "C++",
  reactjs: "React",
  "react.js": "React",
  nodejs: "Node.js",
  "node js": "Node.js",
  excel: "Microsoft Excel",
  "ms excel": "Microsoft Excel",
  matlab: "MATLAB",
  sql: "SQL",
  html: "HTML",
  css: "CSS",
  r: "R",
  arduino: "Arduino",
  "raspberry pi": "Raspberry Pi",
  pytorch: "PyTorch",
  tensorflow: "TensorFlow",
  "scikit learn": "scikit-learn",
  sklearn: "scikit-learn",
  pandas: "pandas",
  numpy: "NumPy",
  gis: "GIS",
  qgis: "QGIS",
  pcr: "PCR",
  crispr: "CRISPR",
};

export function canonicalSkill(raw: string) {
  const trimmed = raw.trim().replace(/\s+/g, " ").replace(/[.;,]+$/, "");
  if (!trimmed) return "";
  const alias = SKILL_ALIASES[trimmed.toLowerCase()];
  if (alias) return alias;
  // Keep acronyms and mixed-case brand names as written; title-case plain lowercase words.
  if (trimmed === trimmed.toLowerCase()) {
    return trimmed.replace(/\b\p{L}/gu, (c) => c.toUpperCase());
  }
  return trimmed;
}

export function uniqueSkills(values: string[], max: number) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const skill = canonicalSkill(value).slice(0, 40);
    const key = skill.toLowerCase();
    if (!skill || seen.has(key)) continue;
    seen.add(key);
    out.push(skill);
    if (out.length >= max) break;
  }
  return out;
}

export function cleanUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const raw = value.trim();
  if (!raw || /\s/.test(raw)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes(".")) return null;
    return url.href.replace(/\/$/, "");
  } catch {
    return null;
  }
}

const cut = (value: string | null | undefined, max: number) => {
  const clean = scrubPii(value);
  return clean ? clean.slice(0, max) : null;
};

export type NormalizedExtraction = {
  draft: ProfileDraft;
  reviewNotes: string[];
  gradeEvidence: string | null;
  containsStudentInfo: boolean;
};

export function normalizeExtraction(ai: AiProfile, fallbackName?: string): NormalizedExtraction {
  const notes = [...(ai.reviewNotes ?? [])].map((n) => n.trim()).filter(Boolean);

  const grade = ai.grade != null && Number.isFinite(ai.grade) ? Math.round(ai.grade) : null;
  const validGrade = grade != null && grade >= 1 && grade <= 12 ? grade : null;
  if (grade != null && validGrade == null) notes.push("The grade we found looks unusual. Please check it.");

  const email = ai.email?.match(EMAIL)?.[0]?.toLowerCase() ?? null;

  const research = (ai.research ?? [])
    .filter((r) => r.title?.trim())
    .slice(0, 8)
    .map((r) => ({
      title: cut(r.title, 160) ?? "Untitled research",
      question: cut(r.question, 240),
      summary: cut(r.summary, 900) ?? "",
      field: cut(r.field, 80),
      mentor: cut(r.mentor, 140),
      institution: cut(r.institution, 140),
      year: cut(r.year, 20),
      outcome: cut(r.outcome, 240),
      link: cleanUrl(r.link),
    }));

  const projects = (ai.projects ?? [])
    .filter((p) => p.title?.trim())
    .slice(0, 12)
    .map((p) => ({
      title: cut(p.title, 160) ?? "Untitled project",
      summary: cut(p.summary, 700) ?? "",
      kind: isProjectKind(p.kind) ? p.kind : ("Other" as const),
      skills: uniqueSkills(p.skills ?? [], 6),
      role: cut(p.role, 100),
      year: cut(p.year, 20),
      link: cleanUrl(p.link),
    }));

  const links = (ai.links ?? [])
    .map((l) => ({ label: (l.label || l.kind || "Link").trim().slice(0, 80), url: cleanUrl(l.url), kind: l.kind }))
    .filter((l): l is { label: string; url: string; kind: typeof l.kind } => Boolean(l.url))
    .filter((l, i, all) => all.findIndex((x) => x.url === l.url) === i)
    .slice(0, 10);

  const draft = profileDraftSchema.parse({
    displayName: (cut(ai.displayName, 80) ?? fallbackName ?? "").replace(/\[email removed\]/g, "").trim(),
    headline: cut(ai.headline, 120),
    bio: cut(ai.bio, 900),
    school: cut(ai.school, 140),
    grade: validGrade,
    city: cut(ai.city, 80),
    country: cut(ai.country, 80),
    contactEmail: email,
    skills: uniqueSkills(ai.skills ?? [], 15),
    subjects: (ai.subjects ?? []).filter(isSubject).filter((s, i, a) => a.indexOf(s) === i).slice(0, 4),
    interests: uniqueSkills(ai.interests ?? [], 6),
    research,
    projects,
    achievements: (ai.achievements ?? [])
      .filter((a) => a.title?.trim())
      .slice(0, 12)
      .map((a) => ({ title: cut(a.title, 200) ?? "", year: cut(a.year, 20) }))
      .filter((a) => a.title),
    links,
  });

  if (!draft.displayName) notes.push("We couldn't find your name. Please add it.");
  if (draft.grade == null && !notes.some((n) => /grade/i.test(n))) notes.push("Grade not found: please add it.");
  if (!draft.school && !notes.some((n) => /school/i.test(n))) notes.push("School not found: add it if you'd like it shown.");

  return {
    draft,
    reviewNotes: [...new Set(notes)].slice(0, 8),
    gradeEvidence: ai.gradeEvidence ?? null,
    containsStudentInfo: ai.containsStudentInfo !== false,
  };
}
