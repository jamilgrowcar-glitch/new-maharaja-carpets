import { can, getCurrentStaff } from "@/lib/auth";
import { editorSchema } from "@/lib/quotation/editor";
import { buildSalesQuotationPdf } from "@/lib/quotation/pdf";
import { companyFrom, getQuotationSettings, recordFrom } from "@/lib/quotation/server";

/** The form as a PDF, before anything is saved. */
export async function POST(req: Request) {
  const staff = await getCurrentStaff();
  if (!staff || staff.mustChangePassword || !can(staff, "quotations.edit")) return Response.json({ message: "Please sign in again." }, { status: 403 });
  const body = await req.json().catch(() => null);
  const p = editorSchema.safeParse(body?.state);
  if (!p.success) return Response.json({ message: "Please correct the highlighted fields.", errors: Object.fromEntries(p.error.issues.map((i) => [i.path.join("."), i.message])) }, { status: 422 });
  const settings = await getQuotationSettings();
  const r = recordFrom(p.data, settings.state);
  if (Object.keys(r.errors).length) return Response.json({ message: "Please correct the highlighted fields.", errors: r.errors }, { status: 422 });
  const number = typeof body?.number === "string" && body.number ? body.number.slice(0, 60) : "(given when saved)";
  const pdf = await buildSalesQuotationPdf({ ...r.fields, items: r.items, number, status: "draft" }, await companyFrom(settings));
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Cache-Control": "private, no-store" } });
}