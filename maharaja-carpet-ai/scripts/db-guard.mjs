/**
 * Stops the AI copy from ever changing a database that is not its own (for example the live shop's).
 *
 * Its own database is either empty (brand new) or has the row written by the AI migration in "PlatformInstance".
 * A database that already holds shop tables but not that row belongs to someone else: nothing is done to it.
 * Only for a deliberate, one-time adoption of a restored backup set AI_ADOPT_DATABASE="yes".
 *
 *   node scripts/db-guard.mjs        (exits with 1 and says why when the database is not this copy's)
 */
import pg from "pg";
import { fileURLToPath } from "node:url";

export async function checkOwnDatabase(client) {
  const has = async (table) => (await client.query("select 1 from pg_tables where schemaname = 'public' and tablename = $1", [table])).rows.length > 0;
  if (await has("PlatformInstance")) {
    const row = (await client.query('select name from "PlatformInstance" where id = 1')).rows[0];
    if (row?.name === "maharaja-carpet-ai") return { ok: true, why: "This is the AI copy's own database." };
    return { ok: false, why: `This database belongs to "${row?.name ?? "unknown"}", not to maharaja-carpet-ai.` };
  }
  if (!(await has("SiteSetting"))) return { ok: true, why: "The database is empty: it will become the AI copy's own database." };
  if (process.env.AI_ADOPT_DATABASE === "yes") return { ok: true, why: "AI_ADOPT_DATABASE=yes: this existing shop database is adopted by the AI copy on purpose." };
  return {
    ok: false,
    why:
      "This database already holds a shop that is NOT the AI copy's (it could be the live website's database). Nothing was changed.\n" +
      "Give the AI copy its own, new Supabase project and put that DATABASE_URL in the copy's settings.",
  };
}

export async function guard(address = process.env.DATABASE_URL) {
  if (!address) return { ok: false, why: "DATABASE_URL is not set." };
  const u = new URL(address);
  for (const k of ["pgbouncer", "sslmode", "connection_limit"]) u.searchParams.delete(k);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  const client = new pg.Client({ connectionString: u.toString(), ssl: local ? undefined : { rejectUnauthorized: false }, connectionTimeoutMillis: 20_000 });
  client.on("error", () => {});
  await client.connect();
  try {
    return await checkOwnDatabase(client);
  } finally {
    await client.end().catch(() => {});
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await import("dotenv/config");
  const r = await guard().catch((e) => ({ ok: false, why: `The database could not be checked: ${e.message}` }));
  console[r.ok ? "log" : "error"](`${r.ok ? "Database check passed" : "STOPPED"}: ${r.why}`);
  process.exit(r.ok ? 0 : 1);
}
