import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { safeNext } from "@/lib/utils";
import { startDemo } from "./actions";
import { AuthForm, DemoButton } from "./auth-form";

export const metadata: Metadata = {
  title: "Log in or add your profile",
  robots: { index: false, follow: false },
};

const STEPS = [
  ["Switch on consent", "Nothing is public until you say so, and you can switch it off at any time."],
  ["Upload your resume", "Or link your projects, or just describe what you did. Messy is fine."],
  ["Review the AI draft", "AI turns it into a clean profile. You check and edit every field."],
  ["Choose what’s public", "Hide your school, grade or surname. Email stays hidden by default."],
  ["Publish", "Get your own page that people, search engines and AI assistants can find."],
];

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = safeNext(Array.isArray(sp.next) ? sp.next[0] : sp.next);
  if (await getSession()) redirect(next);

  return (
    <div className="dawn border-b border-line">
      <div className="shell grid items-start gap-12 py-14 sm:py-20 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div>
          <p className="eyebrow">For Buildemics students</p>
          <h1 className="h1 mt-3 max-w-xl">Put your research where people can find it.</h1>
          <ol className="mt-10 space-y-5">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-sm font-semibold text-spark shadow-[0_0_0_1px_var(--color-hairline)]">
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="text-[15px] text-body">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="card p-6 sm:p-8">
          <AuthForm initialMode={sp.mode === "signup" ? "signup" : "login"} next={next} />
          <div className="my-6 flex items-center gap-3 text-sm text-muted">
            <span className="h-px flex-1 bg-hairline" />
            or
            <span className="h-px flex-1 bg-hairline" />
          </div>
          <form action={startDemo}>
            <DemoButton />
          </form>
          <p className="hint mt-3 text-center">
            Creates a throwaway student account, so you can try the whole flow: upload, AI draft, edit and publish.
          </p>
        </div>
      </div>
    </div>
  );
}
