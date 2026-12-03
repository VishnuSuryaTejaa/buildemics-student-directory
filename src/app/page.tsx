import type { Metadata } from "next";
import Link from "next/link";
import { DirectoryFilters, SearchBox } from "@/components/directory-controls";
import { JsonLd } from "@/components/json-ld";
import { ProfileCard, ResearcherCard } from "@/components/profile-card";
import { directoryJsonLd } from "@/lib/profile/machine";
import { parseDirectoryParams } from "@/lib/filters";
import { getFacets, searchDirectory } from "@/lib/search";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function DirectoryPage({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const filters = parseDirectoryParams((key) => {
    const value = sp[key];
    return Array.isArray(value) ? value[0] : value;
  });
  const [data, facets] = await Promise.all([searchDirectory(filters), getFacets()]);

  const filtered = Boolean(
    filters.q || filters.subject || filters.grade || filters.skill || filters.kind || filters.researchers,
  );
  const featured = filtered ? [] : data.results.filter((r) => r.profile.isResearcher);
  const rest = filtered ? data.results : data.results.filter((r) => !r.profile.isResearcher);
  const understood = [
    data.inferred.grade ? `Grade ${data.inferred.grade}` : null,
    data.inferred.researchers ? "Buildemics Researchers only" : null,
  ].filter(Boolean);

  return (
    <>
      <section className="dawn border-b border-line">
        <div className="shell pt-14 pb-12 sm:pt-20 sm:pb-16">
          <p className="eyebrow">Buildemics Student Directory</p>
          <h1 className="h1 mt-3 max-w-3xl">Meet school students doing real research.</h1>
          <p className="lede mt-5 max-w-2xl">
            Search {facets.total} students in Grades 6–12 by skill, subject, grade or project. Each profile is drafted
            by AI from the student’s own resume and projects, then checked and published by the student.
          </p>
          <SearchBox key={filters.q ?? ""} initial={filters} />
          <p className="mt-6 text-sm text-muted">
            {facets.researchers} Buildemics Researchers · {facets.subjects.length} subjects ·{" "}
            {facets.skills.length} skills · search understands meaning, not just keywords
          </p>
        </div>
      </section>

      <section id="results" className="shell pt-8" aria-label="Students">
        <DirectoryFilters initial={filters} facets={facets} />

        <div className="results-grid transition-opacity duration-200">
          {filtered && (
            <div className="mt-8 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="text-[19px] font-semibold tracking-[-0.01em]" aria-live="polite">
                {data.results.length} {data.results.length === 1 ? "student" : "students"}
                {filters.q ? <> for “{filters.q}”</> : null}
              </h2>
              {data.mode === "semantic" && (
                <p className="text-sm text-muted">
                  Ranked by meaning (semantic search){understood.length ? ` · understood: ${understood.join(", ")}` : ""}
                </p>
              )}
            </div>
          )}

          {featured.length > 0 && (
            <div className="mt-10">
              <p className="eyebrow">Buildemics Researchers</p>
              <h2 className="h2 mt-2 max-w-2xl">Students who completed a research programme</h2>
              <p className="mt-3 max-w-2xl text-body">
                Each worked on an original research question with a PhD mentor. They’re always listed first.
              </p>
              <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
                {featured.map((r) => (
                  <ResearcherCard key={r.profile.slug} profile={r.profile} />
                ))}
              </div>
            </div>
          )}

          {rest.length > 0 && (
            <div className={featured.length ? "mt-16" : "mt-6"}>
              {!filtered && <h2 className="h3 mb-6">More students</h2>}
              <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((r) => (
                  <li key={r.profile.slug}>
                    <ProfileCard profile={r.profile} reasons={r.reasons} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data.results.length === 0 && (
            <div className="card mt-8 px-6 py-14 text-center">
              <p className="h3">{filtered ? "No public profiles match that yet" : "No public profiles yet"}</p>
              <p className="mx-auto mt-2 max-w-md text-body">
                {filtered
                  ? "Try fewer filters or other words. Search understands meaning, so “ocean pollution” also finds “microplastics”."
                  : "Be the first: upload your resume and publish your profile in a few minutes."}
              </p>
              <Link href={filtered ? "/" : "/login?mode=signup"} className="btn btn-secondary mt-6">
                {filtered ? "Clear search" : "Add your profile"}
              </Link>
            </div>
          )}
        </div>
      </section>

      <JsonLd data={directoryJsonLd(data.results.map((r) => r.profile))} />
    </>
  );
}
