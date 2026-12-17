import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Tells the Prisma tools where the database design (schema), migrations and seed script live.
 * Changing tables does not work through Supabase's transaction pooler (port 6543), so the same address is used on
 * port 5432 (the session pooler). Making the client ("prisma generate") needs no database at all.
 */
function forTables(address: string | undefined) {
  if (!address) return undefined;
  const u = new URL(address);
  if (u.port === "6543") u.port = "5432";
  u.searchParams.delete("pgbouncer");
  if (!["localhost", "127.0.0.1"].includes(u.hostname)) u.searchParams.set("sslmode", "require");
  return u.toString();
}

const url = forTables(process.env.DATABASE_URL);

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  ...(url ? { datasource: { url } } : {}),
});
