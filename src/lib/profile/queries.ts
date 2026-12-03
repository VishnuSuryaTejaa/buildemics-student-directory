import "server-only";

import { cache } from "react";
import { prisma } from "@/lib/db";
import { PUBLIC_WHERE, toPublicProfile } from "./public";

/** One public profile by slug, or null if it is not (or no longer) public. */
export const getPublicProfile = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{1,64}$/.test(slug)) return null;
  const row = await prisma.profile.findFirst({ where: { ...PUBLIC_WHERE, slug } });
  return row ? toPublicProfile(row) : null;
});

/** Every public profile, Buildemics Researchers first. */
export async function listPublicProfiles() {
  const rows = await prisma.profile.findMany({
    where: PUBLIC_WHERE,
    orderBy: [{ isResearcher: "desc" }, { publishedAt: "desc" }],
  });
  return rows.map(toPublicProfile);
}

export async function listPublicSlugs() {
  const rows = await prisma.profile.findMany({
    where: PUBLIC_WHERE,
    select: { slug: true, updatedAt: true, isResearcher: true },
    orderBy: { updatedAt: "desc" },
  });
  return rows.flatMap((r) => (r.slug ? [{ slug: r.slug, updatedAt: r.updatedAt, isResearcher: r.isResearcher }] : []));
}
