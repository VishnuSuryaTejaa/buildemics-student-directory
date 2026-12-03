import "server-only";

import type { Prisma, Profile } from "@/generated/prisma/client";
import { embedQuery, toPgVector } from "@/lib/ai/embeddings";
import { prisma } from "@/lib/db";
import { PUBLIC_WHERE, toPublicProfile, type PublicProfile } from "@/lib/profile/public";
import { isProjectKind, isSubject } from "@/lib/profile/taxonomy";

export type DirectoryFilters = {
  q?: string;
  subject?: string;
  grade?: number;
  skill?: string;
  kind?: string;
  researchers?: boolean;
};

export type DirectoryResult = {
  profile: PublicProfile;
  score: number | null;
  reasons: string[];
};

export type DirectoryResponse = {
  results: DirectoryResult[];
  mode: "browse" | "semantic" | "keyword";
  /** Filters inferred from a natural-language query, e.g. "grade 11 students who ..." */
  inferred: { grade?: number; researchers?: boolean };
  query: string;
};

const STOPWORDS = new Set(
  "a an and are as at be by did do does for from has have in into is it its of on or that the their them they this to was were who with students student kids pupils people someone anyone find show me looking list any some all research researching researcher researchers project projects work working works study studying studies build built building builds buildemics make making made doing interested school schools college colleges class grade grades high secondary".split(
    " ",
  ),
);

const ROMAN: Record<string, number> = { vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12 };

