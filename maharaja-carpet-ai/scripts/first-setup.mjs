/**
 * The very first time the AI copy goes online: fills its new, empty database, so nobody has to type commands.
 * vercel-build runs it after the tables are made. It does nothing once a staff account exists.
 *
 * Needs ADMIN_EMAIL and ADMIN_PASSWORD (12 or more characters). That password is only for the first sign-in: the site
 * asks for a new one straight away, so remove ADMIN_PASSWORD from Vercel afterwards.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import pg from "pg";

const say = (t) => console.log(`First setup: ${t}`);

/** Makes the private file store. Stops when it is open to strangers. */
async function privateStore() {
  const base = `${process.env.SUPABASE_URL.trim().replace(/\/+$/, "")}/storage/v1`;
  const key = process.env.SUPABASE_SECRET_KEY.trim();
  const name = process.env.SUPABASE_BUCKET?.trim() || "shop-files";
  const headers = { apikey: key, ...(key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` }), "Content-Type": "application/json" };
  const look = () => fetch(`${base}/bucket/${name}`, { headers, signal: AbortSignal.timeout(20_000) });
  let r = await look();
  if (!r.ok) {
    const made = await fetch(`${base}/bucket`, { method: "POST", headers, body: JSON.stringify({ id: name, name, public: false }), signal: AbortSignal.timeout(20_000) });
    if (!made.ok) throw new Error(`the private file store could not be made (${made.status}). Check SUPABASE_URL and SUPABASE_SECRET_KEY.`);
    r = await look();
  }
  if (!r.ok || (await r.json()).public !== false) throw new Error(`the file store "${name}" is not private. In Supabase > Storage, switch "Public bucket" off.`);
}

export async function firstSetup() {
  const u = new URL(process.env.DATABASE_URL);
  for (const k of ["pgbouncer", "sslmode", "connection_limit"]) u.searchParams.delete(k);
  const ca = process.env.DATABASE_CA_CERT?.replaceAll("\\n", "\n").trim();
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  const c = new pg.Client({ connectionString: u.toString(), ssl: local ? undefined : ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false }, connectionTimeoutMillis: 20_000 });
  c.on("error", () => {});
  await c.connect();
  try {
    if ((await c.query(`select 1 from "User" where "kind" = 'staff' limit 1`)).rows.length) return "already done";
    const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email) || (process.env.ADMIN_PASSWORD ?? "").length < 12) throw new Error("set ADMIN_EMAIL and ADMIN_PASSWORD (12 or more characters) in Vercel > Settings > Environment Variables, then deploy again.");
    const open = (await c.query("select count(*)::int n from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity and relname <> '_prisma_migrations'")).rows[0].n;
    if (open) throw new Error(`${open} table(s) have no Row Level Security. Nothing was filled in.`);
    say("making the private file store");
    await privateStore();
    const run = (file) => spawnSync(process.execPath, [path.join("node_modules", "tsx", "dist", "cli.mjs"), path.join("prisma", file)], { stdio: "inherit" }).status === 0;
    say("filling in categories, services, texts and roles");
    if (!run("seed.ts")) throw new Error("the starting data could not be filled in (see above).");
    const made = await c.query(`update "User" set "mustChangePassword" = true where "email" = $1 and "kind" = 'staff'`, [email]);
    if (made.rowCount !== 1) throw new Error("the admin account was not made.");
    // Google stays out until you allow it in Admin > SEO.
    await c.query('update "SiteSetting" set "allowIndexing" = false');
    say("adding the demo products (marked as demo)");
    if (!run("seed-demo.ts") || !run("demo-photos.ts")) say("NOTE: not every demo product could be added. The site works without them.");
    return "done";
  } finally {
    await c.end().catch(() => {});
  }
}
