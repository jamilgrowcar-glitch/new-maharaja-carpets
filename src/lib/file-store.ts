import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Where uploaded files are kept. Vercel and AWS Amplify can't keep files, so on the live site they go to a PRIVATE bucket in
 * Supabase Storage. Only this server has the key; browsers always ask the website, which checks who is asking.
 * Without the two SUPABASE_ settings (on your own computer) files go to public/uploads and storage in this folder.
 *
 * Names: uploads/<folder>/<file>, bookings/<id>/<file>, quotes/<id>/<file>, quotation/<file>
 */

export class StoreError extends Error {}

const NAME = /^(uploads\/(products|projects|campaigns|branding)|bookings\/\d+|quotes\/\d+|quotation)\/[0-9a-f]+(-[0-9a-f]+)?\.(webp|png|jpg|avif|pdf)$/;
const TYPES: Record<string, string> = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", avif: "image/avif", pdf: "application/pdf" };
export const typeOf = (name: string) => TYPES[name.slice(name.lastIndexOf(".") + 1)] ?? "application/octet-stream";

export const bucketName = () => process.env.SUPABASE_BUCKET?.trim() || "shop-files";

function cloud() {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  if (url && key) return { url: `${url}/storage/v1/object`, key };
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) throw new StoreError("SUPABASE_URL and SUPABASE_SECRET_KEY are not set, so files can't be kept.");
  return null;
}

async function call(c: { url: string; key: string }, method: string, where: string, init: { body?: BodyInit; headers?: Record<string, string> } = {}) {
  // New secret keys (sb_secret_...) go in "apikey" only; the older long service_role key is needed in both.
  const auth: Record<string, string> = c.key.startsWith("sb_") ? { apikey: c.key } : { apikey: c.key, Authorization: `Bearer ${c.key}` };
  try {
    return await fetch(`${c.url}/${where}`, { method, body: init.body, headers: { ...auth, ...init.headers }, cache: "no-store", signal: AbortSignal.timeout(20_000) });
  } catch (e) {
    throw new StoreError(`Supabase Storage did not answer: ${e instanceof Error ? e.message : e}`);
  }
}

function checked(name: string) {
  if (!NAME.test(name)) throw new StoreError("Not a file name this website uses.");
  return name;
}
// Product, project, campaign and logo pictures are public; everything else stays outside the public folder.
const onDisk = (name: string) => path.join(/*turbopackIgnore: true*/ process.cwd(), name.startsWith("uploads/") ? "public" : "storage", ...checked(name).split("/"));

export async function putFile(name: string, data: Buffer) {
  checked(name);
  const c = cloud();
  if (!c) {
    const file = onDisk(name);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data);
    return;
  }
  const r = await call(c, "POST", `${bucketName()}/${name}`, { body: new Uint8Array(data), headers: { "Content-Type": typeOf(name), "x-upsert": "true" } });
  if (!r.ok) throw new StoreError(`Supabase Storage refused a file (${r.status}): ${(await r.text()).slice(0, 200)}`);
}

/** The file, or null when there is no such file. */
export async function getFile(name: string): Promise<Buffer | null> {
  if (!NAME.test(name)) return null;
  const c = cloud();
  if (!c) {
    try {
      return await readFile(onDisk(name));
    } catch {
      return null;
    }
  }
  const r = await call(c, "GET", `authenticated/${bucketName()}/${name}`);
  if (r.ok) return Buffer.from(await r.arrayBuffer());
  const why = (await r.text()).slice(0, 200);
  // A missing file is answered with 404, or with 400 and "not found" in the text.
  if (r.status !== 404 && !/not.?found/i.test(why)) throw new StoreError(`Supabase Storage refused to give a file (${r.status}): ${why}`);
  return null;
}

/** Deletes a file. A file that can't be deleted is noted in the log; it never stops the work that asked for it. */
export async function removeFile(name: string) {
  if (!NAME.test(name)) return;
  try {
    const c = cloud();
    if (!c) return await rm(onDisk(name), { force: true });
    const r = await call(c, "DELETE", bucketName(), { body: JSON.stringify({ prefixes: [name] }), headers: { "Content-Type": "application/json" } });
    if (!r.ok) throw new StoreError(`refused (${r.status})`);
  } catch (e) {
    console.error(`The stored file ${name} could not be deleted`, e);
  }
}
