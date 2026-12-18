import Link from "next/link";
import { Plus } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { formatINR } from "@/lib/money";
import { BASE } from "@/lib/quotation/labels";
import { today } from "@/lib/quotation/server";
import { listQuotations, monthSeries, summary } from "@/lib/quotation/stats";
import { addDays } from "@/lib/booking-dates";
import { Notice, QuotationFilter, QuotationTable, QuoteHead } from "@/components/quotation/Bits";
import { MonthChart } from "@/components/quotation/Charts";

type Props = { searchParams: Promise<Record<string, string | undefined>> };

function Tile({ label, value, note, href }: { label: string; value: string; note: string; href?: string }) {
  const body = (
    <>
      <p className="text-sm text-stone">{label}</p>
      <p className="mt-1 font-display text-xl font-semibold leading-none sm:text-3xl text-forest-deep tabular-nums">{value}</p>
      <p className="mt-1.5 text-xs text-stone">{note}</p>
    </>
  );
  return href ? <Link href={href} className="panel block p-4 transition-colors hover:border-forest">{body}</Link> : <div className="panel p-4">{body}</div>;
}

export default async function QuotationDashboard({ searchParams }: Props) {
  const staff = await requireStaff("quotations.view");
  const sp = await searchParams;
  const now = today();
  const filter = { q: sp.q, status: sp.status, from: sp.from, to: sp.to };
  const [all, recent, waiting] = await Promise.all([summary(), listQuotations(filter), listQuotations({ status: "approval" })]);
  const months = monthSeries(all.months, addDays(`${now.slice(0, 7)}-01`, -334), now);
  const month = months.at(-1)!;
  const filtered = Object.values(filter).some(Boolean);
  const to = (s: string) => `${BASE}/history?status=${s}`;
  const count = (n: number) => `${n} ${n === 1 ? "quotation" : "quotations"}`;
  return (
    <div>
      <QuoteHead title="Quotation Dashboard" actions={can(staff, "quotations.edit") && <Link href={`${BASE}/new`} className="btn btn-primary"><Plus className="size-4" aria-hidden="true" /> Create new quotation</Link>}>
        Revised quotations count once, with their newest version. Drafts are not in the totals.
      </QuoteHead>
      {waiting.count > 0 && <Notice tone="warn"><Link href={to("approval")} className="font-semibold underline underline-offset-4">{count(waiting.count)} waiting for approval</Link></Notice>}

      <section aria-label="Key figures" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Total quotations" value={String(all.total.count)} note={`${all.by.draft.count} more in draft`} href={`${BASE}/history`} />
        <Tile label="Total value" value={formatINR(all.total.value)} note="Including GST" />
        <Tile label={`This month (${month.label})`} value={formatINR(month.quoted)} note={count(month.count)} />
        <Tile label="Conversion rate" value={all.conversion == null ? "–" : `${all.conversion}%`} note={all.conversion == null ? "No quotations yet" : `${all.customersWon} of ${all.customersAsked} customers accepted`} />
        <Tile label="Accepted" value={String(all.by.accepted.count)} note={formatINR(all.by.accepted.value)} href={to("accepted")} />
        <Tile label="Pending" value={String(all.pending.count)} note={formatINR(all.pending.value)} href={to("pending")} />
        <Tile label="Rejected" value={String(all.by.rejected.count)} note={formatINR(all.by.rejected.value)} href={to("rejected")} />
        <Tile label="Expired" value={String(all.by.expired.count)} note={formatINR(all.by.expired.value)} href={to("expired")} />
      </section>

      <section className="panel mt-6 p-5 md:p-6" aria-labelledby="m-title">
        <h2 id="m-title" className="text-2xl">Value by month</h2>
        <p className="text-sm text-stone">The last 12 months, by the date on the quotation.</p>
        <MonthChart data={months} />
      </section>

      <section className="mt-8" aria-labelledby="r-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="r-title" className="text-2xl">{filtered ? `Found: ${count(recent.count)}` : "Recent quotations"}</h2>
          <Link href={`${BASE}/history`} className="text-sm font-semibold text-forest underline underline-offset-4">Open the full history</Link>
        </div>
        <div className="my-4"><QuotationFilter action={BASE} values={filter} /></div>
        <QuotationTable rows={recent.rows.slice(0, filtered ? 25 : 8)} today={now} empty={filtered ? "No quotation matches. Change the search or clear it." : "No quotations yet. Create the first one."} />
        {filtered && recent.count > 25 && <p className="mt-3 text-sm text-stone">Showing the newest 25. Use the full history to see all.</p>}
      </section>
    </div>
  );
}