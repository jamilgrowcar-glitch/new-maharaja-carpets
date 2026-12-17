import "server-only";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { fileTypeFromBuffer } from "file-type";
import { removeFile } from "@/lib/file-store";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/lib/upload-limits";
import { storePicture, UploadError } from "@/lib/uploads";

/**
 * Project photos, campaign pictures and the logo (see file-store.ts for where they are kept).
 * Each file is re-saved as WebP, which shrinks it and removes hidden data such as the
 * GPS location of a customer's home that phones add to photos.
 */
const FOLDERS = { projects: 1800, campaigns: 1800, branding: 600 } as const;
type Folder = keyof typeof FOLDERS;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/heic", "image/heif"]);

export async function saveSiteImage(file: File, folder: Folder) {
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError(`"${file.name}" is larger than ${MAX_UPLOAD_MB} MB. Please resize it and try again.`);
  const buf = Buffer.from(await file.arrayBuffer());
  const type = await fileTypeFromBuffer(buf);
  if (!type || !ALLOWED.has(type.mime)) throw new UploadError(`"${file.name}" is not a JPG, PNG or WebP image.`);
  let data: Buffer;
  try {
    data = await sharp(buf, { failOn: "error" }).rotate().resize({ width: FOLDERS[folder], height: FOLDERS[folder], fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
  } catch {
    throw new UploadError(`"${file.name}" could not be read. Try saving it as JPG or PNG first.`);
  }
  const name = `${Date.now()}-${randomBytes(6).toString("hex")}.webp`;
  await storePicture(`uploads/${folder}/${name}`, data);
  return `/uploads/${folder}/${name}`;
}

/** Deletes an image saved above. Anything else is left alone. */
export async function deleteSiteImage(url: string | null) {
  const m = /^\/uploads\/(projects|campaigns|branding)\/(\d+-[0-9a-f]{12}\.webp)$/.exec(url ?? "");
  if (m) await removeFile(`uploads/${m[1]}/${m[2]}`);
}
