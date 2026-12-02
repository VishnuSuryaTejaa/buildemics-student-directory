import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Local development reads .env.local (pulled from Vercel); CI/Vercel provide real env vars.
config({ path: ".env.local", quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.mts",
  },
  datasource: {
    // Migrations need a direct (unpooled) connection on Neon.
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "",
  },
});
