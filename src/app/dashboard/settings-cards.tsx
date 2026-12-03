"use client";

import { CircleCheck, ExternalLink, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { publicName } from "@/lib/profile/public";
import type { Privacy } from "@/lib/profile/schema";
import { cn } from "@/lib/utils";
import { deleteAccount, publishProfile, savePrivacy, unpublishProfile, updateConsent, type ActionResult } from "./actions";
import { Notice, Step, Switch } from "./ui";

type Age = "adult" | "guardian" | null;

function useAction() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const run = (fn: () => Promise<ActionResult>, onError?: () => void) =>
    start(async () => {
      const r = await fn();
      setResult(r);
      if (!r.ok) onError?.();
    });
  return { pending, result, run };
}

export function ConsentCard({
  consentPublic,
  age,
  events,
}: {
  consentPublic: boolean;
  age: Age;
  events: { id: string; detail: string | null; type: string; at: string }[];
}) {
  const [on, setOn] = useState(consentPublic);
  const [ageChoice, setAgeChoice] = useState<Age>(age);
  // Separate actions, so saving one control never blocks or swallows a click on the other.
  const consent = useAction();
  const ageAction = useAction();
  const error = [consent.result, ageAction.result].find((r) => r && !r.ok);

  return (
    <Step
      n={1}
      id="consent"
      title="Your consent"
      description="Your profile stays private unless you switch this on. You can switch it off at any time, and your profile disappears from the directory, search results and AI tools that read this site."
    >
      <div className="flex items-start justify-between gap-5 rounded-2xl bg-chalk p-5">
        <div>
          <p id="consent-label" className="font-semibold">
            Show my profile in the Buildemics public directory
          </p>
          <p className="hint mt-0.5">Off by default. Turning it off hides your profile everywhere straight away.</p>
        </div>
        <Switch
          label="Show my profile in the Buildemics public directory"
          checked={on}
          disabled={consent.pending}
          onChange={(value) => {
            setOn(value);
            consent.run(() => updateConsent({ consentPublic: value }), () => setOn(!value));
          }}
        />
      </div>

      <fieldset className="mt-5">
        <legend className="label">How old are you?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              ["adult", "I’m 18 or older"],
              ["guardian", "I’m under 18, and a parent or guardian has agreed to me listing my profile"],
            ] as const
          ).map(([value, text]) => (
            <label
              key={value}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-2xl p-4 text-[15px] shadow-[0_0_0_1px_var(--color-hairline)] transition",
                ageChoice === value && "bg-lavender shadow-[0_0_0_1.5px_var(--color-spark)]",
              )}
            >
              <input
                type="radio"
                name="age"
                value={value}
                checked={ageChoice === value}
                onChange={() => {
                  const previous = ageChoice;
                  setAgeChoice(value);
                  ageAction.run(() => updateConsent({ age: value }), () => setAgeChoice(previous));
                }}
                className="mt-1 accent-[#5c1fd0]"
              />
              {text}
            </label>
          ))}
        </div>
      </fieldset>

      {error && !error.ok && (
        <div className="mt-4">
          <Notice tone="error">{error.error}</Notice>
        </div>
      )}

      {events.length > 0 && (
        <details className="mt-5 text-sm">
          <summary className="font-semibold text-spark">Consent history ({events.length})</summary>
          <ol className="mt-3 space-y-2 border-l-2 border-hairline pl-4">
            {events.map((e) => (
              <li key={e.id}>
                <span className="text-muted">{new Date(e.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
                <br />
                {e.detail ?? e.type}
              </li>
            ))}
          </ol>
        </details>
      )}
    </Step>
  );
}

const PRIVACY_TOGGLES: { key: keyof Omit<Privacy, "nameStyle">; label: string; hint: string }[] = [
  { key: "showSchool", label: "Show my school", hint: "Shown by default" },
  { key: "showGrade", label: "Show my grade", hint: "Shown by default. Hiding it also removes you from grade filters." },
  { key: "showLinks", label: "Show my links", hint: "GitHub, papers, portfolio and so on" },
  { key: "showLocation", label: "Show my city and country", hint: "Hidden by default" },
  { key: "showEmail", label: "Show my contact email", hint: "Hidden by default. Anyone, including bots, could see it." },
];

