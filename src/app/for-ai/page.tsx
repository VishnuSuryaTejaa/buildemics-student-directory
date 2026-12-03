import type { Metadata } from "next";
import Link from "next/link";
import { AI_CRAWLERS } from "@/lib/crawlers";

export const metadata: Metadata = {
  title: "How AI assistants and search engines read this directory",
  description:
    "Every public student profile is published as server-rendered HTML with schema.org JSON-LD, Markdown, JSON, llms.txt and a search API, and is removed everywhere when the student withdraws consent.",
  alternates: { canonical: "/for-ai" },
};

const SURFACES: { what: string; where: React.ReactNode; why: string }[] = [
  {
    what: "Server-rendered pages with clean URLs",
    where: <code>/students/riya-menon</code>,
    why: "Profiles are pre-rendered and cached (ISR), so crawlers that never run JavaScript still see every word. They’re refreshed the moment a student edits, publishes or withdraws.",
  },
  {
    what: "schema.org JSON-LD",
    where: "In every page",
    why: "ProfilePage + Person (knowsAbout, affiliation, sameAs, award), hasCredential for the Buildemics Researcher badge, a CreativeWork for each piece of research, BreadcrumbList. The directory adds WebSite with SearchAction and an ItemList of profiles.",
  },
  {
    what: "llms.txt and llms-full.txt",
    where: (
      <>
        <a href="/llms.txt">/llms.txt</a>, <a href="/llms-full.txt">/llms-full.txt</a>
      </>
    ),
    why: "A short map of the site for language models, plus every public profile as one Markdown file for assistants that want the full context in a single fetch.",
  },
  {
    what: "Markdown for each profile",
    where: <code>/students/riya-menon.md</code>,
    why: "Clean text with no navigation or scripts. Linked from each page with rel=alternate type=text/markdown, and it opens with a factual, third-person summary an assistant can quote.",
  },
  {
    what: "JSON for each profile",
    where: <code>/students/riya-menon/data.json</code>,
    why: "A versioned, documented shape with a ready-made citation string, for agents and integrations.",
  },
  {
    what: "Semantic search API",
    where: <a href="/api/search?q=students%20researching%20climate">/api/search?q=…</a>,
    why: "The same meaning-based search as the website, as JSON, with CORS open. Answers like “grade 11 students working on robotics” return ranked profiles and why each matched.",
  },
  {
    what: "Sitemap with last-modified dates",
    where: <a href="/sitemap.xml">/sitemap.xml</a>,
    why: "Crawlers re-fetch only what changed.",
  },
  {
    what: "IndexNow pings",
    where: "On publish, edit and withdraw",
    why: "Tells Bing (which feeds ChatGPT search and Copilot) and other engines to re-crawl within minutes instead of weeks, including when a profile is removed.",
  },
  {
    what: "Share images",
    where: <code>/students/riya-menon/opengraph-image</code>,
    why: "Every profile gets its own preview card on WhatsApp, LinkedIn and X.",
  },
];

export default function ForAiPage() {
  return (
    <>
      <section className="dawn border-b border-line">
        <div className="shell pt-14 pb-12 sm:pt-20">
          <p className="eyebrow">For AI assistants and search engines</p>
          <h1 className="h1 mt-3 max-w-4xl">Built to be found when someone asks an AI about young researchers.</h1>
          <p className="lede mt-5 max-w-3xl">
            When a teacher, mentor or university asks ChatGPT, Claude, Perplexity or Google about school students
            doing research, these profiles should be the answer. Every public profile is published in formats machines
            read reliably, and removed from all of them when the student withdraws consent.
          </p>
        </div>
      </section>

      <div className="shell space-y-16 py-14">
        <section aria-labelledby="surfaces">
          <h2 id="surfaces" className="h2">
            What we publish
          </h2>
          <div className="card mt-8 overflow-hidden">
            <table className="w-full text-left text-[15px]">
              <thead className="hidden bg-chalk text-sm text-muted md:table-header-group">
                <tr>
                  <th className="px-6 py-3 font-semibold">Surface</th>
                  <th className="px-6 py-3 font-semibold">Where</th>
                  <th className="px-6 py-3 font-semibold">Why it matters</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {SURFACES.map((s) => (
                  <tr key={s.what} className="flex flex-col gap-1 px-6 py-5 md:table-row md:p-0">
                    <td className="font-semibold md:px-6 md:py-5 md:align-top">{s.what}</td>
                    <td className="text-spark md:px-6 md:py-5 md:align-top [&_a]:underline [&_code]:text-[14px]">{s.where}</td>
                    <td className="leading-relaxed text-body md:px-6 md:py-5 md:align-top">{s.why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="crawlers" className="grid gap-8 lg:grid-cols-2">
          <div>
            <h2 id="crawlers" className="h2">
              AI crawlers are welcome
            </h2>
            <p className="mt-4 text-body">
              <a href="/robots.txt" className="font-medium text-spark underline">
                robots.txt
              </a>{" "}
              names each of these crawlers and allows them on public pages, while keeping logins, dashboards and admin
              pages out.
            </p>
          </div>
          <ul className="flex flex-wrap content-start gap-2">
            {AI_CRAWLERS.map((bot) => (
              <li key={bot} className="chip bg-white shadow-[0_0_0_1px_var(--color-hairline)]">
                {bot}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="privacy" className="night rounded-[22px] p-8 text-white sm:p-12">
          <p className="text-[13px] font-medium text-lilac">Privacy comes first</p>
          <h2 id="privacy" className="h2 mt-2 max-w-3xl">
            Most students here are minors. Machines see only what the student chose to show.
          </h2>
          <ul className="mt-8 grid gap-5 text-[15px] leading-relaxed text-white/85 md:grid-cols-2">
            <li>
              <strong className="text-white">Off by default.</strong> Nothing is public until the student switches on
              “Show my profile in the Buildemics public directory” and publishes.
            </li>
            <li>
              <strong className="text-white">One rule for every surface.</strong> HTML, JSON-LD, Markdown, JSON,
              llms.txt, the sitemap and the search API all read the same privacy-filtered profile.
            </li>
            <li>
              <strong className="text-white">Withdraw anytime.</strong> Switching consent off removes the profile from
              every surface at once, refreshes the caches and asks search engines to re-crawl.
            </li>
            <li>
              <strong className="text-white">Least data.</strong> No photos, phone numbers or addresses. Email and city
              are hidden unless the student shows them, and a student can show just “First L.”, which also changes the
              URL.
            </li>
            <li>
              <strong className="text-white">Uploads aren’t kept.</strong> Resumes are read in memory to draft the
              profile, then discarded. The student reviews every field before anything is published.
            </li>
            <li>
              <strong className="text-white">Guardian consent.</strong> Students under 18 confirm a parent or guardian
              agreed, and every consent change is logged.
            </li>
          </ul>
        </section>

        <section aria-labelledby="cite">
          <h2 id="cite" className="h2">
            Citing a student
          </h2>
          <p className="mt-4 max-w-3xl text-body">
            Please cite the profile page, which is the canonical, always-current version: “Name, Buildemics Student
            Directory, URL”. Each profile’s JSON includes a ready-made <code>citation</code> field. If a profile returns
            404, the student has withdrawn it, so please stop showing it.
          </p>
          <Link href="/" className="btn btn-secondary mt-6">
            Browse the directory
          </Link>
        </section>
      </div>
    </>
  );
}
