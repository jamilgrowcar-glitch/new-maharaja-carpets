import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { istParts } from "@/lib/booking-dates";
import { PERIODS, istRange, resolvePeriod } from "@/lib/report-periods";
import { dateTimeIN } from "@/components/orders/OrderBits";
import type { Prisma } from "@/generated/prisma/client";
import { stackLabels } from "@/lib/stack-table";

export const metadata: Metadata = { title: "Payments" };

type Props = { searchParams: Promise<Record<string, string | undefined>> };

const STATUS: Record<string, string> = { created: "Started, not completed", paid: "Paid", failed: "Failed" };
const PROVIDER: Record<string, string> = { razorpay: "Razorpay", test_gateway: "Test gateway" };
const VIA: Record<string, string> = { signature: "Signature check", webhook: "Razorpay webhook", api: "Razorpay API check", test_gateway: "Test gateway" };
const PAGE = 50;

export default async function PaymentsPage({ searchParams }: Props) {
  await requireStaff("payments.view");
  const sp = await searchParams;
  const p = resolvePeriod(sp.period ?? "30d", istParts(new Date()).ymd, sp.from, sp.to);
  const status = sp.status && sp.status in STATUS ? sp.status : "";
  const test = sp.test === "1";
  const q = (sp.q ?? "").trim().slice(0, 60);
  const page = Math.max(1, Number(sp.page) || 1);

  const where: Prisma.PaymentWhereInput = {
    createdAt: istRange(p),
    ...(status ? { status } : {}),
    ...(test ? {} : { isTest: false }),
    ...(q ? { OR: [{ order: { number: { contains: q, mode: "insensitive" as const } } }, { providerOrderId: { contains: q, mode: "insensitive" as const } }, { providerPaymentId: { contains: q, mode: "insensitive" as const } }] } : {}),
  };
  const [total, payments, sums, refundDue, refunded] = await Promise.all([
    db.payment.count({ where }),
    db.payment.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { order: { select: { id: true, number: true, customerName: true, paymentStatus: true } } } }),
    db.payment.groupBy({ by: ["status"], where, _sum: { amountPaise: true }, _count: { _all: true } }),
    db.order.findMany({ where: { status: "cancelled", paymentStatus: "paid", ...(test ? {} : { isTest: false }) }, orderBy: { cancelledAt: "desc" }, take: 20, select: { id: true, number: true, customerName: true, totalPaise: true, cancelledAt: true } }),
    db.order.aggregate({ where: { paymentStatus: "refunded", paidAt: istRange(p), ...(test ? {} : { isTest: false }) }, _count: { _all: true }, _sum: { totalPaise: true } }),
  ]);
  const sum = (s: string) => sums.find((x) => x.status === s);
  const qsBase = { period: p.key, from: p.key === "custom" ? p.from : "", to: p.key === "custom" ? p.to : "", status, test: test ? "1" : "", q };
  const href = (over: Record<string, string | number>) => {
    const s = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...qsBase, ...over })) if (v && !(k === "page" && Number(v) === 1)) s.set(k, String(v));
    return `?${s.toString()}`;
  };
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <div>
      <h1 className="text-4xl">Payments</h1>
      <p className="mt-1 text-stone">
        Every payment attempt. An order is marked paid only after the server confirms the payment with Razorpay (signature, webhook or API check), never from the browser alone.
      </p>

      {refundDue.length > 0 && (
        <section className="panel mt-6 border-red-200 p-5" aria-labelledby="due-title">
          <h2 id="due-title" className="font-sans text-base font-semibold text-red-900">Refunds due ({refundDue.length})</h2>
          <p className="text-sm text-stone">Cancelled after payment. Refund from the Razorpay dashboard, then record the refund reference on the order.</p>
          <ul className="mt-2 space-y-1 text-sm">
            {refundDue.map((o) => (
              <li key={o.id}><Link href={`/admin/orders/${o.id}`} className="font-semibold text-forest underline">{o.number}</Link> · {o.customerName} · {formatINR(o.totalPaise)}{o.cancelledAt && ` · cancelled ${dateTimeIN(o.cancelledAt)}`}</li>
            ))}
          </ul>
        </section>
      )}

      <form className="mt-6 flex flex-wrap items-end gap-3" aria-label="Filter payments">
        <div>
          <label htmlFor="period" className="field-label">Period</label>
          <select id="period" name="period" defaultValue={p.key} className="input">{Object.entries(PERIODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </div>
        <div><label htmlFor="from" className="field-label">From</label><input id="from" name="from" type="date" defaultValue={p.from} className="input" /></div>
        <div><label htmlFor="to" className="field-label">To</label><input id="to" name="to" type="date" defaultValue={p.to} className="input" /></div>
        <div>
          <label htmlFor="status" className="field-label">Status</label>
          <select id="status" name="status" defaultValue={status} className="input"><option value="">All</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </div>
        <div className="min-w-48 flex-1"><label htmlFor="q" className="field-label">Order or payment ID</label><input id="q" name="q" defaultValue={q} className="input" /></div>
        <label className="flex items-center gap-2 pb-2.5 text-sm"><input type="checkbox" name="test" value="1" defaultChecked={test} className="size-4 accent-forest" /> Include test payments</label>
        <button type="submit" className="btn btn-primary btn-sm">Filter</button>
      </form>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="panel p-5"><p className="text-sm text-stone">Paid</p><p className="mt-1 font-display text-3xl font-semibold text-forest-deep">{formatINR(sum("paid")?._sum.amountPaise ?? 0)}</p><p className="text-xs text-stone">{sum("paid")?._count._all ?? 0} payments</p></div>
        <div className="panel p-5"><p className="text-sm text-stone">Failed or not completed</p><p className="mt-1 font-display text-3xl font-semibold text-forest-deep">{(sum("failed")?._count._all ?? 0) + (sum("created")?._count._all ?? 0)}</p><p className="text-xs text-stone">attempts</p></div>
        <div className="panel p-5"><p className="text-sm text-stone">Refunded</p><p className="mt-1 font-display text-3xl font-semibold text-forest-deep">{formatINR(refunded._sum.totalPaise ?? 0)}</p><p className="text-xs text-stone">{refunded._count._all} orders paid in this period</p></div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-stone">{total} {total === 1 ? "payment" : "payments"} · {p.label}</p>
        <a href={`/admin/reports/export/payments${href({}).replace(/&?(status|q)=[^&]*/g, "")}`} className="btn btn-outline btn-sm"><Download className="size-4" aria-hidden="true" /> CSV</a>
      </div>
      <div className="panel mt-3 stack-wrap overflow-x-auto">
        <table className="stack-table w-full text-left text-sm" style={stackLabels("", "Order", "Gateway", "Status", "Amount")}>
          <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
            <tr>
              <th scope="col" className="px-4 py-3">When</th>
              <th scope="col" className="px-4 py-3">Order</th>
              <th scope="col" className="px-4 py-3">Gateway</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {payments.map((x) => (
              <tr key={x.id} className="align-top">
                <td className="whitespace-nowrap px-4 py-3 text-stone">{dateTimeIN(x.createdAt)}</td>
                <td className="px-4 py-3">
                  <Link href={`/admin/orders/${x.order.id}`} className="font-semibold text-forest underline-offset-4 hover:underline">{x.order.number}</Link>
                  <span className="block text-xs text-stone">{x.order.customerName}{x.order.paymentStatus === "refunded" && " · refunded"}</span>
                </td>
                <td className="px-4 py-3">
                  {PROVIDER[x.provider] ?? x.provider}{x.isTest && <span className="ml-1 rounded-pill bg-gold/20 px-2 py-0.5 text-xs font-semibold text-gold-ink">TEST</span>}
                  <span className="block break-all text-xs text-stone">{x.providerPaymentId ?? x.providerOrderId}</span>
                </td>
                <td className="px-4 py-3">
                  <span className={x.status === "paid" ? "text-forest" : x.status === "failed" ? "text-red-800" : "text-stone"}>{STATUS[x.status] ?? x.status}</span>
                  {x.method && <span className="block text-xs text-stone">{x.method}</span>}
                  {x.verifiedVia && <span className="block text-xs text-stone">Confirmed by {VIA[x.verifiedVia] ?? x.verifiedVia}</span>}
                  {x.errorMessage && <span className="block text-xs text-red-800">{x.errorMessage}</span>}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{formatINR(x.amountPaise)}</td>
              </tr>
            ))}
            {payments.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-stone">No payments match.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav className="mt-4 flex items-center gap-3 text-sm" aria-label="Pages">
          {page > 1 && <Link href={href({ page: page - 1 })} className="btn btn-outline btn-sm">Previous</Link>}
          <span className="text-stone">Page {page} of {pages}</span>
          {page < pages && <Link href={href({ page: page + 1 })} className="btn btn-outline btn-sm">Next</Link>}
        </nav>
      )}
    </div>
  );
}
