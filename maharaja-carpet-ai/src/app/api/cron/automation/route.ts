import { timingSafeEqual } from "node:crypto";
import { runAutomation } from "@/lib/ai/automation";

/**
 * Runs the automation engine once. A Vercel Schedule (vercel.json, every 15 minutes) calls it with
 * "Authorization: Bearer <CRON_SECRET>".
 * Without CRON_SECRET set, nobody can call it.
 */
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return new Response("CRON_SECRET is not set", { status: 503 });
  const given = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  if (given.length !== want.length || !timingSafeEqual(Buffer.from(given), Buffer.from(want))) return new Response("Unauthorized", { status: 401 });
  const summary = await runAutomation();
  return Response.json({ ok: true, summary });
}
