import "server-only";
import { z } from "zod";
import type Anthropic from "@anthropic-ai/sdk";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { getSiteSettings, businessAddress } from "@/lib/settings";
import { availability } from "@/lib/bookings";
import { hasPermission, type Permission } from "@/lib/permissions";
import type { StaffUser } from "@/lib/auth";
import { createApproval } from "@/lib/ai/approvals";
import { findOrCreateLead, scheduleFollowUp, LEAD_STATUS } from "@/lib/ai/leads";
import { notify } from "@/lib/ai/notify";
import { newEditor, saveDraft } from "@/lib/quotation/server";
import { FOR_SALE } from "@/lib/for-sale";

/**
 * The only ways an agent can see or touch the business. Reading tools return the shop's own data. Tools that would
 * change something important never do it: they put a request in the owner's approval queue (createApproval).
 * Tools marked staff run only for a signed-in staff member who holds their permission; customers never get them.
 */

export type RunContext = {
  agent: string;
  staff: StaffUser | null;
  /** The chat this run answers, for customer-facing agents */
  conversationId?: number;
  leadId?: number;
  /** Everything the tools returned, used to check that every price in the answer came from here */
  evidence: string[];
  toolsUsed: string[];
  /** Approval requests made during this run */
  approvals: number[];
  /** Set when the agent asked for a person to take over */
  handover?: string;
};

type Tool = {
  name: string;
  description: string;
  schema: z.ZodObject<z.ZodRawShape>;
  /** Missing = customers may use it. Otherwise only staff with this permission. */
  permission?: Permission;
  run: (input: never, ctx: RunContext) => Promise<unknown>;
};

const by = (ctx: RunContext) => (ctx.staff ? `staff:${ctx.staff.id}` : `agent:${ctx.agent}`);
const words = (q: string) => q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1).slice(0, 6);
const anyWord = (q: string, fields: string[]) => {
  const ws = words(q);
  return ws.length ? { OR: ws.flatMap((w) => fields.map((f) => ({ [f]: { contains: w, mode: "insensitive" as const } }))) } : {};
};

function tool<S extends z.ZodRawShape>(t: { name: string; description: string; schema: S; permission?: Permission; run: (input: z.infer<z.ZodObject<S>>, ctx: RunContext) => Promise<unknown> }): Tool {
  return { ...t, schema: z.object(t.schema).strict() } as unknown as Tool;
}

