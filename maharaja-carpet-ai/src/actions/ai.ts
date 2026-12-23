"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { can, requireAnyStaff, requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { decide, ApprovalError } from "@/lib/ai/approvals";
import { runAgent } from "@/lib/ai/engine";
import { AGENTS, type AgentName } from "@/lib/ai/agents";
import { receiveAndAnswer, setMode, staffReply, answer } from "@/lib/ai/inbox";
import { findOrCreateLead, importOpenEnquiries, scheduleFollowUp, setLeadStatus, LEAD_STATUS, type LeadStatus } from "@/lib/ai/leads";
import { runAutomation } from "@/lib/ai/automation";
import { notify } from "@/lib/ai/notify";
import { nextSequence } from "@/lib/ai/sequence";

export type AiState = { ok?: boolean; message?: string } | null;
const AI_RUNS_PER_HOUR = 60;
const num = (v: FormDataEntryValue | null) => Number(v) || 0;
const str = (v: FormDataEntryValue | null, max = 500) => String(v ?? "").trim().slice(0, max);

/** Keeps the bill in check: at most 60 assistant runs per staff member per hour. */
async function withinAiLimit(userId: number) {
  return (await db.agentRun.count({ where: { userId, createdAt: { gte: new Date(Date.now() - 3600_000) } } })) < AI_RUNS_PER_HOUR;
}

// ── Approvals ─────────────────────────────────────────────────

export async function decideApprovalAction(_p: AiState, fd: FormData): Promise<AiState> {
  const staff = await requireStaff("approvals.decide");
  const id = num(fd.get("id"));
  const approve = fd.get("intent") === "approve";
  try {
    const r = await decide(id, staff, approve, str(fd.get("note")));
    await logActivity(staff.id, approve ? "approve" : "reject", "ApprovalRequest", id, `${approve ? "Approved" : "Rejected"} AI request #${id}${r.result ? `: ${r.result}` : ""}`);
    revalidatePath("/admin/ai", "layout");
    return { ok: r.status !== "failed", message: approve ? r.result || "Approved." : "Rejected. Nothing was done." };
  } catch (e) {
    if (e instanceof ApprovalError) return { message: e.message };
    throw e;
  }
}

// ── Assistant ─────────────────────────────────────────────────

/** What the page sends back: the whole conversation so far, as shown. Claude gets only the last part of it. */
const history = z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(100_000) })).max(400);
/** Messages Claude sees, and how much of each older one. */
const CONTEXT_MESSAGES = 20;
const CONTEXT_CHARS = 8000;

