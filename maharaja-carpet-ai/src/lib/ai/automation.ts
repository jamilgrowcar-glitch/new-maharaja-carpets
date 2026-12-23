import "server-only";
import { createHmac } from "node:crypto";
import { db } from "@/lib/db";
import { automationSettings } from "@/lib/ai/settings";
import { notify } from "@/lib/ai/notify";
import { expireOld } from "@/lib/ai/approvals";
import { scheduleFollowUp } from "@/lib/ai/leads";
import { answer, unansweredChats } from "@/lib/ai/inbox";
import { sendTemplate, whatsappReady } from "@/lib/ai/whatsapp-cloud";
import { runOnce as once } from "@/lib/ai/jobs";
import { addDays, istParts } from "@/lib/booking-dates";

/**
 * The automation engine. Built in, so there is no second server (such as n8n) to host and look after.
 * A Vercel Schedule calls /api/cron/automation every 15 minutes; each call runs runAutomation once.
 * Every step is safe to repeat: a job with the same dedupeKey is never done twice (a failed one is retried, up to 3
 * times). Messages to customers and daily planning only happen between 09:00 and 21:00 India time.
 * Optional: N8N_WEBHOOK_URL receives a signed copy of each event, so n8n or Zapier can be added later.
 */

/** Customer messages and daily planning: 09:00 to 21:00 India time. */
const DAY_START = 9 * 60;
const DAY_END = 21 * 60;
/** Stop starting new work after this long, so the run finishes inside Vercel's 5-minute limit; the next run continues. */
const TIME_BUDGET_MS = 200_000;

export async function runAutomation(now = new Date(), budgetMs = TIME_BUDGET_MS) {
  const s = await automationSettings();
  const summary: Record<string, number> = { approvalsExpired: 0, followUpsDue: 0, followUpsPlanned: 0, bookingReminders: 0, chatsAnswered: 0, chatsLeftForNextRun: 0 };
  const started = Date.now();
  const timeLeft = () => Date.now() - started < budgetMs;
  const { minutes } = istParts(now);
  const daytime = minutes >= DAY_START && minutes < DAY_END;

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
  for (const l of daytime ? stale : []) {
    const day = istParts(now).ymd;
    if (await once("stale_lead", `stale_lead:${l.id}:${day}`, async () => {
      await scheduleFollowUp(l.id, { dueAt: now, channel: l.phone ? "whatsapp" : "call", note: `No contact for ${s.followUpAfterDays}+ days. Check in about: ${l.interest || "their enquiry"}.`, createdBy: "automation" });
      return "planned";
    })) summary.followUpsPlanned++;
  }

  // 3. Reminders for confirmed bookings tomorrow. Sent by WhatsApp only with an approved template; otherwise staff get a list.
  const tomorrow = addDays(istParts(now).ymd, 1);
  const bookings = await db.booking.findMany({ where: { status: "confirmed", date: tomorrow } });
  for (const b of daytime ? bookings : []) {
    if (!s.bookingReminders) break;
    if (await once("booking_reminder", `booking_reminder:${b.id}`, async () => {
      let failed = "";
      if (s.followUpTemplate && whatsappReady()) {
        const r = await sendTemplate(`91${b.phone.replace(/\D/g, "").slice(-10)}`, s.followUpTemplate, "en", [b.customerName, b.serviceName, `${b.date} ${b.slotLabel}`]);
        if (r.sent) return "WhatsApp reminder sent";
        // Not retried: a timed-out send may still have arrived, and a second reminder is worse than a staff call.
        failed = r.error.slice(0, 200);
      }
      const body = `${b.slotLabel}, ${b.phone}${failed ? `. The WhatsApp reminder could not be sent (${failed}). Please call.` : ""}`;
      await notify("bookings.view", { kind: "system", title: `Remind ${b.customerName}: ${b.serviceName} tomorrow`, body, href: `/admin/bookings/${b.id}` });
      return failed ? `WhatsApp failed (${failed}); staff reminded` : "staff reminded (no WhatsApp template set)";
    })) summary.bookingReminders++;
  }

  // 4. Chats the assistant should have answered but didn't (for example the server stopped half-way). One at a time,
  //    until the time budget is used up; the next run takes the rest.
  if (s.aiEnabled) {
    for (const id of await unansweredChats()) {
      if (!timeLeft()) {
        summary.chatsLeftForNextRun++;
        continue;
      }
      const outcome = await answer(id).catch((e) => {
        console.error("Automation could not answer chat", id, e);
        return "error" as const;
      });
      if (outcome === "sent" || outcome === "awaiting_approval") summary.chatsAnswered++;
    }
  }

  await emitEvent("automation.run", summary);
  return summary;
}

/** Sends an event to N8N_WEBHOOK_URL, signed with N8N_WEBHOOK_SECRET (header X-Signature: sha256 HMAC). Never throws.
 * Business figures only leave over https and signed: without the secret, or with an http address, nothing is sent. */
export async function emitEvent(type: string, data: unknown) {
  const url = process.env.N8N_WEBHOOK_URL?.trim();
  if (!url) return false;
  const secret = process.env.N8N_WEBHOOK_SECRET?.trim();
  if (!secret || !/^https:\/\//i.test(url)) {
    console.error("n8n event not sent: N8N_WEBHOOK_URL must start with https:// and N8N_WEBHOOK_SECRET must be set.");
    return false;
  }
  const body = JSON.stringify({ type, at: new Date().toISOString(), data });
  const sig = createHmac("sha256", secret).update(body).digest("hex");
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "X-Signature": `sha256=${sig}` }, body, redirect: "error", signal: AbortSignal.timeout(10_000) });
    return r.ok;
  } catch {
    return false;
  }
}
