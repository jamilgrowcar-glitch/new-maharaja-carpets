import { NextResponse, type NextRequest } from "next/server";
import { requireAnyStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { istParts } from "@/lib/booking-dates";
import { istRange, resolvePeriod, rupees, toCsv } from "@/lib/report-periods";

/**
 * CSV downloads for accounts. Test orders are left out. Phone numbers and email addresses are
 * deliberately not exported: open the order in the dashboard when you need to contact someone.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const staff = await requireAnyStaff(kind === "payments" ? ["payments.view"] : ["reports.view"]);
  const sp = req.nextUrl.searchParams;
  const p = resolvePeriod(sp.get("period") ?? undefined, istParts(new Date()).ymd, sp.get("from") ?? undefined, sp.get("to") ?? undefined);
  const range = istRange(p);
  const ymd = (d: Date | null) => (d ? istParts(d).ymd : "");
  let rows: (string | number | boolean | null)[][];

  if (kind === "orders") {
    const orders = await db.order.findMany({
      where: { isTest: false, paidAt: range, paymentStatus: { in: ["paid", "refunded"] } },
      orderBy: { paidAt: "asc" },
      include: { invoice: { select: { number: true } } },
    });
    rows = [
      ["Order", "Invoice", "Paid on", "Payment", "Order status", "Customer", "Company", "Buyer GSTIN", "Ship to state", "Tax type", "Taxable (₹)", "CGST (₹)", "SGST (₹)", "IGST (₹)", "Delivery (₹)", "Total (₹)", "Discount code", "Discount given (₹)"],
      ...orders.map((o) => [
        o.number, o.invoice?.number ?? "", ymd(o.paidAt), o.paymentStatus, o.status, o.customerName, o.buyerCompany, o.buyerGstin, o.shipState, o.taxType,
        rupees(o.taxablePaise), rupees(o.cgstPaise), rupees(o.sgstPaise), rupees(o.igstPaise), rupees(o.deliveryPaise), rupees(o.totalPaise), o.couponCode, rupees(o.discountPaise),
      ]),
    ];
  } else if (kind === "gst") {
    const items = await db.orderItem.findMany({
      where: { order: { isTest: false, paidAt: range, paymentStatus: "paid" } },
      orderBy: [{ order: { paidAt: "asc" } }, { id: "asc" }],
      include: { order: { select: { number: true, paidAt: true, taxType: true, shipState: true, buyerGstin: true, invoice: { select: { number: true } } } } },
    });
    rows = [
      ["Invoice", "Order", "Paid on", "Buyer GSTIN", "Place of supply", "Tax type", "Item", "SKU", "HSN/SAC", "Qty", "Unit", "GST %", "Taxable (₹)", "GST (₹)", "Total (₹)"],
      ...items.map((i) => [
        i.order.invoice?.number ?? "", i.order.number, ymd(i.order.paidAt), i.order.buyerGstin, i.order.shipState, i.order.taxType,
        i.name + (i.variantName ? ` (${i.variantName})` : ""), i.sku, i.hsnCode, i.quantity, i.unit, i.gstRate, rupees(i.taxablePaise), rupees(i.taxPaise), rupees(i.totalPaise),
      ]),
    ];
  } else if (kind === "bookings") {
    const bookings = await db.booking.findMany({ where: { createdAt: range }, orderBy: { createdAt: "asc" } });
    rows = [
      ["Booking", "Received", "Service", "Type", "Visit date", "Time", "Status", "Customer", "City", "PIN code"],
      ...bookings.map((b) => [b.number, ymd(b.createdAt), b.serviceName, b.division, b.date, b.slotLabel, b.status, b.customerName, b.addrCity, b.addrPincode]),
    ];
  } else if (kind === "payments") {
    const payments = await db.payment.findMany({ where: { createdAt: range, isTest: sp.get("test") === "1" ? undefined : false }, orderBy: { createdAt: "asc" }, include: { order: { select: { number: true } } } });
    rows = [
      ["Created", "Order", "Provider", "Gateway order ID", "Gateway payment ID", "Status", "Method", "Amount (₹)", "Confirmed by", "Test"],
      ...payments.map((x) => [ymd(x.createdAt), x.order.number, x.provider, x.providerOrderId, x.providerPaymentId ?? "", x.status, x.method, rupees(x.amountPaise), x.verifiedVia, x.isTest]),
    ];
  } else {
    return new NextResponse("Not found", { status: 404 });
  }

  await logActivity(staff.id, "export", "Report", kind, `Downloaded ${kind} CSV (${p.from} to ${p.to}, ${rows.length - 1} rows)`);
  return new NextResponse(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="maharaja-${kind}-${p.from}-to-${p.to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
