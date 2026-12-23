import "server-only";
import { db } from "@/lib/db";

/**
 * One row per piece of work (AutomationJob, by dedupeKey), so the same work is never done twice at once or twice in
 * total. A job that failed, or that was left "running" because the server was stopped part-way, can be claimed again,
 * up to MAX_ATTEMPTS times in all.
 */

const MAX_ATTEMPTS = 3;
/** A "running" job older than this is treated as abandoned (no function on Vercel runs longer than 5 minutes). */
const ABANDONED_MS = 10 * 60_000;

/** True when this caller now owns the job and should do the work. */
export async function claimJob(kind: string, dedupeKey: string, now = new Date()) {
  try {
    await db.automationJob.create({ data: { kind, dedupeKey, runAt: now, status: "running", startedAt: now, attempts: 1 } });
    return true;
  } catch {
    // Already there: take it over only if it failed or was abandoned, and attempts are left.
    const taken = await db.automationJob.updateMany({
      where: { dedupeKey, attempts: { lt: MAX_ATTEMPTS }, OR: [{ status: "failed" }, { status: "running", startedAt: { lt: new Date(now.getTime() - ABANDONED_MS) } }] },
      data: { status: "running", startedAt: now, doneAt: null, attempts: { increment: 1 } },
    });
    return taken.count === 1;
  }
}

export async function finishJob(dedupeKey: string, outcome: { ok: true; result: string } | { ok: false; error: string }) {
  await db.automationJob.update({
    where: { dedupeKey },
    data: outcome.ok ? { status: "done", result: outcome.result.slice(0, 500), lastError: "", doneAt: new Date() } : { status: "failed", lastError: outcome.error.slice(0, 500), doneAt: new Date() },
  });
}

/** Claims, runs and records a job. Returns false when the job was not this caller's to do. */
export async function runOnce(kind: string, dedupeKey: string, work: () => Promise<string>) {
  if (!(await claimJob(kind, dedupeKey))) return false;
  try {
    await finishJob(dedupeKey, { ok: true, result: await work() });
  } catch (e) {
    await finishJob(dedupeKey, { ok: false, error: (e as Error).message });
  }
  return true;
}
