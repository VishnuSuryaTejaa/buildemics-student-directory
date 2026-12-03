import { profileToMarkdown, profileUrl } from "@/lib/profile/machine";
import { getPublicProfile } from "@/lib/profile/queries";

/** Markdown version of a profile. Public URL: /students/{slug}.md (rewritten here in next.config.ts). */
export async function GET(_req: Request, ctx: RouteContext<"/students/[slug]/profile.md">) {
  const { slug } = await ctx.params;
  const p = await getPublicProfile(slug);
  if (!p) {
    return new Response("Not found. This profile is not public; the student may have withdrawn it.\n", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(profileToMarkdown(p), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Link: `<${profileUrl(p.slug)}>; rel="canonical"`,
      "Access-Control-Allow-Origin": "*",
    },
  });
}
