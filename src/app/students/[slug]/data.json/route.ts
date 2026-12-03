import { profileToJson, profileUrl } from "@/lib/profile/machine";
import { getPublicProfile } from "@/lib/profile/queries";

export async function GET(_req: Request, ctx: RouteContext<"/students/[slug]/data.json">) {
  const { slug } = await ctx.params;
  const p = await getPublicProfile(slug);
  if (!p) {
    return Response.json(
      { error: "not_found", message: "This profile is not public; the student may have withdrawn it." },
      { status: 404, headers: { "Access-Control-Allow-Origin": "*" } },
    );
  }
  return Response.json(profileToJson(p), {
    headers: { Link: `<${profileUrl(p.slug)}>; rel="canonical"`, "Access-Control-Allow-Origin": "*" },
  });
}
