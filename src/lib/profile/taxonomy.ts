/**
 * Fixed vocabularies. The AI maps free text onto these lists so filters stay
 * clean ("ML", "machine-learning" and "AI/ML" all land on the same subject).
 */
export const SUBJECTS = [
  "Artificial Intelligence",
  "Computer Science",
  "Data Science",
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "Medicine & Health",
  "Neuroscience",
  "Environmental Science",
  "Earth & Climate",
  "Astronomy & Space",
  "Engineering & Robotics",
  "Economics",
  "Business & Management",
  "Psychology",
  "Social Sciences",
  "Humanities & Arts",
] as const;
export type Subject = (typeof SUBJECTS)[number];

export const PROJECT_KINDS = [
  "Research",
  "Software",
  "Hardware",
  "Data & ML",
  "Design & Media",
  "Social impact",
  "Other",
] as const;
export type ProjectKind = (typeof PROJECT_KINDS)[number];

export const LINK_KINDS = [
  "github",
  "linkedin",
  "portfolio",
  "paper",
  "orcid",
  "scholar",
  "kaggle",
  "youtube",
  "other",
] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

/** Buildemics works with Grades 6 to 12. */
export const GRADES = [6, 7, 8, 9, 10, 11, 12] as const;

export function gradeLabel(grade: number | null | undefined) {
  return grade ? `Grade ${grade}` : null;
}

export function isSubject(value: string): value is Subject {
  return (SUBJECTS as readonly string[]).includes(value);
}

export function isProjectKind(value: string): value is ProjectKind {
  return (PROJECT_KINDS as readonly string[]).includes(value);
}
