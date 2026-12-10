import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalDb = globalThis as typeof globalThis & { smartTaskPrisma?: PrismaClient };

export function getDb(): PrismaClient {
  if (!globalDb.smartTaskPrisma) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is required");

    const adapter = new PrismaPg({ connectionString, connectionTimeoutMillis: 3000 });
    globalDb.smartTaskPrisma = new PrismaClient({ adapter });
  }
  return globalDb.smartTaskPrisma;
}
