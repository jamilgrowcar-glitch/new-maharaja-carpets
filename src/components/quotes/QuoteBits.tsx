import Link from "next/link";
import { formatINR } from "@/lib/money";
import { PROJECT_TYPES, QUOTATION_STATUS_LABEL, QUOTE_STATUS_LABEL, quoteRef } from "@/lib/quote-labels";
import { fmtNum, rowAreaSqFt, sizeText, totalAreaSqFt, type MeasurementRow } from "@/lib/quote-math";
import { stackLabels } from "@/lib/stack-table";

const tone: Record<string, string> = {
  new: "bg-gold/20 text-gold-ink",
  reviewing: "bg-ivory-deep text-charcoal",
  quoted: "bg-forest/10 text-forest-deep",
  changes_requested: "bg-gold/20 text-gold-ink",
  approved: "bg-forest text-white",
  converted: "bg-forest-deep text-white",
  declined: "bg-red-100 text-red-900",
  closed: "bg-ivory-deep text-stone",
  draft: "bg-ivory-deep text-charcoal",
  sent: "bg-forest/10 text-forest-deep",
  superseded: "bg-ivory-deep text-stone",
  expired: "bg-red-50 text-red-900",
};

export function QuoteStatusBadge({ status, quotation = false }: { status: string; quotation?: boolean }) {
  const label = status === "expired" ? "Expired" : (quotation ? QUOTATION_STATUS_LABEL : QUOTE_STATUS_LABEL)[status] ?? status;
  return <span className={`inline-flex rounded-pill px-2.5 py-0.5 text-xs font-semibold ${tone[status] ?? "bg-ivory-deep"}`}>{label}</span>;
}

type ListRow = { number: string; projectType: string; status: string; createdAt: Date; quotations: { totalPaise: number; status: string }[] };

