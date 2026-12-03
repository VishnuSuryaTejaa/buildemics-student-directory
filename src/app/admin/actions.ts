"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { isPubliclyVisible } from "@/lib/profile/public";
import { programmeSchema } from "@/lib/profile/schema";
import { afterPublicChange, logConsentEvent } from "@/lib/profile/service";
import { requireAdmin } from "@/lib/session";

const text = (form: FormData, key: string) => {
  const value = String(form.get(key) ?? "").trim();
  return value || null;
};

/** Admin flag: the Buildemics Researcher badge (plus programme details shown on the profile). */
export async function setResearcher(form: FormData) {
  await requireAdmin();
  const id = String(form.get("profileId") ?? "");
  const before = await prisma.profile.findUnique({ where: { id } });
  if (!before) return;

  const on = form.get("isResearcher") === "on";
  const programme = programmeSchema.safeParse({
    name: text(form, "name") ?? "Buildemics Research Programme",
    cohort: text(form, "cohort"),
    researchTitle: text(form, "researchTitle"),
    mentorField: text(form, "mentorField"),
    completedOn: text(form, "completedOn"),
  });

  const updated = await prisma.profile.update({
    where: { id },
    data: {
      isResearcher: on,
      programme: on && programme.success ? (programme.data as Prisma.InputJsonValue) : Prisma.DbNull,
    },
  });
  if (on !== before.isResearcher) {
    await logConsentEvent(id, on ? "badge_added" : "badge_removed", `Buildemics Researcher badge ${on ? "added" : "removed"} by a Buildemics admin`);
  }
  if (isPubliclyVisible(before) || isPubliclyVisible(updated)) afterPublicChange(updated, before.slug);
  revalidatePath("/admin");
}

/** Moderation: hide a profile from every public surface without deleting it. */
export async function setHidden(form: FormData) {
  await requireAdmin();
  const id = String(form.get("profileId") ?? "");
  const hidden = form.get("hidden") === "1";
  const before = await prisma.profile.findUnique({ where: { id } });
  if (!before || before.hiddenByAdmin === hidden) return;

  const updated = await prisma.profile.update({ where: { id }, data: { hiddenByAdmin: hidden } });
  await logConsentEvent(id, hidden ? "hidden_by_admin" : "unhidden_by_admin", hidden ? "Hidden by a Buildemics moderator" : "Restored by a Buildemics moderator");
  afterPublicChange(updated, before.slug);
  revalidatePath("/admin");
}
