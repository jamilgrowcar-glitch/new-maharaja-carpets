import "server-only";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

/**
 * The single database connection used by the whole app.
 *
 * - DATABASE_URL starting with "file:"  -> SQLite (tested; used on the live site too)
 * - DATABASE_URL starting with "mysql:" -> MySQL. Not ready: the schema and migrations are
 *   for SQLite, so this needs new migrations and a full test first.
 */
function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env and check the database line.",
    );
  }
  const adapter = url.startsWith("mysql")
    ? new PrismaMariaDb(url)
    : new PrismaBetterSqlite3({ url });
  return new PrismaClient({ adapter });
}

// Re-use one client during development so hot reloads don't open new connections.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