/** Pull structured hints out of free text: "class XI", "grade 11", "11th graders", "Buildemics researchers". */
export function parseQuery(raw: string) {
  let q = ` ${raw.toLowerCase()} `;
  const inferred: DirectoryResponse["inferred"] = {};
  const gradeMatch =
    q.match(/\b(?:grade|class|std|standard|year)\s*(\d{1,2}|vi{0,3}|ix|x|xi{0,2})\b/) ??
    q.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:grade|graders|class|std)\b/);
  if (gradeMatch) {
    const token = gradeMatch[1];
    const grade = ROMAN[token] ?? Number(token);
    if (grade >= 6 && grade <= 12) {
      inferred.grade = grade;
      q = q.replace(gradeMatch[0], " ");
    }
  }
  if (/\bbuildemics researchers?\b|\bfeatured\b/.test(q)) {
    inferred.researchers = true;
    q = q.replace(/\bbuildemics researchers?\b|\bfeatured\b/g, " ");
  }
  const terms = q
    .split(/[^\p{L}\p{N}+#.]+/u)
    .map((t) => t.replace(/^\.+|\.+$/g, ""))
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
  return { semanticQuery: q.replace(/\s+/g, " ").trim(), terms, inferred };
}

function matchesGrade(p: PublicProfile, grade?: number) {
  return !grade || p.grade === grade;
}

function whereFor(filters: DirectoryFilters): Prisma.ProfileWhereInput {
  const and: Prisma.ProfileWhereInput[] = [PUBLIC_WHERE];
  if (filters.subject && isSubject(filters.subject)) and.push({ subjects: { has: filters.subject } });
  // Grade is filtered after privacy is applied (see matchesGrade) so hidden grades never match.
  if (filters.skill) and.push({ skills: { has: filters.skill } });
  if (filters.kind && isProjectKind(filters.kind)) and.push({ projectKinds: { has: filters.kind } });
  if (filters.researchers) and.push({ isResearcher: true });
  return { AND: and };
}

const ALIASES: Record<string, string[]> = {
  ai: ["artificial intelligence", "machine learning"],
  ml: ["machine learning", "artificial intelligence"],
  cs: ["computer science"],
  bio: ["biology"],
  chem: ["chemistry"],
  maths: ["mathematics"],
  math: ["mathematics"],
  econ: ["economics"],
  env: ["environmental"],
};

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Word-start match ("robot" matches "robotics"); very short terms must match a whole word ("ai" never matches "rain"). */
function termMatchers(term: string) {
  return [term, ...(ALIASES[term] ?? [])].map((t) => {
    const stem = t.length > 5 ? t.slice(0, -2) : t;
    const tail = t.length <= 3 ? "(?![\\p{L}\\p{N}])" : "";
    return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(stem)}${tail}`, "iu");
  });
}

/** Keyword relevance in [0, 1] plus human-readable reasons. */
function keywordScore(p: Profile, terms: string[]) {
  if (!terms.length) return { score: 0, reasons: [] as string[] };
  const reasons = new Set<string>();
  let hits = 0;
  for (const term of terms) {
    const matchers = termMatchers(term);
    const test = (value: string) => matchers.some((m) => m.test(value));
    let matched = false;
    for (const skill of p.skills) {
      if (test(skill)) {
        reasons.add(`Skill: ${skill}`);
        matched = true;
      }
    }
    for (const subject of p.subjects) {
      if (test(subject)) {
        reasons.add(`Subject: ${subject}`);
        matched = true;
      }
    }
    for (const interest of p.interests) {
      if (!matched && test(interest)) {
        reasons.add(`Interest: ${interest}`);
        matched = true;
      }
    }
    if (!matched && test(p.searchText)) {
      reasons.add(`Mentions “${term}”`);
      matched = true;
    }
    if (matched) hits += 1;
  }
  return { score: hits / terms.length, reasons: [...reasons] };
}

/**
 * Which profiles count as semantic matches. Embedding similarities sit in a
 * narrow band (roughly 0.5 to 0.7), so a fixed cut-off either returns everyone
 * or no one. Instead keep scores that stand out from this result set: at least
 * one standard deviation above the mean (or near the top when there are only a
 * few candidates), and never below an absolute floor.
 */
function semanticCutoff(similarities: number[]) {
  if (!similarities.length) return Infinity;
  const top = Math.max(...similarities);
  if (similarities.length <= 3) return Math.max(0.5, top - 0.03);
  const mean = similarities.reduce((a, b) => a + b, 0) / similarities.length;
  const sd = Math.sqrt(similarities.reduce((a, b) => a + (b - mean) ** 2, 0) / similarities.length);
  return Math.max(0.5, Math.min(top, mean + sd));
}

function relatedReason(p: Profile) {
  const research = (p.research as { title?: string }[] | null)?.[0]?.title;
  if (research) return `Research: ${research}`;
  const project = (p.projects as { title?: string }[] | null)?.[0]?.title;
  return project ? `Project: ${project}` : "Similar topic";
}

export async function searchDirectory(filters: DirectoryFilters, limit = 60): Promise<DirectoryResponse> {
  const rawQuery = (filters.q ?? "").trim().slice(0, 200);

  if (!rawQuery) {
    const rows = await prisma.profile.findMany({
      where: whereFor(filters),
      orderBy: [{ isResearcher: "desc" }, { publishedAt: "desc" }],
      take: filters.grade ? 500 : limit,
    });
    return {
      results: rows
        .map((r) => toPublicProfile(r))
        .filter((p) => matchesGrade(p, filters.grade))
        .slice(0, limit)
        .map((profile) => ({ profile, score: null, reasons: [] })),
      mode: "browse",
      inferred: {},
      query: "",
    };
  }

  const { semanticQuery, terms, inferred } = parseQuery(rawQuery);
  const effective: DirectoryFilters = {
    ...filters,
    grade: filters.grade ?? inferred.grade,
    researchers: filters.researchers || inferred.researchers,
  };
  const candidates = (await prisma.profile.findMany({ where: whereFor(effective), take: 500 })).filter((p) =>
    matchesGrade(toPublicProfile(p), effective.grade),
  );
  if (!candidates.length) return { results: [], mode: "keyword", inferred, query: rawQuery };

  // Semantic similarity (pgvector cosine distance), computed in Postgres.
  const similarity = new Map<string, number>();
  const vector = semanticQuery.length > 1 ? await embedQuery(semanticQuery) : null;
  if (vector) {
    const rows = await prisma.$queryRaw<{ id: string; similarity: number }[]>`
      SELECT id, 1 - (embedding <=> ${toPgVector(vector)}::vector) AS similarity
      FROM "Profile"
      WHERE id = ANY(${candidates.map((c) => c.id)}) AND embedding IS NOT NULL`;
    for (const row of rows) similarity.set(row.id, Number(row.similarity));
  }

  const cutoff = semanticCutoff([...similarity.values()]);
  const scored = candidates.map((p) => {
    const kw = keywordScore(p, terms);
    const sim = similarity.get(p.id) ?? 0;
    const semanticHit = vector != null && sim >= cutoff;
    const score = (vector ? sim * 0.75 + kw.score * 0.25 : kw.score) + (p.isResearcher ? 0.02 : 0);
    const reasons = [...kw.reasons];
    if (semanticHit && reasons.length === 0) reasons.push(relatedReason(p));
    const relevant = terms.length === 0 || kw.score > 0 || semanticHit;
    return { p, score, reasons: reasons.slice(0, 3), relevant };
  });

  const results = scored
    .filter((s) => s.relevant)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => ({ profile: toPublicProfile(s.p), score: Math.round(s.score * 100) / 100, reasons: s.reasons }));

  return { results, mode: vector ? "semantic" : "keyword", inferred, query: rawQuery };
}

/** Values shown in the filter bar, from public profiles only. */
export async function getFacets() {
  const rows = (await prisma.profile.findMany({ where: PUBLIC_WHERE })).map(toPublicProfile);
  const count = (values: string[]) => {
    const map = new Map<string, number>();
    for (const v of values) map.set(v, (map.get(v) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  return {
    total: rows.length,
    researchers: rows.filter((r) => r.isResearcher).length,
    skills: count(rows.flatMap((r) => r.skills)).slice(0, 40),
    subjects: count(rows.flatMap((r) => r.subjects)),
    grades: count(rows.flatMap((r) => (r.grade ? [String(r.grade)] : []))).sort((a, b) => Number(a[0]) - Number(b[0])),
    kinds: count(rows.flatMap((r) => r.projectKinds)),
  };
}
