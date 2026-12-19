import { can, getCurrentStaff } from "@/lib/auth";
import { fileNameOf } from "@/lib/quotation/labels";
import { buildSalesQuotationPdf } from "@/lib/quotation/pdf";
import { companyOf, loadQuotation } from "@/lib/quotation/server";

/** The quotation as an A4 PDF. "?download=1" saves it as a file. Staff only. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await getCurrentStaff();
  if (!staff || staff.mustChangePassword || !can(staff, "quotations.view")) return new Response("Not found", { status: 404 });
  const q = await loadQuotation(Number((await params).id) || 0);
  if (!q) return new Response("Not found", { status: 404 });
  const pdf = await buildSalesQuotationPdf(q, await companyOf(q));
  const how = new URL(req.url).searchParams.has("download") ? "attachment" : "inline";
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `${how}; filename="${fileNameOf(q.number)}"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
}