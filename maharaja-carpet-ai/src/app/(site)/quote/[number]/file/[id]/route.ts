import { db } from "@/lib/db";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { can, getCurrentStaff } from "@/lib/auth";
import { canViewQuote } from "@/lib/quotes";
import { readQuoteFile } from "@/lib/quote-files";

/** A photo or document attached to a quotation request. Only for its customer, its private link, or staff. */
export async function GET(req: Request, { params }: { params: Promise<{ number: string; id: string }> }) {
  const { number, id } = await params;
  const token = new URL(req.url).searchParams.get("t");
  const [file, customer, staff] = await Promise.all([
    db.quoteFile.findFirst({ where: { id: Number(id) || 0, request: { number } }, include: { request: true } }),
    getCurrentCustomer(),
    getCurrentStaff(),
  ]);
  const notFound = new Response("Not found", { status: 404 });
  if (!file || !canViewQuote(file.request, { customerId: customer?.id, token, staff: Boolean(staff && can(staff, "quotes.view")) })) return notFound;
  const data = await readQuoteFile(file.requestId, file.fileName);
  if (!data) return notFound;
  const isPdf = file.kind === "document";
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": isPdf ? "application/pdf" : "image/webp",
      // Documents are always downloaded, never opened inside the website.
      "Content-Disposition": `${isPdf ? "attachment" : "inline"}; filename="${file.originalName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
