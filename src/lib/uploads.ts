import "server-only";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { fileTypeFromBuffer } from "file-type";

/**
 * Saves product images uploaded in admin to public/uploads/products.
 * The real file type is detected from the file's contents (not its name),
 * so a renamed script cannot be uploaded as an image.
 * Every photo is re-saved as WebP, which removes hidden data such as the GPS location phones add to photos.
 */

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "products");

export class UploadError extends Error {}

export async function saveProductImage(file: File): Promise<string> {
  if (file.size === 0) throw new UploadError("The file is empty.");
  if (file.size > MAX_BYTES) throw new UploadError(`"${file.name}" is larger than 5 MB. Please resize it and try again.`);
  const buffer = Buffer.from(await file.arrayBuffer());
  const type = await fileTypeFromBuffer(buffer);
  if (!type || !ALLOWED.has(type.mime)) throw new UploadError(`"${file.name}" is not a JPG, PNG, WebP or AVIF image.`);
  let data: Buffer;
  try {
    data = await sharp(buffer, { failOn: "error" }).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).webp({ quality: 88 }).toBuffer();
  } catch {
    throw new UploadError(`"${file.name}" could not be read. Try saving it as JPG or PNG first.`);
  }
  await mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${Date.now()}-${randomBytes(6).toString("hex")}.webp`;
  await writeFile(path.join(UPLOAD_DIR, name), data);
  return `/uploads/products/${name}`;
}

/** Deletes a previously uploaded file. Ignores anything outside the uploads folder. */
export async function deleteUploadedFile(url: string) {
  if (!url.startsWith("/uploads/products/")) return;
  const name = path.basename(url);
  try {
    await unlink(path.join(UPLOAD_DIR, name));
  } catch {
    // already gone
  }
}
