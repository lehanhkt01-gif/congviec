import { PrismaClient } from "@prisma/client";
import { createDemoPrismaClient } from "./demo-store";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const useLocalDemo =
  process.env.NODE_ENV !== "production" && process.env.LOCAL_DEMO_AUTH === "true";

/**
 * Singleton PrismaClient instance to prevent connection exhaustion in Next.js dev/HMR.
 * In local dev preview (LOCAL_DEMO_AUTH=true, non-production), uses an in-memory demo store.
 */
export const prisma: PrismaClient =
  globalForPrisma.prisma ??
  (useLocalDemo
    ? (createDemoPrismaClient() as unknown as PrismaClient)
    : new PrismaClient({
        log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
      }));

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
