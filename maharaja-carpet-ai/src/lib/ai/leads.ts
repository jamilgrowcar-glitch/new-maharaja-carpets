import "server-only";
import { OPEN_QUOTE_STATUSES, PROJECT_TYPES } from "@/lib/quote-labels";
import { db } from "@/lib/db";
import { notify } from "@/lib/ai/notify";
import { automationSettings } from "@/lib/ai/settings";
import { waNumber } from "@/lib/ai/grounding";

export const LEAD_STATUS = { new: "New", contacted: "Contacted", qualified: "Qualified", quoted: "Quoted", won: "Won", lost: "Lost" } as const;
export type LeadStatus = keyof typeof LEAD_STATUS;
export const LEAD_SOURCE: Record<string, string> = {
  website_quote: "Website quote request",
  website_booking: "Website booking",
  whatsapp: "WhatsApp",
  phone: "Phone call",
  walk_in: "Walk-in",
  referral: "Referral",
  manual: "Added by staff",
  test: "Test chat",
};
const OPEN = ["new", "contacted", "qualified", "quoted"];

export type LeadInput = {
  name: string;
  phone?: string;
  email?: string;
  source: string;
  interest?: string;
  city?: string;
  budget?: string;
  language?: string;
  quoteRequestId?: number;
  bookingId?: number;
  userId?: number | null;
  /** For enquiries brought in from before the CRM existed: keep their own date and stage, and tell nobody. */
  createdAt?: Date;
  status?: LeadStatus;
  quiet?: boolean;
};

/**
 * Finds the open lead for this person or makes one. The same person is matched by phone number or email, so a customer
 * who asks on WhatsApp and then books on the website stays one lead. Shop accounts and quotation customers are linked,
 * never copied.
 */
export async function findOrCreateLead(input: LeadInput): Promise<{ lead: { id: number; name: string }; created: boolean }> {
  const phone = input.phone ? waNumber(input.phone) : "";
  const email = (input.email ?? "").trim().toLowerCase();
  const linked = input.quoteRequestId
    ? await db.lead.findUnique({ where: { quoteRequestId: input.quoteRequestId } })
    : input.bookingId
      ? await db.lead.findUnique({ where: { bookingId: input.bookingId } })
      : null;
  if (linked) return { lead: linked, created: false };

  const same = [phone && { phone }, email && { email }].filter(Boolean) as { phone?: string; email?: string }[];
  const existing = same.length ? await db.lead.findFirst({ where: { status: { in: OPEN }, OR: same }, orderBy: { createdAt: "desc" } }) : null;
  const userId = input.userId ?? (email ? (await db.user.findFirst({ where: { email, kind: "customer" }, select: { id: true } }))?.id : undefined) ?? null;
  const contact = same.length
    ? await db.quoteContact.findFirst({ where: { OR: [...(phone ? [{ phone: { contains: phone.slice(-10) } }] : []), ...(email ? [{ email: { equals: email, mode: "insensitive" as const } }] : [])] }, select: { id: true } })
    : null;

  if (existing) {
    const lead = await db.lead.update({
      where: { id: existing.id },
      data: {
        // A website request adds its link and fills in what was missing; nothing typed by staff is overwritten.
        quoteRequestId: existing.quoteRequestId ?? input.quoteRequestId,
        bookingId: existing.bookingId ?? input.bookingId,
        phone: existing.phone || phone,
        email: existing.email || email,
        interest: existing.interest || (input.interest ?? ""),
        city: existing.city || (input.city ?? ""),
        userId: existing.userId ?? userId,
        quoteContactId: existing.quoteContactId ?? contact?.id ?? null,
        lastContactAt: new Date(),
      },
    });
    return { lead, created: false };
  }

  const lead = await db.lead.create({
    data: {
      name: input.name.slice(0, 200) || "Unknown",
      phone,
      email,
      source: input.source,
      interest: (input.interest ?? "").slice(0, 300),
      city: (input.city ?? "").slice(0, 100),
      budget: (input.budget ?? "").slice(0, 100),
      language: input.language ?? "en",
      quoteRequestId: input.quoteRequestId,
      bookingId: input.bookingId,
      userId,
      quoteContactId: contact?.id ?? null,
      lastContactAt: input.createdAt ?? new Date(),
      ...(input.status ? { status: input.status } : {}),
      ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    },
  });
  if (!input.quiet) await notify("leads.view", { kind: "lead", title: `New lead: ${lead.name}`, body: `${LEAD_SOURCE[lead.source] ?? lead.source}${lead.interest ? ` · ${lead.interest}` : ""}`, href: `/admin/ai/leads/${lead.id}` });
  return { lead, created: true };
}

/**
 * Called by the website forms (quote request, booking) after they have saved. It never stops or slows the form:
 * a problem here is written to the server log and the customer's request is kept as usual.
 */
export async function captureEnquiry(input: LeadInput) {
  try {
    if (!(await automationSettings()).autoCreateLeads) return null;
    return (await findOrCreateLead(input)).lead;
  } catch (e) {
    console.error("A lead could not be made from a website enquiry:", e);
    return null;
  }
}

export async function setLeadStatus(id: number, status: LeadStatus, note = "") {
  if (!(status in LEAD_STATUS)) throw new Error("Unknown lead status.");
  return db.lead.update({ where: { id }, data: { status, ...(status === "lost" ? { lostReason: note.slice(0, 300) } : {}) } });
}

export async function scheduleFollowUp(leadId: number, f: { dueAt: Date; channel?: string; note?: string; draft?: string; createdBy: string; assignedToId?: number | null }) {
  return db.followUp.create({
    data: { leadId, dueAt: f.dueAt, channel: f.channel ?? "call", note: (f.note ?? "").slice(0, 1000), draft: (f.draft ?? "").slice(0, 2000), createdBy: f.createdBy, assignedToId: f.assignedToId ?? null },
  });
}

/**
 * One-time catch-up: open website quote requests and upcoming bookings from before the CRM existed become leads.
 * Safe to run again: a request that already has a lead is skipped.
 */
export async function importOpenEnquiries(todayYmd: string) {
  const quoteStage: Record<string, LeadStatus> = { new: "new", reviewing: "contacted", quoted: "quoted", changes_requested: "quoted", approved: "quoted" };
  const [quotes, bookings] = await Promise.all([
    db.quoteRequest.findMany({ where: { status: { in: OPEN_QUOTE_STATUSES }, lead: null }, orderBy: { createdAt: "asc" }, take: 500 }),
    db.booking.findMany({ where: { status: { in: ["requested", "confirmed"] }, date: { gte: todayYmd }, lead: null }, orderBy: { createdAt: "asc" }, take: 500 }),
  ]);
  let added = 0;
  let merged = 0;
  for (const r of quotes) {
    const { created } = await findOrCreateLead({ name: r.customerName, phone: r.phone, email: r.email, source: "website_quote", interest: PROJECT_TYPES[r.projectType]?.label ?? r.projectType, city: r.siteCity, budget: r.budget, quoteRequestId: r.id, userId: r.userId, createdAt: r.createdAt, status: quoteStage[r.status], quiet: true });
    if (created) added++; else merged++;
  }
  for (const b of bookings) {
    const { created } = await findOrCreateLead({ name: b.customerName, phone: b.phone, email: b.email, source: "website_booking", interest: b.serviceName, city: b.addrCity, bookingId: b.id, userId: b.userId, createdAt: b.createdAt, status: b.status === "confirmed" ? "won" : "new", quiet: true });
    if (created) added++; else merged++;
  }
  return { added, merged };
}
