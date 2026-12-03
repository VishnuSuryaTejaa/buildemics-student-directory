"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { purgeExpiredDemoAccounts } from "@/lib/profile/service";

/** One-click demo: a throwaway student account so reviewers can try the full flow without signing up. */
export async function startDemo() {
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const result = await auth.api.signUpEmail({
    body: {
      name: "Demo Student",
      email: `demo-${id}@demo.buildemics-directory.test`,
      password: `${crypto.randomUUID()}${crypto.randomUUID()}`,
    },
    headers: await headers(),
  });
  await prisma.user.update({ where: { id: result.user.id }, data: { isDemo: true } });
  // Demo profiles are labelled "Sample" wherever they appear, like the seeded examples.
  await prisma.profile.create({ data: { userId: result.user.id, displayName: "", isSample: true } });
  await purgeExpiredDemoAccounts();
  redirect("/dashboard?welcome=demo");
}
