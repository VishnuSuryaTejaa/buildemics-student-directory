import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";

/** Current session (deduplicated per request). */
export const getSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});

export async function requireUser(next = "/dashboard") {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(next)}`);
  return session.user;
}

export async function requireAdmin() {
  // Read the role from the database, not the 5-minute session cookie cache,
  // so removing someone's admin rights takes effect immediately.
  const session = await auth.api.getSession({ headers: await headers(), query: { disableCookieCache: true } });
  if (!session) redirect("/login?next=/admin");
  if (session.user.role !== "ADMIN") redirect("/dashboard");
  return session.user;
}
