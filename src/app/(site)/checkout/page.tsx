import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FlaskConical, Info } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { OrderSummary } from "@/components/checkout/OrderSummary";
import { CouponBox } from "@/components/cart/CouponBox";
import { getCart } from "@/lib/cart";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { getSiteSettings } from "@/lib/settings";
import { formatINR } from "@/lib/money";
import { orderTotals } from "@/lib/order-math";
import { paymentMode } from "@/lib/payments";
import { expireStaleOrders } from "@/lib/orders";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  await expireStaleOrders();
  const [cart, customer, settings] = await Promise.all([getCart(), getCurrentCustomer(), getSiteSettings()]);
  if (cart.lines.length === 0 || cart.lines.some((l) => l.problem)) redirect("/cart");
  const mode = paymentMode();

  const priced = cart.lines.map((l) => ({ unitPricePaise: l.unitPrice, quantity: l.quantity, gstRate: l.gstRate, priceIncludesTax: l.priceIncludesTax }));
  const totals = orderTotals(priced, {
    deliveryFeePaise: settings.deliveryFeePaise,
    freeDeliveryAbovePaise: settings.freeDeliveryAbovePaise,
    taxType: "unknown",
    discounts: cart.discounts,
    freeDelivery: cart.coupon?.freeDelivery,
  });
  const addedTax = totals.total - totals.subtotal + totals.discount - totals.delivery;
  const saved = customer ? await db.address.findMany({ where: { userId: customer.id }, orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }] }) : [];

  return (
    <>
      <PageHeader title="Checkout" crumbs={[{ label: "Cart", href: "/cart" }, { label: "Checkout" }]} />
      <div className="container-site grid gap-8 py-10 lg:grid-cols-[1fr_24rem]">
        <div className="min-w-0 space-y-6">
          {mode.provider === "none" ? (
            <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900">{mode.reason} Please contact us to complete your order.</p>
          ) : mode.isTest ? (
            <p className="flex gap-3 rounded-md border border-gold/60 bg-white p-4 text-sm">
              <FlaskConical className="mt-0.5 size-5 shrink-0 text-gold-ink" aria-hidden="true" />
              <span>
                <strong>Test mode.</strong>{" "}
                {mode.provider === "test_gateway"
                  ? "Payments go through a built-in test gateway. No real money is taken."
                  : "Payments go through Razorpay in test mode. Use Razorpay's test cards or UPI IDs; no real money is taken."}
              </span>
            </p>
          ) : null}
          {!customer && (
            <p className="flex gap-3 rounded-md bg-white p-4 text-sm">
              <Info className="mt-0.5 size-5 shrink-0 text-forest" aria-hidden="true" />
              <span>
                Checking out as a guest. <Link href="/account/login?next=/checkout" className="font-semibold text-forest underline underline-offset-4">Sign in</Link> to use saved addresses and see this order in your account.
              </span>
            </p>
          )}
          {mode.provider !== "none" && (
            <CheckoutForm
              customer={customer ? { name: customer.name, email: customer.email, phone: customer.phone } : null}
              saved={saved}
              total={totals.total}
            />
          )}
        </div>
        <div className="lg:sticky lg:top-40 lg:self-start">
          <OrderSummary
            lines={cart.lines.map((l) => ({ key: l.id, name: l.name, variantName: l.variantName, quantity: l.quantity, amount: l.lineTotal, image: l.image?.url, unit: l.unit }))}
            totals={{ subtotal: totals.subtotal, tax: totals.tax, delivery: totals.delivery, total: totals.total, addedTax, discount: totals.discount, couponCode: cart.coupon && !cart.coupon.problem ? cart.coupon.code : "" }}
          >
            <CouponBox coupon={cart.coupon} />
          </OrderSummary>
          <Link href="/cart" className="mt-4 inline-block text-sm font-semibold text-forest hover:underline underline-offset-4">Edit cart</Link>
        </div>
      </div>
    </>
  );
}
