import "dotenv/config";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const connectionString =
  process.env.DATABASE_URL ||
  "postgresql://postgres:redwan@localhost:5432/school_management?schema=public";

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);

const SCHEMA_VERSION = "2026-12-28-backup-jobs-v6";

const globalForPrisma = globalThis as unknown as {
  prisma: InstanceType<typeof PrismaClient> | undefined;
  prismaSchemaVersion?: string;
};

const hasCurrentClient =
  globalForPrisma.prisma &&
  globalForPrisma.prismaSchemaVersion === SCHEMA_VERSION &&
  Boolean((globalForPrisma.prisma as unknown as Record<string, unknown>).backupJob);

export const prisma: InstanceType<typeof PrismaClient> = hasCurrentClient
  ? globalForPrisma.prisma!
  : new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaSchemaVersion = SCHEMA_VERSION;
}

export default prisma;
