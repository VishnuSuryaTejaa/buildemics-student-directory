import { profileToMarkdown } from "@/lib/profile/machine";
import { listPublicProfiles } from "@/lib/profile/queries";
import { site, siteUrl } from "@/lib/site";

export const revalidate = 3600;

export async function GET() {
  const profiles = await listPublicProfiles();
  const header = [
    `# ${site.name}: all public profiles`,
    "",
    `> ${profiles.length} student profiles, published by the students with consent. Source: ${siteUrl}. Buildemics Researchers are listed first.`,
    "",
  ].join("\n");
  // Each profile's headings move down one level so the file has a single H1.
  const body = header + profiles.map((p) => profileToMarkdown(p).replace(/^(#{1,5}) /gm, "#$1 ")).join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
