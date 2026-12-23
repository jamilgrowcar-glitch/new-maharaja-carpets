import "server-only";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { fileTypeFromBuffer } from "file-type";
import { getFile } from "@/lib/file-store";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/lib/upload-limits";
import { storePicture, UploadError } from "@/lib/uploads";

/**
 * Logo, signature and product pictures for quotations, kept as quotation/... in private
 * storage (see file-store.ts): a signature must not be on the open internet. Files are named after their contents and never
 * deleted, because finalised quotations keep using the logo and signature they were issued with.
 */
const NAME = /^[0-9a-f]{32}\.(png|webp)$/;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

async function keep(data: Buffer, ext: "png" | "webp") {
  const name = `${createHash("sha256").update(data).digest("hex").slice(0, 32)}.${ext}`;
  await storePicture(`quotation/${name}`, data);
  return name;
}

/** mark = logo or signature (PNG, keeps a see-through background); photo = product picture. */
export async function saveQuotationImage(file: File, kind: "mark" | "photo") {
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError(`The picture is larger than ${MAX_UPLOAD_MB} MB. Please resize it and try again.`);
  const buf = Buffer.from(await file.arrayBuffer());
  const type = await fileTypeFromBuffer(buf);
  if (!type || !ALLOWED.has(type.mime)) throw new UploadError("Use a JPG, PNG or WebP picture.");
  let data: Buffer;
  try {
    const img = sharp(buf, { failOn: "error" }).rotate().resize({ width: 800, height: 800, fit: "inside", withoutEnlargement: true });
    data = await (kind === "mark" ? img.png() : img.webp({ quality: 82 })).toBuffer();
  } catch {
    throw new UploadError("The picture could not be read. Try saving it as JPG or PNG first.");
  }
  return keep(data, kind === "mark" ? "png" : "webp");
}

export async function readQuotationFile(name: string) {
  if (!NAME.test(name)) return null;
  return getFile(`quotation/${name}`);
}

/** Logos already copied, so that not every PDF stores the same picture again. */
const copied = new Map<string, string>();

/** A lasting copy of the logo uploaded in the website settings. Null when the website uses its drawn logo. */
export async function keepWebsiteLogo(url: string | null) {
  const m = /^\/uploads\/branding\/(\d+-[0-9a-f]{12}\.webp)$/.exec(url ?? "");
  if (!m) return null;
  const before = copied.get(m[1]);
  if (before) return before;
  try {
    const logo = await getFile(`uploads/branding/${m[1]}`);
    if (!logo) return null;
    const name = await keep(await sharp(logo).png().toBuffer(), "png");
    copied.set(m[1], name);
    return name;
  } catch {
    return null;
  }
}
