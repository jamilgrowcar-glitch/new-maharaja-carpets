import type { Metadata } from "next";
import { Download } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { istParts } from "@/lib/booking-dates";
import { PERIODS, resolvePeriod } from "@/lib/report-periods";
import { salesReport, serviceReport } from "@/lib/reports";
import { formatINR } from "@/lib/money";
import { BOOKING_STATUS_LABEL } from "@/lib/booking-labels";
import { QUOTE_STATUS_LABEL } from "@/lib/quote-labels";

export const metadata: Metadata = { title: "Reports" };

type Props = { searchParams: Promise<Record<string, string | undefined>> };

const DIVISION: Record<string, string> = { flooring: "Flooring, blinds and carpets", installation: "Installation", interiors: "Interior projects", furniture: "Furniture repair", cleaning: "Cleaning" };

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="panel p-5">
      <p className="text-sm text-stone">{label}</p>
      <p className="mt-1 font-display text-3xl font-semibold text-forest-deep">{value}</p>
      {note && <p className="mt-1 text-xs text-stone">{note}</p>}
    </div>
  );
}

function Counts({ title, rows, labels }: { title: string; rows: { key: string; n: number }[]; labels: Record<string, string> }) {
  return (
    <div>
      <h3 className="font-sans text-sm font-semibold text-forest-deep">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-1 text-sm text-stone">None</p>
      ) : (
        <ul className="mt-1 space-y-1 text-sm">
          {rows.sort((a, b) => b.n - a.n).map((r) => <li key={r.key} className="flex justify-between gap-4"><span>{labels[r.key] ?? r.key}</span><span className="tabular-nums">{r.n}</span></li>)}
        </ul>
      )}
    </div>
  );
}

