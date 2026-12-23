import "server-only";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { fileTypeFromBuffer } from "file-type";
import { getFile, putFile, removeFile, StoreError } from "@/lib/file-store";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB, totalSize } from "@/lib/upload-limits";

/**
 * Photos customers (and staff) add to bookings.
 *
 * - Stored as bookings/<booking id>/... in private storage (see file-store.ts), and only served
 *   through a route that checks who is asking.
 * - The real type is read from the file's contents; only JPG, PNG, WebP and HEIC/HEIF photos are taken.
 * - Every photo is re-saved as WebP, turned the right way up and shrunk to at most 1600 px.
 *   Re-saving removes hidden data such as the GPS location phones add to photos.
 */

export const MAX_BOOKING_PHOTOS = 6;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);

export class PhotoError extends Error {}

/** Files from a form field, ignoring empty inputs. */
export function photoFiles(fd: FormData, field = "photos") {
  return fd.getAll(field).filter((f): f is File => f instanceof File && f.size > 0);
}

/** Checks and converts the photos before anything is saved, so a bad file stops the whole booking. */
export async function preparePhotos(files: File[], room: number) {
  if (files.length > room) throw new PhotoError(room <= 0 ? "No more photos can be added." : `You can add up to ${room} more ${room === 1 ? "photo" : "photos"}.`);
  if (totalSize(files) > MAX_UPLOAD_BYTES) throw new PhotoError(`The photos add up to more than ${MAX_UPLOAD_MB} MB. Please send fewer or smaller photos.`);
  const out: { data: Buffer; width: number; height: number }[] = [];
  for (const file of files) {
    const buf = Buffer.from(await file.arrayBuffer());
    const type = await fileTypeFromBuffer(buf);
    if (!type || !ALLOWED.has(type.mime)) throw new PhotoError(`"${file.name}" is not a photo we can use. Please send JPG, PNG or WebP.`);
    try {
      const { data, info } = await sharp(buf, { failOn: "error" })
        .rotate()
        .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer({ resolveWithObject: true });
      out.push({ data, width: info.width, height: info.height });
    } catch {
      throw new PhotoError(`"${file.name}" could not be read. If it is an iPhone photo, try sending it as JPG.`);
    }
  }
  return out;
}

export async function writePhoto(bookingId: number, photo: { data: Buffer }) {
  const fileName = `${Date.now()}-${randomBytes(6).toString("hex")}.webp`;
  try {
    await putFile(`bookings/${bookingId}/${fileName}`, photo.data);
  } catch (e) {
    if (!(e instanceof StoreError)) throw e;
    console.error(e);
    throw new PhotoError("The photo could not be stored just now. Please try again in a moment.");
  }
  return fileName;
}

const SAFE_NAME = /^[0-9]+-[0-9a-f]{12}\.webp$/;

export async function readPhoto(bookingId: number, fileName: string) {
  if (!SAFE_NAME.test(fileName)) return null;
  return getFile(`bookings/${bookingId}/${fileName}`);
}

export async function deletePhoto(bookingId: number, fileName: string) {
  if (!SAFE_NAME.test(fileName)) return;
  await removeFile(`bookings/${bookingId}/${fileName}`);
}
