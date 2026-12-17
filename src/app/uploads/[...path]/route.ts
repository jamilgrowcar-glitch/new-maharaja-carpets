import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * On a live server Next.js only serves files that were in the public folder when the site was built.
 * This route serves pictures uploaded in admin after that, so they show up without a rebuild.
 */
const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif" };

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path;
  const ok = parts.length === 2 && /^(products|projects|campaigns|branding)$/.test(parts[0]) && /^\d+-[0-9a-f]{12}\.(jpg|png|webp|avif)$/.test(parts[1]);
  if (!ok) return new Response("Not found", { status: 404 });
  try {
    const data = await readFile(path.join(process.cwd(), "public", "uploads", parts[0], parts[1]));
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": TYPES[parts[1].split(".")[1]],
        // File names are unique and never reused.
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