export function PrivacyCard({ initial, displayName }: { initial: Privacy; displayName: string }) {
  const [privacy, setPrivacy] = useState(initial);
  const { pending, result, run } = useAction();
  const name = displayName.trim() || "Riya Menon";

  function update(patch: Partial<Privacy>) {
    const previous = privacy;
    const next = { ...privacy, ...patch };
    setPrivacy(next);
    run(() => savePrivacy(next), () => setPrivacy(previous));
  }

  return (
    <Step
      n={4}
      id="privacy"
      title="Choose what’s public"
      description="These settings apply everywhere: your page, the directory, search engines and AI tools."
      aside={pending ? <LoaderCircle className="h-5 w-5 animate-spin text-spark" aria-label="Saving" /> : null}
    >
      <fieldset>
        <legend className="label">How your name appears</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(["full", "initial"] as const).map((style) => (
            <label
              key={style}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-2xl p-4 text-[15px] shadow-[0_0_0_1px_var(--color-hairline)]",
                privacy.nameStyle === style && "bg-lavender shadow-[0_0_0_1.5px_var(--color-spark)]",
              )}
            >
              <input
                type="radio"
                name="nameStyle"
                checked={privacy.nameStyle === style}
                onChange={() => update({ nameStyle: style })}
                className="accent-[#5c1fd0]"
              />
              <span>
                <span className="font-semibold">{style === "full" ? "Full name" : "First name and initial"}</span>
                <span className="block text-sm text-muted">“{publicName(name, { ...privacy, nameStyle: style })}”</span>
              </span>
            </label>
          ))}
        </div>
        <p className="hint mt-2">Your page address follows this choice, so a hidden surname never appears in the URL.</p>
      </fieldset>

      <ul className="mt-5 divide-y divide-hairline rounded-2xl shadow-[0_0_0_1px_var(--color-hairline)]">
        {PRIVACY_TOGGLES.map((t) => (
          <li key={t.key} className="flex items-center justify-between gap-4 px-4 py-3.5">
            <div>
              <p className="text-[15px] font-medium">{t.label}</p>
              <p className="hint">{t.hint}</p>
            </div>
            <Switch label={t.label} checked={privacy[t.key]} onChange={(v) => update({ [t.key]: v })} />
          </li>
        ))}
      </ul>

      {result && !result.ok && (
        <div className="mt-4">
          <Notice tone="error">{result.error}</Notice>
        </div>
      )}
    </Step>
  );
}

export function PublishCard({
  status,
  visible,
  consentPublic,
  hiddenByAdmin,
  blockers,
  url,
}: {
  status: "DRAFT" | "PUBLISHED";
  visible: boolean;
  consentPublic: boolean;
  hiddenByAdmin: boolean;
  blockers: string[];
  url: string | null;
}) {
  const { pending, result, run } = useAction();

  return (
    <Step n={5} id="publish" title="Publish" description="Your page goes live at its own address, and appears in the directory, the sitemap and llms.txt.">
      {hiddenByAdmin ? (
        <Notice tone="error">A moderator has hidden this profile. Contact Buildemics if you think this is a mistake.</Notice>
      ) : visible && url ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl bg-[#ecfdf3] p-5 text-[#067647]">
            <CircleCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-semibold">Your profile is live</p>
              <p className="mt-0.5 truncate text-sm">{url.replace(/^https?:\/\//, "")}</p>
              <p className="mt-1 text-sm">Changes you save appear on it straight away.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={new URL(url).pathname} className="btn btn-primary">
              View my public profile
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button type="button" className="btn btn-secondary" disabled={pending} onClick={() => run(unpublishProfile)}>
              {pending && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Unpublish
            </button>
          </div>
        </div>
      ) : status === "PUBLISHED" && !consentPublic ? (
        <div className="space-y-4">
          <Notice>
            Your profile is published but hidden, because “Show my profile in the Buildemics public directory” is off.
            Switch it on in step 1 to show it again.
          </Notice>
          <button type="button" className="btn btn-secondary" disabled={pending} onClick={() => run(unpublishProfile)}>
            Unpublish completely
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {blockers.length > 0 ? (
            <div className="rounded-2xl bg-chalk p-5">
              <p className="text-sm font-semibold">Before you can publish</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px]">
                {blockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          ) : (
            <Notice tone="success">Everything’s ready. Publishing makes your profile public.</Notice>
          )}
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending || blockers.length > 0}
            onClick={() => run(publishProfile)}
          >
            {pending && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Publish my profile
          </button>
        </div>
      )}
      {result && !result.ok && (
        <div className="mt-4">
          <Notice tone="error">{result.error}</Notice>
        </div>
      )}
    </Step>
  );
}

export function DeleteCard() {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  return (
    <section className="rounded-[22px] p-5 shadow-[0_0_0_1px_#f1b8b2] sm:p-8" aria-labelledby="delete-title">
      <h2 id="delete-title" className="h3">
        Delete my account
      </h2>
      <p className="mt-1 text-[15px] text-body">
        Removes your account, profile, consent history and AI history for good, and takes your page offline.
      </p>
      {open ? (
        <form action={deleteAccount} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="confirm-delete" className="label">
              Type “delete” to confirm
            </label>
            <input id="confirm-delete" name="confirm" value={typed} onChange={(e) => setTyped(e.target.value)} className="field" autoComplete="off" />
          </div>
          <button type="submit" className="btn btn-danger" disabled={typed !== "delete"}>
            Delete everything
          </button>
        </form>
      ) : (
        <button type="button" className="btn btn-danger mt-4" onClick={() => setOpen(true)}>
          Delete my account
        </button>
      )}
    </section>
  );
}
