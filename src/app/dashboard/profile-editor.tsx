"use client";

import { LoaderCircle, Plus, Trash, X } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { ProfileCard } from "@/components/profile-card";
import { initialsOf, publicName } from "@/lib/profile/public";
import type { Privacy, ProfileDraft } from "@/lib/profile/schema";
import { GRADES, LINK_KINDS, PROJECT_KINDS, SUBJECTS } from "@/lib/profile/taxonomy";
import { cn } from "@/lib/utils";
import { saveDraft } from "./actions";
import { Step } from "./ui";

type Item = Record<string, unknown>;

type FieldSpec = {
  key: string;
  label: string;
  kind?: "text" | "textarea" | "url" | "select" | "tags";
  options?: readonly string[];
  placeholder?: string;
  wide?: boolean;
  required?: boolean;
  maxLength?: number;
};

function TagInput({
  value,
  onChange,
  max,
  placeholder,
  label,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  max: number;
  placeholder: string;
  label: string;
}) {
  const [text, setText] = useState("");
  const full = value.length >= max;

  function add(raw: string) {
    const next = [...value];
    for (const part of raw.split(",").map((s) => s.trim()).filter(Boolean)) {
      if (next.length >= max) break;
      if (!next.some((v) => v.toLowerCase() === part.toLowerCase())) next.push(part.slice(0, 40));
    }
    onChange(next);
    setText("");
  }

  return (
    <div className="field flex flex-wrap items-center gap-1.5 py-2 focus-within:shadow-[0_0_0_2px_var(--color-spark)]">
      {value.map((v) => (
        <span key={v} className="chip chip-accent">
          {v}
          <button
            type="button"
            onClick={() => onChange(value.filter((x) => x !== v))}
            className="-mr-1 rounded-full p-0.5 hover:bg-white/70"
            aria-label={`Remove ${v}`}
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </span>
      ))}
      <input
        value={text}
        aria-label={label}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            if (text.trim()) add(text);
          } else if (e.key === "Backspace" && !text && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => text.trim() && add(text)}
        placeholder={full ? `Maximum ${max}` : placeholder}
        disabled={full}
        className="min-w-[9rem] flex-1 bg-transparent px-1 py-1 text-[15px] outline-none placeholder:text-[#9a9cab]"
      />
    </div>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-[17px] font-semibold tracking-[-0.01em]">{title}</legend>
      {hint && <p className="hint mt-0.5">{hint}</p>}
      <div className="mt-3">{children}</div>
    </fieldset>
  );
}

function Labeled({ id, label, children, className, counter }: { id: string; label: string; children: React.ReactNode; className?: string; counter?: string }) {
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="label">
          {label}
        </label>
        {counter && <span className="text-[12px] text-muted">{counter}</span>}
      </div>
      {children}
    </div>
  );
}

