import type { Metadata } from "next";
import Link from "next/link";
import { AccountShell } from "@/components/account/AccountShell";
import { CustomerQuoteList } from "@/components/quotes/QuoteBits";
import { requireCustomer } from "@/lib/customer-auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "My quotations", robots: { index: false } };

export default async function AccountQuotes() {
  const me = await requireCustomer("/account/quotes");
  const requests = await db.quoteRequest.findMany({
    where: { userId: me.id },
    orderBy: { createdAt: "desc" },
    select: { number: true, projectType: true, status: true, createdAt: true, quotations: { where: { status: { not: "draft" } }, orderBy: { version: "desc" }, take: 1, select: { totalPaise: true, status: true } } },
  });
  return (
    <AccountShell title="Quotations" current="/account/quotes">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">Your quotation requests</h2>
        <Link href="/request-a-quote" className="btn btn-primary btn-sm">Request a quote</Link>
      </div>
      <div className="mt-4"><CustomerQuoteList requests={requests} /></div>
    </AccountShell>
  );
}