export const TOOLS: Tool[] = [
  // ── For customers and staff ───────────────────────────────
  tool({
    name: "business_info",
    description: "The business's name, address, phone, WhatsApp, email, opening hours and quotation validity. Use it before giving any contact detail.",
    schema: {},
    run: async () => {
      const s = await getSiteSettings();
      return { name: s.brandName, address: businessAddress(s), phone: s.phone, whatsapp: s.whatsappNumber, email: s.email, hours: s.businessHours || "Not set: say a team member will confirm", quotationValidDays: s.quoteValidityDays };
    },
  }),
  tool({
    name: "search_products",
    description: "Search the shop's published products (carpets, flooring, blinds, furniture and more). Returns name, category, price as shown in the shop, stock and web address. Only quote prices from here.",
    schema: { query: z.string().min(1).max(120), limit: z.number().int().min(1).max(10).default(5) },
    run: async ({ query, limit }) => {
      const rows = await db.product.findMany({
        where: { ...FOR_SALE, ...anyWord(query, ["name", "shortDescription", "material"]) },
        include: { category: { select: { name: true } } },
        take: limit,
        orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }],
      });
      return rows.map((p) => ({
        name: p.name,
        category: p.category.name,
        price: p.priceType === "fixed" && p.displayPricePaise != null ? `${formatINR(p.displayPricePaise)} per ${p.unit}${p.priceIncludesTax ? " (GST included)" : " + GST"}` : "Price on request: offer a quotation",
        inStock: p.stock > 0,
        url: `/product/${p.slug}`,
      }));
    },
  }),
  tool({
    name: "search_services",
    description: "Search the services (cleaning, installation, flooring, interiors, repairs). Returns whether it is booked directly or needs a site visit for a quotation, and the 'starting from' price if the business set one.",
    schema: { query: z.string().min(1).max(120) },
    run: async ({ query }) => {
      const rows = await db.service.findMany({ where: { isActive: true, ...anyWord(query, ["name", "summary"]) }, include: { category: { select: { name: true } } }, take: 8, orderBy: { sortOrder: "asc" } });
      return rows.map((s) => ({
        name: s.name,
        category: s.category.name,
        howToBook: s.bookingMode === "quote" ? "Site visit first, then a quotation" : "Can be booked directly",
        startingFrom: s.startingPricePaise != null ? formatINR(s.startingPricePaise) : "No fixed price: quoted after inspection",
        url: `/services/${s.slug}`,
      }));
    },
  }),
  tool({
    name: "search_price_list",
    description: "Search the business's quotation price list (carpets, blinds, wallpaper, grass, furniture, cleaning items with units). A rate is shown only where the business saved one; never guess a missing rate.",
    schema: { query: z.string().min(1).max(120) },
    run: async ({ query }) => {
      const rows = await db.quoteCatalogItem.findMany({ where: { isActive: true, ...anyWord(query, ["name", "description"]) }, include: { group: { select: { name: true } } }, take: 10, orderBy: { sortOrder: "asc" } });
      return rows.map((i) => ({ id: i.id, name: i.name, group: i.group.name, unit: i.unit, rate: i.pricePaise != null ? `${formatINR(Math.round(i.pricePaise))} per ${i.unit} before GST` : "No saved rate", gst: i.gstRate != null ? `${i.gstRate}%` : "Not set" }));
    },
  }),
  tool({
    name: "booking_availability",
    description: "Free visit slots for the coming days (date as YYYY-MM-DD, slot label, places left).",
    schema: {},
    run: async () => {
      const days = await availability();
      return days.flatMap((d) => d.slots.filter((s) => s.bookable).map((s) => ({ date: d.date, day: d.label, slot: s.label, placesLeft: s.left }))).slice(0, 30);
    },
  }),
  tool({
    name: "save_customer_details",
    description: "Save what the customer told you about themselves and their need (name, what they want, city, budget) to their lead record.",
    schema: { name: z.string().max(120).optional(), interest: z.string().max(300).optional(), city: z.string().max(100).optional(), budget: z.string().max(100).optional() },
    run: async (input, ctx) => {
      if (!ctx.leadId) return { saved: false, reason: "No customer record for this chat." };
      const lead = await db.lead.findUnique({ where: { id: ctx.leadId } });
      if (!lead) return { saved: false };
      await db.lead.update({
        where: { id: lead.id },
        data: { name: input.name || lead.name, interest: input.interest ?? lead.interest, city: input.city ?? lead.city, budget: input.budget ?? lead.budget, status: lead.status === "new" ? "contacted" : lead.status, lastContactAt: new Date() },
      });
      if (input.name && ctx.conversationId) await db.conversation.update({ where: { id: ctx.conversationId }, data: { customerName: input.name } });
      return { saved: true };
    },
  }),
  tool({
    name: "request_booking",
    description:
      "Ask for a visit to be booked. Use only after the customer chose a service, a free date and slot from booking_availability, and gave name, address line, city and 6-digit pincode. The booking is NOT confirmed: the owner approves it first. Tell the customer it is requested and that the team will confirm.",
    schema: {
      service: z.string().min(2).max(160),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      slot: z.string().min(1).max(60),
      name: z.string().min(2).max(120),
      addressLine: z.string().min(3).max(200),
      city: z.string().min(2).max(100),
      state: z.string().max(60).default("West Bengal"),
      pincode: z.string().regex(/^[1-9]\d{5}$/),
      email: z.string().email().max(200).optional(),
      note: z.string().max(500).default(""),
    },
    run: async (b, ctx) => {
      const service = await db.service.findFirst({ where: { isActive: true, name: { equals: b.service, mode: "insensitive" } } }) ?? (await db.service.findFirst({ where: { isActive: true, name: { contains: b.service, mode: "insensitive" } } }));
      if (!service) return { requested: false, problem: "No service with that name. Use search_services and the exact name." };
      const day = (await availability()).find((d) => d.date === b.date);
      const slot = day?.slots.find((s) => s.label.toLowerCase() === b.slot.toLowerCase());
      if (!slot?.bookable) return { requested: false, problem: "That date and slot is not free. Use booking_availability and offer free ones." };
      const conv = ctx.conversationId ? await db.conversation.findUnique({ where: { id: ctx.conversationId } }) : null;
      const id = await createApproval({
        kind: "booking_confirm",
        title: `Booking request: ${service.name}, ${b.date} ${slot.label}`,
        summary: `${b.name}, ${b.addressLine}, ${b.city} ${b.pincode}${b.note ? `\nNote: ${b.note}` : ""}`,
        payload: { serviceId: service.id, date: b.date, slotId: slot.id, name: b.name, phone: conv?.externalId ?? "", email: b.email ?? "", line1: b.addressLine, city: b.city, state: b.state, pincode: b.pincode, note: b.note, conversationId: ctx.conversationId ?? null, leadId: ctx.leadId ?? null },
        requestedBy: by(ctx),
        relatedType: ctx.conversationId ? "Conversation" : "",
        relatedId: ctx.conversationId ? String(ctx.conversationId) : "",
      });
      ctx.approvals.push(id);
      return { requested: true, status: "Waiting for the owner's confirmation. Do not say it is confirmed." };
    },
  }),
  tool({
    name: "request_quotation",
    description: "Pass a quotation request to the sales team with everything the customer said (what, where, sizes, timing). The team prepares the quotation; never give a total yourself.",
    schema: { details: z.string().min(5).max(2000), siteVisitWanted: z.boolean().default(false) },
    run: async ({ details, siteVisitWanted }, ctx) => {
      let leadId = ctx.leadId;
      if (!leadId && ctx.conversationId) {
        const c = await db.conversation.findUnique({ where: { id: ctx.conversationId } });
        if (c) leadId = (await findOrCreateLead({ name: c.customerName || c.externalId, phone: c.externalId, source: c.channel === "test" ? "test" : "whatsapp" })).lead.id;
      }
      if (!leadId) return { passed: false };
      await db.lead.update({ where: { id: leadId }, data: { status: "qualified", interest: details.slice(0, 300) } });
      await scheduleFollowUp(leadId, { dueAt: new Date(Date.now() + 4 * 3600_000), channel: siteVisitWanted ? "visit" : "call", note: `Prepare a quotation: ${details}`, createdBy: by(ctx) });
      await notify("leads.view", { kind: "lead", title: "Quotation requested by a customer", body: details.slice(0, 200), href: `/admin/ai/leads/${leadId}` });
      return { passed: true, tellCustomer: "The sales team will prepare the quotation and contact them." };
    },
  }),
  tool({
    name: "hand_over_to_person",
    description: "Stop answering and hand this chat to a staff member. Use for complaints, refunds, payments, anger, anything you are unsure about, or when the customer asks for a person.",
    schema: { reason: z.string().min(2).max(300) },
    run: async ({ reason }, ctx) => {
      ctx.handover = reason;
      return { handedOver: true, tellCustomer: "A team member will reply soon." };
    },
  }),

  // ── Staff only ────────────────────────────────────────────
  tool({
    name: "business_summary",
    description: "Sales, orders, bookings, quotations and leads for the last N days, from the shop's records (test orders excluded).",
    schema: { days: z.number().int().min(1).max(366).default(30) },
    permission: "ai.dashboard",
    run: async ({ days }) => {
      const since = new Date(Date.now() - days * 86400_000);
      const [paid, bookings, requests, quotations, leads, won] = await Promise.all([
        db.order.aggregate({ where: { isTest: false, paymentStatus: "paid", paidAt: { gte: since } }, _sum: { totalPaise: true }, _count: true }),
        db.booking.groupBy({ by: ["status"], where: { createdAt: { gte: since } }, _count: true }),
        db.quoteRequest.count({ where: { createdAt: { gte: since } } }),
        db.salesQuotation.groupBy({ by: ["status"], where: { createdAt: { gte: since }, supersededAt: null }, _count: true, _sum: { totalPaise: true } }),
        db.lead.groupBy({ by: ["status"], where: { createdAt: { gte: since } }, _count: true }),
        db.lead.count({ where: { status: "won", updatedAt: { gte: since } } }),
      ]);
      return {
        period: `Last ${days} days`,
        paidOrders: paid._count,
        sales: formatINR(paid._sum.totalPaise ?? 0),
        bookings: Object.fromEntries(bookings.map((b) => [b.status, b._count])),
        websiteQuoteRequests: requests,
        quotations: quotations.map((q) => ({ status: q.status, count: q._count, value: formatINR(q._sum?.totalPaise ?? 0) })),
        leadsByStatus: Object.fromEntries(leads.map((l) => [l.status, l._count])),
        leadsWon: won,
      };
    },
  }),
  tool({
    name: "stock_report",
    description: "Products that are out of stock or at/below their low-stock level, and the 10 best sellers of the last 30 days.",
    schema: {},
    permission: "products.view",
    run: async () => {
      const low = await db.$queryRaw<{ name: string; sku: string; stock: number; lowStockThreshold: number }[]>`SELECT "name","sku","stock","lowStockThreshold" FROM "Product" WHERE "isPublished" AND NOT "isDemo" AND "priceType" = 'fixed' AND "stock" <= "lowStockThreshold" ORDER BY "stock" ASC LIMIT 25`;
      const best = await db.orderItem.groupBy({ by: ["name"], where: { order: { isTest: false, paymentStatus: "paid", paidAt: { gte: new Date(Date.now() - 30 * 86400_000) } } }, _sum: { quantity: true }, orderBy: { _sum: { quantity: "desc" } }, take: 10 });
      return { lowStock: low, bestSellers30d: best.map((b) => ({ name: b.name, sold: b._sum.quantity ?? 0 })) };
    },
  }),
  tool({
    name: "leads_overview",
    description: "Open leads with status, score, interest, source, last contact and open follow-ups. Optional status filter.",
    schema: { status: z.enum(Object.keys(LEAD_STATUS) as [string, ...string[]]).optional(), limit: z.number().int().min(1).max(50).default(20) },
    permission: "leads.view",
    run: async ({ status, limit }) => {
      const rows = await db.lead.findMany({
        where: status ? { status } : { status: { in: ["new", "contacted", "qualified", "quoted"] } },
        include: { followUps: { where: { status: "open" }, select: { dueAt: true, note: true } } },
        orderBy: { updatedAt: "desc" },
        take: limit,
      });
      return rows.map((l) => ({ id: l.id, name: l.name, status: l.status, score: l.score, interest: l.interest, source: l.source, city: l.city, budget: l.budget, lastContact: l.lastContactAt?.toISOString().slice(0, 10) ?? "never", openFollowUps: l.followUps.map((f) => `${f.dueAt.toISOString().slice(0, 10)}: ${f.note.slice(0, 80)}`) }));
    },
  }),
  tool({
    name: "pending_work",
    description: "What is waiting: approvals, follow-ups due, open complaints, chats waiting for a person, bookings to confirm, website quote requests not answered.",
    schema: {},
    permission: "ai.dashboard",
    run: async () => {
      const [approvals, followUps, complaints, chats, bookings, requests] = await Promise.all([
        db.approvalRequest.count({ where: { status: "pending" } }),
        db.followUp.count({ where: { status: "open", dueAt: { lte: new Date() } } }),
        db.complaint.count({ where: { status: { in: ["open", "in_progress"] } } }),
        db.conversation.count({ where: { mode: "human", unread: { gt: 0 } } }),
        db.booking.count({ where: { status: "requested" } }),
        db.quoteRequest.count({ where: { status: { in: ["new", "reviewing"] } } }),
      ]);
      return { approvalsWaiting: approvals, followUpsDue: followUps, openComplaints: complaints, chatsWaitingForPerson: chats, bookingsToConfirm: bookings, websiteQuoteRequestsOpen: requests };
    },
  }),
  tool({
    name: "score_lead",
    description: "Record your qualification of a lead: score 0-100 (how likely to buy soon), status and a 1-2 sentence reason.",
    schema: { leadId: z.number().int(), score: z.number().int().min(0).max(100), status: z.enum(["new", "contacted", "qualified"]), reason: z.string().min(5).max(400) },
    permission: "leads.edit",
    run: async ({ leadId, score, status, reason }) => {
      const lead = await db.lead.findUnique({ where: { id: leadId } });
      if (!lead) return { saved: false, problem: "No such lead." };
      // Only moves a lead forward through the early stages; quoted, won and lost are for people to set.
      const keep = ["quoted", "won", "lost"].includes(lead.status);
      await db.lead.update({ where: { id: leadId }, data: { score, aiSummary: reason, ...(keep ? {} : { status }) } });
      return { saved: true };
    },
  }),
  tool({
    name: "plan_follow_up",
    description: "Plan the next contact with a lead, with an optional draft message (which is only sent after a person approves it).",
    schema: { leadId: z.number().int(), inDays: z.number().min(0).max(60), channel: z.enum(["whatsapp", "call", "email", "visit"]), note: z.string().min(3).max(500), draftMessage: z.string().max(1000).default("") },
    permission: "leads.edit",
    run: async ({ leadId, inDays, channel, note, draftMessage }, ctx) => {
      if (!(await db.lead.findUnique({ where: { id: leadId } }))) return { planned: false, problem: "No such lead." };
      const f = await scheduleFollowUp(leadId, { dueAt: new Date(Date.now() + inDays * 86400_000), channel, note, draft: draftMessage, createdBy: by(ctx) });
      return { planned: true, followUpId: f.id, due: f.dueAt.toISOString().slice(0, 10) };
    },
  }),
  tool({
    name: "draft_quotation",
    description:
      "Make a DRAFT quotation in Quotation Management from the price list. Give catalogue item ids from search_price_list where you can; rates come only from the saved price list (items without a saved rate are left for staff to fill). The draft is then sent to the owner for approval before it can be finalised.",
    schema: {
      customerName: z.string().min(2).max(200),
      phone: z.string().max(40).default(""),
      email: z.string().max(200).default(""),
      city: z.string().max(100).default(""),
      state: z.string().max(60).default(""),
      subject: z.string().max(250).default(""),
      items: z.array(z.object({ catalogItemId: z.number().int().optional(), name: z.string().min(2).max(200), quantity: z.number().positive().max(1_000_000), unit: z.string().max(30).optional() }).strict()).min(1).max(50),
      leadId: z.number().int().optional(),
    },
    permission: "quotations.edit",
    run: async (q, ctx) => {
      const staff = ctx.staff!;
      const state = await newEditor(staff);
      const catalog = new Map((await db.quoteCatalogItem.findMany({ where: { id: { in: q.items.flatMap((i) => i.catalogItemId ?? []) }, isActive: true } })).map((c) => [c.id, c]));
      state.customer = { ...state.customer, name: q.customerName, phone: q.phone, email: q.email, billCity: q.city, billState: q.state || state.customer.billState };
      state.subject = q.subject;
      state.internalNote = `Drafted by the AI quotation assistant for ${staff.name}. Check every line before finalising.`;
      state.items = q.items.map((i, n) => {
        const c = i.catalogItemId ? catalog.get(i.catalogItemId) : undefined;
        return {
          key: `ai${n}`,
          catalogItemId: c?.id ?? null,
          groupName: "",
          name: c?.name ?? i.name,
          description: c?.description ?? "",
          kind: (c?.kind === "service" ? "service" : "goods") as "goods" | "service",
          hsnSac: c?.hsnSac ?? "",
          unit: c?.unit ?? i.unit ?? "piece",
          quantity: String(i.quantity),
          rate: c?.pricePaise != null ? String(Math.round(c.pricePaise) / 100) : "",
          discount: "",
          gstRate: c?.gstRate != null ? String(c.gstRate) : "",
        };
      });
      const saved = await saveDraft(state, staff, { id: null, stamp: null, seeAccounts: false });
      if ("errors" in saved) return { drafted: false, problems: saved.errors };
      const missing = state.items.filter((i) => !i.rate).map((i) => i.name);
      const id = await createApproval({
        kind: "quotation_final",
        title: `Finalise quotation ${saved.number} for ${q.customerName}`,
        summary: `${q.items.length} item(s) drafted by the AI.${missing.length ? ` No saved rate for: ${missing.join(", ")} (fill these in first).` : ""}`,
        payload: { quotationId: saved.id },
        requestedBy: by(ctx),
        relatedType: "SalesQuotation",
        relatedId: String(saved.id),
      });
      ctx.approvals.push(id);
      if (q.leadId) await db.lead.updateMany({ where: { id: q.leadId, status: { in: ["new", "contacted", "qualified"] } }, data: { status: "quoted" } });
      return { drafted: true, number: saved.number, openAt: `/admin/quotation/${saved.id}/edit`, itemsWithoutRate: missing, approval: "Waiting for the owner" };
    },
  }),
  tool({
    name: "propose_marketing_post",
    description: "Prepare a social media or website post for the owner to approve. Nothing is published by the system.",
    schema: { channel: z.enum(["instagram", "facebook", "google_business", "whatsapp_status", "website_offer"]), text: z.string().min(10).max(2200), imageIdea: z.string().max(300).default("") },
    permission: "ai.assistant",
    run: async (p, ctx) => {
      const id = await createApproval({ kind: "marketing_post", title: `Marketing post for ${p.channel.replace("_", " ")}`, summary: p.text.slice(0, 500), payload: p, requestedBy: by(ctx) });
      ctx.approvals.push(id);
      return { proposed: true, approval: "Waiting for the owner" };
    },
  }),
  tool({
    name: "propose_campaign",
    description: "Prepare a bulk message campaign (many customers) for the owner to approve. Never sent without approval.",
    schema: { audience: z.string().min(3).max(300), message: z.string().min(10).max(1000), channel: z.enum(["whatsapp", "email"]) },
    permission: "ai.assistant",
    run: async (p, ctx) => {
      const id = await createApproval({ kind: "bulk_campaign", title: `${p.channel === "whatsapp" ? "WhatsApp" : "Email"} campaign: ${p.audience}`.slice(0, 200), summary: p.message, payload: p, requestedBy: by(ctx) });
      ctx.approvals.push(id);
      return { proposed: true, approval: "Waiting for the owner" };
    },
  }),
  tool({
    name: "propose_price_change",
    description: "Suggest a new shop price for a product, with the reason. The owner decides; prices never change by themselves.",
    schema: { sku: z.string().min(1).max(60), newPriceRupees: z.number().positive().max(10_000_000), reason: z.string().min(5).max(500) },
    permission: "ai.assistant",
    run: async (p, ctx) => {
      const product = await db.product.findUnique({ where: { sku: p.sku } });
      if (!product) return { proposed: false, problem: "No product with that SKU." };
      const id = await createApproval({
        kind: "price_change",
        title: `Price change: ${product.name}`,
        summary: `From ${product.pricePaise != null ? formatINR(product.pricePaise) : "no price"} to ${formatINR(Math.round(p.newPriceRupees * 100))}. ${p.reason}`,
        payload: { productId: product.id, newPricePaise: Math.round(p.newPriceRupees * 100), oldPricePaise: product.pricePaise },
        requestedBy: by(ctx),
        relatedType: "Product",
        relatedId: String(product.id),
      });
      ctx.approvals.push(id);
      return { proposed: true, approval: "Waiting for the owner" };
    },
  }),
  tool({
    name: "propose_discount",
    description: "Suggest a discount for a lead or customer, with the reason. Only the owner can agree to discounts.",
    schema: { leadId: z.number().int().optional(), customer: z.string().min(2).max(200), percent: z.number().min(0.5).max(50), reason: z.string().min(5).max(500) },
    permission: "ai.assistant",
    run: async (p, ctx) => {
      const id = await createApproval({ kind: "discount", title: `Discount of ${p.percent}% for ${p.customer}`, summary: p.reason, payload: p, requestedBy: by(ctx), relatedType: p.leadId ? "Lead" : "", relatedId: p.leadId ? String(p.leadId) : "" });
      ctx.approvals.push(id);
      return { proposed: true, approval: "Waiting for the owner" };
    },
  }),
];

