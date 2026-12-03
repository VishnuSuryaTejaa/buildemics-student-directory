import type { Metadata } from "next";
import Link from "next/link";
import { ResearcherBadge } from "@/components/brand";
import { prisma } from "@/lib/db";
import { isPubliclyVisible } from "@/lib/profile/public";
import { parseProgramme } from "@/lib/profile/schema";
import { gradeLabel } from "@/lib/profile/taxonomy";
import { requireAdmin } from "@/lib/session";
import { cn, formatDate } from "@/lib/utils";
import { setHidden, setResearcher } from "./actions";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

async function loadAdminData() {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return Promise.all([
    prisma.profile.findMany({
      orderBy: [{ isResearcher: "desc" }, { updatedAt: "desc" }],
      include: { user: { select: { email: true, isDemo: true } } },
      take: 300,
    }),
    prisma.aiGeneration.findMany({ where: { createdAt: { gte: since } }, select: { status: true, durationMs: true } }),
  ]);
}

export default async function AdminPage() {
  await requireAdmin();
  const [profiles, runs] = await loadAdminData();

  const live = profiles.filter(isPubliclyVisible).length;
  const ok = runs.filter((r) => r.status === "ok");
  const durations = ok.map((r) => r.durationMs ?? 0).sort((a, b) => a - b);
  const median = durations.length ? durations[Math.floor(durations.length / 2)] : null;
  const stats = [
    ["Profiles", profiles.length],
    ["Live in directory", live],
    ["Buildemics Researchers", profiles.filter((p) => p.isResearcher).length],
    ["AI drafts (24 h)", runs.length],
    ["AI success (24 h)", runs.length ? `${Math.round((ok.length / runs.length) * 100)}%` : "–"],
    ["Median AI time", median ? `${(median / 1000).toFixed(1)} s` : "–"],
  ] as const;

  return (
    <div className="shell py-10">
      <p className="eyebrow">Admin</p>
      <h1 className="h2 mt-2">Profiles and badges</h1>
      <p className="lede mt-3 max-w-2xl">
        Award the Buildemics Researcher badge (those students are listed first), and hide profiles that break the rules.
        Every change is logged in the student’s consent history.
      </p>

      <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map(([label, value]) => (
          <div key={label} className="card p-4">
            <dt className="text-[13px] text-muted">{label}</dt>
            <dd className="mt-1 text-[24px] font-semibold tracking-[-0.02em]">{value}</dd>
          </div>
        ))}
      </dl>

      <ul className="mt-10 space-y-3">
        {profiles.map((p) => {
          const visible = isPubliclyVisible(p);
          const programme = parseProgramme(p.programme);
          const status = p.hiddenByAdmin
            ? ["Hidden by admin", "bg-[#fff1f0] text-[#b42318]"]
            : visible
              ? ["Live", "bg-[#ecfdf3] text-[#067647]"]
              : p.status === "PUBLISHED"
                ? ["Consent off", "bg-[#fffaeb] text-[#b54708]"]
                : ["Draft", "bg-chalk text-muted"];
          return (
            <li key={p.id} className="card p-5">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[17px] font-semibold">{p.displayName || "(no name yet)"}</p>
                    <span className={cn("rounded-full px-2.5 py-0.5 text-[12px] font-semibold", status[1])}>{status[0]}</span>
                    {p.isResearcher && <ResearcherBadge />}
                    {p.isSample && <span className="chip text-[12px]">Sample</span>}
                    {p.user.isDemo && <span className="chip text-[12px]">Demo account</span>}
                  </div>
                  <p className="mt-1 truncate text-sm text-muted">
                    {[p.user.email, gradeLabel(p.grade), p.school, `updated ${formatDate(p.updatedAt)}`].filter(Boolean).join(" · ")}
                  </p>
                  {p.headline && <p className="mt-1 line-clamp-1 text-[15px] text-body">{p.headline}</p>}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {visible && p.slug && (
                    <Link href={`/students/${p.slug}`} className="btn btn-ghost btn-sm">
                      View
                    </Link>
                  )}
                  <form action={setHidden}>
                    <input type="hidden" name="profileId" value={p.id} />
                    <input type="hidden" name="hidden" value={p.hiddenByAdmin ? "0" : "1"} />
                    <button type="submit" className={cn("btn btn-sm", p.hiddenByAdmin ? "btn-secondary" : "btn-danger")}>
                      {p.hiddenByAdmin ? "Restore" : "Hide"}
                    </button>
                  </form>
                </div>
              </div>

              <details className="mt-4 rounded-2xl bg-chalk">
                <summary className="px-4 py-3 text-sm font-semibold text-spark">
                  {p.isResearcher ? "Edit Buildemics Researcher badge" : "Award Buildemics Researcher badge"}
                </summary>
                <form action={setResearcher} className="grid gap-3 px-4 pb-4 sm:grid-cols-2 lg:grid-cols-3">
                  <input type="hidden" name="profileId" value={p.id} />
                  <label className="flex items-center gap-2 text-[15px] font-medium sm:col-span-2 lg:col-span-3">
                    <input type="checkbox" name="isResearcher" defaultChecked={p.isResearcher} className="h-4 w-4 accent-[#5c1fd0]" />
                    Buildemics Researcher (shown first in the directory)
                  </label>
                  {(
                    [
                      ["name", "Programme", programme?.name ?? "Buildemics Research Programme"],
                      ["cohort", "Cohort", programme?.cohort ?? ""],
                      ["completedOn", "Completed", programme?.completedOn ?? ""],
                      ["researchTitle", "Research title", programme?.researchTitle ?? ""],
                      ["mentorField", "Mentor’s field", programme?.mentorField ?? ""],
                    ] as const
                  ).map(([name, label, value]) => (
                    <label key={name} className="block">
                      <span className="label">{label}</span>
                      <input name={name} defaultValue={value} className="field" />
                    </label>
                  ))}
                  <div className="flex items-end">
                    <button type="submit" className="btn btn-primary btn-sm">
                      Save badge
                    </button>
                  </div>
                </form>
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
