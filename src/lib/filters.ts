import { GRADES, isProjectKind, isSubject } from "@/lib/profile/taxonomy";

export type DirectoryParams = {
  q?: string;
  subject?: string;
  grade?: number;
  skill?: string;
  kind?: string;
  researchers?: boolean;
};

/** Parse directory filters from URL params (shared by the page and the JSON search API). */
export function parseDirectoryParams(get: (key: string) => string | null | undefined): DirectoryParams {
  const subject = get("subject") ?? undefined;
  const kind = get("kind") ?? undefined;
  const grade = Number(get("grade"));
  const researchers = get("researchers");
  return {
    q: get("q")?.trim().slice(0, 200) || undefined,
    subject: subject && isSubject(subject) ? subject : undefined,
    grade: (GRADES as readonly number[]).includes(grade) ? grade : undefined,
    skill: get("skill")?.trim().slice(0, 40) || undefined,
    kind: kind && isProjectKind(kind) ? kind : undefined,
    researchers: researchers === "1" || researchers === "true" || undefined,
  };
}