export function CustomerQuoteList({ requests }: { requests: ListRow[] }) {
  if (requests.length === 0) {
    return (
      <p className="text-stone">
        No quotation requests yet. <Link href="/request-a-quote" className="font-semibold text-forest underline underline-offset-4">Request a quote</Link>
      </p>
    );
  }
  return (
    <ul className="divide-y divide-ivory-deep rounded-card border border-ivory-deep bg-white">
      {requests.map((r) => {
        const latest = r.quotations[0];
        return (
          <li key={r.number}>
            <Link href={`/quote/${r.number}`} className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4 hover:bg-ivory">
              <span className="font-semibold text-forest-deep">{r.number}</span>
              <span className="min-w-0 flex-1 text-sm">{PROJECT_TYPES[r.projectType]?.label ?? r.projectType}</span>
              <span className="text-sm text-stone">{r.createdAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" })}</span>
              {latest && <span className="text-sm font-semibold">{formatINR(latest.totalPaise)}</span>}
              <QuoteStatusBadge status={r.status} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

type Item = { id: number; description: string; details: string; hsnSac: string; kind: string; unit: string; quantity: number; ratePaise: number; discountPercent: number; gstRate: number; taxablePaise: number; taxPaise: number; totalPaise: number };
type Totals = { subtotalPaise: number; discountPaise: number; taxablePaise: number; taxPaise: number; cgstPaise: number; sgstPaise: number; igstPaise: number; totalPaise: number; taxType: string; advancePercent: number };

const q3 = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString("en-IN", { maximumFractionDigits: 3 }));

/** The priced lines and totals of a quotation. */
export function QuotationTable({ items, totals }: { items: Item[]; totals: Totals }) {
  return (
    <div>
      <div className="stack-wrap overflow-x-auto">
        <table className="stack-table stack-flush w-full text-left text-sm" style={stackLabels("", "Quantity", "Rate", "Discount", "GST", "Amount")}>
          <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
            <tr>
              <th scope="col" className="py-2 pr-3">Item</th>
              <th scope="col" className="py-2 pr-3 text-right">Qty</th>
              <th scope="col" className="py-2 pr-3 text-right">Rate</th>
              <th scope="col" className="py-2 pr-3 text-right">Discount</th>
              <th scope="col" className="py-2 pr-3 text-right">GST</th>
              <th scope="col" className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {items.map((it) => (
              <tr key={it.id} className="align-top">
                <td className="py-3 pr-3">
                  <p className="font-semibold">{it.description}</p>
                  {it.details && <p className="text-xs text-stone">{it.details}</p>}
                  {it.hsnSac && <p className="text-xs text-stone">{it.kind === "service" ? "SAC" : "HSN"} {it.hsnSac}</p>}
                </td>
                <td className="whitespace-nowrap py-3 pr-3 text-right">{q3(it.quantity)} {it.unit}</td>
                <td className="whitespace-nowrap py-3 pr-3 text-right">{formatINR(it.ratePaise)}</td>
                <td className="py-3 pr-3 text-right">{it.discountPercent ? `${fmtNum(it.discountPercent)}%` : "–"}</td>
                <td className="whitespace-nowrap py-3 pr-3 text-right">{formatINR(it.taxPaise)}<span className="block text-xs text-stone">{it.gstRate}%</span></td>
                <td className="whitespace-nowrap py-3 text-right font-semibold">{formatINR(it.totalPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="ml-auto mt-4 max-w-xs space-y-1 text-sm">
        <div className="flex justify-between gap-4"><dt className="text-stone">Sub-total</dt><dd>{formatINR(totals.subtotalPaise)}</dd></div>
        {totals.discountPaise > 0 && <div className="flex justify-between gap-4"><dt className="text-stone">Discount</dt><dd>− {formatINR(totals.discountPaise)}</dd></div>}
        <div className="flex justify-between gap-4"><dt className="text-stone">Taxable value</dt><dd>{formatINR(totals.taxablePaise)}</dd></div>
        {totals.taxType === "intra" ? (
          <>
            <div className="flex justify-between gap-4"><dt className="text-stone">CGST</dt><dd>{formatINR(totals.cgstPaise)}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-stone">SGST</dt><dd>{formatINR(totals.sgstPaise)}</dd></div>
          </>
        ) : totals.taxType === "inter" ? (
          <div className="flex justify-between gap-4"><dt className="text-stone">IGST</dt><dd>{formatINR(totals.igstPaise)}</dd></div>
        ) : (
          <div className="flex justify-between gap-4"><dt className="text-stone">GST</dt><dd>{formatINR(totals.taxPaise)}</dd></div>
        )}
        <div className="flex justify-between gap-4 border-t border-ivory-deep pt-2 text-base font-semibold text-forest-deep"><dt>Total</dt><dd>{formatINR(totals.totalPaise)}</dd></div>
        {totals.advancePercent > 0 && (
          <div className="flex justify-between gap-4 text-stone"><dt>Advance before work ({totals.advancePercent}%)</dt><dd>{formatINR(Math.round((totals.totalPaise * totals.advancePercent) / 100))}</dd></div>
        )}
      </dl>
    </div>
  );
}

export function MeasurementList({ rows }: { rows: MeasurementRow[] }) {
  if (!rows.length) return null;
  const total = totalAreaSqFt(rows);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
          <tr><th scope="col" className="py-2 pr-3">Area</th><th scope="col" className="py-2 pr-3">Size</th><th scope="col" className="py-2 pr-3 text-right">How many</th><th scope="col" className="py-2 text-right">Area (sq ft)</th></tr>
        </thead>
        <tbody className="divide-y divide-ivory-deep">
          {rows.map((r, i) => {
            const a = rowAreaSqFt(r);
            return (
              <tr key={i}>
                <td className="py-2 pr-3">{r.area}{r.note && <span className="block text-xs text-stone">{r.note}</span>}</td>
                <td className="py-2 pr-3">{sizeText(r) || "–"}</td>
                <td className="py-2 pr-3 text-right">{r.quantity}</td>
                <td className="py-2 text-right">{a != null ? fmtNum(a) : "–"}</td>
              </tr>
            );
          })}
        </tbody>
        {total > 0 && (
          <tfoot><tr className="border-t border-ivory-deep font-semibold"><td colSpan={3} className="py-2 pr-3">Total</td><td className="py-2 text-right">{fmtNum(total)}</td></tr></tfoot>
        )}
      </table>
    </div>
  );
}

export const pdfHref = (number: string, version: number, token?: string) => `/quote/${number}/pdf/${version}${token ? `?t=${token}` : ""}`;
export { quoteRef };
