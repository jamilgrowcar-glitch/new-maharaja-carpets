import { getFile, typeOf } from "@/lib/file-store";

/** Shows the public pictures uploaded in admin: products, projects, campaigns and the logo. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path;
  const ok = parts.length === 2 && /^(products|projects|campaigns|branding)$/.test(parts[0]) && /^\d+-[0-9a-f]{12}\.(jpg|png|webp|avif)$/.test(parts[1]);
  const data = ok ? await getFile(`uploads/${parts[0]}/${parts[1]}`) : null;
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": typeOf(parts[1]),
      // File names are unique and never reused.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
