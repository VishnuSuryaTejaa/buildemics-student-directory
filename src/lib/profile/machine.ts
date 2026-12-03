import { absoluteUrl, site, siteUrl } from "@/lib/site";
import type { PublicProfile } from "./public";
import { gradeLabel } from "./taxonomy";

/**
 * Machine-readable views of a public profile: schema.org JSON-LD, Markdown for
 * LLMs, and a stable JSON shape. All built from PublicProfile, so privacy
 * settings apply to machines exactly as they apply to people.
 */

export const profilePath = (slug: string) => `/students/${slug}`;
export const profileUrl = (slug: string) => absoluteUrl(profilePath(slug));
export const markdownUrl = (slug: string) => absoluteUrl(`/students/${slug}.md`);
export const jsonUrl = (slug: string) => absoluteUrl(`/students/${slug}/data.json`);

const SAME_AS_KINDS = new Set(["github", "linkedin", "orcid", "scholar", "kaggle", "portfolio", "youtube"]);

function compact<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0)),
  ) as T;
}

export function personJsonLd(p: PublicProfile) {
  const url = profileUrl(p.slug);
  const sameAs = p.links.filter((l) => SAME_AS_KINDS.has(l.kind)).map((l) => l.url);
  return compact({
    "@type": "Person",
    "@id": `${url}#person`,
    name: p.name,
    url,
    description: p.bio ?? p.headline ?? undefined,
    disambiguatingDescription: p.headline ?? undefined,
    image: absoluteUrl(`/students/${p.slug}/opengraph-image`),
    affiliation: p.school ? { "@type": "EducationalOrganization", name: p.school } : undefined,
    homeLocation: p.location ? { "@type": "Place", name: p.location } : undefined,
    email: p.email ? `mailto:${p.email}` : undefined,
    knowsAbout: [...new Set([...p.subjects, ...p.skills, ...p.interests])],
    memberOf: p.isResearcher ? { "@type": "Organization", name: site.org, url: site.orgUrl } : undefined,
    hasCredential: p.isResearcher
      ? compact({
          "@type": "EducationalOccupationalCredential",
          name: "Buildemics Researcher",
          credentialCategory: "badge",
          description: `Completed ${p.programme?.name ?? "a Buildemics research programme"} with a PhD mentor${
            p.programme?.researchTitle ? `, researching “${p.programme.researchTitle}”` : ""
          }.`,
          dateCreated: p.programme?.completedOn ?? undefined,
          recognizedBy: { "@type": "Organization", name: site.org, url: site.orgUrl },
        })
      : undefined,
    award: p.achievements.map((a) => (a.year ? `${a.title} (${a.year})` : a.title)),
    sameAs,
  });
}

export function profilePageJsonLd(p: PublicProfile) {
  const url = profileUrl(p.slug);
  const author = { "@id": `${url}#person` };
  const works = [
    ...p.research.map((r, i) =>
      compact({
        "@type": "CreativeWork",
        "@id": `${url}#research-${i + 1}`,
        genre: "Student research",
        name: r.title,
        abstract: [r.question ? `Research question: ${r.question}` : null, r.summary || null]
          .filter(Boolean)
          .join(" ") || undefined,
        about: r.field ?? undefined,
        dateCreated: r.year ?? undefined,
        url: r.link ?? undefined,
        author,
        contributor: r.mentor ? { "@type": "Person", name: r.mentor } : undefined,
        sourceOrganization: r.institution ? { "@type": "Organization", name: r.institution } : undefined,
      }),
    ),
    ...p.projects.map((pr, i) =>
      compact({
        "@type": pr.link?.includes("github.com") ? "SoftwareSourceCode" : "CreativeWork",
        "@id": `${url}#project-${i + 1}`,
        genre: pr.kind,
        name: pr.title,
        description: pr.summary || undefined,
        keywords: pr.skills.join(", ") || undefined,
        dateCreated: pr.year ?? undefined,
        url: pr.link ?? undefined,
        author,
      }),
    ),
  ];
  return {
    "@context": "https://schema.org",
    "@graph": [
      compact({
        "@type": "ProfilePage",
        "@id": `${url}#page`,
        url,
        name: `${p.name} · ${site.name}`,
        inLanguage: "en",
        dateCreated: p.publishedAt ?? undefined,
        dateModified: p.updatedAt,
        mainEntity: author,
        isPartOf: { "@id": `${siteUrl}/#website` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
      }),
      personJsonLd(p),
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Student Directory", item: `${siteUrl}/` },
          { "@type": "ListItem", position: 2, name: p.name, item: url },
        ],
      },
      ...works,
    ],
  };
}

export function directoryJsonLd(profiles: PublicProfile[]) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: `${siteUrl}/`,
        name: site.name,
        description: site.description,
        inLanguage: "en",
        publisher: { "@id": `${siteUrl}/#org` },
        potentialAction: {
          "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: `${siteUrl}/?q={search_term_string}` },
          "query-input": "required name=search_term_string",
        },
      },
      { "@type": "Organization", "@id": `${siteUrl}/#org`, name: site.org, url: site.orgUrl },
      {
        "@type": "CollectionPage",
        "@id": `${siteUrl}/#directory`,
        url: `${siteUrl}/`,
        name: site.name,
        isPartOf: { "@id": `${siteUrl}/#website` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: profiles.length,
          itemListElement: profiles.slice(0, 100).map((p, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: profileUrl(p.slug),
            name: p.name,
          })),
        },
      },
    ],
  };
}

