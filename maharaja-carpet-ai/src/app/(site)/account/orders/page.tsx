import type { Metadata } from "next";
import { AccountShell } from "@/components/account/AccountShell";
import { CustomerOrderList } from "@/components/orders/OrderBits";
import { requireCustomer } from "@/lib/customer-auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "My orders", robots: { index: false } };

export default async function MyOrdersPage() {
  const me = await requireCustomer("/account/orders");
  const orders = await db.order.findMany({ where: { userId: me.id }, orderBy: { placedAt: "desc" }, take: 100, include: { _count: { select: { items: true } } } });
  return (
    <AccountShell title="My orders" current="/account/orders">
      <CustomerOrderList orders={orders} />
    </AccountShell>
  );
}