function readHistory(raw: string) {
  try {
    const parsed = history.safeParse(JSON.parse(raw || "[]"));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** The last messages, starting with a question, older answers shortened. */
function forClaude(turns: { role: "user" | "assistant"; content: string }[]) {
  const recent = turns.slice(-CONTEXT_MESSAGES);
  while (recent[0]?.role === "assistant") recent.shift();
  return recent.map((m, i) => (i === recent.length - 1 ? m : { ...m, content: m.content.slice(0, CONTEXT_CHARS) }));
}
export type AssistantState = { ok?: boolean; message?: string; history: { role: "user" | "assistant"; content: string }[]; note?: string } | null;

export async function askAssistantAction(prev: AssistantState, fd: FormData): Promise<AssistantState> {
  const staff = await requireStaff("ai.assistant");
  const agentName = str(fd.get("agent"), 40) as AgentName;
  const agent = AGENTS[agentName];
  const past = readHistory(String(fd.get("history") ?? ""));
  if (past === null) return { message: "This conversation is too long to continue. Start a new conversation.", history: [] };
  const kept = past;
  if (!agent || agent.audience !== "staff") return { message: "Choose an assistant.", history: kept };
  const question = str(fd.get("question"), 4000);
  if (!question) return { message: "Type a question.", history: kept };
  if (!(await withinAiLimit(staff.id))) return { message: `You have used the assistant ${AI_RUNS_PER_HOUR} times in the last hour. Please wait a little.`, history: kept };
  const turns = [...kept, { role: "user" as const, content: question }];
  const r = await runAgent({ agent: agent.name, messages: forClaude(turns), trigger: "admin", staff });
  if (r.status !== "ok") return { message: r.error ?? "The assistant could not answer.", history: kept };
  revalidatePath("/admin/ai", "layout");
  return { ok: true, history: [...turns, { role: "assistant", content: r.text }], note: r.ctx.approvals.length ? `${r.ctx.approvals.length} request(s) added to the approval queue.` : undefined };
}

// ── Chats ─────────────────────────────────────────────────────

export async function testChatAction(_p: AiState, fd: FormData): Promise<AiState> {
  const staff = await requireAnyStaff(["automation.manage", "inbox.reply"]);
  const text = str(fd.get("text"), 2000);
  if (!text) return { message: "Type a message as if you were a customer." };
  if (!(await withinAiLimit(staff.id))) return { message: "Too many tries in the last hour. Please wait a little." };
  const r = await receiveAndAnswer({ channel: "test", from: `staff-${staff.id}`, name: `Test chat (${staff.name})`, text });
  revalidatePath("/admin/ai", "layout");
  const said: Record<string, string> = {
    sent: "The assistant answered (test chat only; nothing went to WhatsApp).",
    awaiting_approval: "The assistant's answer is waiting in the approval queue.",
    handed_over: "This message hands the chat to a person, so the assistant stayed quiet.",
    waiting_for_staff: "This chat is with staff; the assistant stays quiet. Give it back to the assistant in the chat.",
    assistant_off: "The assistant is switched off or the Claude key is not set.",
    assistant_failed: "The assistant could not answer. See Recent assistant runs below.",
    already_answering: "The assistant is already answering this chat.",
  };
  return { ok: !["assistant_off", "assistant_failed"].includes(String(r.outcome)), message: said[String(r.outcome)] ?? "Saved." };
}

export async function staffReplyAction(_p: AiState, fd: FormData): Promise<AiState> {
  const staff = await requireStaff("inbox.reply");
  const id = num(fd.get("conversationId"));
  try {
    const r = await staffReply(id, str(fd.get("text"), 4000), staff);
    revalidatePath(`/admin/ai/inbox/${id}`);
    return r.sent ? { ok: true, message: "Sent." } : { message: `Not sent: ${r.error}` };
  } catch (e) {
    return { message: (e as Error).message };
  }
}

export async function chatModeAction(fd: FormData) {
  const staff = await requireStaff("inbox.reply");
  const id = num(fd.get("conversationId"));
  const mode = str(fd.get("mode")) as "ai" | "human" | "closed";
  if (!["ai", "human", "closed"].includes(mode)) return;
  await setMode(id, mode);
  await logActivity(staff.id, "update", "Conversation", id, `Chat set to ${mode === "ai" ? "assistant" : mode === "human" ? "staff" : "closed"}`);
  if (mode === "ai" && fd.get("answerNow")) await answer(id);
  revalidatePath(`/admin/ai/inbox/${id}`);
}

// ── Leads ─────────────────────────────────────────────────────

export async function newLeadAction(_p: AiState, fd: FormData): Promise<AiState> {
  const staff = await requireStaff("leads.edit");
  const name = str(fd.get("name"), 200);
  const phone = str(fd.get("phone"), 40);
  const email = str(fd.get("email"), 200);
  if (name.length < 2) return { message: "Type the person's name." };
  if (!phone && !email) return { message: "Give a phone number or an email, so the same person is not added twice." };
  const { lead, created } = await findOrCreateLead({ name, phone, email, source: str(fd.get("source"), 30) || "manual", interest: str(fd.get("interest"), 300), city: str(fd.get("city"), 100) });
  await logActivity(staff.id, created ? "create" : "update", "Lead", lead.id, `${created ? "Added" : "Matched existing"} lead ${lead.name}`);
  revalidatePath("/admin/ai/leads");
  return { ok: true, message: created ? `Lead added: ${lead.name}.` : `${lead.name} is already an open lead; the details were added to it.` };
}

export async function importEnquiriesAction(_p: AiState): Promise<AiState> {
  const staff = await requireStaff("leads.edit");
  const today = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
  const r = await importOpenEnquiries(today);
  await logActivity(staff.id, "create", "Lead", 0, `Brought in ${r.added} existing enquiries as leads (${r.merged} joined an existing lead)`);
  revalidatePath("/admin/ai", "layout");
  return { ok: true, message: r.added + r.merged ? `${r.added} lead(s) added from open quote requests and upcoming bookings${r.merged ? `; ${r.merged} joined a lead for the same person` : ""}.` : "Nothing to bring in: every open quote request and upcoming booking already has a lead." };
}

export async function leadUpdateAction(_p: AiState, fd: FormData): Promise<AiState> {
  const staff = await requireStaff("leads.edit");
  const id = num(fd.get("id"));
  const status = str(fd.get("status"), 20) as LeadStatus;
  if (!(status in LEAD_STATUS)) return { message: "Choose a status." };
  const assignedToId = num(fd.get("assignedToId")) || null;
  await setLeadStatus(id, status, str(fd.get("lostReason"), 300));
  await db.lead.update({ where: { id }, data: { notes: str(fd.get("notes"), 4000), interest: str(fd.get("interest"), 300), budget: str(fd.get("budget"), 100), city: str(fd.get("city"), 100), assignedToId } });
  if (assignedToId && assignedToId !== staff.id) await notify({ userId: assignedToId }, { kind: "lead", title: "A lead was assigned to you", href: `/admin/ai/leads/${id}` });
  await logActivity(staff.id, "update", "Lead", id, `Lead set to ${LEAD_STATUS[status]}`);
  revalidatePath(`/admin/ai/leads/${id}`);
  return { ok: true, message: "Saved." };
}

export async function addFollowUpAction(_p: AiState, fd: FormData): Promise<AiState> {
  const staff = await requireStaff("leads.edit");
  const leadId = num(fd.get("leadId"));
  const due = new Date(`${str(fd.get("date"), 10)}T${str(fd.get("time"), 5) || "10:00"}:00+05:30`);
  if (Number.isNaN(due.getTime())) return { message: "Choose a date." };
  await scheduleFollowUp(leadId, { dueAt: due, channel: str(fd.get("channel"), 20) || "call", note: str(fd.get("note"), 1000), createdBy: `staff:${staff.id}`, assignedToId: staff.id });
  revalidatePath(`/admin/ai/leads/${leadId}`);
  return { ok: true, message: "Follow-up planned." };
}

export async function followUpDoneAction(fd: FormData) {
  const staff = await requireStaff("leads.edit");
  const id = num(fd.get("id"));
  const status = fd.get("intent") === "skip" ? "skipped" : "done";
  const f = await db.followUp.update({ where: { id }, data: { status, outcome: str(fd.get("outcome"), 500), doneAt: new Date() } });
  if (status === "done") await db.lead.update({ where: { id: f.leadId }, data: { lastContactAt: new Date() } });
  await logActivity(staff.id, "update", "FollowUp", id, `Follow-up ${status}`);
  revalidatePath("/admin/ai", "layout");
}

export async function qualifyLeadsAction(_p: AiState, fd: FormData): Promise<AiState> {
  const staff = await requireStaff("leads.edit");
  if (!can(staff, "ai.assistant")) return { message: "Your role can't use the AI assistants." };
  if (!(await withinAiLimit(staff.id))) return { message: "Too many assistant runs in the last hour." };
  const id = num(fd.get("leadId"));
  const r = await runAgent({ agent: "lead_qualification", messages: [{ role: "user", content: id ? `Qualify lead #${id} only.` : AGENTS.lead_qualification.starter! }], trigger: "admin", staff, relatedType: id ? "Lead" : "", relatedId: id ? String(id) : "" });
  revalidatePath("/admin/ai", "layout");
  return r.status === "ok" ? { ok: true, message: r.text } : { message: r.error ?? "The assistant could not run." };
}

// ── Complaints ────────────────────────────────────────────────

export async function saveComplaintAction(_p: AiState, fd: FormData): Promise<AiState> {
  const staff = await requireStaff("complaints.edit");
  const id = num(fd.get("id"));
  const severity = ["low", "normal", "high", "urgent"].includes(str(fd.get("severity"))) ? str(fd.get("severity")) : "normal";
  if (id) {
    const status = ["open", "in_progress", "resolved", "closed"].includes(str(fd.get("status"))) ? str(fd.get("status")) : "open";
    const c = await db.complaint.update({ where: { id }, data: { status, severity, resolution: str(fd.get("resolution"), 2000), assignedToId: num(fd.get("assignedToId")) || null, resolvedAt: ["resolved", "closed"].includes(status) ? new Date() : null } });
    await logActivity(staff.id, "update", "Complaint", id, `Complaint ${c.number}: ${status}`);
    revalidatePath("/admin/ai/complaints");
    return { ok: true, message: `Complaint ${c.number} saved.` };
  }
  const name = str(fd.get("customerName"), 200);
  const subject = str(fd.get("subject"), 200);
  if (name.length < 2 || subject.length < 3) return { message: "Fill in the customer's name and what the complaint is about." };
  const number = `CMP-${100000 + (await nextSequence("complaint"))}`;
  const c = await db.complaint.create({ data: { number, customerName: name, phone: str(fd.get("phone"), 40), email: str(fd.get("email"), 200), reference: str(fd.get("reference"), 60), channel: str(fd.get("channel"), 20) || "phone", subject, description: str(fd.get("description"), 4000), severity } });
  await notify("complaints.edit", { kind: "complaint", title: `New complaint ${c.number}: ${subject}`, body: `${name}${severity === "urgent" || severity === "high" ? ` · ${severity}` : ""}`, href: "/admin/ai/complaints" });
  await logActivity(staff.id, "create", "Complaint", c.id, `Complaint ${c.number} recorded`);
  revalidatePath("/admin/ai/complaints");
  return { ok: true, message: `Complaint ${c.number} recorded.` };
}

// ── Automation settings ───────────────────────────────────────

export async function saveAutomationAction(_p: AiState, fd: FormData): Promise<AiState> {
  const staff = await requireStaff("automation.manage");
  const on = (k: string) => fd.get(k) === "on";
  const days = Math.min(30, Math.max(1, num(fd.get("followUpAfterDays")) || 2));
  const template = str(fd.get("followUpTemplate"), 100);
  if (template && !/^[a-z0-9_]+$/.test(template)) return { message: "A WhatsApp template name has only small letters, numbers and _." };
  const data = { aiEnabled: on("aiEnabled"), whatsappAutoReply: on("whatsappAutoReply"), multilingual: on("multilingual"), autoCreateLeads: on("autoCreateLeads"), bookingReminders: on("bookingReminders"), followUpAfterDays: days, handoverKeywords: str(fd.get("handoverKeywords"), 1000), followUpTemplate: template };
  await db.automationSetting.update({ where: { id: 1 }, data });
  await logActivity(staff.id, "update", "AutomationSetting", 1, `AI ${data.aiEnabled ? "on" : "off"}, WhatsApp auto-replies ${data.whatsappAutoReply ? "on" : "off"}, reminders ${data.bookingReminders ? "on" : "off"}`);
  revalidatePath("/admin/ai", "layout");
  return { ok: true, message: "Saved." };
}

export async function runAutomationNowAction(_p: AiState): Promise<AiState> {
  const staff = await requireStaff("automation.manage");
  const s = await runAutomation();
  await logActivity(staff.id, "run", "Automation", 0, "Ran the automations by hand");
  revalidatePath("/admin/ai", "layout");
  return { ok: true, message: `Done: ${s.followUpsPlanned} follow-up(s) planned, ${s.followUpsDue} reminder(s), ${s.bookingReminders} booking reminder(s), ${s.approvalsExpired} expired approval(s), ${s.chatsAnswered} chat(s) answered.` };
}

// ── Notifications ─────────────────────────────────────────────

export async function markNotificationsReadAction(fd: FormData) {
  const staff = await requireStaff(undefined, { allowPasswordChange: true });
  const id = num(fd.get("id"));
  await db.notification.updateMany({ where: { userId: staff.id, readAt: null, ...(id ? { id } : {}) }, data: { readAt: new Date() } });
  revalidatePath("/admin", "layout");
}
