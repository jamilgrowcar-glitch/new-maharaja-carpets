import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { NEXT_STATUSES } from "@/lib/order-labels";
import { OrderStatusBadge, PaymentBadge, dateTimeIN } from "@/components/orders/OrderBits";
import { CancelForm, NoteForm, RefundForm, StatusForm } from "@/components/admin/OrderActions";
import { stackLabels } from "@/lib/stack-table";

export const metadata: Metadata = { title: "Order" };

const TAX_TYPE: Record<string, string> = { intra: "CGST + SGST (same state)", inter: "IGST (other state)", unknown: "Not split (store state not set)" };

export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff("orders.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const order = await db.order.findUnique({
    where: { id },
    include: {
      items: { orderBy: { id: "asc" } },
      history: { orderBy: { createdAt: "asc" } },
      payments: { orderBy: { createdAt: "asc" } },
      invoice: true,
      user: { select: { id: true, name: true } },
    },
  });
  if (!order) notFound();
  const byIds = [...new Set(order.history.map((h) => h.byUserId).filter((x): x is number => x != null))];
  const names = new Map((await db.user.findMany({ where: { id: { in: byIds } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]));
  const edit = can(staff, "orders.edit");
  const next = NEXT_STATUSES[order.status] ?? [];

  return (
    <div>
      <Link href="/admin/orders" className="text-sm font-semibold text-forest hover:underline underline-offset-4">← All orders</Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-4xl">Order {order.number}</h1>
        <OrderStatusBadge status={order.status} />
        <PaymentBadge status={order.paymentStatus} />
        {order.isTest && <span className="rounded-full bg-gold/15 px-2.5 py-1 text-xs font-semibold text-gold-ink">Test payment</span>}
      </div>
      <p className="mt-1 text-sm text-stone">Placed {dateTimeIN(order.placedAt)}{order.paidAt && ` · Paid ${dateTimeIN(order.paidAt)}`}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <section className="panel stack-wrap overflow-x-auto p-0" aria-labelledby="items-title">
            <h2 id="items-title" className="px-5 pt-5 text-2xl">Items</h2>
            <table className="mt-3 stack-table w-full text-left text-sm" style={stackLabels("", "Quantity", "Rate", "GST", "Amount")}>
              <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
                <tr>
                  <th scope="col" className="px-5 py-2">Item</th>
                  <th scope="col" className="px-3 py-2">Qty</th>
                  <th scope="col" className="px-3 py-2">Rate</th>
                  <th scope="col" className="px-3 py-2">GST</th>
                  <th scope="col" className="px-5 py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-deep">
                {order.items.map((i) => (
                  <tr key={i.id}>
                    <td className="px-5 py-3">
                      {i.productId ? <Link href={`/admin/products/${i.productId}`} className="font-semibold text-forest-deep hover:underline">{i.name}</Link> : <span className="font-semibold">{i.name}</span>}
                      <p className="text-xs text-stone">{[i.variantName, `SKU ${i.sku}`, i.hsnCode && `HSN ${i.hsnCode}`, i.isDemo && "Demo listing"].filter(Boolean).join(" · ")}</p>
                    </td>
                    <td className="px-3 py-3">{i.quantity} {i.unit !== "piece" ? i.unit : ""}</td>
                    <td className="px-3 py-3">{formatINR(i.unitPricePaise)}<p className="text-xs text-stone">{i.priceIncludesTax ? "incl. GST" : "+ GST"}</p>{i.discountPaise > 0 && <p className="text-xs font-semibold text-forest">−{formatINR(i.discountPaise)} code</p>}</td>
                    <td className="px-3 py-3">{i.gstRate}%<p className="text-xs text-stone">{formatINR(i.taxPaise)}</p></td>
                    <td className="px-5 py-3 text-right font-semibold">{formatINR(i.totalPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="space-y-1 border-t border-ivory-deep px-5 py-4 text-sm">
              {order.couponCode && (
                <>
                  <div className="flex justify-between"><dt>Items before discount</dt><dd>{formatINR(order.subtotalPaise)}</dd></div>
                  <div className="flex justify-between gap-3 border-b border-ivory-deep pb-2 font-semibold text-forest">
                    <dt>Code {order.couponId && can(staff, "coupons.edit") ? <Link href={`/admin/coupons/${order.couponId}`} className="underline underline-offset-4">{order.couponCode}</Link> : order.couponCode}</dt>
                    <dd className="whitespace-nowrap">{order.discountPaise > 0 ? `−${formatINR(order.discountPaise)}` : "Free delivery"}</dd>
                  </div>
                </>
              )}
              <div className="flex justify-between"><dt>Taxable value</dt><dd>{formatINR(order.taxablePaise)}</dd></div>
              {order.taxType === "intra" && <>
                <div className="flex justify-between"><dt>CGST</dt><dd>{formatINR(order.cgstPaise)}</dd></div>
                <div className="flex justify-between"><dt>SGST</dt><dd>{formatINR(order.sgstPaise)}</dd></div>
              </>}
              {order.taxType === "inter" && <div className="flex justify-between"><dt>IGST</dt><dd>{formatINR(order.igstPaise)}</dd></div>}
              {order.taxType === "unknown" && <div className="flex justify-between"><dt>GST</dt><dd>{formatINR(order.taxPaise)}</dd></div>}
              <div className="flex justify-between"><dt>Delivery (incl. GST)</dt><dd>{formatINR(order.deliveryPaise)}</dd></div>
              <div className="flex justify-between border-t border-ivory-deep pt-2 text-base font-semibold"><dt>Total</dt><dd>{formatINR(order.totalPaise)}</dd></div>
            </dl>
            <p className="px-5 pb-4 text-xs text-stone">Tax treatment: {TAX_TYPE[order.taxType] ?? order.taxType}</p>
          </section>

          <section className="panel p-5" aria-labelledby="hist-title">
            <h2 id="hist-title" className="text-2xl">History</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {order.history.map((h) => (
                <li key={h.id} className="grid gap-1 sm:grid-cols-[11rem_1fr]">
                  <span className="text-stone">{dateTimeIN(h.createdAt)}</span>
                  <span>{h.note}{h.byUserId != null && <span className="text-stone"> ({names.get(h.byUserId) ?? "staff"})</span>}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel stack-wrap overflow-x-auto p-5" aria-labelledby="pay-title">
            <h2 id="pay-title" className="text-2xl">Payment attempts</h2>
            <table className="mt-3 stack-table stack-flush stack-last-wide w-full text-left text-sm" style={stackLabels("", "Gateway", "Status", "Reference")}>
              <thead className="text-xs uppercase tracking-wide text-stone">
                <tr><th className="py-1">When</th><th className="py-1">Gateway</th><th className="py-1">Status</th><th className="py-1">Reference</th></tr>
              </thead>
              <tbody className="divide-y divide-ivory-deep">
                {order.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3 text-stone">{dateTimeIN(p.createdAt)}</td>
                    <td className="py-2 pr-3">{p.provider === "test_gateway" ? "Test gateway" : "Razorpay"}{p.isTest && " (test)"}</td>
                    <td className="py-2 pr-3">{p.status}{p.method && ` · ${p.method}`}{p.verifiedVia && <span className="text-stone"> · confirmed by {p.verifiedVia}</span>}{p.errorMessage && <span className="block text-xs text-red-800">{p.errorMessage}</span>}</td>
                    <td className="py-2 font-mono text-xs">{p.providerPaymentId ?? p.providerOrderId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>

        <div className="space-y-6">
          <section className="panel p-5 text-sm" aria-labelledby="cust-title">
            <h2 id="cust-title" className="font-sans text-base font-semibold text-forest-deep">Customer</h2>
            <p className="mt-2">{order.customerName}{order.user ? <Link href={`/admin/customers?q=${encodeURIComponent(order.email)}`} className="ml-2 text-forest underline">account</Link> : <span className="text-stone"> (guest)</span>}</p>
            <p><a href={`mailto:${order.email}`} className="text-forest underline">{order.email}</a></p>
            <p><a href={`tel:+91${order.phone}`} className="text-forest underline">{order.phone}</a></p>
            <h3 className="mt-4 font-semibold">Deliver to</h3>
            <address className="not-italic">
              {order.shipName}<br />
              {order.buyerCompany && <>{order.buyerCompany}<br /></>}
              {order.shipLine1}<br />{order.shipLine2 && <>{order.shipLine2}<br /></>}
              {order.shipLandmark && <>Near {order.shipLandmark}<br /></>}
              {order.shipCity}, {order.shipState} {order.shipPincode}<br />{order.shipPhone}
              {order.buyerGstin && <><br />GSTIN {order.buyerGstin}</>}
            </address>
            {order.customerNote && <><h3 className="mt-4 font-semibold">Customer note</h3><p className="whitespace-pre-line">{order.customerNote}</p></>}
          </section>

          <section className="panel p-5 text-sm" aria-labelledby="inv-title">
            <h2 id="inv-title" className="font-sans text-base font-semibold text-forest-deep">Invoice</h2>
            {order.invoice ? (
              <a href={`/order/${order.number}/invoice`} target="_blank" rel="noopener" className="btn btn-outline btn-sm mt-3">
                <FileText className="size-4" aria-hidden="true" /> {order.invoice.number}
              </a>
            ) : <p className="mt-2 text-stone">Issued automatically when the order is paid.</p>}
          </section>

          {edit && next.length > 0 && (
            <section className="panel p-5" aria-labelledby="st-title">
              <h2 id="st-title" className="font-sans text-base font-semibold text-forest-deep">Update status</h2>
              <div className="mt-3"><StatusForm orderId={order.id} next={next} tracking={order.trackingInfo} /></div>
            </section>
          )}
          {(edit || can(staff, "payments.edit")) && order.status === "cancelled" && order.paymentStatus === "paid" && (
            <section className="panel border-red-200 p-5" aria-labelledby="rf-title">
              <h2 id="rf-title" className="font-sans text-base font-semibold text-red-900">Refund due</h2>
              <div className="mt-3"><RefundForm orderId={order.id} /></div>
            </section>
          )}
          {edit && (
            <section className="panel p-5" aria-labelledby="note-title">
              <h2 id="note-title" className="font-sans text-base font-semibold text-forest-deep">Staff note</h2>
              <p className="text-xs text-stone">Only staff see this.</p>
              <div className="mt-3"><NoteForm orderId={order.id} note={order.adminNote} /></div>
            </section>
          )}
          {edit && !["cancelled", "delivered"].includes(order.status) && (
            <section className="panel p-5" aria-labelledby="cx-title">
              <h2 id="cx-title" className="font-sans text-base font-semibold text-red-900">Cancel order</h2>
              <p className="mt-1 text-xs text-stone">Stock is put back.{order.paymentStatus === "paid" && " You then refund the customer from the Razorpay dashboard."}</p>
              <div className="mt-3"><CancelForm orderId={order.id} paid={order.paymentStatus === "paid"} /></div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