export const toolByName = new Map(TOOLS.map((t) => [t.name, t]));

/** Whether this run may use the tool: customers only the open ones, staff those their role allows. */
export function allowed(t: Tool, staff: StaffUser | null) {
  if (!t.permission) return true;
  return !!staff && hasPermission(staff.permissions, t.permission);
}

/** The tool list sent to Claude, in a fixed order (keeps the prompt cache valid). */
export function toolDefinitions(names: string[], staff: StaffUser | null): Anthropic.Beta.BetaTool[] {
  return names
    .map((n) => toolByName.get(n)!)
    .filter((t) => t && allowed(t, staff))
    .map((t) => {
      const { $schema: _s, ...schema } = z.toJSONSchema(t.schema) as Record<string, unknown>;
      return { name: t.name, description: t.description, input_schema: { type: "object", ...schema } as Anthropic.Beta.BetaTool.InputSchema };
    });
}

/** Runs one tool call: checks permission and input, never throws (problems go back to the model as an error result). */
export async function runTool(name: string, input: unknown, ctx: RunContext): Promise<{ content: string; isError: boolean }> {
  const t = toolByName.get(name);
  if (!t || !allowed(t, ctx.staff)) return { content: `Tool ${name} is not available here.`, isError: true };
  const parsed = t.schema.safeParse(input ?? {});
  if (!parsed.success) return { content: `Invalid input: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`, isError: true };
  ctx.toolsUsed.push(name);
  try {
    const out = JSON.stringify(await t.run(parsed.data as never, ctx));
    ctx.evidence.push(out);
    return { content: out, isError: false };
  } catch (e) {
    console.error(`AI tool ${name} failed:`, e);
    // Details of a fault are for staff only; a customer's assistant could repeat them in the chat.
    return { content: ctx.staff ? `The tool failed: ${(e as Error).message}`.slice(0, 300) : "The tool failed. Say a team member will help.", isError: true };
  }
}

