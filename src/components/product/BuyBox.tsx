"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import { addToCartAction, type CartActionState } from "@/actions/cart";
import { PriceTag } from "@/components/shop/PriceTag";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { effectivePrice, variantPrice } from "@/lib/money";

type Priced = { pricePaise: number | null; salePricePaise: number | null };
type Variant = Priced & { id: number; name: string; sku: string; stock: number };
type Props = {
  product: Priced & {
    id: number;
    sku: string;
    unit: string;
    priceType: string;
    stock: number;
    priceIncludesTax: boolean;
    gstRate: number;
  };
  variants: Variant[];
  whatsappHref: string | null;
  quoteHref: string;
};

/** Price, options, quantity and the buy / quote buttons on the product page. */
export function BuyBox({ product, variants, whatsappHref, quoteHref }: Props) {
  const firstAvailable = variants.find((v) => v.stock > 0) ?? variants[0];
  const [variantId, setVariantId] = useState<number | null>(firstAvailable?.id ?? null);
  const [qty, setQty] = useState(1);
  const [state, action, pending] = useActionState<CartActionState, FormData>(addToCartAction, null);

  const variant = variants.find((v) => v.id === variantId) ?? null;
  const price = variant ? variantPrice(product, variant) : effectivePrice(product);
  const stock = variant ? variant.stock : product.stock;
  const sku = variant ? variant.sku : product.sku;
  const isQuote = product.priceType === "quote" || price.current == null;
  const unitWord = product.unit === "piece" ? "" : ` (${product.unit})`;

  return (
    <div>
      <PriceTag current={price.current} regular={price.regular} onSale={price.onSale} unit={product.unit} priceType={isQuote ? "quote" : "fixed"} size="lg" />
      {!isQuote && (
        <p className="mt-1 text-sm text-stone">
          {product.priceIncludesTax ? `Includes ${product.gstRate}% GST` : `Plus ${product.gstRate}% GST`}
        </p>
      )}

      {variants.length > 0 && (
        <fieldset className="mt-7">
          <legend className="mb-3 text-sm font-semibold text-forest-deep">
            Option: <span className="font-normal text-charcoal">{variant?.name}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => (
              <label key={v.id} className="cursor-pointer">
                <input type="radio" name="variant-choice" aria-label={v.stock <= 0 && !isQuote ? `${v.name} (out of stock)` : v.name} value={v.id} checked={v.id === variantId} onChange={() => setVariantId(v.id)} className="peer sr-only" />
                <span className={`inline-flex min-h-11 items-center rounded-pill border px-4 text-sm transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-gold ${v.id === variantId ? "border-forest bg-forest text-white" : "border-ivory-deep bg-white hover:border-forest"} ${v.stock <= 0 && !isQuote ? "line-through opacity-60" : ""}`}>
                  {v.name}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <p className="mt-5 text-sm text-stone">SKU: {sku}</p>
      {!isQuote && (
        <p className={`mt-1 text-sm font-semibold ${stock > 0 ? "text-ok" : "text-red-800"}`}>
          {stock <= 0 ? "Out of stock" : stock <= 5 ? `Only ${stock} left in stock` : "In stock"}
        </p>
      )}

      {isQuote ? (
        <div className="mt-7 space-y-3">
          <p className="text-[0.95rem] text-stone">This item is made to measure or priced per project. Request a quote and we will confirm price and timelines.</p>
          <div className="flex flex-wrap gap-3">
            <Link href={quoteHref} className="btn btn-gold">Request a Quote</Link>
            {whatsappHref && (
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="btn btn-outline"><WhatsAppIcon /> Ask on WhatsApp</a>
            )}
          </div>
        </div>
      ) : (
        <form action={action} className="mt-7">
          <input type="hidden" name="productId" value={product.id} />
          <input type="hidden" name="variantId" value={variantId ?? ""} />
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-12 items-center rounded-pill border border-ivory-deep bg-white">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="grid size-12 place-items-center rounded-full hover:bg-ivory-deep" aria-label="Decrease quantity">
                <Minus className="size-4" aria-hidden="true" />
              </button>
              <label htmlFor="qty" className="sr-only">Quantity{unitWord}</label>
              <input
                id="qty"
                name="quantity"
                type="number"
                inputMode="numeric"
                min={1}
                max={Math.max(1, stock)}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                className="w-16 bg-transparent text-center font-semibold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
              />
              <button type="button" onClick={() => setQty((q) => Math.min(Math.max(1, stock), q + 1))} className="grid size-12 place-items-center rounded-full hover:bg-ivory-deep" aria-label="Increase quantity">
                <Plus className="size-4" aria-hidden="true" />
              </button>
            </div>
            {product.unit !== "piece" && <span className="text-sm text-stone">{product.unit}</span>}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button type="submit" name="intent" value="add" disabled={pending || stock <= 0} className="btn btn-primary h-12 disabled:cursor-not-allowed disabled:opacity-50">
              <ShoppingBag className="size-4" aria-hidden="true" /> {pending ? "Adding…" : "Add to Cart"}
            </button>
            <button type="submit" name="intent" value="buy" disabled={pending || stock <= 0} className="btn btn-gold h-12 disabled:cursor-not-allowed disabled:opacity-50">
              Buy Now
            </button>
          </div>

          <div aria-live="polite" className="min-h-6">
            {state && (
              <p className={`mt-3 flex items-center gap-2 text-sm ${state.ok ? "text-ok" : "text-red-800"}`}>
                {state.ok && <Check className="size-4" aria-hidden="true" />}
                {state.message}
                {state.ok && <Link href="/cart" className="font-semibold underline underline-offset-4">View cart</Link>}
              </p>
            )}
          </div>

          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2 border-t border-ivory-deep pt-4 text-sm">
            <Link href={quoteHref} className="font-semibold text-forest hover:underline underline-offset-4">Request a bulk quote</Link>
            {whatsappHref && (
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-forest hover:underline underline-offset-4">
                <WhatsAppIcon className="size-4" /> Ask on WhatsApp
              </a>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
