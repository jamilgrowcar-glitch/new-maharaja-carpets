import type { Metadata } from "next";
import Link from "next/link";
import { ShoppingBag, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { ContactOptions } from "@/components/ui/ContactOptions";
import { CartQuantity } from "@/components/cart/CartQuantity";
import { CouponBox } from "@/components/cart/CouponBox";
import { ProductPhoto } from "@/components/ui/ProductPhoto";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { getCart } from "@/lib/cart";
import { formatINR, perUnit } from "@/lib/money";
import { getSiteSettings } from "@/lib/settings";
import { whatsappLink } from "@/lib/whatsapp";
import { removeItemAction } from "@/actions/cart";
import { paymentMode } from "@/lib/payments";

export const metadata: Metadata = { title: "Shopping Cart", robots: { index: false } };

export default async function CartPage() {
  const [cart, settings] = await Promise.all([getCart(), getSiteSettings()]);

  if (cart.lines.length === 0) {
    return (
      <>
        <PageHeader title="Shopping cart" crumbs={[{ label: "Shopping Cart" }]} />
        <div className="container-site py-16 text-center">
          <ShoppingBag className="mx-auto size-10 text-gold" strokeWidth={1.3} aria-hidden="true" />
          <h2 className="mt-4 text-3xl">Your cart is empty</h2>
          <p className="mx-auto mt-2 max-w-md text-stone">Browse our furniture, flooring and interior ranges to get started.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/shop" className="btn btn-primary">Shop products</Link>
            <Link href="/request-a-quote" className="btn btn-outline">Request a bulk quote</Link>
          </div>
        </div>
      </>
    );
  }

  const hasProblem = cart.lines.some((l) => l.problem);
  const checkoutOpen = paymentMode().provider !== "none";
  const orderText = cart.lines.map((l) => `${l.quantity} × ${l.name}${l.variantName ? ` (${l.variantName})` : ""}, SKU ${l.sku}`).join("; ");
  const wa = whatsappLink(settings, "order", `I would like to order: ${orderText}. Cart total ${formatINR(cart.total)}${cart.coupon && !cart.coupon.problem ? ` with code ${cart.coupon.code}` : ""}.`);

  return (
    <>
      <PageHeader title="Shopping cart" crumbs={[{ label: "Shopping Cart" }]} />
      <div className="container-site grid gap-10 py-10 lg:grid-cols-[1fr_22rem]">
        <section aria-labelledby="items-title">
          <h2 id="items-title" className="sr-only">Items in your cart</h2>
          <ul className="divide-y divide-ivory-deep border-y border-ivory-deep">
            {cart.lines.map((l) => (
              <li key={l.id} className="grid grid-cols-[5.5rem_1fr] gap-4 py-5 sm:grid-cols-[7rem_1fr_auto]">
                <Link href={`/product/${l.slug}`} className="relative block aspect-square overflow-hidden rounded-card bg-ivory-deep" aria-label={l.name}>
                  {l.image && <ProductPhoto src={l.image.url} alt="" sizes="112px" />}
                </Link>
                <div>
                  <h3 className="font-sans text-base font-semibold text-charcoal">
                    <Link href={`/product/${l.slug}`} className="hover:text-forest">{l.name}</Link>
                  </h3>
                  {l.variantName && <p className="text-sm text-stone">{l.variantName}</p>}
                  <p className="text-xs text-stone">SKU {l.sku}{l.isDemo ? " (demo listing)" : ""}</p>
                  <p className="mt-1 text-sm">
                    {formatINR(l.unitPrice)}{perUnit(l.unit)}
                    {l.onSale && l.regularPrice != null && <s className="ml-2 text-stone">{formatINR(l.regularPrice)}</s>}
                  </p>
                  {l.problem && <p className="mt-1 text-sm font-semibold text-red-800" role="alert">{l.problem}</p>}
                  <div className="mt-3 flex items-start gap-4">
                    <CartQuantity itemId={l.id} quantity={l.quantity} max={l.stock} label={l.name} />
                    <form action={removeItemAction}>
                      <input type="hidden" name="itemId" value={l.id} />
                      <button type="submit" className="inline-flex h-10 items-center gap-1.5 text-sm text-stone hover:text-red-800">
                        <Trash2 className="size-4" aria-hidden="true" /> Remove
                      </button>
                    </form>
                  </div>
                </div>
                <p className="col-start-2 font-semibold sm:col-start-3 sm:text-right">{formatINR(l.lineTotal)}</p>
              </li>
            ))}
          </ul>
          <Link href="/shop" className="mt-6 inline-block font-semibold text-forest hover:underline underline-offset-4">Continue shopping</Link>
        </section>

        <aside aria-labelledby="summary-title" className="self-start rounded-card bg-white p-7 lg:sticky lg:top-40">
          <h2 id="summary-title" className="text-3xl">Order summary</h2>
          <div className="mt-5"><CouponBox coupon={cart.coupon} /></div>
          <dl className="mt-5 space-y-2 text-[0.95rem]">
            <div className="flex justify-between"><dt>Subtotal ({cart.count} {cart.count === 1 ? "unit" : "units"})</dt><dd>{formatINR(cart.subtotal)}</dd></div>
            {cart.discount > 0 && <div className="flex justify-between gap-3 font-semibold text-forest"><dt>Discount ({cart.coupon?.code})</dt><dd className="whitespace-nowrap">−{formatINR(cart.discount)}</dd></div>}
            <div className="flex justify-between text-stone"><dt>GST (included where stated)</dt><dd>{formatINR(cart.gst)}</dd></div>
            <div className="flex justify-between text-stone"><dt>Delivery</dt><dd>{cart.coupon?.freeDelivery ? "Free with your code" : "Shown at checkout"}</dd></div>
            <div className="flex justify-between border-t border-ivory-deep pt-3 text-lg font-semibold text-forest-deep"><dt>Total</dt><dd>{formatINR(cart.total)}</dd></div>
          </dl>

          <div className="mt-6">
            {checkoutOpen ? (
              hasProblem ? (
                <span className="btn btn-primary w-full cursor-not-allowed opacity-50" aria-disabled="true">Proceed to checkout</span>
              ) : (
                <Link href="/checkout" className="btn btn-primary w-full">Proceed to checkout</Link>
              )
            ) : (
              <div className="rounded-card bg-ivory p-4 text-sm">
                <p className="font-semibold text-forest-deep">Online payment is not available yet</p>
                <p className="mt-1 text-stone">Send us your cart and we will confirm delivery and payment details.</p>
              </div>
            )}
            {hasProblem && <p className="mt-2 text-sm text-red-800">Please fix the items marked above first.</p>}
          </div>
          <div className="mt-4">
            {wa ? (
              <a href={wa} target="_blank" rel="noopener noreferrer" className={`btn ${checkoutOpen ? "btn-outline" : "btn-primary"} w-full`}>
                <WhatsAppIcon /> {checkoutOpen ? "Or order on WhatsApp" : "Send order on WhatsApp"}
              </a>
            ) : (
              !checkoutOpen && <ContactOptions topic="order" />
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
