import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { PublicProfile } from "@/lib/profile/public";
import { gradeLabel } from "@/lib/profile/taxonomy";
import { cn } from "@/lib/utils";
import { Avatar, ResearcherBadge, SampleTag } from "./brand";

export type CardProfile = Pick<
  PublicProfile,
  | "slug"
  | "name"
  | "initials"
  | "school"
  | "grade"
  | "location"
  | "headline"
  | "skills"
  | "subjects"
  | "research"
  | "isResearcher"
  | "isSample"
>;

/**
 * Directory card. The whole card is clickable through a stretched link on the
 * name, so there is one link per card for screen readers and crawlers.
 */
export function ProfileCard({
  profile,
  reasons,
  preview = false,
}: {
  profile: CardProfile;
  reasons?: string[];
  preview?: boolean;
}) {
  const meta = [gradeLabel(profile.grade), profile.location].filter(Boolean).join(" · ");
  const question = profile.research.find((r) => r.question)?.question;
  const shownSkills = profile.skills.slice(0, 4);
  const extra = profile.skills.length - shownSkills.length;

  return (
    <article className={cn("card relative flex h-full flex-col p-6", !preview && "card-hover")}>
      <div className="flex items-start gap-3.5">
        <Avatar name={profile.name} initials={profile.initials} size={52} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[19px] leading-tight font-semibold tracking-[-0.01em]">
              {preview ? (
                profile.name
              ) : (
                <Link
                  href={`/students/${profile.slug}`}
                  className="outline-none after:absolute after:inset-0 after:rounded-[22px] focus-visible:after:outline-2 focus-visible:after:outline-spark"
                >
                  {profile.name}
                </Link>
              )}
            </h3>
            {profile.isSample && <SampleTag className="mt-0.5 shrink-0" />}
          </div>
          {profile.school && <p className="mt-1 truncate text-sm font-medium text-spark">{profile.school}</p>}
          {meta && <p className="text-sm text-muted">{meta}</p>}
        </div>
      </div>

      {profile.isResearcher && <ResearcherBadge className="mt-4 self-start" />}

      {profile.headline && (
        <p className="mt-4 line-clamp-3 text-[15px] leading-[23px] text-body">{profile.headline}</p>
      )}

      {question && (
        <div className="mt-4 rounded-[14px] bg-lavender px-4 py-3">
          <p className="text-[13px] font-semibold text-spark">Research question</p>
          <p className="mt-0.5 line-clamp-3 text-[14px] leading-snug text-ink">{question}</p>
        </div>
      )}

      <div className="mt-auto pt-5">
        {shownSkills.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Skills">
            {shownSkills.map((skill) => (
              <li key={skill} className="chip">
                {skill}
              </li>
            ))}
            {extra > 0 && <li className="chip text-muted">+{extra}</li>}
          </ul>
        )}
        {reasons && reasons.length > 0 && (
          <p className="mt-3 text-[13px] leading-snug text-muted">
            <span className="font-semibold text-ink">Why it matched:</span> {reasons.join(" · ")}
          </p>
        )}
      </div>
    </article>
  );
}

/** Night-style story card for Buildemics Researchers (mirrors buildemics.com student stories). */
export function ResearcherCard({ profile }: { profile: CardProfile }) {
  const firstName = profile.name.split(" ")[0];
  const research = profile.research[0];
  const meta = [gradeLabel(profile.grade), profile.school].filter(Boolean).join(" · ");

  return (
    <article className="group card-hover relative flex h-full flex-col rounded-[22px] bg-night p-7 text-white sm:p-9">
      <div className="flex items-center gap-3.5">
        <Avatar name={profile.name} initials={profile.initials} size={56} />
        <div className="min-w-0 flex-1">
          <h3 className="text-[19px] leading-tight font-semibold tracking-[-0.01em]">
            <Link
              href={`/students/${profile.slug}`}
              className="outline-none after:absolute after:inset-0 after:rounded-[22px] focus-visible:after:outline-2 focus-visible:after:outline-lilac"
            >
              {profile.name}
            </Link>
          </h3>
          {meta && <p className="mt-0.5 truncate text-sm text-night-muted">{meta}</p>}
        </div>
        {profile.isSample && <SampleTag className="shrink-0 bg-white/10 text-night-muted" />}
      </div>

      <p className="mt-6 text-[22px] leading-[1.2] font-semibold tracking-[-0.02em] sm:text-[26px]">
        {research?.title ?? profile.headline}
      </p>

      {research?.question && (
        <div className="mt-6 rounded-[14px] bg-night-soft p-5">
          <p className="text-[13px] font-medium text-lilac">{firstName}’s research question</p>
          <p className="mt-1.5 text-[15px] leading-normal text-white/90">{research.question}</p>
        </div>
      )}

      <div className="mt-auto flex items-center justify-between gap-3 pt-6">
        <ResearcherBadge tone="dark" />
        <span className="flex shrink-0 items-center gap-1 text-sm font-medium whitespace-nowrap text-lilac">
          View profile
          <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </div>
    </article>
  );
}
