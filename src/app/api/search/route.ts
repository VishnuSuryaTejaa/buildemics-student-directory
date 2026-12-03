import { parseDirectoryParams } from "@/lib/filters";
import { citableSummary, jsonUrl, markdownUrl, profileUrl } from "@/lib/profile/machine";
import { searchDirectory } from "@/lib/search";

/**
 * Public JSON search for agents and other tools.
 * GET /api/search?q=students researching climate&grade=11&subject=Biology&skill=Python&kind=Research&researchers=1
 */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const filters = parseDirectoryParams((key) => params.get(key));
  const limit = Math.min(Math.max(Number(params.get("limit")) || 20, 1), 50);
  const data = await searchDirectory(filters, limit);

  return Response.json(
    {
      query: data.query || null,
      mode: data.mode,
      understood: data.inferred,
      filters,
      count: data.results.length,
      results: data.results.map(({ profile: p, score, reasons }) => ({
        name: p.name,
        url: profileUrl(p.slug),
        markdownUrl: markdownUrl(p.slug),
        jsonUrl: jsonUrl(p.slug),
        headline: p.headline,
        grade: p.grade,
        school: p.school,
        subjects: p.subjects,
        skills: p.skills,
        isBuildemicsResearcher: p.isResearcher,
        isSample: p.isSample,
        summary: citableSummary(p),
        score,
        matchedOn: reasons,
      })),
    },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        // Never cached: a profile must drop out of results the moment its student withdraws consent.
        "Cache-Control": "no-store",
      },
    },
  );
}
