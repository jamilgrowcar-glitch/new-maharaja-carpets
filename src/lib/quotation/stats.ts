import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { addDays, isYmd } from "@/lib/booking-dates";
import { db } from "@/lib/db";
import { statusOf, type QuoteStatus } from "./labels";
import { today } from "./server";

/**
 * Figures for the dashboard and reports. A quotation and its revisions are one piece of business, so only
 * the newest finalised version counts. Drafts are counted apart: nobody has received them yet.
 */

export type Filters = { q?: string; status?: string; from?: string; to?: string; customer?: number };
const LIVE = ["final", "sent"];

/** Database filter for a status people see. */
function statusWhere(status: string | undefined, now: string): Prisma.SalesQuotationWhereInput {
  switch (status) {
    case "draft": return { status: "draft" };
    case "pending": return { status: { in: LIVE }, supersededAt: null, validUntil: { gte: now } };
    case "final": case "sent": return { status, supersededAt: null, validUntil: { gte: now } };
    case "accepted": case "rejected": return { status, supersededAt: null };
    case "expired": return { status: { in: LIVE }, supersededAt: null, validUntil: { lt: now } };
    case "revised": return { supersededAt: { not: null } };
    case "approval": return { status: "draft", approval: "requested" };
    default: return {};
  }
}

export function whereFrom(f: Filters): Prisma.SalesQuotationWhereInput {
  const and: Prisma.SalesQuotationWhereInput[] = [statusWhere(f.status, today())];
  for (const w of (f.q ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 6)) {
    and.push({ OR: ["number", "customerName", "contactPerson", "phone", "email", "subject", "reference", "customerRef"].map((k) => ({ [k]: { contains: w, mode: "insensitive" as const } })) });
  }
  if (f.from && isYmd(f.from)) and.push({ date: { gte: f.from } });
  if (f.to && isYmd(f.to)) and.push({ date: { lte: f.to } });
  if (f.customer) and.push({ contactId: f.customer });
  return { AND: and };
}

export const listSelect = { id: true, number: true, revision: true, status: true, approval: true, supersededAt: true, date: true, validUntil: true, customerName: true, contactId: true, subject: true, preparedBy: true, totalPaise: true } satisfies Prisma.SalesQuotationSelect;
export type ListRow = Prisma.SalesQuotationGetPayload<{ select: typeof listSelect }>;

export const PAGE = 25;
export async function listQuotations(f: Filters, page = 1) {
  const where = whereFrom(f);
  const [rows, count] = await Promise.all([db.salesQuotation.findMany({ where, select: listSelect, orderBy: [{ date: "desc" }, { id: "desc" }], skip: (page - 1) * PAGE, take: PAGE }), db.salesQuotation.count({ where })]);
  return { rows, count, pages: Math.max(1, Math.ceil(count / PAGE)) };
}

export type Tally = { count: number; value: number };
const zero = (): Tally => ({ count: 0, value: 0 });
const put = (t: Tally, value: number) => { t.count++; t.value += value; };
/** Customers are matched by the saved customer, or by name when the quotation isn't linked to one. */
const who = (q: { contactId: number | null; customerName: string }) => (q.contactId ? `#${q.contactId}` : q.customerName.trim().toLowerCase());

const statSelect = { status: true, validUntil: true, supersededAt: true, totalPaise: true, taxPaise: true, date: true, contactId: true, customerName: true, preparedBy: true } satisfies Prisma.SalesQuotationSelect;

export async function summary(range: { from?: string; to?: string } = {}) {
  const now = today();
  const rows = await db.salesQuotation.findMany({ where: whereFrom(range), select: statSelect });
  const by: Record<QuoteStatus, Tally> = { draft: zero(), final: zero(), sent: zero(), accepted: zero(), rejected: zero(), expired: zero(), revised: zero() };
  const total = zero();
  const asked = new Set<string>();
  const won = new Set<string>();
  const customers = new Map<string, Tally & { name: string; id: number | null; won: number }>();
  const staff = new Map<string, Tally & { won: Tally }>();
  const months = new Map<string, { quoted: Tally; accepted: Tally }>();
  for (const q of rows) {
    const s = statusOf(q, now);
    put(by[s], q.totalPaise);
    if (s === "draft" || s === "revised") continue;
    put(total, q.totalPaise);
    const k = who(q);
    asked.add(k);
    if (s === "accepted") won.add(k);
    const c = customers.get(k) ?? { ...zero(), name: q.customerName, id: q.contactId, won: 0 };
    put(c, q.totalPaise);
    if (s === "accepted") c.won += q.totalPaise;
    customers.set(k, c);
    const p = staff.get(q.preparedBy || "Not given") ?? { ...zero(), won: zero() };
    put(p, q.totalPaise);
    if (s === "accepted") put(p.won, q.totalPaise);
    staff.set(q.preparedBy || "Not given", p);
    const m = months.get(q.date.slice(0, 7)) ?? { quoted: zero(), accepted: zero() };
    put(m.quoted, q.totalPaise);
    if (s === "accepted") put(m.accepted, q.totalPaise);
    months.set(q.date.slice(0, 7), m);
  }
  const top = <T extends Tally>(m: Map<string, T>) => [...m.entries()].map(([key, v]) => ({ key, ...v })).sort((a, b) => b.value - a.value);
  return {
    by, total,
    pending: { count: by.final.count + by.sent.count, value: by.final.value + by.sent.value },
    customersAsked: asked.size, customersWon: won.size,
    conversion: asked.size ? Math.round((won.size / asked.size) * 100) : null,
    customers: top(customers), staff: top(staff), months,
  };
}
export type Summary = Awaited<ReturnType<typeof summary>>;

/** Every month from the first to the last, also those without quotations. */
export function monthSeries(months: Summary["months"], from: string, to: string) {
  const out: { month: string; label: string; quoted: number; accepted: number; count: number }[] = [];
  for (let d = `${from.slice(0, 7)}-01`; d <= to && out.length < 72; d = `${addDays(d, 31).slice(0, 7)}-01`) {
    const m = months.get(d.slice(0, 7));
    const [y, mm] = d.split("-").map(Number);
    out.push({ month: d.slice(0, 7), label: `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][mm - 1]} ${String(y).slice(2)}`, quoted: m?.quoted.value ?? 0, accepted: m?.accepted.value ?? 0, count: m?.quoted.count ?? 0 });
  }
  return out;
}

/** What was quoted, by category and by product. Values are before GST and after discount. */
export async function itemFigures(range: { from: string; to: string }) {
  const now = today();
  const items = await db.salesQuotationItem.findMany({
    where: { quotation: { date: { gte: range.from, lte: range.to }, status: { not: "draft" }, supersededAt: null } },
    select: { name: true, groupName: true, taxablePaise: true, quotation: { select: { id: true, status: true, validUntil: true, supersededAt: true } } },
  });
  const tally = (key: (i: (typeof items)[number]) => string) => {
    const m = new Map<string, { key: string; quotations: Set<number>; value: number; won: number }>();
    for (const i of items) {
      const k = key(i);
      const t = m.get(k) ?? { key: k, quotations: new Set<number>(), value: 0, won: 0 };
      t.quotations.add(i.quotation.id);
      t.value += i.taxablePaise;
      if (statusOf(i.quotation, now) === "accepted") t.won += i.taxablePaise;
      m.set(k, t);
    }
    return [...m.values()].map((t) => ({ key: t.key, count: t.quotations.size, value: t.value, won: t.won })).sort((a, b) => b.value - a.value);
  };
  return { categories: tally((i) => i.groupName || "Custom items"), products: tally((i) => i.name) };
}
