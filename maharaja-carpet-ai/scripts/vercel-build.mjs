/**
 * What Vercel runs for every new version: first bring the tables up to date, then build the website.
 * If the tables can't be updated the build stops, and the version that is online now simply stays online.
 * Try-out versions ("previews") never change the tables of the live shop.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { firstSetup } from "./first-setup.mjs";

const missing = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_SECRET_KEY"].filter((k) => !process.env[k]?.trim());
if (missing.length) {
  console.error(`\nMissing in Vercel > Settings > Environment Variables: ${missing.join(", ")}. See VERCEL-GUIDE.md.\n`);
  process.exit(1);
}
const run = (...args) => {
  const r = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
// The AI copy never touches a database that is not its own (scripts/db-guard.mjs). Checked on every build.
run(path.join("scripts", "db-guard.mjs"));
if (process.env.VERCEL_ENV === "production") {
  run(path.join("node_modules", "prisma", "build", "index.js"), "migrate", "deploy");
  try {
    console.log(`First setup: ${await firstSetup()}`);
  } catch (e) {
    console.error(`\nFirst setup stopped: ${e.message}\n`);
    process.exit(1);
  }
}
run(path.join("node_modules", "next", "dist", "bin", "next"), "build");
