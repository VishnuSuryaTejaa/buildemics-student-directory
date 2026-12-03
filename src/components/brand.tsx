import { BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="440 300 620 600" aria-hidden="true" className={className} fill="currentColor">
      <path d="M464,763 L464,490 A110,110 0 1 1 555,598 L531,594 L527,616 L595,629 A115,115 0 0 1 684,737 L684,805 Z" />
      <path d="M706,809 L706,782 A115,115 0 0 1 835,675 L858,679 L862,658 L838,653 A165,165 0 0 1 706,491 A165,165 0 0 1 1036,491 L1036,873 Z" />
    </svg>
  );
}

export function Logo({ tone = "light" }: { tone?: "light" | "dark" }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark className={cn("h-7 w-7", tone === "dark" ? "text-lilac" : "text-spark")} />
      <span
        className={cn("text-[22px] font-semibold tracking-[-0.035em]", tone === "dark" ? "text-white" : "text-ink")}
      >
        buildemics
      </span>
    </span>
  );
}

const GRADIENTS = [
  ["#5C1FD0", "#BA8CEE"],
  ["#2F1AA3", "#7B4FE0"],
  ["#4B2BB8", "#C9A9F3"],
  ["#3A2A86", "#9C79E8"],
  ["#6A3FD8", "#D8C2F8"],
];

function hash(value: string) {
  let h = 0;
  for (const ch of value) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/** Generated initials avatar. No photos: most students are minors. */
export function Avatar({
  name,
  initials,
  size = 48,
  className,
}: {
  name: string;
  initials: string;
  size?: number;
  className?: string;
}) {
  const [from, to] = GRADIENTS[hash(name) % GRADIENTS.length];
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white", className)}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.36),
        letterSpacing: "-0.02em",
        background: `linear-gradient(135deg, ${from}, ${to})`,
      }}
    >
      {initials}
    </span>
  );
}

export function ResearcherBadge({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  return (
    <span
      className={cn(
        "chip whitespace-nowrap",
        tone === "dark" ? "bg-white/10 text-lilac" : "chip-accent",
        className,
      )}
      title="Completed a Buildemics research programme with a PhD mentor"
    >
      <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
      Buildemics Researcher
    </span>
  );
}

export function SampleTag({ className }: { className?: string }) {
  return (
    <span
      className={cn("rounded-full bg-chalk px-2 py-0.5 text-[11px] font-semibold tracking-wide text-muted uppercase", className)}
      title="Fictional profile created to demonstrate the directory"
    >
      Sample
    </span>
  );
}
