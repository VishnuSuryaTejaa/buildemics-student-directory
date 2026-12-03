import { cn } from "@/lib/utils";

export function Step({
  n,
  id,
  title,
  description,
  children,
  aside,
}: {
  n: number;
  id: string;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="card scroll-mt-36 p-5 sm:p-8">
      <div className="flex items-start gap-4">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lavender text-sm font-semibold text-spark">
          {n}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 id={`${id}-title`} className="h3">
              {title}
            </h2>
            {aside}
          </div>
          {description && <p className="mt-1 text-[15px] leading-relaxed text-body">{description}</p>}
        </div>
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-50",
        checked ? "bg-spark" : "bg-[#cfd0d9]",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "inline-block h-5 w-5 rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-6" : "translate-x-1",
        )}
      />
    </button>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "success"; children: React.ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-xl px-4 py-3 text-sm leading-relaxed",
        tone === "error" && "bg-[#fff1f0] text-[#b42318]",
        tone === "success" && "bg-[#ecfdf3] text-[#067647]",
        tone === "info" && "bg-lavender text-deep",
      )}
    >
      {children}
    </p>
  );
}
