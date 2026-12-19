import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { couponUsage, offerStatus, pickOptions } from "@/lib/admin-offers";
import { todayIN } from "@/lib/campaigns";
import { couponWorth } from "@/lib/coupon-rules";
import { db } from "@/lib/db";
import { formatINR, paiseToRupeesInput } from "@/lib/money";
import { CouponForm, DeleteCoupon } from "@/components/admin/OfferForms";
import { OfferBadge } from "@/components/admin/OfferBits";
import { SavedNote } from "@/components/admin/SavedNote";
import { OrderStatusBadge, dateIN } from "@/components/orders/OrderBits";

export const metadata: Metadata = { title: "Coupon" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> };

/** Edit a coupon ("new" creates one). */
export default async function CouponAdmin({ params, searchParams }: Props) {
  const staff = await requireStaff("coupons.edit");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const c = id === "new" ? null : await db.coupon.findUnique({ where: { id: Number(id) || 0 }, include: { categories: { select: { id: true } }, products: { select: { id: true } }, campaigns: { select: { id: true, title: true } } } });
  if (id !== "new" && !c) notFound();
  const seeOrders = can(staff, "orders.view");
  const [options, usage, orders] = await Promise.all([
    pickOptions(),
    c ? couponUsage(c.id) : null,
    c && seeOrders ? db.order.findMany({ where: { couponId: c.id }, orderBy: { id: "desc" }, take: 10, select: { id: true, number: true, customerName: true, placedAt: true, status: true, discountPaise: true, isTest: true } }) : [],
  ]);
  const u = (c && usage?.get(c.id)) || { uses: 0, discount: 0, tests: 0 };
  const s = (n: number | null | undefined) => (n ? String(n) : "");

  return (
    <div className="max-w-4xl">
      <Link href="/admin/coupons" className="inline-flex items-center gap-1 text-sm text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Coupons</Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="break-all text-4xl">{c ? c.code : "New coupon"}</h1>
        {c && <OfferBadge status={offerStatus(c, c.isActive, todayIN(), { on: "Working", off: "Off" })} />}
      </div>
      {c && (
        <p className="mt-1 text-stone">
          {couponWorth(c)}. Used on {u.uses} {u.uses === 1 ? "order" : "orders"}, {formatINR(u.discount)} given{u.tests > 0 && `, plus ${u.tests} test ${u.tests === 1 ? "order" : "orders"}`}.
        </p>
      )}
      {sp.saved && <SavedNote stamp={sp.saved}>Coupon saved.</SavedNote>}

      <div className="mt-6">
        <CouponForm
          key={c?.updatedAt.getTime() ?? "new"}
          categories={options.categories}
          products={options.products}
          initial={{
            id: c?.id, code: c?.code ?? "", description: c?.description ?? "", kind: c?.kind ?? "percent", percent: s(c?.percent), amount: c?.amountPaise ? paiseToRupeesInput(c.amountPaise) : "",
            maxDiscount: paiseToRupeesInput(c?.maxDiscountPaise), minOrder: c?.minOrderPaise ? paiseToRupeesInput(c.minOrderPaise) : "", startsOn: c?.startsOn ?? "", endsOn: c?.endsOn ?? "",
            totalLimit: s(c?.totalLimit), perCustomerLimit: s(c?.perCustomerLimit), firstOrderOnly: c?.firstOrderOnly ?? false, excludeSale: c?.excludeSale ?? false, scope: c?.scope ?? "all", isActive: c?.isActive ?? true,
            categoryIds: c?.categories.map((x) => x.id) ?? [], productIds: c?.products.map((x) => x.id) ?? [],
          }}
        />
      </div>

      {c && c.campaigns.length > 0 && (
        <section className="panel mt-6 p-6" aria-labelledby="used-in">
          <h2 id="used-in" className="text-2xl">Shown in campaigns</h2>
          <ul className="mt-3 space-y-1 text-sm">
            {c.campaigns.map((k) => <li key={k.id}>{can(staff, "campaigns.edit") ? <Link href={`/admin/campaigns/${k.id}`} className="font-semibold text-forest underline underline-offset-4">{k.title}</Link> : k.title}</li>)}
          </ul>
        </section>
      )}

      {orders.length > 0 && (
        <section className="panel mt-6 p-6" aria-labelledby="last-orders">
          <h2 id="last-orders" className="text-2xl">Latest orders with this code</h2>
          <ul className="mt-3 divide-y divide-ivory-deep text-sm">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <Link href={`/admin/orders/${o.id}`} className="font-semibold text-forest underline underline-offset-4">{o.number}</Link>
                <span>{o.customerName}</span>
                <span className="text-stone">{dateIN(o.placedAt)}</span>
                <OrderStatusBadge status={o.status} />
                {o.isTest && <span className="text-xs font-semibold text-gold-ink">Test</span>}
                <span className="ml-auto font-semibold">{o.discountPaise > 0 ? `−${formatINR(o.discountPaise)}` : "Free delivery"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {c && <div className="mt-6"><DeleteCoupon id={c.id} /></div>}
    </div>
  );
}