export default async function ReportsPage({ searchParams }: Props) {
  await requireStaff("reports.view");
  const sp = await searchParams;
  const today = istParts(new Date()).ymd;
  const p = resolvePeriod(sp.period, today, sp.from, sp.to);
  const [sales, svc] = await Promise.all([salesReport(p), serviceReport(p)]);
  const t = sales.totals;
  const max = Math.max(1, ...sales.series.map((s) => s.total));
  const qs = `period=${p.key}${p.key === "custom" ? `&from=${p.from}&to=${p.to}` : ""}`;
  const monthLabel = (k: string) => new Date(`${k}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
  const dayLabel = (k: string) => new Date(`${k}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

  return (
    <div>
      <h1 className="text-4xl">Reports</h1>
      <p className="mt-1 text-stone">Test orders and test payments are never counted. Sales are counted on the date the payment was confirmed.</p>

      <form className="mt-6 flex flex-wrap items-end gap-3" aria-label="Report period">
        <div>
          <label htmlFor="period" className="field-label">Period</label>
          <select id="period" name="period" defaultValue={p.key} className="input">
            {Object.entries(PERIODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="from" className="field-label">From (custom)</label>
          <input id="from" name="from" type="date" defaultValue={p.from} className="input" />
        </div>
        <div>
          <label htmlFor="to" className="field-label">To (custom)</label>
          <input id="to" name="to" type="date" defaultValue={p.to} className="input" />
        </div>
        <button type="submit" className="btn btn-primary btn-sm">Show</button>
      </form>
      <p className="mt-3 text-sm text-stone">Showing <strong className="text-charcoal">{p.label}</strong>: {dayLabel(p.from)} – {dayLabel(p.to)}</p>

      <section className="mt-6" aria-labelledby="sales-title">
        <h2 id="sales-title" className="sr-only">Sales</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Sales (incl. GST)" value={formatINR(t.total)} note={`${t.count} paid ${t.count === 1 ? "order" : "orders"}${t.fromQuotes ? `, ${t.fromQuotes} from quotations` : ""}`} />
          <Stat label="Average order" value={t.count ? formatINR(Math.round(t.total / t.count)) : "–"} note={t.discounted ? `${formatINR(t.discount)} given in discounts on ${t.discounted} ${t.discounted === 1 ? "order" : "orders"}` : undefined} />
          <Stat label="GST collected" value={formatINR(t.cgst + t.sgst + t.igst)} note={`CGST ${formatINR(t.cgst)} · SGST ${formatINR(t.sgst)} · IGST ${formatINR(t.igst)}`} />
          <Stat label="Refunded" value={formatINR(t.refunded)} note={`${t.refundedCount} ${t.refundedCount === 1 ? "order" : "orders"} paid in this period, later refunded (not in sales)`} />
        </div>
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <section className="panel p-6" aria-labelledby="trend-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="trend-title" className="text-2xl">Sales by {sales.byMonth ? "month" : "day"}</h2>
            <a href={`/admin/reports/export/orders?${qs}`} className="btn btn-outline btn-sm"><Download className="size-4" aria-hidden="true" /> Orders CSV</a>
          </div>
          {sales.series.length === 0 ? (
            <p className="mt-4 text-sm text-stone">No paid orders in this period.</p>
          ) : (
            <table className="mt-4 w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-stone">
                <tr><th scope="col" className="py-2 pr-3">{sales.byMonth ? "Month" : "Date"}</th><th scope="col" className="w-1/2 py-2 pr-3"><span className="sr-only">Bar</span></th><th scope="col" className="py-2 pr-3 text-right">Orders</th><th scope="col" className="py-2 text-right">Sales</th></tr>
              </thead>
              <tbody className="divide-y divide-ivory-deep">
                {sales.series.map((s) => (
                  <tr key={s.key} className="group">
                    <td className="whitespace-nowrap py-2 pr-3">{sales.byMonth ? monthLabel(s.key) : dayLabel(s.key)}</td>
                    <td className="py-2 pr-3" aria-hidden="true">
                      <div className="h-3 rounded-r-[4px] bg-forest transition-colors group-hover:bg-forest-deep" style={{ width: `${Math.max(1, (s.total / max) * 100)}%` }} />
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{s.count}</td>
                    <td className="py-2 text-right tabular-nums">{formatINR(s.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="panel p-6" aria-labelledby="top-title">
          <h2 id="top-title" className="text-2xl">Top products</h2>
          {sales.top.length === 0 ? (
            <p className="mt-4 text-sm text-stone">No sales in this period.</p>
          ) : (
            <ol className="mt-4 space-y-2 text-sm">
              {sales.top.map((r, i) => (
                <li key={`${r.sku}-${r.name}`} className="flex justify-between gap-4">
                  <span><span className="text-stone">{i + 1}.</span> {r.name} <span className="text-xs text-stone">× {r.quantity}</span></span>
                  <span className="tabular-nums">{formatINR(r.total)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="panel mt-6 p-6" aria-labelledby="gst-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="gst-title" className="text-2xl">GST summary</h2>
            <p className="text-sm text-stone">Products sold in paid orders, by GST rate. Delivery charges are listed separately. Check with your accountant before filing.</p>
          </div>
          <a href={`/admin/reports/export/gst?${qs}`} className="btn btn-outline btn-sm"><Download className="size-4" aria-hidden="true" /> GST lines CSV</a>
        </div>
        <table className="mt-4 w-full max-w-2xl text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-stone">
            <tr><th scope="col" className="py-2">GST rate</th><th scope="col" className="py-2 text-right">Taxable value</th><th scope="col" className="py-2 text-right">GST</th></tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {sales.gst.map((g) => <tr key={g.rate}><td className="py-2">{g.rate}%</td><td className="py-2 text-right tabular-nums">{formatINR(g.taxable)}</td><td className="py-2 text-right tabular-nums">{formatINR(g.tax)}</td></tr>)}
            {sales.gst.length === 0 && <tr><td colSpan={3} className="py-3 text-stone">Nothing in this period.</td></tr>}
          </tbody>
          {sales.gst.length > 0 && (
            <tfoot className="border-t border-charcoal/30 font-semibold">
              <tr><td className="py-2">Products total</td><td className="py-2 text-right tabular-nums">{formatINR(sales.gst.reduce((s, g) => s + g.taxable, 0))}</td><td className="py-2 text-right tabular-nums">{formatINR(sales.gst.reduce((s, g) => s + g.tax, 0))}</td></tr>
            </tfoot>
          )}
        </table>
        <p className="mt-2 text-sm text-stone">Delivery charges collected: {formatINR(t.delivery)}</p>
      </section>

      <section className="panel mt-6 p-6" aria-labelledby="svc-title">
        <h2 id="svc-title" className="text-2xl">Bookings and quotations</h2>
        <p className="text-sm text-stone">Counted by the date they were received.</p>
        <div className="mt-4 grid gap-6 md:grid-cols-3">
          <div className="space-y-4">
            <p className="text-sm">Bookings received: <strong>{svc.bookings.total}</strong></p>
            <Counts title="By service type" rows={svc.bookings.byDivision} labels={DIVISION} />
          </div>
          <Counts title="Bookings by current status" rows={svc.bookings.byStatus} labels={BOOKING_STATUS_LABEL} />
          <div className="space-y-4">
            <p className="text-sm">Quote requests received: <strong>{svc.quotes.requests}</strong></p>
            <p className="text-sm">Quotations sent: <strong>{svc.quotes.sent}</strong> · approved: <strong>{svc.quotes.approved}</strong> ({formatINR(svc.quotes.approvedValue)})</p>
            <Counts title="Requests by current status" rows={svc.quotes.byStatus} labels={QUOTE_STATUS_LABEL} />
          </div>
        </div>
        <a href={`/admin/reports/export/bookings?${qs}`} className="btn btn-outline btn-sm mt-5"><Download className="size-4" aria-hidden="true" /> Bookings CSV</a>
      </section>
    </div>
  );
}
