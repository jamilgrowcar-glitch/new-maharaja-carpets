import "server-only";
import { createHmac } from "node:crypto";
import { db } from "@/lib/db";
import { automationSettings } from "@/lib/ai/settings";
import { notify } from "@/lib/ai/notify";
import { expireOld } from "@/lib/ai/approvals";
import { scheduleFollowUp } from "@/lib/ai/leads";
import { answer, unansweredChats } from "@/lib/ai/inbox";
import { sendTemplate, whatsappReady } from "@/lib/ai/whatsapp-cloud";
import { addDays, istParts } from "@/lib/booking-dates";

/**
 * The automation engine. Built in, so there is no second server (such as n8n) to host and look after.
 * Vercel Cron (or any scheduler) calls /api/cron/automation; each call runs runAutomation once.
 * Every step is safe to repeat: a job with the same dedupeKey is never done twice.
 * Optional: N8N_WEBHOOK_URL receives a signed copy of each event, so n8n or Zapier can be added later.
 */

/** Records a job once. Returns false when a job with this key already exists (it was done before). */
async function once(kind: string, dedupeKey: string, work: () => Promise<string>) {
  try {
    await db.automationJob.create({ data: { kind, dedupeKey, runAt: new Date(), status: "running", startedAt: new Date(), attempts: 1 } });
  } catch {
    return false;
  }
  try {
    const result = await work();
    await db.automationJob.update({ where: { dedupeKey }, data: { status: "done", result: result.slice(0, 500), doneAt: new Date() } });
  } catch (e) {
    await db.automationJob.update({ where: { dedupeKey }, data: { status: "failed", lastError: (e as Error).message.slice(0, 500), doneAt: new Date() } });
  }
  return true;
}

export async function runAutomation(now = new Date()) {
  const s = await automationSettings();
  const summary: Record<string, number> = { approvalsExpired: 0, followUpsDue: 0, followUpsPlanned: 0, bookingReminders: 0, chatsAnswered: 0 };

  summary.approvalsExpired = await expireOld(now);

  // 1. Follow-ups that are due: one notice each, to the person it is assigned to or to everyone with leads.view.
  const due = await db.followUp.findMany({ where: { status: "open", dueAt: { lte: now } }, include: { lead: { select: { name: true } } }, take: 200 });
  for (const f of due) {
    if (await once("follow_up_due", `follow_up_due:${f.id}`, async () => {
      await notify(f.assignedToId ? { userId: f.assignedToId } : "leads.view", { kind: "follow_up", title: `Follow up with ${f.lead.name} (${f.channel})`, body: f.note, href: `/admin/ai/leads/${f.leadId}` });
      return "notified";
    })) summary.followUpsDue++;
  }

  // 2. Open leads nobody has contacted for a while and with nothing planned: plan a call for today.
  const cutoff = new Date(now.getTime() - s.followUpAfterDays * 86400_000);
  const stale = await db.lead.findMany({ where: { status: { in: ["new", "contacted", "qualified", "quoted"] }, OR: [{ lastContactAt: { lt: cutoff } }, { lastContactAt: null, createdAt: { lt: cutoff } }], followUps: { none: { status: "open" } } }, take: 100 });
  for (const l of stale) {
    const day = istParts(now).ymd;
    if (await once("stale_lead", `stale_lead:${l.id}:${day}`, async () => {
      await scheduleFollowUp(l.id, { dueAt: now, channel: l.phone ? "whatsapp" : "call", note: `No contact for ${s.followUpAfterDays}+ days. Check in about: ${l.interest || "their enquiry"}.`, createdBy: "automation" });
      return "planned";
    })) summary.followUpsPlanned++;
  }

  // 3. Reminders for confirmed bookings tomorrow. Sent by WhatsApp only with an approved template; otherwise staff get a list.
  const tomorrow = addDays(istParts(now).ymd, 1);
  const bookings = await db.booking.findMany({ where: { status: "confirmed", date: tomorrow } });
  for (const b of bookings) {
    if (!s.bookingReminders) break;
    if (await once("booking_reminder", `booking_reminder:${b.id}`, async () => {
      if (s.followUpTemplate && whatsappReady()) {
        const r = await sendTemplate(`91${b.phone.replace(/\D/g, "").slice(-10)}`, s.followUpTemplate, "en", [b.customerName, b.serviceName, `${b.date} ${b.slotLabel}`]);
        if (!r.sent) throw new Error(r.error);
        return "WhatsApp reminder sent";
      }
      await notify("bookings.view", { kind: "system", title: `Remind ${b.customerName}: ${b.serviceName} tomorrow`, body: `${b.slotLabel}, ${b.phone}`, href: `/admin/bookings/${b.id}` });
      return "staff reminded (no WhatsApp template set)";
    })) summary.bookingReminders++;
  }

  // 4. Chats the assistant should have answered but didn't (for example the server stopped half-way).
  if (s.aiEnabled) {
    for (const id of await unansweredChats()) {
      await answer(id);
      summary.chatsAnswered++;
    }
  }

  await emitEvent("automation.run", summary);
  return summary;
}

/** Sends an event to N8N_WEBHOOK_URL, signed with N8N_WEBHOOK_SECRET (header X-Signature: sha256 HMAC). Never throws. */
export async function emitEvent(type: string, data: unknown) {
  const url = process.env.N8N_WEBHOOK_URL?.trim();
  if (!url) return false;
  const body = JSON.stringify({ type, at: new Date().toISOString(), data });
  const sig = createHmac("sha256", process.env.N8N_WEBHOOK_SECRET ?? "").update(body).digest("hex");
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "X-Signature": `sha256=${sig}` }, body, signal: AbortSignal.timeout(10_000) });
    return r.ok;
  } catch {
    return false;
  }
}
