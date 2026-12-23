import { after } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { inboundMessages, readCapped, signatureValid } from "@/lib/ai/whatsapp-cloud";
import { answer, receiveMessage } from "@/lib/ai/inbox";

/**
 * WhatsApp Business Cloud API webhook. In Meta's app dashboard > WhatsApp > Configuration:
 *   Callback URL:  https://YOUR-AI-SITE/api/webhooks/whatsapp
 *   Verify token:  the value of WHATSAPP_VERIFY_TOKEN
 *   Subscribe to:  messages
 * Every call must be signed with the app secret (WHATSAPP_APP_SECRET); unsigned calls are refused.
 * Messages are stored before Meta gets its answer; the assistant replies just afterwards (and the automation run,
 * every 15 minutes, picks up any chat that was missed).
 */

export const maxDuration = 300;
/** Customers often send two or three short messages in a row: wait a moment, so one answer covers them all. */
const GATHER_MS = process.env.NODE_ENV === "test" ? 0 : 3000;
/** Stop starting new answers after this long; the automation run answers the rest. */
const TIME_BUDGET_MS = 200_000;

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Meta's one-time check when the webhook is saved. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const token = process.env.WHATSAPP_VERIFY_TOKEN?.trim();
  if (!token) return new Response("Not set up", { status: 503 });
  if (u.searchParams.get("hub.mode") === "subscribe" && same(u.searchParams.get("hub.verify_token") ?? "", token)) {
    return new Response(u.searchParams.get("hub.challenge") ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(req: Request) {
  if (!process.env.WHATSAPP_APP_SECRET?.trim()) return new Response("Not set up", { status: 503 });
  // Meta's notifications are a few KB. Anything over 512 KB is refused without being read further.
  const raw = await readCapped(req, 512_000);
  if (raw === null) return new Response("Too large", { status: 413 });
  if (!signatureValid(raw, req.headers.get("x-hub-signature-256"))) return new Response("Invalid signature", { status: 401 });
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  const toAnswer = new Set<number>();
  for (const m of inboundMessages(payload)) {
    const r = await receiveMessage({ channel: "whatsapp", from: m.from, name: m.name, text: m.text, externalId: m.id, at: m.timestamp });
    if (!r.duplicate && r.outcome === "to_answer") toAnswer.add(r.conversationId);
  }
  if (toAnswer.size) {
    after(async () => {
      await new Promise((r) => setTimeout(r, GATHER_MS));
      const started = Date.now();
      for (const id of toAnswer) {
        if (Date.now() - started > TIME_BUDGET_MS) break;
        await answer(id).catch((e) => console.error("WhatsApp answer failed:", e));
      }
    });
  }
  // Status updates (delivered, read) are acknowledged and not stored.
  return new Response("OK", { status: 200 });
}
