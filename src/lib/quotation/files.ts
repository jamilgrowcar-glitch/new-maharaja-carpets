import "server-only";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { fileTypeFromBuffer } from "file-type";
import { UploadError } from "@/lib/uploads";

/**
 * Logo, signature and product pictures for quotations, kept in storage/quotation, outside the public
 * folder: a signature must not be on the open internet. Files are named after their contents and never
 * deleted, because finalised quotations keep using the logo and signature they were issued with.
 */
const dir = () => path.join(process.cwd(), "storage", "quotation");
const NAME = /^[0-9a-f]{32}\.(png|webp)$/;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

async function keep(data: Buffer, ext: "png" | "webp") {
  const name = `${createHash("sha256").update(data).digest("hex").slice(0, 32)}.${ext}`;
  await mkdir(dir(), { recursive: true });
  await writeFile(path.join(dir(), name), data);
  return name;
}

/** mark = logo or signature (PNG, keeps a see-through background); photo = product picture. */
export async function saveQuotationImage(file: File, kind: "mark" | "photo") {
  if (file.size > 8 * 1024 * 1024) throw new UploadError("The picture is larger than 8 MB. Please resize it and try again.");
  const buf = Buffer.from(await file.arrayBuffer());
  const type = await fileTypeFromBuffer(buf);
  if (!type || !ALLOWED.has(type.mime)) throw new UploadError("Use a JPG, PNG or WebP picture.");
  try {
    const img = sharp(buf, { failOn: "error" }).rotate().resize({ width: 800, height: 800, fit: "inside", withoutEnlargement: true });
    return kind === "mark" ? await keep(await img.png().toBuffer(), "png") : await keep(await img.webp({ quality: 82 }).toBuffer(), "webp");
  } catch {
    throw new UploadError("The picture could not be read. Try saving it as JPG or PNG first.");
  }
}

export async function readQuotationFile(name: string) {
  if (!NAME.test(name)) return null;
  try {
    return await readFile(path.join(dir(), name));
  } catch {
    return null;
  }
}

/** A lasting copy of the logo uploaded in the website settings. Null when the website uses its drawn logo. */
export async function keepWebsiteLogo(url: string | null) {
  const m = /^\/uploads\/branding\/(\d+-[0-9a-f]{12}\.webp)$/.exec(url ?? "");
  if (!m) return null;
  try {
    return await keep(await sharp(path.join(process.cwd(), "public", "uploads", "branding", m[1])).png().toBuffer(), "png");
  } catch {
    return null;
  }
}
