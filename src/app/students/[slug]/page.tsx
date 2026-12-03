import {
  BookOpen,
  CodeXml,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  Mail,
  MapPin,
  Trophy,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar, ResearcherBadge } from "@/components/brand";
import { JsonLd } from "@/components/json-ld";
import { ShareButton } from "@/components/share-button";
import { citableSummary, profilePageJsonLd, profileUrl } from "@/lib/profile/machine";
import { getPublicProfile, listPublicSlugs } from "@/lib/profile/queries";
import { gradeLabel } from "@/lib/profile/taxonomy";
import { site } from "@/lib/site";
import { formatDate } from "@/lib/utils";

// Static HTML for people and crawlers; refreshed on publish/edit/withdraw via revalidatePath.
export const revalidate = 3600;

export async function generateStaticParams() {
  try {
    return (await listPublicSlugs()).map(({ slug }) => ({ slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: PageProps<"/students/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = await getPublicProfile(slug);
  if (!p) return { title: "Profile not found", robots: { index: false } };
  const description = citableSummary(p).slice(0, 300);
  const path = `/students/${p.slug}`;
  return {
    title: p.headline ? `${p.name}: ${p.headline}` : p.name,
    description,
    alternates: {
      canonical: path,
      types: { "text/markdown": `${path}.md`, "application/json": `${path}/data.json` },
    },
    openGraph: { type: "profile", siteName: site.name, title: p.name, description, url: path },
    twitter: { card: "summary_large_image", title: p.name, description },
  };
}

const LINK_ICONS = {
  github: CodeXml,
  kaggle: CodeXml,
  linkedin: UserRound,
  portfolio: Globe,
  youtube: Globe,
  paper: FileText,
  orcid: BookOpen,
  scholar: BookOpen,
  other: ExternalLink,
} as const;

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="h3">
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener nofollow ugc"
      className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-spark hover:underline"
    >
      {children}
      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
    </a>
  );
}

export default async function StudentPage({ params }: PageProps<"/students/[slug]">) {
  const { slug } = await params;
  const p = await getPublicProfile(slug);
  if (!p) notFound();

  const firstName = p.name.split(" ")[0];
  const url = profileUrl(p.slug);
  const meta = [
    p.grade ? { icon: GraduationCap, text: [gradeLabel(p.grade), p.school].filter(Boolean).join(" · ") } : null,
    !p.grade && p.school ? { icon: GraduationCap, text: p.school } : null,
    p.location ? { icon: MapPin, text: p.location } : null,
  ].filter((m): m is { icon: typeof GraduationCap; text: string } => Boolean(m));
  const lead = p.research[0];

  return (
    <>
      <div className="dawn border-b border-line">
        <div className="shell pt-8 pb-12 sm:pb-14">
          <nav aria-label="Breadcrumb" className="text-sm text-muted">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                <Link href="/" className="hover:text-spark">
                  Student Directory
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="font-medium text-ink">
                {p.name}
              </li>
            </ol>
          </nav>

          <div className="mt-8 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <Avatar name={p.name} initials={p.initials} size={88} />
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  {p.isResearcher && <ResearcherBadge />}
                  {p.isSample && (
                    <span className="chip bg-white/70 text-muted">Sample profile</span>
                  )}
                </div>
                <h1 className="h1 mt-3">{p.name}</h1>
                {p.headline && <p className="lede mt-3">{p.headline}</p>}
                {meta.length > 0 && (
                  <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[15px] text-muted">
                    {meta.map(({ icon: Icon, text }) => (
                      <li key={text} className="flex items-center gap-1.5">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        {text}
                      </li>
                    ))}
                  </ul>
                )}
                {p.subjects.length > 0 && (
                  <ul className="mt-5 flex flex-wrap gap-2" aria-label="Subjects">
                    {p.subjects.map((s) => (
                      <li key={s}>
                        <Link href={`/?subject=${encodeURIComponent(s)}`} className="chip chip-accent hover:bg-[#e9e3ff]">
                          {s}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <ShareButton
              url={url}
              title={`${p.name} · ${site.name}`}
              text={p.headline ? `${p.name}: ${p.headline}` : `${p.name} on the ${site.name}`}
            />
          </div>
        </div>
      </div>

      <div className="shell grid gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14">
        <div className="space-y-14">
          {p.isResearcher && (
            <section className="night rounded-[22px] p-7 text-white sm:p-9" aria-labelledby="programme-title">
              <p id="programme-title" className="text-[13px] font-medium text-lilac">
                Buildemics Researcher{p.programme?.name ? ` · ${p.programme.name}` : ""}
              </p>
              <p className="mt-3 text-[22px] leading-[1.2] font-semibold tracking-[-0.02em] sm:text-[28px]">
                {p.programme?.researchTitle ?? lead?.title ?? p.headline}
              </p>
              {lead?.question && (
                <div className="mt-6 rounded-[14px] bg-night-soft p-5">
                  <p className="text-[13px] font-medium text-lilac">{firstName}’s research question</p>
                  <p className="mt-1.5 text-[16px] leading-normal text-white/90">{lead.question}</p>
                </div>
              )}
              {p.programme && (
                <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-3">
                  {[
                    ["Cohort", p.programme.cohort],
                    ["Mentor’s field", p.programme.mentorField],
                    ["Completed", p.programme.completedOn],
                  ]
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-night-muted">{k}</dt>
                        <dd className="mt-0.5 font-medium text-white">{v}</dd>
                      </div>
                    ))}
                </dl>
              )}
            </section>
          )}

          {p.bio && (
            <Section id="about" title="About">
              <p className="text-[17px] leading-[1.7] whitespace-pre-line text-body">{p.bio}</p>
            </Section>
          )}

          {p.research.length > 0 && (
            <Section id="research" title="Research">
              <div className="space-y-5">
                {p.research.map((r) => (
                  <article key={r.title} className="card p-6 sm:p-7">
                    <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                      {r.field && <span className="chip chip-accent">{r.field}</span>}
                      {r.year && <span>{r.year}</span>}
                    </div>
                    <h3 className="mt-3 text-[19px] leading-snug font-semibold tracking-[-0.01em]">{r.title}</h3>
                    {r.question && (
                      <p className="mt-3 rounded-[14px] bg-lavender px-4 py-3 text-[15px] leading-normal">
                        <span className="font-semibold text-spark">Research question: </span>
                        {r.question}
                      </p>
                    )}
                    {r.summary && <p className="mt-3 text-[16px] leading-relaxed text-body">{r.summary}</p>}
                    {(r.mentor || r.institution || r.outcome) && (
                      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                        {[
                          ["Mentor", r.mentor],
                          ["Institution", r.institution],
                          ["Outcome", r.outcome],
                        ]
                          .filter(([, v]) => v)
                          .map(([k, v]) => (
                            <div key={k}>
                              <dt className="text-muted">{k}</dt>
                              <dd className="font-medium">{v}</dd>
                            </div>
                          ))}
                      </dl>
                    )}
                    {r.link && <ExtLink href={r.link}>Read the research</ExtLink>}
                  </article>
                ))}
              </div>
            </Section>
          )}

          {p.projects.length > 0 && (
            <Section id="projects" title="Projects">
              <div className="grid gap-5 sm:grid-cols-2">
                {p.projects.map((pr) => (
                  <article key={pr.title} className="card flex flex-col p-6">
                    <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                      <span className="chip">{pr.kind}</span>
                      {pr.year && <span>{pr.year}</span>}
                    </div>
                    <h3 className="mt-3 text-[17px] leading-snug font-semibold">{pr.title}</h3>
                    {pr.role && <p className="text-sm font-medium text-spark">{pr.role}</p>}
                    {pr.summary && <p className="mt-2 text-[15px] leading-relaxed text-body">{pr.summary}</p>}
                    {pr.skills.length > 0 && (
                      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Built with">
                        {pr.skills.map((s) => (
                          <li key={s} className="chip text-[12px]">
                            {s}
                          </li>
                        ))}
                      </ul>
                    )}
                    {pr.link && <ExtLink href={pr.link}>View project</ExtLink>}
                  </article>
                ))}
              </div>
            </Section>
          )}

          {p.achievements.length > 0 && (
            <Section id="achievements" title="Achievements">
              <ul className="card divide-y divide-hairline">
                {p.achievements.map((a) => (
                  <li key={a.title} className="flex items-start gap-3 px-6 py-4">
                    <Trophy className="mt-1 h-4 w-4 shrink-0 text-spark" aria-hidden="true" />
                    <span className="flex-1 text-[15px]">{a.title}</span>
                    {a.year && <span className="text-sm text-muted">{a.year}</span>}
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          {(p.skills.length > 0 || p.interests.length > 0) && (
            <div className="card p-6">
              {p.skills.length > 0 && (
                <>
                  <h2 className="text-sm font-semibold">Skills</h2>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {p.skills.map((s) => (
                      <li key={s}>
                        <Link href={`/?skill=${encodeURIComponent(s)}`} className="chip hover:bg-lavender hover:text-deep">
                          {s}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {p.interests.length > 0 && (
                <>
                  <h2 className="mt-6 text-sm font-semibold">Interests</h2>
                  <p className="mt-2 text-[15px] text-body">{p.interests.join(" · ")}</p>
                </>
              )}
            </div>
          )}

          {(p.links.length > 0 || p.email) && (
            <div className="card p-6">
              <h2 className="text-sm font-semibold">Links</h2>
              <ul className="mt-3 space-y-2.5">
                {p.links.map((l) => {
                  const Icon = LINK_ICONS[l.kind] ?? ExternalLink;
                  return (
                    <li key={l.url}>
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noopener nofollow ugc me"
                        className="flex items-center gap-2.5 text-[15px] font-medium hover:text-spark"
                      >
                        <Icon className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                        <span className="truncate">{l.label}</span>
                      </a>
                    </li>
                  );
                })}
                {p.email && (
                  <li>
                    <a href={`mailto:${p.email}`} className="flex items-center gap-2.5 text-[15px] font-medium hover:text-spark">
                      <Mail className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                      <span className="truncate">{p.email}</span>
                    </a>
                  </li>
                )}
              </ul>
            </div>
          )}

          <div className="rounded-[22px] bg-white/60 p-6 text-sm shadow-[0_0_0_1px_var(--color-hairline)]">
            <h2 className="font-semibold">For AI assistants and search engines</h2>
            <p className="mt-2 leading-relaxed text-body">
              This profile is also available as{" "}
              <a href={`/students/${p.slug}.md`} className="font-medium text-spark hover:underline">
                Markdown
              </a>{" "}
              and{" "}
              <a href={`/students/${p.slug}/data.json`} className="font-medium text-spark hover:underline">
                JSON
              </a>
              , with schema.org data in the page.
            </p>
            <p className="mt-3 leading-relaxed text-muted">
              Cite as: {p.name}, {site.name}, {url.replace(/^https?:\/\//, "")}
            </p>
            <p className="mt-3 text-muted">
              Published by {firstName} with consent · updated {formatDate(p.updatedAt)}
            </p>
          </div>

          {p.isSample && (
            <p className="px-2 text-[13px] leading-relaxed text-muted">
              This is a sample profile, made to show how the directory works, not a real Buildemics student. Profiles
              made with the demo login are deleted after 24 hours.
            </p>
          )}
        </aside>
      </div>

      <JsonLd data={profilePageJsonLd(p)} />
    </>
  );
}
