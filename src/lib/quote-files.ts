import "server-only";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { fileTypeFromBuffer } from "file-type";
import { getFile, putFile, StoreError } from "@/lib/file-store";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB, totalSize } from "@/lib/upload-limits";

/**
 * Files attached to quotation requests: photos, drawings and documents.
 *
 * - Stored as quotes/<request id>/... in private storage (see file-store.ts), and served only
 *   through a route that checks who is asking.
 * - The real type is read from the contents. Photos (JPG, PNG, WebP, HEIC) are re-saved as WebP
 *   at most 2000 px, which removes hidden data such as GPS location. PDFs are kept as they are
 *   and always downloaded rather than opened inside the website.
 */

export const MAX_QUOTE_FILES = 10;
const PHOTO = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);

export class FileError extends Error {}

export type PreparedFile = { kind: "photo" | "document"; data: Buffer; mime: string; originalName: string; width?: number; height?: number };

export function formFiles(fd: FormData, field = "files") {
  return fd.getAll(field).filter((f): f is File => f instanceof File && f.size > 0);
}

/** A safe display name: no folders, no odd characters, at most 80 characters. */
function cleanName(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "file";
  return base.replace(/[^\w.\- ()]+/g, "_").slice(-80) || "file";
}

/** Checks every file before anything is saved, so one bad file stops the whole submission. */
export async function prepareQuoteFiles(files: File[], room: number) {
  if (files.length > room) throw new FileError(room <= 0 ? "No more files can be added." : `You can add up to ${room} more ${room === 1 ? "file" : "files"}.`);
  if (totalSize(files) > MAX_UPLOAD_BYTES) throw new FileError(`The files add up to more than ${MAX_UPLOAD_MB} MB. Please send fewer or smaller files.`);
  const out: PreparedFile[] = [];
  for (const file of files) {
    const buf = Buffer.from(await file.arrayBuffer());
    const type = await fileTypeFromBuffer(buf);
    if (type?.mime === "application/pdf") {
      out.push({ kind: "document", data: buf, mime: "application/pdf", originalName: cleanName(file.name) });
      continue;
    }
    if (!type || !PHOTO.has(type.mime)) throw new FileError(`"${cleanName(file.name)}" can't be used. Please send photos (JPG, PNG, WebP) or PDF documents.`);
    try {
      const { data, info } = await sharp(buf, { failOn: "error" })
        .rotate()
        .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
      out.push({ kind: "photo", data, mime: "image/webp", originalName: cleanName(file.name).replace(/\.\w+$/, "") + ".webp", width: info.width, height: info.height });
    } catch {
      throw new FileError(`"${cleanName(file.name)}" could not be read. If it is an iPhone photo, try sending it as JPG.`);
    }
  }
  return out;
}

export async function writeQuoteFile(requestId: number, f: PreparedFile) {
  const fileName = `${Date.now()}-${randomBytes(6).toString("hex")}.${f.kind === "photo" ? "webp" : "pdf"}`;
  try {
    await putFile(`quotes/${requestId}/${fileName}`, f.data);
  } catch (e) {
    if (!(e instanceof StoreError)) throw e;
    console.error(e);
    throw new FileError("The file could not be stored just now. Please try again in a moment.");
  }
  return fileName;
}

const SAFE_NAME = /^[0-9]+-[0-9a-f]{12}\.(webp|pdf)$/;

export async function readQuoteFile(requestId: number, fileName: string) {
  if (!SAFE_NAME.test(fileName)) return null;
  return getFile(`quotes/${requestId}/${fileName}`);
}
