"use client";

import { Check, Copy, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function ShareButton({ url, title, text }: { url: string; title: string; text: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [open]);

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
      } catch {
        /* user closed the share sheet */
      }
      return;
    }
    setOpen((o) => !o);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setOpen(true);
    }
  }

  const encoded = encodeURIComponent(url);
  const message = encodeURIComponent(`${text} ${url}`);
  const targets = [
    { label: "WhatsApp", href: `https://wa.me/?text=${message}` },
    { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encoded}` },
    { label: "X", href: `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encoded}` },
    { label: "Email", href: `mailto:?subject=${encodeURIComponent(title)}&body=${message}` },
  ];

  return (
    <div ref={ref} className="relative flex flex-wrap gap-2">
      <button type="button" className="btn btn-primary" onClick={share} aria-expanded={open}>
        <Share2 className="h-4 w-4" aria-hidden="true" />
        Share profile
      </button>
      <button type="button" className="btn btn-secondary" onClick={copy}>
        {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
        {copied ? "Link copied" : "Copy link"}
      </button>
      {open && (
        <div className="card absolute top-full left-0 z-30 mt-2 w-56 p-2 shadow-[0_0_0_1px_var(--color-hairline),0_20px_40px_-20px_rgb(0_0_0/0.3)]">
          {targets.map((t) => (
            <a
              key={t.label}
              href={t.href}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-xl px-3 py-2 text-[15px] hover:bg-chalk"
            >
              Share on {t.label}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
