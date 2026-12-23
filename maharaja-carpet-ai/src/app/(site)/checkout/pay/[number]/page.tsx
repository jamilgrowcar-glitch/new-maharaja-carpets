import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Clock } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { OrderSummary } from "@/components/checkout/OrderSummary";
import { PayPanel } from "@/components/checkout/PayPanel";
import { db } from "@/lib/db";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { canViewOrder, expireStaleOrders } from "@/lib/orders";
import { paymentMode } from "@/lib/payments";
import { getSiteSettings } from "@/lib/settings";
import { formatINR } from "@/lib/money";

export const metadata: Metadata = { title: "Payment", robots: { index: false }, referrer: "no-referrer" };

type Props = { params: Promise<{ number: string }>; searchParams: Promise<{ t?: string }> };

export default async function PayPage({ params, searchParams }: Props) {
  const [{ number }, { t = "" }] = await Promise.all([params, searchParams]);
  await expireStaleOrders();
  const [order, customer, settings] = await Promise.all([
    db.order.findUnique({ where: { number }, include: { items: { include: { product: { select: { images: { orderBy: { sortOrder: "asc" }, take: 1 } } } } }, payments: { orderBy: { createdAt: "desc" }, take: 1 } } }),
    getCurrentCustomer(),
    getSiteSettings(),
  ]);
  if (!order || !canViewOrder(order, { customerId: customer?.id, token: t })) notFound();
  if (order.paymentStatus === "paid") redirect(`/order/${order.number}?t=${order.accessToken}`);

  const mode = paymentMode();
  const lastFailed = order.payments[0]?.status === "failed" ? order.payments[0].errorMessage : "";
  const minutesLeft = order.reservedUntil ? Math.max(0, Math.ceil((order.reservedUntil.getTime() - Date.now()) / 60000)) : 0;

  return (
    <>
      <PageHeader title="Payment" crumbs={order.quoteRequestId ? [{ label: "Payment" }] : [{ label: "Cart", href: "/cart" }, { label: "Checkout", href: "/checkout" }, { label: "Payment" }]} />
      <div className="container-site grid gap-8 py-10 lg:grid-cols-[1fr_24rem]">
        <div className="min-w-0 space-y-6">
          <section className="panel p-6" aria-labelledby="pay-title">
            <p className="text-sm text-stone">Order {order.number}</p>
            <h2 id="pay-title" className="mt-1 text-3xl">Pay {formatINR(order.totalPaise)}</h2>

            {order.status === "cancelled" ? (
              <div className="mt-4 space-y-3">
                <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                  {order.reservedUntil || !order.quoteRequestId
                    ? "This order was cancelled because payment was not completed in time. Nothing was charged, and the items went back into stock."
                    : `This order was cancelled. Nothing was charged. Please contact us quoting order ${order.number}.`}
                </p>
                <Link href="/cart" className="btn btn-primary">Back to cart</Link>
              </div>
            ) : mode.provider === "none" || order.payments[0]?.provider !== mode.provider ? (
              <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                Online payment is not available for this order right now. Please contact us quoting order {order.number}.
              </p>
            ) : (
              <>
                {order.reservedUntil ? (
                  <p className="mt-3 flex items-center gap-2 text-sm text-stone">
                    <Clock className="size-4" aria-hidden="true" /> Your items are held for {minutesLeft} more {minutesLeft === 1 ? "minute" : "minutes"}.
                  </p>
                ) : (
                  <p className="mt-3 text-sm text-stone">{order.customerNote || "This order was prepared for you by our team."}</p>
                )}
                {lastFailed && <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900">Last attempt failed: {lastFailed}. You can try again.</p>}
                <div className="mt-5">
                  <PayPanel
                    number={order.number}
                    token={order.accessToken}
                    amountLabel={formatINR(order.totalPaise)}
                    provider={mode.provider}
                    brandName={settings.brandName}
                    prefill={{ name: order.customerName, email: order.email, contact: order.phone }}
                  />
                </div>
              </>
            )}
          </section>
          <section className="panel p-6 text-sm" aria-labelledby="ship-title">
            <h2 id="ship-title" className="font-sans text-base font-semibold text-forest-deep">Delivering to</h2>
            <p className="mt-2">{order.shipName}, {[order.shipLine1, order.shipLine2, order.shipCity, order.shipState, order.shipPincode].filter(Boolean).join(", ")} · {order.shipPhone}</p>
          </section>
        </div>
        <div className="lg:sticky lg:top-40 lg:self-start">
          <OrderSummary
            lines={order.items.map((i) => ({ key: i.id, name: i.name, variantName: i.variantName, quantity: i.quantity, amount: i.unitPricePaise * i.quantity, image: i.product?.images[0]?.url, unit: i.unit }))}
            totals={{ subtotal: order.subtotalPaise, tax: order.taxPaise, delivery: order.deliveryPaise, total: order.totalPaise, cgst: order.cgstPaise, sgst: order.sgstPaise, igst: order.igstPaise, taxType: order.taxType, addedTax: order.totalPaise - order.subtotalPaise + order.discountPaise - order.deliveryPaise, discount: order.discountPaise, couponCode: order.couponCode }}
          />
        </div>
      </div>
    </>
  );
}
