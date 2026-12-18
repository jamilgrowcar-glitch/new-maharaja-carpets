import "server-only";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { fileTypeFromBuffer } from "file-type";
import { putFile, removeFile, StoreError } from "@/lib/file-store";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/lib/upload-limits";

/**
 * Saves product images uploaded in admin (see file-store.ts for where they are kept).
 * The real file type is detected from the file's contents (not its name),
 * so a renamed script cannot be uploaded as an image.
 * Every photo is re-saved as WebP, which removes hidden data such as the GPS location phones add to photos.
 */

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export class UploadError extends Error {}

/** Keeps a picture; when the file store doesn't answer, the form says so instead of pretending it was saved. */
export async function storePicture(name: string, data: Buffer) {
  try {
    await putFile(name, data);
  } catch (e) {
    if (!(e instanceof StoreError)) throw e;
    console.error(e);
    throw new UploadError("The picture could not be stored just now. Please try again in a moment.");
  }
}

export async function saveProductImage(file: File): Promise<string> {
  if (file.size === 0) throw new UploadError("The file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError(`"${file.name}" is larger than ${MAX_UPLOAD_MB} MB. Please resize it and try again.`);
  const buffer = Buffer.from(await file.arrayBuffer());
  const type = await fileTypeFromBuffer(buffer);
  if (!type || !ALLOWED.has(type.mime)) throw new UploadError(`"${file.name}" is not a JPG, PNG, WebP or AVIF image.`);
  let data: Buffer;
  try {
    data = await sharp(buffer, { failOn: "error" }).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).webp({ quality: 88 }).toBuffer();
  } catch {
    throw new UploadError(`"${file.name}" could not be read. Try saving it as JPG or PNG first.`);
  }
  const name = `${Date.now()}-${randomBytes(6).toString("hex")}.webp`;
  await storePicture(`uploads/products/${name}`, data);
  return `/uploads/products/${name}`;
}

/** Deletes a previously uploaded file. Ignores anything outside the uploads folder. */
export async function deleteUploadedFile(url: string) {
  if (!url.startsWith("/uploads/products/")) return;
  await removeFile(url.slice(1));
}
