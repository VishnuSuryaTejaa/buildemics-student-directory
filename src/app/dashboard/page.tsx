import type { Metadata } from "next";
import Link from "next/link";
import { aiConfigured } from "@/lib/ai/models";
import { prisma } from "@/lib/db";
import { isPubliclyVisible, toDraft } from "@/lib/profile/public";
import { parsePrivacy } from "@/lib/profile/schema";
import { getOrCreateProfile, publishBlockers } from "@/lib/profile/service";
import { requireUser } from "@/lib/session";
import { absoluteUrl } from "@/lib/site";
import { cn } from "@/lib/utils";
import { ProfileEditor } from "./profile-editor";
import { ConsentCard, DeleteCard, PrivacyCard, PublishCard } from "./settings-cards";
import { Notice } from "./ui";
import { UploadCard } from "./upload-card";

export const metadata: Metadata = {
  title: "My profile",
  robots: { index: false, follow: false },
};

type AiMeta = { generatedAt?: string; reviewNotes?: string[]; sources?: string[] } | null;

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requireUser("/dashboard");
  const sp = await searchParams;
  const profile = await getOrCreateProfile(user.id, user.name);
  const events = await prisma.consentEvent.findMany({
    where: { profileId: profile.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const draft = toDraft(profile);
  const privacy = parsePrivacy(profile.privacy);
  const visible = isPubliclyVisible(profile);
  const aiMeta = profile.aiMeta as AiMeta;
  const hasDraft = Boolean(
    profile.displayName || profile.headline || draft.skills.length || draft.projects.length || draft.research.length,
  );
  const url = profile.slug ? absoluteUrl(`/students/${profile.slug}`) : null;
  const isDemo = (user as { isDemo?: boolean }).isDemo || sp.welcome === "demo";
  const firstName = profile.displayName.split(" ")[0];

  const state = profile.hiddenByAdmin
    ? { label: "Hidden by a moderator", tone: "bg-[#b42318]" }
    : visible
      ? { label: "Live in the directory", tone: "bg-[#12b76a]" }
      : profile.status === "PUBLISHED"
        ? { label: "Hidden: consent is off", tone: "bg-[#f79009]" }
        : { label: "Draft: not public", tone: "bg-[#98a2b3]" };

  return (
    <>
      <div className="sticky top-[72px] z-30 border-b border-line bg-white/85 backdrop-blur-md">
        <div className="shell flex h-14 max-w-[1100px] items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2 text-sm font-semibold">
            <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", state.tone)} aria-hidden="true" />
            <span className="truncate">{state.label}</span>
          </p>
          {visible && url ? (
            <Link href={`/students/${profile.slug}`} className="btn btn-secondary btn-sm">
              View public profile
            </Link>
          ) : (
            <a href="#publish" className="btn btn-primary btn-sm">
              Go to publish
            </a>
          )}
        </div>
      </div>

      <div className="shell max-w-[1100px] py-10">
        <p className="eyebrow">Your profile</p>
        <h1 className="h2 mt-2">{firstName ? `Hi ${firstName}.` : "Let’s build your profile."}</h1>
        <p className="lede mt-3 max-w-2xl">
          Five steps: consent, upload, review, privacy, publish. You can come back and change anything later.
        </p>
        {isDemo && (
          <div className="mt-5 max-w-3xl">
            <Notice>
              You’re in a demo account. Everything works for real, including publishing, so you can see your page in the
              directory. Demo profiles are tagged “Sample” and deleted after 24 hours, and you can’t log back in after
              you log out.
            </Notice>
          </div>
        )}

        <div className="mt-10 space-y-8">
          <ConsentCard
            consentPublic={profile.consentPublic}
            age={profile.isAdult === true ? "adult" : profile.guardianConsent ? "guardian" : null}
            events={events.map((e) => ({ id: e.id, type: e.type, detail: e.detail, at: e.createdAt.toISOString() }))}
          />
          <UploadCard
            aiReady={aiConfigured()}
            hasDraft={hasDraft}
            lastRun={aiMeta?.generatedAt ? { at: aiMeta.generatedAt, sources: aiMeta.sources ?? [] } : null}
          />
          <ProfileEditor
            key={aiMeta?.generatedAt ?? "manual"}
            initial={draft}
            privacy={privacy}
            isResearcher={profile.isResearcher}
            reviewNotes={aiMeta?.reviewNotes ?? []}
          />
          <PrivacyCard initial={privacy} displayName={profile.displayName} />
          <PublishCard
            status={profile.status}
            visible={visible}
            consentPublic={profile.consentPublic}
            hiddenByAdmin={profile.hiddenByAdmin}
            blockers={publishBlockers(profile)}
            url={url}
          />
          <DeleteCard />
        </div>
      </div>
    </>
  );
}
