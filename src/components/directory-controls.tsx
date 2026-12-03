"use client";

import { LoaderCircle, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { GRADES, PROJECT_KINDS, SUBJECTS } from "@/lib/profile/taxonomy";
import { cn } from "@/lib/utils";

export type Filters = {
  q?: string;
  subject?: string;
  grade?: number;
  skill?: string;
  kind?: string;
  researchers?: boolean;
};

export type Facets = {
  total: number;
  researchers: number;
  subjects: [string, number][];
  grades: [string, number][];
  skills: [string, number][];
  kinds: [string, number][];
};

function toUrl(f: Filters, hash = "") {
  const params = new URLSearchParams();
  if (f.q?.trim()) params.set("q", f.q.trim());
  if (f.subject) params.set("subject", f.subject);
  if (f.grade) params.set("grade", String(f.grade));
  if (f.skill) params.set("skill", f.skill);
  if (f.kind) params.set("kind", f.kind);
  if (f.researchers) params.set("researchers", "1");
  const qs = params.toString();
  return (qs ? `/?${qs}` : "/") + hash;
}

/** Dims the results while a search or filter change is loading. */
function usePendingFlag(pending: boolean) {
  useEffect(() => {
    document.documentElement.toggleAttribute("data-searching", pending);
  }, [pending]);
}

const EXAMPLES = [
  "Climate and environment research",
  "Python and robotics",
  "Grade 11 biology",
  "Buildemics researchers in AI",
];

export function SearchBox({ initial }: { initial: Filters }) {
  const router = useRouter();
  const [q, setQ] = useState(initial.q ?? "");
  const [pending, start] = useTransition();
  usePendingFlag(pending);

  const submit = (value: string) => start(() => router.push(toUrl({ ...initial, q: value }, "#results")));

  return (
    <form
      role="search"
      action="/"
      method="get"
      className="mt-8 max-w-3xl"
      onSubmit={(e) => {
        e.preventDefault();
        submit(q);
      }}
    >
      <label htmlFor="q" className="sr-only">
        Search students
      </label>
      <div className="flex items-center gap-1 rounded-full bg-white p-1.5 pl-5 shadow-[0_0_0_1px_var(--color-hairline),0_16px_40px_-20px_rgb(47_26_163/0.45)] transition-shadow focus-within:shadow-[0_0_0_2px_var(--color-spark),0_16px_40px_-20px_rgb(47_26_163/0.45)]">
        <Search className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
        <input
          id="q"
          name="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Describe who you’re looking for…"
          className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-[16px] outline-none placeholder:text-[#9a9cab]"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={200}
        />
        {q && (
          <button
            type="button"
            aria-label="Clear search"
            className="rounded-full p-2 text-muted hover:bg-chalk"
            onClick={() => {
              setQ("");
              if (initial.q) submit("");
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Search
        </button>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">Try:</span>
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            className="chip bg-white/80 shadow-[0_0_0_1px_var(--color-hairline)] transition hover:bg-white hover:text-spark"
            onClick={() => {
              setQ(example);
              submit(example);
            }}
          >
            {example}
          </button>
        ))}
      </div>
    </form>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  return (
    <label className="block min-w-0">
      <span className="sr-only">{label}</span>
      <select
        className={cn("field py-2.5 text-[15px]", value && "font-semibold text-spark shadow-[0_0_0_1.5px_var(--color-spark)]")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{label}: any</option>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function DirectoryFilters({ initial, facets }: { initial: Filters; facets: Facets }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  usePendingFlag(pending);

  const set = (patch: Partial<Filters>) => start(() => router.push(toUrl({ ...initial, ...patch }), { scroll: false }));
  const count = (list: [string, number][], key: string) => list.find(([k]) => k === key)?.[1] ?? 0;
  const anyActive = Boolean(
    initial.q || initial.subject || initial.grade || initial.skill || initial.kind || initial.researchers,
  );

  const subjects = SUBJECTS.filter((s) => count(facets.subjects, s) > 0 || s === initial.subject).map(
    (s) => [s, `${s} (${count(facets.subjects, s)})`] as [string, string],
  );
  const grades = GRADES.filter((g) => count(facets.grades, String(g)) > 0 || g === initial.grade).map(
    (g) => [String(g), `Grade ${g} (${count(facets.grades, String(g))})`] as [string, string],
  );
  const skills = [...facets.skills]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([s, n]) => [s, `${s} (${n})`] as [string, string]);
  if (initial.skill && !skills.some(([s]) => s === initial.skill)) skills.unshift([initial.skill, initial.skill]);
  const kinds = PROJECT_KINDS.filter((k) => count(facets.kinds, k) > 0 || k === initial.kind).map(
    (k) => [k, `${k} (${count(facets.kinds, k)})`] as [string, string],
  );

  return (
    <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
      <div className="grid flex-1 grid-cols-2 gap-2 md:grid-cols-4">
        <FilterSelect label="Subject" value={initial.subject ?? ""} options={subjects} onChange={(v) => set({ subject: v || undefined })} />
        <FilterSelect
          label="Grade"
          value={initial.grade ? String(initial.grade) : ""}
          options={grades}
          onChange={(v) => set({ grade: v ? Number(v) : undefined })}
        />
        <FilterSelect label="Skill" value={initial.skill ?? ""} options={skills} onChange={(v) => set({ skill: v || undefined })} />
        <FilterSelect label="Project type" value={initial.kind ?? ""} options={kinds} onChange={(v) => set({ kind: v || undefined })} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex cursor-pointer items-center gap-2.5 rounded-full bg-white px-4 py-2.5 text-[15px] font-medium shadow-[0_0_0_1px_var(--color-hairline)]">
          <input
            type="checkbox"
            className="peer sr-only"
            checked={Boolean(initial.researchers)}
            onChange={(e) => set({ researchers: e.target.checked || undefined })}
          />
          <span
            aria-hidden="true"
            className="relative h-5 w-9 rounded-full bg-[#d5d6de] transition peer-checked:bg-spark peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-spark after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4"
          />
          <span className="whitespace-nowrap">Buildemics Researchers</span>
        </label>
        <div className="ml-auto flex items-center gap-3">
          {anyActive && (
            <button
              type="button"
              className="btn btn-ghost btn-sm whitespace-nowrap"
              onClick={() => start(() => router.push("/", { scroll: false }))}
            >
              Clear all
            </button>
          )}
          <LoaderCircle
            className={cn("h-5 w-5 shrink-0 animate-spin text-spark transition-opacity", pending ? "opacity-100" : "opacity-0")}
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  );
}
