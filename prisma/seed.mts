/**
 * Seeds the admin account and ten fictional sample profiles (with embeddings).
 * Safe to re-run: sample users are recreated, the admin password is reset.
 *
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run db:seed
 */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

const { hashPassword } = await import("better-auth/crypto");
const { prisma } = await import("../src/lib/db.ts");
const { reindexProfile, draftToData } = await import("../src/lib/profile/service.ts");
const { privacySchema } = await import("../src/lib/profile/schema.ts");
const { SAMPLE_PROFILES } = await import("./sample-profiles.ts");

const SAMPLE_DOMAIN = "sample.buildemics-directory.test";

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.log("ADMIN_EMAIL / ADMIN_PASSWORD not set: skipping admin account");
    return;
  }
  const user = await prisma.user.upsert({
    where: { email },
    update: { role: "ADMIN" },
    create: { id: crypto.randomUUID(), email, name: "Buildemics Admin", emailVerified: true, role: "ADMIN" },
  });
  const hash = await hashPassword(password);
  const account = await prisma.account.findFirst({ where: { userId: user.id, providerId: "credential" } });
  if (account) {
    await prisma.account.update({ where: { id: account.id }, data: { password: hash } });
  } else {
    await prisma.account.create({
      data: { id: crypto.randomUUID(), userId: user.id, accountId: user.id, providerId: "credential", password: hash },
    });
  }
  console.log(`admin ready: ${email}`);
}

async function seedSamples() {
  const removed = await prisma.user.deleteMany({ where: { email: { endsWith: `@${SAMPLE_DOMAIN}` } } });
  if (removed.count) console.log(`removed ${removed.count} old sample users`);

  for (const sample of SAMPLE_PROFILES) {
    const { slug, isResearcher, programme, privacy, isAdult, daysAgo, ...draft } = sample;
    const publishedAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    const user = await prisma.user.create({
      data: { id: crypto.randomUUID(), email: `${slug}@${SAMPLE_DOMAIN}`, name: draft.displayName, emailVerified: true },
    });
    const profile = await prisma.profile.create({
      data: {
        ...(draftToData(draft) as object),
        user: { connect: { id: user.id } },
        slug,
        status: "PUBLISHED",
        consentPublic: true,
        consentAt: publishedAt,
        isAdult: isAdult ?? false,
        guardianConsent: !isAdult,
        privacy: privacySchema.parse(privacy ?? {}),
        isResearcher: Boolean(isResearcher),
        programme: programme ?? undefined,
        isSample: true,
        publishedAt,
        consentEvents: {
          create: [
            { type: "consent_on", detail: "“Show my profile in the Buildemics public directory” switched on", createdAt: publishedAt },
            { type: "published", detail: `Published at /students/${slug}`, createdAt: publishedAt },
          ],
        },
      },
    });
    await reindexProfile(profile);
    const embedded = await prisma.$queryRaw<{ ok: boolean }[]>`SELECT embedding IS NOT NULL AS ok FROM "Profile" WHERE id = ${profile.id}`;
    console.log(`  ${slug}${isResearcher ? " (researcher)" : ""}: embedding ${embedded[0]?.ok ? "ok" : "MISSING"}`);
  }
}

await seedAdmin();
await seedSamples();
await prisma.$disconnect();
console.log("seed complete");
