import { discountPercent, formatINR, perUnit } from "@/lib/money";

type Props = {
  current: number | null;
  regular?: number | null;
  onSale?: boolean;
  unit: string;
  priceType: string;
  /** "from" prefix when variants have different prices */
  from?: boolean;
  size?: "sm" | "lg";
};

/** Shows a price in rupees, with the crossed-out regular price when on sale. */
export function PriceTag({ current, regular, onSale, unit, priceType, from, size = "sm" }: Props) {
  if (priceType === "quote" || current == null) {
    return <p className={size === "lg" ? "font-display text-3xl text-forest-deep" : "font-semibold text-forest-deep"}>Price on request</p>;
  }
  const big = size === "lg";
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      {from && <span className="text-sm text-stone">From</span>}
      <span className={big ? "font-display text-4xl font-semibold text-forest-deep" : "font-semibold text-forest-deep"}>{formatINR(current)}</span>
      {unit !== "piece" && <span className="text-sm text-stone">{perUnit(unit).trim()}</span>}
      {onSale && regular != null && (
        <>
          <s className="text-sm text-stone" aria-label={`Regular price ${formatINR(regular)}`}>{formatINR(regular)}</s>
          <span className="text-sm font-semibold text-gold-ink">{discountPercent(regular, current)}% off</span>
        </>
      )}
    </p>
  );
}