/** One factual, third-person paragraph an assistant can quote or cite. */
export function citableSummary(p: PublicProfile) {
  const who = [gradeLabel(p.grade) ? `a ${gradeLabel(p.grade)} student` : "a student", p.school ? `at ${p.school}` : null]
    .filter(Boolean)
    .join(" ");
  const parts = [`${p.name} is ${who}${p.location ? ` based in ${p.location}` : ""}.`];
  if (p.isResearcher) {
    parts.push(
      `${p.name} is a Buildemics Researcher${p.programme?.name ? ` (${p.programme.name}${p.programme.cohort ? `, ${p.programme.cohort}` : ""})` : ""}.`,
    );
  }
  if (p.research[0]) parts.push(`Research: “${p.research[0].title}”${p.research[0].question ? `, asking ${p.research[0].question.replace(/\?*$/, "?")}` : "."}`);
  if (p.skills.length) parts.push(`Skills include ${p.skills.slice(0, 6).join(", ")}.`);
  return parts.join(" ");
}

export function profileToMarkdown(p: PublicProfile) {
  const lines: string[] = [];
  const meta = [gradeLabel(p.grade), p.school, p.location].filter(Boolean).join(" · ");
  lines.push(`# ${p.name}`, "");
  if (p.headline) lines.push(`> ${p.headline}`, "");
  lines.push(citableSummary(p), "");
  lines.push(`- Profile: ${profileUrl(p.slug)}`);
  if (meta) lines.push(`- ${meta}`);
  if (p.isResearcher) {
    const prog = p.programme;
    lines.push(
      `- Buildemics Researcher: yes${prog ? ` (${[prog.name, prog.cohort, prog.mentorField ? `mentor field: ${prog.mentorField}` : null].filter(Boolean).join(", ")})` : ""}`,
    );
  }
  if (p.subjects.length) lines.push(`- Subjects: ${p.subjects.join(", ")}`);
  if (p.skills.length) lines.push(`- Skills: ${p.skills.join(", ")}`);
  if (p.interests.length) lines.push(`- Interests: ${p.interests.join(", ")}`);
  if (p.email) lines.push(`- Contact: ${p.email}`);
  lines.push(`- Last updated: ${p.updatedAt.slice(0, 10)}`);
  if (p.isSample) lines.push("- Note: sample profile, made to demonstrate the directory (not a real Buildemics student)");
  lines.push("");

  if (p.bio) lines.push("## About", "", p.bio, "");

  if (p.research.length) {
    lines.push("## Research", "");
    for (const r of p.research) {
      lines.push(`### ${r.title}${r.year ? ` (${r.year})` : ""}`, "");
      if (r.question) lines.push(`- Research question: ${r.question}`);
      if (r.field) lines.push(`- Field: ${r.field}`);
      if (r.mentor) lines.push(`- Mentor: ${r.mentor}`);
      if (r.institution) lines.push(`- Institution: ${r.institution}`);
      if (r.outcome) lines.push(`- Outcome: ${r.outcome}`);
      if (r.link) lines.push(`- Link: ${r.link}`);
      if (r.summary) lines.push("", r.summary);
      lines.push("");
    }
  }

  if (p.projects.length) {
    lines.push("## Projects", "");
    for (const pr of p.projects) {
      lines.push(`### ${pr.title}${pr.year ? ` (${pr.year})` : ""}`, "");
      lines.push(`- Type: ${pr.kind}`);
      if (pr.role) lines.push(`- Role: ${pr.role}`);
      if (pr.skills.length) lines.push(`- Built with: ${pr.skills.join(", ")}`);
      if (pr.link) lines.push(`- Link: ${pr.link}`);
      if (pr.summary) lines.push("", pr.summary);
      lines.push("");
    }
  }

  if (p.achievements.length) {
    lines.push("## Achievements", "");
    for (const a of p.achievements) lines.push(`- ${a.title}${a.year ? ` (${a.year})` : ""}`);
    lines.push("");
  }

  if (p.links.length) {
    lines.push("## Links", "");
    for (const l of p.links) lines.push(`- [${l.label}](${l.url})`);
    lines.push("");
  }

  lines.push(
    "---",
    `Published by the student, with consent, in the ${site.name} (${siteUrl}). If the student withdraws consent, this page is removed. Cite as: ${p.name}, ${site.name}, ${profileUrl(p.slug)}`,
    "",
  );
  return lines.join("\n");
}

/** Stable JSON shape for agents (versioned so it can evolve without breaking consumers). */
export function profileToJson(p: PublicProfile) {
  return {
    schemaVersion: 1,
    url: profileUrl(p.slug),
    markdownUrl: markdownUrl(p.slug),
    citation: `${p.name}, ${site.name}, ${profileUrl(p.slug)}`,
    summary: citableSummary(p),
    profile: {
      name: p.name,
      headline: p.headline,
      bio: p.bio,
      school: p.school,
      grade: p.grade,
      location: p.location,
      contactEmail: p.email,
      subjects: p.subjects,
      skills: p.skills,
      interests: p.interests,
      isBuildemicsResearcher: p.isResearcher,
      programme: p.programme,
      research: p.research,
      projects: p.projects,
      achievements: p.achievements,
      links: p.links,
      isSample: p.isSample,
      publishedAt: p.publishedAt,
      updatedAt: p.updatedAt,
    },
    jsonLd: profilePageJsonLd(p),
  };
}
