import { db } from "@/lib/db";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { can, getCurrentStaff } from "@/lib/auth";
import { canViewQuote } from "@/lib/quotes";
import { buildQuotationPdf } from "@/lib/quote-pdf";
import { getSiteSettings } from "@/lib/settings";
import { quoteRef } from "@/lib/quote-labels";

/** A quotation as a PDF. Customers see sent versions only; staff can also preview drafts. */
export async function GET(req: Request, { params }: { params: Promise<{ number: string; version: string }> }) {
  const { number, version } = await params;
  const token = new URL(req.url).searchParams.get("t");
  const [r, customer, staff, seller] = await Promise.all([db.quoteRequest.findUnique({ where: { number } }), getCurrentCustomer(), getCurrentStaff(), getSiteSettings()]);
  const notFound = new Response("Not found", { status: 404 });
  if (!r) return notFound;
  const isStaff = Boolean(staff && can(staff, "quotes.view"));
  if (!canViewQuote(r, { customerId: customer?.id, token, staff: isStaff })) return notFound;
  const q = await db.quotation.findFirst({ where: { requestId: r.id, version: Number(version) || 0 }, include: { items: { orderBy: { sortOrder: "asc" } } } });
  if (!q || (q.status === "draft" && !isStaff)) return notFound;
  const pdf = await buildQuotationPdf(r, q, seller);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Quotation-${quoteRef(r.number, q.version)}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
