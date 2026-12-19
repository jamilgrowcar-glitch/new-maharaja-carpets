import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { db } from "@/lib/db";
import type { StaffUser } from "@/lib/auth";
import { runAgent } from "@/lib/ai/engine";
import { automationSettings } from "@/lib/ai/settings";
import { createApproval } from "@/lib/ai/approvals";
import { findOrCreateLead } from "@/lib/ai/leads";
import { notify } from "@/lib/ai/notify";
import { insideWindow, languageOf, ungroundedAmounts, wantsHuman, type Lang } from "@/lib/ai/grounding";
import { sendText } from "@/lib/ai/whatsapp-cloud";
import { createBooking, setBookingStatus } from "@/lib/bookings";

/**
 * Customer chats. One flow for WhatsApp and for the test chat in admin (channel "test", which never leaves the site).
 *
 * When a customer writes:
 *  1. The message is stored once (WhatsApp may deliver the same message twice) and linked to a lead.
 *  2. Words such as "complaint", "refund" or "talk to a person" hand the chat to staff at once.
 *  3. Otherwise, if the assistant is on, the customer support agent answers from the shop's data.
 *  4. Its answer is sent straight away only when automatic replies are switched on, every rupee amount in it came
 *     from the shop data, and it did not create anything needing approval. Every other answer waits in the approval
 *     queue as a "Message to a customer"; nothing is sent until someone approves it.
 */

const HISTORY = 20;

export type Incoming = { channel: "whatsapp" | "test"; from: string; name?: string; text: string; externalId?: string; at?: Date };

export async function receiveMessage(m: Incoming) {
  const settings = await automationSettings();
  const at = m.at ?? new Date();
  const language: Lang = settings.multilingual ? languageOf(m.text) : "en";

  let conv = await db.conversation.upsert({
    where: { channel_externalId: { channel: m.channel, externalId: m.from } },
    create: { channel: m.channel, externalId: m.from, customerName: m.name ?? "", language, lastInboundAt: at, lastMessageAt: at, unread: 1 },
    update: { lastInboundAt: at, lastMessageAt: at, unread: { increment: 1 }, ...(m.name ? { customerName: m.name } : {}), ...(language !== "en" ? { language } : {}) },
  });

  if (m.externalId && (await db.message.findUnique({ where: { externalId: m.externalId } }))) return { duplicate: true as const, conversationId: conv.id };
  const msg = await db.message.create({ data: { conversationId: conv.id, direction: "in", body: m.text, status: "received", externalId: m.externalId ?? null } });

  if (!conv.leadId && settings.autoCreateLeads) {
    const { lead } = await findOrCreateLead({ name: conv.customerName || m.from, phone: m.channel === "whatsapp" ? m.from : "", source: m.channel === "test" ? "test" : "whatsapp", language: conv.language });
    conv = await db.conversation.update({ where: { id: conv.id }, data: { leadId: lead.id } });
  } else if (conv.leadId) {
    await db.lead.update({ where: { id: conv.leadId }, data: { lastContactAt: at } });
  }

  const trigger = wantsHuman(m.text, settings.handoverKeywords);
  if (trigger && conv.mode === "ai") {
    conv = await handOver(conv.id, `The customer wrote “${trigger}”.`);
    return { duplicate: false as const, conversationId: conv.id, messageId: msg.id, outcome: "handed_over" as const };
  }
  if (conv.mode !== "ai") {
    await notify("inbox.view", { kind: "message", title: `New message from ${conv.customerName || conv.externalId}`, body: m.text.slice(0, 200), href: `/admin/ai/inbox/${conv.id}` });
    return { duplicate: false as const, conversationId: conv.id, messageId: msg.id, outcome: "waiting_for_staff" as const };
  }
  // The answer is made separately (answer below), so a webhook can reply to WhatsApp at once and answer afterwards.
  return { duplicate: false as const, conversationId: conv.id, messageId: msg.id, outcome: "to_answer" as const };
}

/** Stores the message and answers it straight away (the test chat in admin). */
export async function receiveAndAnswer(m: Incoming) {
  const r = await receiveMessage(m);
  if (r.duplicate || r.outcome !== "to_answer") return r;
  return { ...r, outcome: await answer(r.conversationId) };
}

