import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, FileText, FlaskConical } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { OrderSummary } from "@/components/checkout/OrderSummary";
import { OrderStatusBadge, PaymentBadge, dateTimeIN } from "@/components/orders/OrderBits";
import { db } from "@/lib/db";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { canViewOrder, expireStaleOrders } from "@/lib/orders";
import { ORDER_STATUS_LABEL } from "@/lib/order-labels";

export const metadata: Metadata = { title: "Your order", robots: { index: false }, referrer: "no-referrer" };

type Props = { params: Promise<{ number: string }>; searchParams: Promise<{ t?: string; paid?: string }> };

const STEPS = ["confirmed", "processing", "shipped", "delivered"];

export default async function OrderPage({ params, searchParams }: Props) {
  const [{ number }, sp] = await Promise.all([params, searchParams]);
  await expireStaleOrders();
  const [order, customer] = await Promise.all([
    db.order.findUnique({
      where: { number },
      include: {
        items: { include: { product: { select: { slug: true, images: { orderBy: { sortOrder: "asc" }, take: 1 } } } } },
        history: { orderBy: { createdAt: "asc" } },
        invoice: true,
      },
    }),
    getCurrentCustomer(),
  ]);
  if (!order || !canViewOrder(order, { customerId: customer?.id, token: sp.t })) notFound();

  const t = sp.t ? `?t=${encodeURIComponent(sp.t)}` : "";
  const reached = STEPS.indexOf(order.status);
  const crumbs = customer && order.userId === customer.id
    ? [{ label: "My account", href: "/account" }, { label: "Orders", href: "/account/orders" }, { label: order.number }]
    : [{ label: `Order ${order.number}` }];

  return (
    <>
      <PageHeader title={`Order ${order.number}`} crumbs={crumbs} />
      <div className="container-site grid gap-8 py-10 lg:grid-cols-[1fr_24rem]">
        <div className="min-w-0 space-y-6">
          {sp.paid && order.paymentStatus === "paid" && (
            <div role="status" className="flex gap-3 rounded-card border border-forest/30 bg-forest/5 p-5">
              <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-forest" aria-hidden="true" />
              <div>
                <p className="text-lg font-semibold text-forest-deep">Thank you, your order is confirmed.</p>
                <p className="mt-1 text-sm">We have received your payment. {customer ? "You can find this order in your account." : "Keep this page's link to check your order later."}</p>
              </div>
            </div>
          )}
          {order.isTest && (
            <p className="flex gap-3 rounded-md border border-gold/60 bg-white p-4 text-sm">
              <FlaskConical className="mt-0.5 size-5 shrink-0 text-gold-ink" aria-hidden="true" />
              <span><strong>Test order.</strong> Paid with a test payment, so no real money was taken and nothing will be delivered.</span>
            </p>
          )}

          <section className="panel p-6" aria-labelledby="status-title">
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="status-title" className="text-2xl">Status</h2>
              <OrderStatusBadge status={order.status} />
              <PaymentBadge status={order.paymentStatus} />
            </div>
            {order.status === "pending_payment" && (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <p className="text-sm">This order is waiting for payment.</p>
                <Link href={`/checkout/pay/${order.number}?t=${order.accessToken}`} className="btn btn-gold btn-sm">Pay now</Link>
              </div>
            )}
            {order.status !== "cancelled" && order.status !== "pending_payment" && (
              <ol className="mt-5 grid grid-cols-4 gap-2 text-center text-xs sm:text-sm">
                {STEPS.map((s, i) => (
                  <li key={s} className={`border-t-4 pt-2 ${i <= reached ? "border-forest font-semibold text-forest-deep" : "border-ivory-deep text-stone"}`} aria-current={i === reached ? "step" : undefined}>
                    {ORDER_STATUS_LABEL[s]}
                  </li>
                ))}
              </ol>
            )}
            {order.trackingInfo && <p className="mt-4 text-sm"><strong>Tracking:</strong> {order.trackingInfo}</p>}
            <ul className="mt-5 space-y-2 border-t border-ivory-deep pt-4 text-sm">
              {order.history.map((h) => (
                <li key={h.id} className="grid gap-1 sm:grid-cols-[11rem_1fr]">
                  <span className="text-stone">{dateTimeIN(h.createdAt)}</span>
                  <span>{h.note}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="grid gap-6 sm:grid-cols-2">
            <section className="panel p-6 text-sm" aria-labelledby="ship-title">
              <h2 id="ship-title" className="font-sans text-base font-semibold text-forest-deep">Delivery address</h2>
              <address className="mt-2 not-italic leading-relaxed">
                {order.shipName}<br />
                {order.buyerCompany && <>{order.buyerCompany}<br /></>}
                {order.shipLine1}<br />
                {order.shipLine2 && <>{order.shipLine2}<br /></>}
                {order.shipLandmark && <>Near {order.shipLandmark}<br /></>}
                {order.shipCity}, {order.shipState} {order.shipPincode}<br />
                {order.shipPhone}
                {order.buyerGstin && <><br />GSTIN {order.buyerGstin}</>}
              </address>
            </section>
            <section className="panel p-6 text-sm" aria-labelledby="inv-title">
              <h2 id="inv-title" className="font-sans text-base font-semibold text-forest-deep">Invoice</h2>
              {order.invoice ? (
                <>
                  <p className="mt-2">{order.invoice.number}</p>
                  <a href={`/order/${order.number}/invoice${t}`} className="btn btn-outline btn-sm mt-3" target="_blank" rel="noopener">
                    <FileText className="size-4" aria-hidden="true" /> Download invoice (PDF)
                  </a>
                </>
              ) : (
                <p className="mt-2 text-stone">Your invoice will be available here once payment is received.</p>
              )}
              <p className="mt-4 text-stone">Placed {dateTimeIN(order.placedAt)}</p>
              <p className="text-stone">Contact: {order.email}</p>
            </section>
          </div>
        </div>
        <div className="lg:sticky lg:top-40 lg:self-start">
          <OrderSummary
            title="Items"
            lines={order.items.map((i) => ({ key: i.id, name: i.name, variantName: i.variantName, quantity: i.quantity, amount: i.unitPricePaise * i.quantity, image: i.product?.images[0]?.url, unit: i.unit }))}
            totals={{ subtotal: order.subtotalPaise, tax: order.taxPaise, delivery: order.deliveryPaise, total: order.totalPaise, cgst: order.cgstPaise, sgst: order.sgstPaise, igst: order.igstPaise, taxType: order.taxType, addedTax: order.totalPaise - order.subtotalPaise + order.discountPaise - order.deliveryPaise, discount: order.discountPaise, couponCode: order.couponCode }}
          />
        </div>
      </div>
    </>
  );
}
