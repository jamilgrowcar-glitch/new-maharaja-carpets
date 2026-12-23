import { can, getCurrentStaff } from "@/lib/auth";
import { readQuotationFile } from "@/lib/quotation/files";

/** Logo, signature and product pictures. Staff only: they are not in the public folder. */
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const staff = await getCurrentStaff();
  const { name } = await params;
  const data = staff && can(staff, "quotations.view") ? await readQuotationFile(name) : null;
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), { headers: { "Content-Type": name.endsWith(".png") ? "image/png" : "image/webp", "Cache-Control": "private, max-age=86400" } });
}