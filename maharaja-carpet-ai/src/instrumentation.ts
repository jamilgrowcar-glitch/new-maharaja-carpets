/**
 * Runs once when the AI copy's server starts. It refuses to serve pages when DATABASE_URL points at a database that is
 * not this copy's own (for example the live website's), so the copy can never write orders, leads or messages there.
 * See scripts/db-guard.mjs for the same check before database changes.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { assertOwnDatabase } = await import("@/lib/ai/instance");
  await assertOwnDatabase();
}
