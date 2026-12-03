"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

type Mode = "login" | "signup";

function friendlyError(error: { message?: string; code?: string }) {
  switch (error.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "That email and password don’t match.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "There’s already an account with this email. Log in instead.";
    case "PASSWORD_TOO_SHORT":
      return "Use at least 8 characters for your password.";
    case "INVALID_EMAIL":
      return "That email address doesn’t look right.";
    default:
      return error.message || "Something went wrong. Please try again.";
  }
}

export function AuthForm({ initialMode, next }: { initialMode: Mode; next: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    const { error: authError } =
      mode === "signup"
        ? await authClient.signUp.email({ email, password, name: name || email.split("@")[0] })
        : await authClient.signIn.email({ email, password });
    if (authError) {
      setError(friendlyError(authError));
      setPending(false);
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <div>
      <div role="tablist" aria-label="Log in or create an account" className="grid grid-cols-2 rounded-full bg-chalk p-1">
        {(["login", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            className={cn(
              "rounded-full py-2.5 text-[15px] font-semibold transition",
              mode === m ? "bg-white text-ink shadow-[0_0_0_1px_var(--color-hairline)]" : "text-muted hover:text-ink",
            )}
            onClick={() => {
              setMode(m);
              setError(null);
            }}
          >
            {m === "login" ? "Log in" : "Create account"}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        {mode === "signup" && (
          <div>
            <label htmlFor="name" className="label">
              Your name
            </label>
            <input id="name" name="name" className="field" autoComplete="name" maxLength={80} required />
          </div>
        )}
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input id="email" name="email" type="email" className="field" autoComplete="email" required />
        </div>
        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            className="field"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            minLength={8}
            required
          />
          {mode === "signup" && <p className="hint mt-1.5">At least 8 characters.</p>}
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-[#fff1f0] px-4 py-3 text-sm text-[#b42318]">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-primary w-full" disabled={pending}>
          {pending && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {mode === "login" ? "Log in" : "Create account"}
        </button>
      </form>
    </div>
  );
}

export function DemoButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-secondary w-full" disabled={pending}>
      {pending && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {pending ? "Setting up your demo…" : "Try the demo, no signup"}
    </button>
  );
}
