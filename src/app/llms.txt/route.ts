import { markdownUrl } from "@/lib/profile/machine";
import type { PublicProfile } from "@/lib/profile/public";
import { listPublicProfiles } from "@/lib/profile/queries";
import { gradeLabel } from "@/lib/profile/taxonomy";
import { absoluteUrl, site } from "@/lib/site";

// Cached; refreshed whenever a profile is published, edited or withdrawn.
export const revalidate = 3600;

function line(p: PublicProfile) {
  const detail = [p.headline, gradeLabel(p.grade), p.skills.slice(0, 5).join(", ")].filter(Boolean).join(" · ");
  return `- [${p.name}](${markdownUrl(p.slug)}): ${detail}${p.isSample ? " (sample profile)" : ""}`;
}

export async function GET() {
  const profiles = await listPublicProfiles();
  const researchers = profiles.filter((p) => p.isResearcher);
  const students = profiles.filter((p) => !p.isResearcher);

  const body = [
    `# ${site.name}`,
    "",
    `> Public directory of ${site.org} students: school students in Grades 6 to 12 who chose to publish their research, projects and skills. Each profile is published by the student with consent and is removed if they withdraw it.`,
    "",
    `${site.org} (${site.orgUrl}) runs research programmes in which school students investigate an original question with a PhD mentor. Students who complete one carry the "Buildemics Researcher" badge.`,
    "",
    "Every profile is available as HTML with schema.org JSON-LD (ProfilePage and Person), as Markdown (add .md to the profile URL) and as JSON (/data.json). The Markdown links below are the easiest to read. Profiles marked as samples demonstrate the directory and are not real Buildemics students.",
    "",
    "## How to query",
    "",
    `- [Search API](${absoluteUrl("/api/search?q=climate+research")}): JSON results ranked by meaning. Parameters: q, subject, grade, skill, kind, researchers=1`,
    `- [Every profile in one file](${absoluteUrl("/llms-full.txt")}): full Markdown of all public profiles`,
    `- [Sitemap](${absoluteUrl("/sitemap.xml")}): every profile URL with its last-modified date`,
    "",
    "## Buildemics Researchers",
    "",
    ...(researchers.length ? researchers.map(line) : ["- None published yet"]),
    "",
    "## Students",
    "",
    ...(students.length ? students.map(line) : ["- None published yet"]),
    "",
    "## Optional",
    "",
    `- [Machine access, privacy and citation](${absoluteUrl("/for-ai")}): what is published, what is never published, and how to cite a student`,
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
