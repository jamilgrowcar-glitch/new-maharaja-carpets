import { db } from "@/lib/db";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { getCurrentStaff, can } from "@/lib/auth";
import { canViewOrder } from "@/lib/orders";
import { buildInvoicePdf } from "@/lib/invoice-pdf";

/** Invoice PDF. Open to the order's customer, anyone with the order's secret link, and staff who can view orders. */
export async function GET(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const token = new URL(req.url).searchParams.get("t");
  const [order, customer, staff] = await Promise.all([
    db.order.findUnique({ where: { number }, include: { items: { orderBy: { id: "asc" } }, invoice: true } }),
    getCurrentCustomer(),
    getCurrentStaff(),
  ]);
  const staffOk = Boolean(staff && can(staff, "orders.view"));
  if (!order || !canViewOrder(order, { customerId: customer?.id, token, staff: staffOk })) return new Response("Not found", { status: 404 });
  if (!order.invoice) return new Response("The invoice is issued once the order is paid.", { status: 404 });

  const pdf = await buildInvoicePdf(order, order.invoice);
  const filename = `${order.invoice.number.replace(/\//g, "-")}.pdf`;
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
