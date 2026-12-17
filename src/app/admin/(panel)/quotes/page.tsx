import type { Metadata } from "next";
import Link from "next/link";
import { Settings } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { QuoteStatusBadge } from "@/components/quotes/QuoteBits";
import { dateTimeIN } from "@/components/orders/OrderBits";
import { formatINR } from "@/lib/money";
import { OPEN_QUOTE_STATUSES, PROJECT_TYPES, QUOTE_STATUS_LABEL } from "@/lib/quote-labels";
import { stackLabels } from "@/lib/stack-table";

export const metadata: Metadata = { title: "Quotations" };

type Props = { searchParams: Promise<{ status?: string; type?: string; q?: string; mine?: string; page?: string }> };
const PER_PAGE = 30;

export default async function AdminQuotesPage({ searchParams }: Props) {
  const staff = await requireStaff("quotes.view");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const status = sp.status ?? "open";
  const q = (sp.q ?? "").trim();

  const where: Prisma.QuoteRequestWhereInput = {
    ...(status === "open" ? { status: { in: OPEN_QUOTE_STATUSES } } : status !== "all" && QUOTE_STATUS_LABEL[status] ? { status } : {}),
    ...(sp.type && PROJECT_TYPES[sp.type] ? { projectType: sp.type } : {}),
    ...(sp.mine ? { assignedToId: staff.id } : {}),
    ...(q ? { OR: [{ number: { contains: q.toUpperCase(), mode: "insensitive" as const } }, { customerName: { contains: q, mode: "insensitive" as const } }, { companyName: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q, mode: "insensitive" as const } }, { email: { contains: q.toLowerCase(), mode: "insensitive" as const } }, { siteCity: { contains: q, mode: "insensitive" as const } }] } : {}),
  };
  const [rows, total, counts] = await Promise.all([
    db.quoteRequest.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: { assignedTo: { select: { name: true } }, quotations: { orderBy: { version: "desc" }, take: 1, select: { version: true, status: true, totalPaise: true } }, _count: { select: { files: true } } },
    }),
    db.quoteRequest.count({ where }),
    db.quoteRequest.groupBy({ by: ["status"], _count: true }),
  ]);
  const countOf = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const href = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ status, type: sp.type, q: q || undefined, mine: sp.mine, ...o }).filter((e): e is [string, string] => Boolean(e[1])));
    return `/admin/quotes?${p}`;
  };
  const tabs: [string, string][] = [["open", "Open"], ["new", "New"], ["changes_requested", "Changes asked"], ["quoted", "Awaiting customer"], ["approved", "Approved"], ["converted", "Converted"], ["all", "All"]];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Quotations</h1>
          <p className="mt-1 text-stone">Requests from customers, the quotations you send, and their approval.</p>
        </div>
        {can(staff, "quotes.edit") && (
          <Link href="/admin/quotes/settings" className="btn btn-outline btn-sm"><Settings className="size-4" aria-hidden="true" /> Validity and terms</Link>
        )}
      </div>

      <nav aria-label="Filter by status" className="mt-6 flex flex-wrap gap-2">
        {tabs.map(([k, label]) => (
          <Link key={k} href={href({ status: k, page: undefined })} aria-current={status === k ? "page" : undefined} className={`rounded-pill px-3 py-1.5 text-sm ${status === k ? "bg-forest text-white" : "bg-white text-charcoal hover:bg-ivory-deep"}`}>
            {label}
            {k !== "open" && k !== "all" && <span className="ml-1 opacity-70">{countOf(k)}</span>}
          </Link>
        ))}
      </nav>

      <form className="mt-4 flex flex-wrap items-end gap-3" action="/admin/quotes">
        <input type="hidden" name="status" value={status} />
        <div>
          <label htmlFor="qf-q" className="field-label">Search</label>
          <input id="qf-q" name="q" defaultValue={q} placeholder="QT number, name, phone, city" className="input w-64" />
        </div>
        <div>
          <label htmlFor="qf-type" className="field-label">Project</label>
          <select id="qf-type" name="type" defaultValue={sp.type ?? ""} className="input">
            <option value="">All projects</option>
            {Object.entries(PROJECT_TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
          </select>
        </div>
        <label className="flex h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="mine" value="1" defaultChecked={Boolean(sp.mine)} className="size-4 accent-forest" /> Assigned to me
        </label>
        <button type="submit" className="btn btn-outline btn-sm h-11">Filter</button>
      </form>

      <div className="mt-6 stack-wrap overflow-x-auto rounded-card border border-ivory-deep bg-white">
        <table className="stack-table w-full text-left text-sm" style={stackLabels("", "Customer", "Project", "Latest quotation", "Status", "Updated")}>
          <thead className="border-b border-ivory-deep bg-ivory text-xs uppercase tracking-wide text-stone">
            <tr>
              <th scope="col" className="px-4 py-3">Request</th>
              <th scope="col" className="px-4 py-3">Customer</th>
              <th scope="col" className="px-4 py-3">Project</th>
              <th scope="col" className="px-4 py-3">Latest quotation</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-stone">No quotation requests here.</td></tr>
            )}
            {rows.map((r) => {
              const latest = r.quotations[0];
              return (
                <tr key={r.id} className="align-top hover:bg-ivory/60">
                  <td className="px-4 py-3">
                    <Link href={`/admin/quotes/${r.id}`} className="font-semibold text-forest underline-offset-4 hover:underline">{r.number}</Link>
                    {r._count.files > 0 && <span className="block text-xs text-stone">{r._count.files} file{r._count.files > 1 ? "s" : ""}</span>}
                  </td>
                  <td className="px-4 py-3">
                    {r.companyName || r.customerName}
                    <span className="block text-xs text-stone">{r.siteCity} · {r.phone}</span>
                  </td>
                  <td className="px-4 py-3">
                    {PROJECT_TYPES[r.projectType]?.label ?? r.projectType}
                    {r.siteVisit && <span className="block text-xs text-gold-ink">Site visit asked</span>}
                  </td>
                  <td className="px-4 py-3">
                    {latest ? <>v{latest.version} · {formatINR(latest.totalPaise)}<span className="block"><QuoteStatusBadge status={latest.status} quotation /></span></> : <span className="text-stone">None yet</span>}
                  </td>
                  <td className="px-4 py-3">
                    <QuoteStatusBadge status={r.status} />
                    {r.assignedTo && <span className="block text-xs text-stone">{r.assignedTo.name}</span>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-stone">{dateTimeIN(r.updatedAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {total > PER_PAGE && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm">
          <span className="text-stone">{(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, total)} of {total}</span>
          <span className="flex gap-2">
            {page > 1 && <Link href={href({ page: String(page - 1) })} className="btn btn-outline btn-sm">Previous</Link>}
            {page * PER_PAGE < total && <Link href={href({ page: String(page + 1) })} className="btn btn-outline btn-sm">Next</Link>}
          </span>
        </nav>
      )}
    </div>
  );
}
