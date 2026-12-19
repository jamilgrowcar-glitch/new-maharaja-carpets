import { ProductPhoto } from "@/components/ui/ProductPhoto";
import { formatINR } from "@/lib/money";

type Line = { key: string | number; name: string; variantName?: string | null; quantity: number; amount: number; image?: string | null; unit?: string };
type Totals = { subtotal: number; tax: number; delivery: number; total: number; cgst?: number; sgst?: number; igst?: number; taxType?: string; addedTax?: number; discount?: number; couponCode?: string };

/** Items and money summary, used on checkout, payment and order pages. */
export function OrderSummary({ lines, totals, title = "Order summary", children }: { lines: Line[]; totals: Totals; title?: string; children?: React.ReactNode }) {
  const split = totals.taxType === "intra" ? [["CGST", totals.cgst], ["SGST", totals.sgst]] : totals.taxType === "inter" ? [["IGST", totals.igst]] : null;
  return (
    <section aria-labelledby="sum-title" className="panel p-6">
      <h2 id="sum-title" className="text-2xl">{title}</h2>
      <ul className="mt-4 divide-y divide-ivory-deep">
        {lines.map((l) => (
          <li key={l.key} className="flex gap-3 py-3 text-sm">
            <span className="relative size-14 shrink-0 overflow-hidden rounded bg-ivory-deep">
              {l.image && <ProductPhoto src={l.image} alt="" sizes="56px" />}
            </span>
            <span className="flex-1">
              <span className="font-semibold">{l.name}</span>
              {l.variantName && <span className="block text-stone">{l.variantName}</span>}
              <span className="block text-stone">Qty {l.quantity}{l.unit && l.unit !== "piece" ? ` ${l.unit}` : ""}</span>
            </span>
            <span className="font-semibold">{formatINR(l.amount)}</span>
          </li>
        ))}
      </ul>
      {children && <div className="mb-5 mt-2 border-t border-ivory-deep pt-4">{children}</div>}
      <dl className="mt-3 space-y-2 border-t border-ivory-deep pt-4 text-[0.95rem]">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatINR(totals.subtotal)}</dd></div>
        {totals.discount ? <div className="flex justify-between gap-3 font-semibold text-forest"><dt>Discount ({totals.couponCode})</dt><dd className="whitespace-nowrap">−{formatINR(totals.discount)}</dd></div> : null}
        {totals.addedTax ? <div className="flex justify-between"><dt>GST added</dt><dd>{formatINR(totals.addedTax)}</dd></div> : null}
        <div className="flex justify-between"><dt>Delivery</dt><dd>{totals.delivery > 0 ? formatINR(totals.delivery) : totals.couponCode && !totals.discount ? `Free (${totals.couponCode})` : "No charge"}</dd></div>
        <div className="flex justify-between border-t border-ivory-deep pt-3 text-lg font-semibold text-forest-deep"><dt>Total</dt><dd>{formatINR(totals.total)}</dd></div>
        <div className="flex justify-between text-sm text-stone"><dt>Includes GST</dt><dd>{formatINR(totals.tax)}</dd></div>
        {split?.map(([k, v]) => (
          <div key={k as string} className="flex justify-between pl-3 text-xs text-stone"><dt>{k}</dt><dd>{formatINR((v as number) ?? 0)}</dd></div>
        ))}
      </dl>
    </section>
  );
}