/** Chats where the assistant should have answered but didn't (the server stopped mid-way): picked up by automation. */
export async function unansweredChats(olderThanMs = 5 * 60_000) {
  const convs = await db.conversation.findMany({ where: { mode: "ai", lastInboundAt: { lt: new Date(Date.now() - olderThanMs), gt: new Date(Date.now() - 20 * 3600_000) } }, select: { id: true }, take: 50 });
  const out: number[] = [];
  for (const c of convs) {
    const last = await db.message.findFirst({ where: { conversationId: c.id }, orderBy: { id: "desc" } });
    if (last?.direction === "in") out.push(c.id);
  }
  return out;
}

/** Lets the customer support agent answer the latest customer messages in a chat. */
export async function answer(conversationId: number) {
  const settings = await automationSettings();
  const conv = await db.conversation.findUniqueOrThrow({ where: { id: conversationId } });
  const recent = (await db.message.findMany({ where: { conversationId, direction: { in: ["in", "out"] }, status: { in: ["received", "sent"] } }, orderBy: { id: "desc" }, take: HISTORY })).reverse();
  // Claude needs turns that alternate and start with the customer; consecutive messages from one side are joined.
  const turns: Anthropic.Beta.BetaMessageParam[] = [];
  for (const x of recent) {
    const role = x.direction === "in" ? "user" : "assistant";
    const last = turns.at(-1);
    if (last && last.role === role) last.content = `${last.content as string}\n${x.body}`;
    else if (turns.length || role === "user") turns.push({ role, content: x.body });
  }
  if (turns.at(-1)?.role !== "user") return "nothing_to_answer" as const;

  const run = await runAgent({ agent: "customer_support", messages: turns, trigger: conv.channel === "test" ? "test" : "whatsapp", staff: null, language: conv.language as Lang, conversationId, leadId: conv.leadId ?? undefined, relatedType: "Conversation", relatedId: String(conversationId) });

  if (run.status !== "ok") {
    await notify("inbox.view", { kind: "message", title: `Customer waiting: ${conv.customerName || conv.externalId}`, body: run.status === "disabled" ? "The assistant is off. Please reply yourself." : `The assistant could not answer: ${run.error}`, href: `/admin/ai/inbox/${conversationId}` });
    return run.status === "disabled" ? ("assistant_off" as const) : ("assistant_failed" as const);
  }
  if (run.ctx.handover) {
    await handOver(conversationId, run.ctx.handover);
    // The polite "a team member will reply" text is still checked like any other reply below.
  }

  const unbacked = ungroundedAmounts(run.text, run.ctx.evidence);
  const reasons = [
    !settings.whatsappAutoReply && conv.channel === "whatsapp" ? "Automatic replies are switched off." : "",
    unbacked.length ? `It mentions an amount not found in the shop data (${unbacked.map((p) => `₹${p / 100}`).join(", ")}).` : "",
    run.ctx.approvals.length ? "It goes with a request that needs approval." : "",
  ].filter(Boolean);

  const draft = await db.message.create({ data: { conversationId, direction: "out", body: run.text, status: reasons.length ? "awaiting_approval" : "draft", aiGenerated: true } });
  if (reasons.length) {
    await createApproval({ kind: "customer_message", title: `Reply to ${conv.customerName || conv.externalId}`, summary: `${run.text}\n\nWhy it waits: ${reasons.join(" ")}`, payload: { messageId: draft.id, conversationId }, requestedBy: "agent:customer_support", relatedType: "Conversation", relatedId: String(conversationId), expiresInHours: 23 });
    return "awaiting_approval" as const;
  }
  const sent = await deliver(draft.id);
  return sent.sent ? ("sent" as const) : ("send_failed" as const);
}

export async function handOver(conversationId: number, reason: string) {
  const conv = await db.conversation.update({ where: { id: conversationId }, data: { mode: "human", handoverReason: reason.slice(0, 300) } });
  await notify("inbox.reply", { kind: "message", title: `Chat handed to staff: ${conv.customerName || conv.externalId}`, body: reason, href: `/admin/ai/inbox/${conv.id}` });
  return conv;
}

