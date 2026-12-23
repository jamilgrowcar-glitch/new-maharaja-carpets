import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { formatINR } from "@/lib/money";
import { PERIODS, resolvePeriod } from "@/lib/report-periods";
import { BASE, dmy } from "@/lib/quotation/labels";
import { today } from "@/lib/quotation/server";
import { itemFigures, monthSeries, summary, type Tally } from "@/lib/quotation/stats";
import { QuoteHead, StatusBadge } from "@/components/quotation/Bits";
import { BarList, MonthChart } from "@/components/quotation/Charts";

export const metadata: Metadata = { title: "Reports & Analytics" };

export default async function Reports({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("quotations.view");
  const sp = await searchParams;
  const p = resolvePeriod(sp.period ?? "fy", today(), sp.from, sp.to);
  const [s, items] = await Promise.all([summary(p), itemFigures(p)]);
  const qs = `period=${p.key}${p.key === "custom" ? `&from=${p.from}&to=${p.to}` : ""}`;
  const decided = s.by.accepted.count + s.by.rejected.count;
  const n = (x: number) => `${x} ${x === 1 ? "quotation" : "quotations"}`;
  const status: [Parameters<typeof StatusBadge>[0]["status"], Tally][] = [["accepted", s.by.accepted], ["sent", s.by.sent], ["final", s.by.final], ["rejected", s.by.rejected], ["expired", s.by.expired]];
  const dl = (what: string, label: string) => <span className="flex gap-2"><a href={`${BASE}/export/${what}?${qs}`} download className="btn btn-outline btn-sm"><Download className="size-4" aria-hidden="true" /> {label} Excel</a><a href={`${BASE}/export/${what}?${qs}&as=csv`} download className="btn btn-outline btn-sm">CSV</a></span>;
  return (
    <div>
      <QuoteHead title="Reports & Analytics">By the date on the quotation. A revised quotation counts once, with its newest version. Drafts are left out.</QuoteHead>
      <form className="mt-6 flex flex-wrap items-end gap-3" aria-label="Report period">
        <div><label htmlFor="period" className="field-label">Period</label><select id="period" name="period" defaultValue={p.key} className="input">{Object.entries(PERIODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div><label htmlFor="from" className="field-label">From (custom)</label><input id="from" name="from" type="date" defaultValue={p.from} className="input" /></div>
        <div><label htmlFor="to" className="field-label">To (custom)</label><input id="to" name="to" type="date" defaultValue={p.to} className="input" /></div>
        <button type="submit" className="btn btn-primary btn-sm min-h-[2.6rem]">Show</button>
      </form>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-stone">Showing {dmy(p.from)} to {dmy(p.to)}</p><div className="flex flex-wrap gap-3">{dl("quotations", "Quotations")}{dl("items", "Items")}</div></div>

      <section aria-label="Key figures" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([
          ["Quoted", formatINR(s.total.value), n(s.total.count)],
          ["Accepted", formatINR(s.by.accepted.value), n(s.by.accepted.count)],
          ["Average quotation", s.total.count ? formatINR(Math.round(s.total.value / s.total.count)) : "–", "Including GST"],
          ["Won", decided ? `${Math.round((s.by.accepted.count / decided) * 100)}%` : "–", decided ? `${s.by.accepted.count} of ${decided} with an answer` : "No answers recorded yet"],
        ] as const).map(([l, v, t]) => <div key={l} className="panel p-4"><p className="text-sm text-stone">{l}</p><p className="mt-1 font-display text-xl font-semibold leading-none sm:text-3xl text-forest-deep tabular-nums">{v}</p><p className="mt-1.5 text-xs text-stone">{t}</p></div>)}
      </section>

      <section className="panel mt-6 p-5 md:p-6" aria-labelledby="m"><h2 id="m" className="text-2xl">Value by month</h2><MonthChart data={monthSeries(s.months, p.from, p.to)} /></section>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <section className="panel p-5 md:p-6" aria-labelledby="st">
          <h2 id="st" className="text-2xl">By status</h2>
          <table className="mt-4 w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-stone"><tr><th scope="col" className="py-1">Status</th><th scope="col" className="py-1 text-right">Number</th><th scope="col" className="py-1 text-right">Value</th></tr></thead>
            <tbody className="divide-y divide-ivory-deep">{status.map(([k, t]) => <tr key={k}><td className="py-2"><StatusBadge status={k} /></td><td className="py-2 text-right tabular-nums">{t.count}</td><td className="py-2 text-right tabular-nums">{formatINR(t.value)}</td></tr>)}</tbody>
            <tfoot className="border-t-2 border-forest font-semibold"><tr><td className="py-2">Total</td><td className="py-2 text-right tabular-nums">{s.total.count}</td><td className="py-2 text-right tabular-nums">{formatINR(s.total.value)}</td></tr></tfoot>
          </table>
        </section>
        <section className="panel p-5 md:p-6" aria-labelledby="cat"><h2 id="cat" className="text-2xl">By category</h2><p className="text-sm text-stone">Before GST, after discount</p><BarList empty="Nothing in this period." rows={items.categories.map((c) => ({ key: c.key, name: c.key, value: c.value, note: `${n(c.count)}, ${formatINR(c.won)} accepted` }))} /></section>
        <section className="panel p-5 md:p-6" aria-labelledby="top"><h2 id="top" className="text-2xl">Most quoted products and services</h2><p className="text-sm text-stone">Before GST, after discount</p><BarList empty="Nothing in this period." rows={items.products.slice(0, 10).map((c) => ({ key: c.key, name: c.key, value: c.value, note: `${n(c.count)}, ${formatINR(c.won)} accepted` }))} /></section>
        <section className="panel p-5 md:p-6" aria-labelledby="cus"><h2 id="cus" className="text-2xl">Top customers</h2><p className="text-sm text-stone">Quoted, including GST</p><BarList empty="Nothing in this period." rows={s.customers.slice(0, 10).map((c) => ({ key: c.key, name: c.id ? <Link href={`${BASE}/customers/${c.id}`} className="underline-offset-4 hover:underline">{c.name}</Link> : c.name, value: c.value, note: `${n(c.count)}, ${formatINR(c.won)} accepted` }))} /></section>
        <section className="panel p-5 md:p-6 lg:col-span-2" aria-labelledby="by"><h2 id="by" className="text-2xl">By person</h2><p className="text-sm text-stone">From “Prepared by” on the quotation</p>
          {s.staff.length === 0 ? <p className="mt-4 text-sm text-stone">Nothing in this period.</p> : (
            <table className="mt-4 w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-stone"><tr><th scope="col" className="py-1">Name</th><th scope="col" className="py-1 text-right">Quotations</th><th scope="col" className="py-1 text-right">Quoted</th><th scope="col" className="py-1 text-right">Accepted</th></tr></thead>
              <tbody className="divide-y divide-ivory-deep">{s.staff.map((x) => <tr key={x.key}><td className="py-2">{x.key}</td><td className="py-2 text-right tabular-nums">{x.count}</td><td className="py-2 text-right tabular-nums">{formatINR(x.value)}</td><td className="py-2 text-right tabular-nums">{formatINR(x.won.value)}</td></tr>)}</tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}