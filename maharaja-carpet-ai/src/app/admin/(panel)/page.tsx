import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { OrderStatusBadge, dateTimeIN } from "@/components/orders/OrderBits";
import { istParts } from "@/lib/booking-dates";
import { istRange, resolvePeriod } from "@/lib/report-periods";
import { stackLabels } from "@/lib/stack-table";

export const metadata: Metadata = { title: "Dashboard" };

type Props = { searchParams: Promise<{ denied?: string; password?: string }> };

export default async function AdminDashboard({ searchParams }: Props) {
  const staff = await requireStaff();
  const { denied, password } = await searchParams;
  const notices = (
    <>
      {denied && (
        <p role="alert" className="mb-6 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          You don’t have permission for that page. Ask a Super Admin if you need access.
        </p>
      )}
      {password && <p role="status" className="mb-6 rounded-md border border-forest/30 bg-forest/5 p-4 text-sm text-forest-deep">Your new password is saved.</p>}
    </>
  );

  if (!can(staff, "dashboard.view")) {
    return (
      <div>
        {notices}
        <h1 className="text-4xl">Welcome, {staff.name}</h1>
        {can(staff, "bookings.assigned") || can(staff, "bookings.view") ? (
          <p className="mt-3"><Link href="/admin/bookings" className="btn btn-primary">See my booked jobs</Link></p>
        ) : (
          <p className="mt-3 text-stone">Your role does not include access to the dashboard. Ask a Super Admin if you need access.</p>
        )}
      </div>
    );
  }

  const [total, published, demo, quoteOnly, categories, brands, lowStock, outOfStock, recent, cartLines] = await Promise.all([
    db.product.count(),
    db.product.count({ where: { isPublished: true } }),
    db.product.count({ where: { isDemo: true } }),
    db.product.count({ where: { priceType: "quote" } }),
    db.category.count(),
    db.brand.count(),
    // products sold online whose stock is at or below their low-stock threshold
    db.product.findMany({
      where: { priceType: "fixed", stock: { gt: 0, lte: db.product.fields.lowStockThreshold } },
      select: { id: true, name: true, sku: true, stock: true, lowStockThreshold: true },
      orderBy: { stock: "asc" },
      take: 10,
    }),
    db.product.findMany({ where: { priceType: "fixed", stock: { lte: 0 } }, select: { id: true, name: true, sku: true }, orderBy: { name: "asc" }, take: 10 }),
    db.activityLog.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { user: { select: { name: true } } } }),
    db.cartItem.count(),
  ]);
  const showProducts = can(staff, "products.view");
  const showActivity = can(staff, "activity.view");
  const showOrders = can(staff, "orders.view");
  const [toDispatch, refundDue, recentOrders, paidThisMonth] = showOrders
    ? await Promise.all([
        db.order.count({ where: { paymentStatus: "paid", status: { in: ["confirmed", "processing"] } } }),
        db.order.count({ where: { paymentStatus: "paid", status: "cancelled" } }),
        db.order.findMany({ orderBy: { placedAt: "desc" }, take: 6, select: { id: true, number: true, customerName: true, totalPaise: true, status: true, paymentStatus: true, isTest: true, placedAt: true } }),
        db.order.aggregate({
          where: { paymentStatus: "paid", isTest: false, status: { not: "cancelled" }, paidAt: istRange(resolvePeriod("month", istParts(new Date()).ymd)) },
          _sum: { totalPaise: true },
          _count: true,
        }),
      ])
    : [0, 0, [], null];
  const showBookings = can(staff, "bookings.view");
  const today = istParts(new Date()).ymd;
  const [newRequests, visitsToday] = showBookings
    ? await Promise.all([
        db.booking.count({ where: { status: "requested" } }),
        db.booking.count({ where: { date: today, status: { in: ["confirmed", "in_progress", "requested"] } } }),
      ])
    : [0, 0];
  const showQuotes = can(staff, "quotes.view");
  const [quotesToAnswer, quotesWaiting, quotesApproved] = showQuotes
    ? await Promise.all([
        db.quoteRequest.count({ where: { status: { in: ["new", "changes_requested"] } } }),
        db.quoteRequest.count({ where: { status: "quoted" } }),
        db.quoteRequest.count({ where: { status: "approved" } }),
      ])
    : [0, 0, 0];

  const stats: [string, number | string, string?][] = [
    ...(showBookings
      ? ([
          ["Booking requests to confirm", newRequests, "/admin/bookings?status=requested"],
          ["Visits today", visitsToday, "/admin/bookings?when=today"],
        ] as [string, number | string, string?][])
      : []),
    ...(showQuotes
      ? ([
          ["Quote requests to answer", quotesToAnswer, "/admin/quotes?status=open"],
          ["Quotations awaiting customer", quotesWaiting, "/admin/quotes?status=quoted"],
          ["Approved, to schedule or bill", quotesApproved, "/admin/quotes?status=approved"],
        ] as [string, number | string, string?][])
      : []),
    ...(showOrders
      ? ([
          ["Orders to dispatch", toDispatch, "/admin/orders?status=to_dispatch"],
          ["Paid sales this month", formatINR(paidThisMonth?._sum.totalPaise ?? 0), "/admin/orders?test=hide"],
        ] as [string, number | string, string?][])
      : []),
    ...(showProducts
      ? ([
          ["Products", total, "/admin/products"],
          ["Published", published, "/admin/products?status=published"],
          ["Price on request", quoteOnly, "/admin/products?status=quote"],
          ["Demo listings", demo, "/admin/products?status=demo"],
          ["Categories", categories, can(staff, "categories.edit") ? "/admin/categories" : undefined],
          ["Brands", brands, can(staff, "brands.edit") ? "/admin/brands" : undefined],
          ["Items in shopper carts", cartLines],
        ] as [string, number | string, string?][])
      : []),
  ];

  return (
    <div>
      {notices}
      <h1 className="text-4xl">Dashboard</h1>
      <p className="mt-1 text-stone">Welcome back, {staff.name}.</p>

      {showProducts && demo > 0 && (
        <p className="mt-6 rounded-md border border-gold/60 bg-white p-4 text-sm">
          <strong>{demo} made-up demo products</strong> are in your records. Customers can’t see or buy them. Remove them for good in{" "}
          <Link href="/admin/products?status=demo" className="font-semibold text-forest underline underline-offset-4">Products</Link>, and add your real products there.
        </p>
      )}

      <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map(([label, value, href]) => (
          <li key={label} className={`panel relative p-5 ${href ? "hover:border-forest" : ""}`}>
            {/* the link covers the whole tile */}
            <p className="text-sm text-stone">{href ? <Link href={href} className="after:absolute after:inset-0">{label}</Link> : label}</p>
            <p className="mt-1 font-display text-4xl font-semibold text-forest-deep">{value}</p>
          </li>
        ))}
      </ul>
      {showOrders && <p className="mt-3 text-xs text-stone">Sales exclude test payments and cancelled orders.</p>}

      {refundDue > 0 && (
        <p role="alert" className="mt-6 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <strong>{refundDue} cancelled {refundDue === 1 ? "order needs" : "orders need"} a refund.</strong>{" "}
          <Link href="/admin/orders?status=refund_due" className="font-semibold underline underline-offset-4">Review</Link>
        </p>
      )}

      {showOrders && (
        <section className="panel mt-10 stack-wrap overflow-x-auto p-6" aria-labelledby="orders-title">
          <div className="flex items-center justify-between gap-4">
            <h2 id="orders-title" className="text-2xl">Latest orders</h2>
            <Link href="/admin/orders" className="text-sm font-semibold text-forest hover:underline">All orders</Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="mt-3 text-sm text-stone">No orders yet.</p>
          ) : (
            <table className="mt-3 stack-table stack-flush w-full text-left text-sm" style={stackLabels("", "Customer", "Placed", "Total", "Status")}>
              <tbody className="divide-y divide-ivory-deep">
                {recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-2 pr-3"><Link href={`/admin/orders/${o.id}`} className="font-semibold text-forest-deep hover:underline">{o.number}</Link>{o.isTest && <span className="text-xs text-stone"> · test</span>}</td>
                    <td className="py-2 pr-3">{o.customerName}</td>
                    <td className="py-2 pr-3 text-stone">{dateTimeIN(o.placedAt)}</td>
                    <td className="py-2 pr-3 font-semibold">{formatINR(o.totalPaise)}</td>
                    <td className="py-2"><OrderStatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        {showProducts && <section className="panel p-6" aria-labelledby="stock-title">
          <h2 id="stock-title" className="text-2xl">Stock alerts</h2>
          {lowStock.length === 0 && outOfStock.length === 0 ? (
            <p className="mt-3 text-sm text-stone">No low-stock or out-of-stock products.</p>
          ) : (
            <ul className="mt-3 divide-y divide-ivory-deep text-sm">
              {outOfStock.map((p) => (
                <li key={`o${p.id}`} className="flex justify-between gap-4 py-2">
                  <Link href={`/admin/products/${p.id}`} className="text-forest hover:underline">{p.name}</Link>
                  <span className="font-semibold text-red-800">Out of stock</span>
                </li>
              ))}
              {lowStock.map((p) => (
                <li key={`l${p.id}`} className="flex justify-between gap-4 py-2">
                  <Link href={`/admin/products/${p.id}`} className="text-forest hover:underline">{p.name}</Link>
                  <span className="text-gold-ink">{p.stock} left (alert at {p.lowStockThreshold})</span>
                </li>
              ))}
            </ul>
          )}
        </section>}

        {showActivity && <section className="panel p-6" aria-labelledby="recent-title">
          <h2 id="recent-title" className="text-2xl">Recent activity</h2>
          <ul className="mt-3 divide-y divide-ivory-deep text-sm">
            {recent.map((a) => (
              <li key={a.id} className="py-2">
                <p>{a.summary}</p>
                <p className="text-xs text-stone">{a.user?.name ?? "System"}, {dateTimeIN(a.createdAt)}</p>
              </li>
            ))}
          </ul>
          <Link href="/admin/activity" className="mt-3 inline-block text-sm font-semibold text-forest hover:underline">View full log</Link>
        </section>}
      </div>
    </div>
  );
}