/** Sends a stored outgoing message on its channel and records the result. */
export async function deliver(messageId: number): Promise<{ sent: boolean; error?: string }> {
  const msg = await db.message.findUniqueOrThrow({ where: { id: messageId }, include: { conversation: true } });
  if (msg.status === "sent") return { sent: true };
  const c = msg.conversation;
  let r: { sent: true; id?: string } | { sent: false; error: string };
  if (c.channel === "test") r = { sent: true };
  else if (!insideWindow(c.lastInboundAt)) r = { sent: false, error: "More than 24 hours since the customer's last message: WhatsApp only accepts an approved template now." };
  else r = await sendText(c.externalId, msg.body);
  await db.message.update({ where: { id: messageId }, data: r.sent ? { status: "sent", externalId: "id" in r && r.id ? r.id : undefined, error: "" } : { status: "failed", error: r.error } });
  if (r.sent) await db.conversation.update({ where: { id: c.id }, data: { lastMessageAt: new Date() } });
  return r.sent ? { sent: true } : { sent: false, error: r.error };
}

/** A staff member writes to the customer. */
export async function staffReply(conversationId: number, text: string, staff: StaffUser) {
  const body = text.trim().slice(0, 4000);
  if (!body) throw new Error("Write a message first.");
  const m = await db.message.create({ data: { conversationId, direction: "out", body, status: "draft", sentById: staff.id } });
  await db.conversation.update({ where: { id: conversationId }, data: { unread: 0 } });
  return deliver(m.id);
}

export async function setMode(conversationId: number, mode: "ai" | "human" | "closed") {
  return db.conversation.update({ where: { id: conversationId }, data: { mode, ...(mode === "ai" ? { handoverReason: "" } : {}) } });
}

// ── What approval does (called from approvals.ts) ─────────────

export async function executeApprovedMessage(p: Record<string, unknown>) {
  const r = await deliver(Number(p.messageId));
  return r.sent ? { status: "done" as const, result: "Sent to the customer." } : { status: "failed" as const, result: `Not sent: ${r.error}` };
}

export async function rejectDraft(p: Record<string, unknown>) {
  await db.message.updateMany({ where: { id: Number(p.messageId), status: "awaiting_approval" }, data: { status: "rejected" } });
}

export async function executeApprovedBooking(p: Record<string, unknown>, staff: StaffUser) {
  const s = (k: string) => String(p[k] ?? "");
  try {
    const booking = await createBooking({
      serviceId: Number(p.serviceId),
      date: s("date"),
      slotId: Number(p.slotId),
      userId: null,
      contact: { name: s("name"), email: s("email"), phone: s("phone").slice(-10) },
      address: { fullName: s("name"), phone: s("phone").slice(-10), line1: s("line1"), line2: "", landmark: "", city: s("city"), state: s("state") || "West Bengal", pincode: s("pincode"), gstin: "", companyName: "" },
      answers: [{ label: "Booked through", value: "WhatsApp assistant, approved by the owner" }],
      note: s("note"),
      photos: [],
    });
    await setBookingStatus(booking.id, "confirmed", { staffId: staff.id, note: "Confirmed by the owner from the AI approval queue." });
    if (p.leadId) {
      // The booking itself made a lead (it can't know the chat's one); the chat's lead keeps the booking instead.
      const made = await db.lead.findUnique({ where: { bookingId: booking.id } });
      if (made && made.id !== Number(p.leadId) && !made.quoteRequestId) await db.lead.delete({ where: { id: made.id } });
      await db.lead.updateMany({ where: { id: Number(p.leadId), bookingId: null }, data: { bookingId: booking.id } });
    }
    let told = "";
    if (p.conversationId) {
      const m = await db.message.create({ data: { conversationId: Number(p.conversationId), direction: "out", body: `Your booking ${booking.number} is confirmed: ${booking.serviceName}, ${booking.date}, ${booking.slotLabel}. Thank you!`, status: "draft", sentById: staff.id } });
      const r = await deliver(m.id);
      told = r.sent ? " The customer was told on WhatsApp." : ` The customer could NOT be told: ${r.error}`;
    }
    return { status: "done" as const, result: `Booking ${booking.number} created and confirmed.${told}` };
  } catch (e) {
    console.error("Approved booking failed:", e);
    return { status: "failed" as const, result: `The booking could not be made: ${(e as Error).message.trim().split("\n").at(-1)}`.slice(0, 400) };
  }
}
