import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTimeIN } from "@/components/orders/OrderBits";
import { StockAdjustForm } from "@/components/admin/OrderActions";
import type { Prisma } from "@/generated/prisma/client";
import { stackLabels } from "@/lib/stack-table";

export const metadata: Metadata = { title: "Inventory" };

const REASON: Record<string, string> = {
  order: "Order placed",
  order_cancelled: "Order cancelled",
  adjustment: "Manual adjustment",
  product_edit: "Product form",
  late_payment: "Late payment",
};

type Props = { searchParams: Promise<Record<string, string | undefined>> };

/** Stock for every fixed-price product (and each of its options), with quick adjustments and recent history. */
export default async function Inventory({ searchParams }: Props) {
  const staff = await requireStaff("products.view");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const lowOnly = sp.low === "1";
  const editable = can(staff, "inventory.edit");

  const where: Prisma.ProductWhereInput = { priceType: "fixed", AND: [] };
  const and = where.AND as Prisma.ProductWhereInput[];
  if (q) and.push({ OR: [{ name: { contains: q, mode: "insensitive" as const } }, { sku: { contains: q, mode: "insensitive" as const } }, { variants: { some: { sku: { contains: q, mode: "insensitive" as const } } } }] });
  if (lowOnly) and.push({ stock: { lte: db.product.fields.lowStockThreshold } });

  const [products, movements] = await Promise.all([
    db.product.findMany({
      where,
      orderBy: { name: "asc" }, // not by stock: rows would jump away while stock is being changed
      take: 100,
      select: {
        id: true, name: true, sku: true, stock: true, lowStockThreshold: true, isPublished: true, unit: true,
        variants: { orderBy: { sortOrder: "asc" }, select: { id: true, name: true, sku: true, stock: true, isActive: true } },
      },
    }),
    db.stockMovement.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
      include: { product: { select: { id: true, name: true } }, variant: { select: { name: true } } },
    }),
  ]);
  const orderIds = [...new Set(movements.map((m) => m.orderId).filter((x): x is number => x != null))];
  const orderNumbers = new Map((await db.order.findMany({ where: { id: { in: orderIds } }, select: { id: true, number: true } })).map((o) => [o.id, o.number]));

  return (
    <div>
      <h1 className="text-4xl">Inventory</h1>
      <p className="mt-2 max-w-2xl text-stone">
        Stock goes down when a customer places an order and comes back if the order is cancelled or not paid within 30 minutes. Every change is recorded below.
      </p>

      <form className="mt-6 flex flex-wrap items-end gap-3" role="search">
        <div className="min-w-56 flex-1">
          <label htmlFor="q" className="field-label">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Name or SKU" className="input" />
        </div>
        <label className="flex h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="low" value="1" defaultChecked={lowOnly} className="size-4 accent-forest" /> Low or out of stock only
        </label>
        <button type="submit" className="btn btn-outline btn-sm">Apply</button>
      </form>

      <div className="panel mt-4 stack-wrap overflow-x-auto">
        <table className="stack-table stack-tail w-full text-left text-sm" style={stackLabels("", "In stock", "Change")}>
          <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
            <tr>
              <th scope="col" className="px-4 py-3">Product / option</th>
              <th scope="col" className="px-4 py-3">In stock</th>
              {editable && <th scope="col" className="px-4 py-3">Change</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {products.map((p) => {
              const low = p.stock <= p.lowStockThreshold;
              const rows = p.variants.length
                ? p.variants.map((v) => ({ key: `v${v.id}`, variantId: v.id, label: v.name, sku: v.sku, stock: v.stock, inactive: !v.isActive }))
                : [{ key: `p${p.id}`, variantId: null, label: "", sku: p.sku, stock: p.stock, inactive: false }];
              return rows.map((r, i) => (
                <tr key={r.key} className={i > 0 ? "border-t-0" : ""}>
                  <td className={`px-4 py-3 ${r.variantId ? "pl-8" : ""}`}>
                    {i === 0 && (
                      <p>
                        <Link href={`/admin/products/${p.id}`} className="font-semibold text-forest-deep hover:underline">{p.name}</Link>
                        {!p.isPublished && <span className="text-xs text-stone"> · Hidden</span>}
                        {p.variants.length > 0 && <span className={`ml-2 text-xs ${low ? "font-semibold text-red-800" : "text-stone"}`}>Total {p.stock}</span>}
                      </p>
                    )}
                    {r.variantId && <p className="text-sm">{r.label}{r.inactive && <span className="text-xs text-stone"> · switched off</span>}</p>}
                    <p className="text-xs text-stone">SKU {r.sku}</p>
                  </td>
                  <td className={`px-4 py-3 text-base ${r.stock === 0 ? "font-semibold text-red-800" : !r.variantId && low ? "font-semibold text-red-800" : ""}`}>{r.stock}</td>
                  {editable && <td className="px-4 py-3"><StockAdjustForm productId={p.id} variantId={r.variantId} label={r.label || p.name} /></td>}
                </tr>
              ));
            })}
            {products.length === 0 && <tr><td colSpan={3} className="px-4 py-10 text-center text-stone">No products found.</td></tr>}
          </tbody>
        </table>
      </div>
      {products.length === 100 && <p className="mt-2 text-sm text-stone">Showing the first 100. Search to narrow the list.</p>}

      <h2 className="mt-10 text-3xl">Recent stock changes</h2>
      <div className="panel mt-4 stack-wrap overflow-x-auto">
        <table className="stack-table w-full text-left text-sm" style={stackLabels("", "Product", "Change", "After", "Why")}>
          <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
            <tr>
              <th scope="col" className="px-4 py-3">When</th>
              <th scope="col" className="px-4 py-3">Product</th>
              <th scope="col" className="px-4 py-3">Change</th>
              <th scope="col" className="px-4 py-3">After</th>
              <th scope="col" className="px-4 py-3">Why</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {movements.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-2 text-stone">{dateTimeIN(m.createdAt)}</td>
                <td className="px-4 py-2">{m.product.name}{m.variant && <span className="text-stone"> · {m.variant.name}</span>}</td>
                <td className={`px-4 py-2 font-semibold ${m.change < 0 ? "text-red-800" : "text-forest"}`}>{m.change > 0 ? `+${m.change}` : m.change}</td>
                <td className="px-4 py-2">{m.stockAfter}</td>
                <td className="px-4 py-2">
                  {REASON[m.reason] ?? m.reason}
                  {m.orderId && <Link href={`/admin/orders/${m.orderId}`} className="ml-1 text-forest underline">{orderNumbers.get(m.orderId) ?? "order"}</Link>}
                  {m.note && <span className="block text-xs text-stone">{m.note}</span>}
                </td>
              </tr>
            ))}
            {movements.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-stone">No stock changes recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
