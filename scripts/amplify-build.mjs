/**
 * What AWS Amplify runs for every new version: check the settings, bring the tables up to date if asked, then build.
 * Tables are only changed when AMPLIFY_MIGRATE is "true" (set it for the live shop only, never for a try-out copy).
 * If the tables can't be updated the build stops, and the version that is online now simply stays online.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";

const missing = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_SECRET_KEY", "NEXT_PUBLIC_SITE_URL"].filter((k) => !process.env[k]?.trim());
if (missing.length) {
  console.error(`\nMissing in Amplify > Hosting > Environment variables: ${missing.join(", ")}. See AMPLIFY-GUIDE.md.\n`);
  process.exit(1);
}
const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
if (process.env.AMPLIFY_MIGRATE === "true") run(process.execPath, [path.join("node_modules", "prisma", "build", "index.js"), "migrate", "deploy"]);
// Amplify's own Next.js adapter runs "next build" and packs the result into .amplify.
run("npx", ["--yes", "@aws-amplifygen3/adapter-nextjs"]);
