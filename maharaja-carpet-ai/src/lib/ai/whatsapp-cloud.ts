import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Official WhatsApp Business Cloud API (Meta). Needs, in the copy's environment settings:
 *   WHATSAPP_TOKEN            permanent access token of a system user (secret)
 *   WHATSAPP_PHONE_NUMBER_ID  the id of the business phone number in Meta's WhatsApp Manager
 *   WHATSAPP_APP_SECRET       the Meta app's secret, to check that webhook calls really come from Meta (secret)
 *   WHATSAPP_VERIFY_TOKEN     any long random word, typed again in Meta's webhook settings
 *   WHATSAPP_API_VERSION      optional, e.g. v23.0
 * Without them nothing is sent and every send reports "not set up"; nothing pretends to have worked.
 */

const version = () => process.env.WHATSAPP_API_VERSION?.trim() || "v23.0";
export const whatsappReady = () => Boolean(process.env.WHATSAPP_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim());

export type SendResult = { sent: true; id: string } | { sent: false; error: string };

async function post(body: Record<string, unknown>): Promise<SendResult> {
  if (!whatsappReady()) return { sent: false, error: "WhatsApp is not set up (WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID)." };
  try {
    const res = await fetch(`https://graph.facebook.com/${version()}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", ...body }),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string; code?: number } };
    if (!res.ok || !json.messages?.[0]?.id) return { sent: false, error: `WhatsApp refused the message: ${json.error?.message ?? `HTTP ${res.status}`}`.slice(0, 300) };
    return { sent: true, id: json.messages[0].id };
  } catch (e) {
    return { sent: false, error: `WhatsApp could not be reached: ${(e as Error).message}`.slice(0, 300) };
  }
}

/** Free text. Meta only delivers it within 24 hours of the customer's last message. */
export const sendText = (to: string, text: string) => post({ to, type: "text", text: { preview_url: false, body: text.slice(0, 4096) } });

/** An approved message template (needed outside the 24-hour window: reminders, follow-ups). */
export const sendTemplate = (to: string, name: string, language: string, params: string[] = []) =>
  post({
    to,
    type: "template",
    template: { name, language: { code: language }, ...(params.length ? { components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }] } : {}) },
  });

/** True when the webhook call is signed with our app secret (header X-Hub-Signature-256). */
export function signatureValid(rawBody: string, header: string | null, secret = process.env.WHATSAPP_APP_SECRET ?? "") {
  if (!secret || !header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(rawBody, "utf8").digest("hex"));
  const given = Buffer.from(header.slice(7));
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export type Inbound = { from: string; name: string; id: string; text: string; timestamp: Date };

type Payload = {
  entry?: {
    changes?: {
      value?: {
        contacts?: { wa_id?: string; profile?: { name?: string } }[];
        messages?: { from?: string; id?: string; timestamp?: string; type?: string; text?: { body?: string }; button?: { text?: string }; interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } } }[];
      };
    }[];
  }[];
};

/** The customer messages in a webhook call. Photos, voice notes and the like become a short note for staff. */
export function inboundMessages(payload: unknown): Inbound[] {
  const out: Inbound[] = [];
  for (const entry of (payload as Payload)?.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const v = change.value ?? {};
      for (const m of v.messages ?? []) {
        if (!m.from || !m.id) continue;
        const name = v.contacts?.find((c) => c.wa_id === m.from)?.profile?.name ?? "";
        const text =
          m.type === "text" ? (m.text?.body ?? "")
          : m.type === "button" ? (m.button?.text ?? "")
          : m.type === "interactive" ? (m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? "")
          : `[The customer sent a ${m.type ?? "message"} that the assistant can't read. Please look in WhatsApp.]`;
        out.push({ from: m.from.replace(/\D/g, ""), name: name.slice(0, 120), id: m.id, text: text.slice(0, 4000), timestamp: new Date(Number(m.timestamp ?? 0) * 1000 || Date.now()) });
      }
    }
  }
  return out;
}

/**
 * Reads a request body, but stops at `max` bytes whatever the request claims about its size.
 * Returns null when the body is larger, so nothing big is ever held in memory before the signature is checked.
 */
export async function readCapped(req: Request, max: number): Promise<string | null> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    parts.push(value);
  }
  return Buffer.concat(parts).toString("utf8");
}