function ItemsEditor({
  idPrefix,
  noun,
  items,
  onChange,
  fields,
  blank,
  max,
}: {
  idPrefix: string;
  noun: string;
  items: Item[];
  onChange: (items: Item[]) => void;
  fields: FieldSpec[];
  blank: Item;
  max: number;
}) {
  const patch = (index: number, key: string, value: unknown) =>
    onChange(items.map((item, i) => (i === index ? { ...item, [key]: value } : item)));

  return (
    <div className="space-y-3">
      {items.map((item, i) => {
        const title = String(item.title ?? item.label ?? "").trim();
        return (
          <details key={i} open={!title} className="group rounded-2xl bg-chalk">
            <summary className="flex list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 truncate text-[15px] font-semibold">
                <span className="text-muted">
                  {noun} {i + 1}:
                </span>{" "}
                {title || "Untitled"}
              </span>
              <span className="text-sm font-medium text-spark group-open:hidden">Edit</span>
            </summary>
            <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
              {fields.map((f) => {
                const id = `${idPrefix}-${i}-${f.key}`;
                const raw = item[f.key];
                const value = typeof raw === "string" ? raw : "";
                const setText = (v: string) => patch(i, f.key, v === "" && !f.required ? null : v);
                return (
                  <Labeled key={f.key} id={id} label={f.label} className={f.wide ? "sm:col-span-2" : undefined}>
                    {f.kind === "textarea" ? (
                      <textarea
                        id={id}
                        value={value}
                        onChange={(e) => patch(i, f.key, e.target.value)}
                        rows={3}
                        maxLength={f.maxLength}
                        className="field resize-y"
                        placeholder={f.placeholder}
                      />
                    ) : f.kind === "select" ? (
                      <select id={id} value={value} onChange={(e) => patch(i, f.key, e.target.value)} className="field">
                        {f.options?.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    ) : f.kind === "tags" ? (
                      <TagInput
                        label={f.label}
                        value={Array.isArray(raw) ? (raw as string[]) : []}
                        onChange={(v) => patch(i, f.key, v)}
                        max={10}
                        placeholder="Type and press Enter"
                      />
                    ) : (
                      <input
                        id={id}
                        type={f.kind === "url" ? "url" : "text"}
                        inputMode={f.kind === "url" ? "url" : undefined}
                        value={value}
                        onChange={(e) => setText(e.target.value)}
                        maxLength={f.maxLength}
                        className="field"
                        placeholder={f.placeholder}
                      />
                    )}
                  </Labeled>
                );
              })}
              <div className="sm:col-span-2">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm text-[#b42318]"
                  onClick={() => onChange(items.filter((_, j) => j !== i))}
                >
                  <Trash className="h-4 w-4" aria-hidden="true" />
                  Remove {noun.toLowerCase()}
                </button>
              </div>
            </div>
          </details>
        );
      })}
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={() => onChange([...items, { ...blank }])}
        disabled={items.length >= max}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Add {noun.toLowerCase()}
      </button>
    </div>
  );
}

const RESEARCH_FIELDS: FieldSpec[] = [
  { key: "title", label: "Title", wide: true, required: true, maxLength: 160 },
  { key: "question", label: "Research question", wide: true, maxLength: 240, placeholder: "What were you trying to find out?" },
  { key: "summary", label: "Summary", kind: "textarea", wide: true, required: true, maxLength: 900 },
  { key: "field", label: "Field", maxLength: 80 },
  { key: "year", label: "Year", maxLength: 20 },
  { key: "mentor", label: "Mentor", maxLength: 140 },
  { key: "institution", label: "Institution", maxLength: 140 },
  { key: "outcome", label: "Outcome", maxLength: 240, placeholder: "Paper, poster, award…" },
  { key: "link", label: "Link", kind: "url", maxLength: 500 },
];

const PROJECT_FIELDS: FieldSpec[] = [
  { key: "title", label: "Title", wide: true, required: true, maxLength: 160 },
  { key: "summary", label: "What it does and what you did", kind: "textarea", wide: true, required: true, maxLength: 700 },
  { key: "kind", label: "Type", kind: "select", options: PROJECT_KINDS },
  { key: "role", label: "Your role", maxLength: 100 },
  { key: "skills", label: "Built with", kind: "tags", wide: true },
  { key: "year", label: "Year", maxLength: 20 },
  { key: "link", label: "Link", kind: "url", maxLength: 500 },
];

const ACHIEVEMENT_FIELDS: FieldSpec[] = [
  { key: "title", label: "Achievement", wide: true, required: true, maxLength: 200 },
  { key: "year", label: "Year", maxLength: 20 },
];

const LINK_FIELDS: FieldSpec[] = [
  { key: "label", label: "Label", required: true, maxLength: 80, placeholder: "GitHub" },
  { key: "kind", label: "Type", kind: "select", options: LINK_KINDS },
  { key: "url", label: "URL", kind: "url", wide: true, required: true, maxLength: 500 },
];

export function ProfileEditor({
  initial,
  privacy,
  isResearcher,
  reviewNotes,
}: {
  initial: ProfileDraft;
  privacy: Privacy;
  isResearcher: boolean;
  reviewNotes: string[];
}) {
  const [draft, setDraft] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function set<K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    setDirty(true);
    setMessage(null);
  }

  const text = (key: "displayName" | "headline" | "bio" | "school" | "city" | "country" | "contactEmail") => ({
    id: `f-${key}`,
    value: draft[key] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(key, (key === "displayName" ? e.target.value : e.target.value || null) as ProfileDraft[typeof key]),
  });

  function save() {
    start(async () => {
      const result = await saveDraft(draft);
      if (result.ok) {
        setDirty(false);
        setMessage({ ok: true, text: "Saved." });
      } else {
        setMessage({ ok: false, text: result.error });
      }
    });
  }

  const name = publicName(draft.displayName || "Your name", privacy);
  const preview = {
    slug: "",
    name,
    initials: initialsOf(name),
    school: privacy.showSchool ? (draft.school ?? null) : null,
    grade: privacy.showGrade ? (draft.grade ?? null) : null,
    location: privacy.showLocation ? [draft.city, draft.country].filter(Boolean).join(", ") || null : null,
    headline: draft.headline ?? null,
    skills: draft.skills,
    subjects: draft.subjects,
    research: draft.research,
    isResearcher,
    isSample: false,
  };

  return (
    <Step
      n={3}
      id="review"
      title="Review and edit your profile"
      description="Check every field. The AI only uses what’s in your files, but it can still misread things."
    >
      {reviewNotes.length > 0 && (
        <div className="mb-8 rounded-2xl bg-lavender p-5">
          <p className="text-sm font-semibold text-deep">The AI flagged these for you to check</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px]">
            {reviewNotes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-9">
          <Group title="Basics">
            <div className="grid gap-4 sm:grid-cols-2">
              <Labeled id="f-displayName" label="Full name">
                <input {...text("displayName")} className="field" maxLength={80} autoComplete="name" />
              </Labeled>
              <Labeled id="f-school" label="School">
                <input {...text("school")} className="field" maxLength={140} />
              </Labeled>
              <Labeled
                id="f-headline"
                label="Headline"
                className="sm:col-span-2"
                counter={`${(draft.headline ?? "").length}/120`}
              >
                <input
                  {...text("headline")}
                  className="field"
                  maxLength={120}
                  placeholder="e.g. Grade 11 student researching microplastics in city lakes"
                />
              </Labeled>
              <Labeled id="f-grade" label="Grade">
                <select
                  id="f-grade"
                  className="field"
                  value={draft.grade ?? ""}
                  onChange={(e) => set("grade", e.target.value ? Number(e.target.value) : null)}
                >
                  <option value="">Not set</option>
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      Grade {g}
                    </option>
                  ))}
                </select>
              </Labeled>
              <Labeled id="f-contactEmail" label="Contact email">
                <input {...text("contactEmail")} type="email" className="field" maxLength={160} />
              </Labeled>
              <Labeled id="f-city" label="City">
                <input {...text("city")} className="field" maxLength={80} />
              </Labeled>
              <Labeled id="f-country" label="Country">
                <input {...text("country")} className="field" maxLength={80} />
              </Labeled>
            </div>
            <p className="hint mt-2">Email and city stay hidden unless you show them in step 4.</p>
          </Group>

          <Group
            title="About you"
            hint="Write in the third person (“Riya is a Grade 11 student who…”). AI assistants quote this paragraph."
          >
            <Labeled id="f-bio" label="Short bio" counter={`${(draft.bio ?? "").length}/900`}>
              <textarea {...text("bio")} rows={5} maxLength={900} className="field resize-y" />
            </Labeled>
          </Group>

          <Group title="Subjects" hint="Pick up to 5. They power the directory’s subject filter.">
            <div className="flex flex-wrap gap-2">
              {SUBJECTS.map((s) => {
                const on = draft.subjects.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={on}
                    disabled={!on && draft.subjects.length >= 5}
                    onClick={() => set("subjects", on ? draft.subjects.filter((x) => x !== s) : [...draft.subjects, s])}
                    className={cn(
                      "chip transition disabled:opacity-40",
                      on ? "bg-spark text-white" : "bg-white shadow-[0_0_0_1px_var(--color-hairline)] hover:text-spark",
                    )}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </Group>

          <Group title="Skills" hint="Up to 25. Press Enter or a comma after each one.">
            <TagInput label="Add a skill" value={draft.skills} onChange={(v) => set("skills", v)} max={25} placeholder="Python, CAD, Lab techniques…" />
          </Group>

          <Group title="Interests">
            <TagInput label="Add an interest" value={draft.interests} onChange={(v) => set("interests", v)} max={12} placeholder="Marine biology, chess…" />
          </Group>

          <Group title="Research" hint="Original questions you investigated, with a mentor or on your own.">
            <ItemsEditor
              idPrefix="research"
              noun="Research"
              items={draft.research as Item[]}
              onChange={(v) => set("research", v as ProfileDraft["research"])}
              fields={RESEARCH_FIELDS}
              blank={{ title: "", question: null, summary: "", field: null, mentor: null, institution: null, year: null, outcome: null, link: null }}
              max={8}
            />
          </Group>

          <Group title="Projects" hint="Things you built, designed or organised.">
            <ItemsEditor
              idPrefix="project"
              noun="Project"
              items={draft.projects as Item[]}
              onChange={(v) => set("projects", v as ProfileDraft["projects"])}
              fields={PROJECT_FIELDS}
              blank={{ title: "", summary: "", kind: "Software", skills: [], role: null, year: null, link: null }}
              max={12}
            />
          </Group>

          <Group title="Achievements">
            <ItemsEditor
              idPrefix="achievement"
              noun="Achievement"
              items={draft.achievements as Item[]}
              onChange={(v) => set("achievements", v as ProfileDraft["achievements"])}
              fields={ACHIEVEMENT_FIELDS}
              blank={{ title: "", year: null }}
              max={12}
            />
          </Group>

          <Group title="Links">
            <ItemsEditor
              idPrefix="link"
              noun="Link"
              items={draft.links as Item[]}
              onChange={(v) => set("links", v as ProfileDraft["links"])}
              fields={LINK_FIELDS}
              blank={{ label: "", url: "", kind: "other" }}
              max={10}
            />
          </Group>
        </div>

        <div className="xl:sticky xl:top-40 xl:self-start">
          <p className="label">Your directory card</p>
          <ProfileCard profile={preview} preview />
          <p className="hint mt-2">Updates as you type. Privacy choices from step 4 apply.</p>
        </div>
      </div>

      <div className="sticky bottom-0 z-10 -mx-5 mt-8 -mb-5 flex flex-wrap items-center justify-between gap-3 rounded-b-[22px] border-t border-hairline bg-white/95 px-5 py-4 backdrop-blur sm:-mx-8 sm:-mb-8 sm:px-8">
        <p
          role="status"
          className={cn("min-w-0 flex-1 text-sm", message ? (message.ok ? "text-[#067647]" : "text-[#b42318]") : "text-muted")}
        >
          {message?.text ?? (dirty ? "You have unsaved changes." : "All changes saved.")}
        </p>
        <button type="button" className="btn btn-primary" onClick={save} disabled={pending || !dirty}>
          {pending && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Save changes
        </button>
      </div>
    </Step>
  );
}
