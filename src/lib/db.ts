import { neonConfig } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import ws from "ws";
import { PrismaClient } from "@/generated/prisma/client";

// Use the `ws` package for Neon's WebSocket connections. Node's built-in
// WebSocket fails its handshake inside `next build` workers.
neonConfig.webSocketConstructor = ws;

// One Prisma client per server instance. Neon's serverless driver suits
// Vercel Functions (short-lived, highly concurrent) better than raw TCP pools.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Run `vercel env pull` to fetch it.");
  }
  return new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
