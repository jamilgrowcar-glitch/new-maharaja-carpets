import Link from "next/link";
import { formatINR } from "@/lib/money";
import { stackLabels } from "@/lib/stack-table";
import { BASE, STATUS, dmy, statusOf, type QuoteStatus } from "@/lib/quotation/labels";
import type { ListRow } from "@/lib/quotation/stats";

/** Page title with the double rule of the printed letterhead. */
export function QuoteHead({ title, children, actions }: { title: React.ReactNode; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="border-b-2 border-forest pb-1">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-forest/50 pb-4">
        <div className="min-w-0">
          <h1 className="text-4xl [overflow-wrap:anywhere]">{title}</h1>
          {children && <div className="mt-1 text-stone">{children}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export const StatusBadge = ({ status }: { status: QuoteStatus }) => <span className={`inline-block whitespace-nowrap rounded-pill px-2.5 py-0.5 text-xs font-semibold ${STATUS[status].tone}`}>{STATUS[status].label}</span>;

export function Notice({ children, tone = "ok" }: { children: React.ReactNode; tone?: "ok" | "warn" }) {
  return <div role="status" className={`mt-4 rounded-md border p-4 text-sm ${tone === "ok" ? "border-forest/30 bg-white text-forest-deep" : "border-gold bg-gold-soft/25 text-charcoal"}`}>{children}</div>;
}

export function QuotationTable({ rows, today, empty }: { rows: ListRow[]; today: string; empty: React.ReactNode }) {
  const heads = ["Quotation", "Customer", "Date", "Valid until", "Total", "Status"];
  return (
    <div className="panel stack-wrap overflow-x-auto">
      <table className="stack-table w-full text-left text-sm" style={stackLabels("", ...heads.slice(1))}>
        <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
          <tr>{heads.map((h) => <th key={h} scope="col" className={`px-4 py-3 ${h === "Total" ? "text-right" : ""}`}>{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-ivory-deep">
          {rows.map((q) => (
            <tr key={q.id}>
              <td className="px-4 py-3">
                <Link href={`${BASE}/${q.id}`} className="font-semibold text-forest underline-offset-4 hover:underline">{q.number}</Link>
                {q.subject && <span className="block max-w-72 text-xs text-stone">{q.subject}</span>}
              </td>
              <td className="px-4 py-3">{q.contactId ? <Link href={`${BASE}/customers/${q.contactId}`} className="underline-offset-4 hover:underline">{q.customerName}</Link> : q.customerName}</td>
              <td className="whitespace-nowrap px-4 py-3 tabular-nums">{dmy(q.date)}</td>
              <td className="whitespace-nowrap px-4 py-3 tabular-nums">{dmy(q.validUntil)}</td>
              <td className="whitespace-nowrap px-4 py-3 tabular-nums md:text-right">{formatINR(q.totalPaise)}</td>
              <td className="px-4 py-3">
                <StatusBadge status={statusOf(q, today)} />
                {q.status === "draft" && q.approval !== "none" && <span className="mt-1 block text-xs text-stone">{{ requested: "Waiting for approval", approved: "Approved", returned: "Sent back" }[q.approval]}</span>}
              </td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-stone">{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

const FILTERS: [string, string][] = [["", "All statuses"], ["draft", "Draft"], ["approval", "Waiting for approval"], ["pending", "Pending (finalised or sent)"], ["sent", "Sent"], ["accepted", "Accepted"], ["rejected", "Rejected"], ["expired", "Expired"], ["revised", "Replaced by a revision"]];

/** Search and filters. `hidden` keeps other settings of the address, e.g. the customer. */
export function QuotationFilter({ action, values, hidden = {} }: { action: string; values: { q?: string; status?: string; from?: string; to?: string }; hidden?: Record<string, string> }) {
  const any = Boolean(values.q || values.status || values.from || values.to);
  return (
    <form role="search" action={action} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.1fr)_9.5rem_9.5rem_auto]">
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div>
        <label htmlFor="qf-q" className="field-label">Search</label>
        <input id="qf-q" name="q" type="search" defaultValue={values.q} placeholder="Number, customer, phone or subject" className="input" />
      </div>
      <div>
        <label htmlFor="qf-s" className="field-label">Status</label>
        <select id="qf-s" name="status" defaultValue={values.status ?? ""} className="input">{FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      <div>
        <label htmlFor="qf-f" className="field-label">From date</label>
        <input id="qf-f" name="from" type="date" defaultValue={values.from} className="input" />
      </div>
      <div>
        <label htmlFor="qf-t" className="field-label">To date</label>
        <input id="qf-t" name="to" type="date" defaultValue={values.to} className="input" />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary btn-sm">Search</button>
        {any && <Link href={`${action}${Object.keys(hidden).length ? `?${new URLSearchParams(hidden)}` : ""}`} className="btn btn-sm text-forest underline underline-offset-4">Clear</Link>}
      </div>
    </form>
  );
}

export function Pager({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages < 2) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-4 text-sm">
      {page > 1 ? <Link href={href(page - 1)} className="btn btn-outline btn-sm">Previous</Link> : <span />}
      <span className="text-stone">Page {page} of {pages}</span>
      {page < pages ? <Link href={href(page + 1)} className="btn btn-outline btn-sm">Next</Link> : <span />}
    </nav>
  );
}
