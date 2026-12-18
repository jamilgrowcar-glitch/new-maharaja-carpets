import type { NextRequest } from "next/server";
import { logActivity } from "@/lib/activity";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { resolvePeriod, rupees, toCsv } from "@/lib/report-periods";
import { STATUS, statusOf } from "@/lib/quotation/labels";
import { exportRows } from "@/lib/quotation/master";
import { toXlsx, type Cell } from "@/lib/quotation/sheet";
import { today } from "@/lib/quotation/server";
import { whereFrom } from "@/lib/quotation/stats";

/** Downloads: the product master, the quotations of a period, or their items. "?as=csv" for CSV, otherwise Excel. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ what: string }> }) {
  const { what } = await params;
  const staff = await requireStaff(what === "products" ? "quotations.master" : "quotations.view");
  const sp = req.nextUrl.searchParams;
  const now = today();
  const p = resolvePeriod(sp.get("period") ?? "fy", now, sp.get("from") ?? undefined, sp.get("to") ?? undefined);
  let rows: Cell[][];
  let name = `quotation-${what}-${p.from}-to-${p.to}`;
  let widths: number[] | undefined;
  if (what === "products") {
    rows = await exportRows(can(staff, "quotations.cost"));
    name = `quotation-products-${now}`;
    widths = [7, 30, 20, 34, 50, 10, 12, 8, 12, 12, 8, 18];
  } else if (what === "quotations") {
    const list = await db.salesQuotation.findMany({ where: whereFrom({ from: p.from, to: p.to }), orderBy: [{ date: "asc" }, { id: "asc" }] });
    rows = [
      ["Number", "Date", "Valid until", "Status", "Customer", "GSTIN", "State", "Subject", "Prepared by", "Subtotal (Rs.)", "Discount (Rs.)", "Charges (Rs.)", "Taxable (Rs.)", "CGST (Rs.)", "SGST (Rs.)", "IGST (Rs.)", "Round off (Rs.)", "Total (Rs.)"],
      ...list.map((q) => [q.number, q.date, q.validUntil, STATUS[statusOf(q, now)].label, q.customerName, q.gstin, q.billState, q.subject, q.preparedBy, ...[q.subtotalPaise, q.discountPaise, q.chargesPaise, q.taxablePaise, q.cgstPaise, q.sgstPaise, q.igstPaise, q.roundOffPaise, q.totalPaise].map(rupees)]),
    ];
    widths = [22, 12, 12, 14, 30, 18, 16, 40, 18];
  } else if (what === "items") {
    const list = await db.salesQuotation.findMany({ where: whereFrom({ from: p.from, to: p.to }), orderBy: [{ date: "asc" }, { id: "asc" }], include: { items: { orderBy: { sortOrder: "asc" } } } });
    rows = [
      ["Number", "Date", "Status", "Customer", "Category", "Item", "Type", "HSN/SAC", "Quantity", "Unit", "Rate (Rs.)", "GST %", "Amount (Rs.)", "Discount (Rs.)", "Taxable (Rs.)", "GST (Rs.)", "Total (Rs.)"],
      ...list.flatMap((q) => q.items.map((i) => [q.number, q.date, STATUS[statusOf(q, now)].label, q.customerName, i.groupName || "Custom items", i.name, i.kind === "service" ? "Service" : "Goods", i.hsnSac, i.quantity, i.unit, i.ratePaise == null ? null : rupees(i.ratePaise), i.gstRate, ...[i.amountPaise, i.discountPaise, i.taxablePaise, i.taxPaise, i.totalPaise].map(rupees)])),
    ];
    widths = [22, 12, 14, 30, 24, 34];
  } else return new Response("Not found", { status: 404 });

  const csv = sp.get("as") === "csv";
  await logActivity(staff.id, "export", "Quotation", what, `Downloaded ${what} (${rows.length - 1} rows, ${csv ? "CSV" : "Excel"})`);
  const body = csv ? toCsv(rows) : new Uint8Array(toXlsx(rows, { sheet: what, widths }));
  return new Response(body, {
    headers: {
      "Content-Type": csv ? "text/csv; charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}.${csv ? "csv" : "xlsx"}"`,
      "Cache-Control": "private, no-store",
    },
  });
}