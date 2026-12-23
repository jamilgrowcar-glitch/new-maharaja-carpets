import Link from "next/link";
import { PriceTag } from "./PriceTag";
import { effectivePrice } from "@/lib/money";
import { inStock, type ProductCardData } from "@/lib/catalog";
import { ProductPhoto } from "@/components/ui/ProductPhoto";

// Cards are 2 per row on phones, 3–4 per row on larger screens.
const CARD_SIZES = "(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw";

/** One product tile in a grid. The second photo shows on hover. */
export function ProductCard({ product: p, priority = false }: { product: ProductCardData; priority?: boolean }) {
  const own = effectivePrice(p);
  // When variants change the price, show the lowest as "From …"
  const from = p.displayPricePaise != null && own.current != null && p.displayPricePaise < own.current;
  const current = from ? p.displayPricePaise : own.current;
  const available = inStock(p);
  const [first, second] = p.images;

  return (
    <article className="product-card group relative flex flex-col">
      <div className="product-photo relative aspect-square overflow-hidden rounded-card bg-ivory-deep">
        {first && <ProductPhoto src={first.url} alt={first.alt || p.name} sizes={CARD_SIZES} preload={priority} className="transition-transform duration-500 group-hover:scale-[1.03]" />}
        {second && (
          <ProductPhoto src={second.url} alt="" sizes={CARD_SIZES} className="opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        )}
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {p.isDemo && <span className="rounded-pill bg-charcoal/85 px-2.5 py-1 text-[0.72rem] font-semibold text-white">Demo listing</span>}
          {own.onSale && !from && <span className="rounded-pill bg-gold px-2.5 py-1 text-[0.72rem] font-semibold text-on-gold">Sale</span>}
        </div>
      </div>
      <div className="product-text flex flex-1 flex-col pt-4">
        <p className="text-[0.8rem] text-stone">{p.category.name}</p>
        <h3 className="mt-1 font-sans text-[1rem] font-semibold leading-snug text-charcoal">
          <Link href={`/product/${p.slug}`} className="after:absolute after:inset-0 group-hover:text-forest">
            {p.name}
          </Link>
        </h3>
        <div className="mt-2">
          <PriceTag current={current} regular={own.regular} onSale={own.onSale && !from} unit={p.unit} priceType={p.priceType} from={from} />
        </div>
        <p className="mt-1.5 text-[0.8rem]">
          {!available ? (
            <span className="text-red-800">Out of stock</span>
          ) : p.installationAvailable ? (
            <span className="text-ok">Installation available</span>
          ) : null}
        </p>
      </div>
    </article>
  );
}
