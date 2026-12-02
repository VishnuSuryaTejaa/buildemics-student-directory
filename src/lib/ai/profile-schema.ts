import { z } from "zod";
import { LINK_KINDS, PROJECT_KINDS, SUBJECTS } from "@/lib/profile/taxonomy";

/**
 * The structured output the LLM must return. Shared by the server (validation)
 * and the client (rendering the card while it streams in).
 * Every field is nullable so the model never has to invent a value.
 */
export const aiProfileSchema = z.object({
  containsStudentInfo: z
    .boolean()
    .describe("False when the sources contain no information about a student (for example a random document)."),
  displayName: z.string().nullable().describe("The student's full name exactly as written. Null if absent."),
  headline: z
    .string()
    .nullable()
    .describe('At most 90 characters, specific, no buzzwords. Example: "Grade 11 · Predicting monsoon rainfall with machine learning".'),
  bio: z
    .string()
    .nullable()
    .describe("2 to 3 factual sentences in the third person, using only facts from the sources."),
  school: z.string().nullable(),
  grade: z.number().nullable().describe("Current school grade as a whole number from 1 to 12, or null."),
  gradeEvidence: z.string().nullable().describe("The exact words the grade was inferred from."),
  city: z.string().nullable(),
  country: z.string().nullable(),
  email: z.string().nullable().describe("The student's own email address if it appears."),
  skills: z.array(z.string()).describe("Up to 15 concrete skills with canonical names, most important first."),
  subjects: z.array(z.enum(SUBJECTS)).describe("1 to 4 research areas from the allowed list that best describe the work."),
  interests: z.array(z.string()).describe("Up to 6 academic interests."),
  research: z
    .array(
      z.object({
        title: z.string(),
        question: z.string().nullable().describe("The research question phrased as a question, if stated or clearly implied."),
        summary: z.string().describe("1 to 3 sentences: what the student did and found."),
        field: z.string().nullable(),
        mentor: z.string().nullable().describe("Mentor's role or affiliation as written. Never invent a mentor."),
        institution: z.string().nullable(),
        year: z.string().nullable(),
        outcome: z.string().nullable().describe("Paper, poster, talk, award or competition result."),
        link: z.string().nullable(),
      }),
    )
    .describe("Work with a research question, experiment, study, data analysis, paper, poster or mentor."),
  projects: z
    .array(
      z.object({
        title: z.string(),
        summary: z.string().describe("1 to 2 sentences."),
        kind: z.enum(PROJECT_KINDS),
        skills: z.array(z.string()).describe("Up to 6 skills used."),
        role: z.string().nullable(),
        year: z.string().nullable(),
        link: z.string().nullable(),
      }),
    )
    .describe("Apps, devices, websites, clubs, campaigns and other things the student built or led."),
  achievements: z.array(z.object({ title: z.string(), year: z.string().nullable() })),
  links: z.array(
    z.object({
      label: z.string(),
      url: z.string(),
      kind: z.enum(LINK_KINDS),
    }),
  ),
  reviewNotes: z
    .array(z.string())
    .describe('Up to 6 short notes telling the student what to check or add, e.g. "Grade not found: please add it."'),
});

export type AiProfile = z.infer<typeof aiProfileSchema>;
