const toBlob = (c: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>((r) => c.toBlob(r, type, quality));
const EXT: Record<string, string> = { "image/webp": ".webp", "image/jpeg": ".jpg", "image/png": ".png" };

/**
 * Makes a photo smaller in the browser until it is at most `maxBytes`, starting at `side` pixels.
 * See-through backgrounds are kept. Gives the original back when the browser can't read it (some iPhone HEIC photos).
 */
export async function shrinkPhoto(file: File, maxBytes: number, side = 2000): Promise<File> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    try {
      const longest = Math.max(bmp.width, bmp.height);
      if (file.size <= Math.min(maxBytes, 300 * 1024) && longest <= side) return file;
      let best: Blob | null = null;
      search: for (const s of [side, 1600, 1300, 1000, 800].filter((x) => x <= side)) {
        const scale = Math.min(1, s / longest);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bmp.width * scale));
        canvas.height = Math.max(1, Math.round(bmp.height * scale));
        canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
        for (const q of [0.86, 0.75]) {
          let blob = await toBlob(canvas, "image/webp", q);
          // Safari can't make WebP: JPEG for photos, PNG only where the background may be see-through.
          if (blob?.type !== "image/webp") blob = /png|webp/.test(file.type) ? await toBlob(canvas, "image/png", 1) : await toBlob(canvas, "image/jpeg", q);
          if (blob && (!best || blob.size < best.size)) best = blob;
          if (best && best.size <= maxBytes) break search;
        }
      }
      if (!best || (best.size >= file.size && file.size <= maxBytes)) return file;
      return new File([best], file.name.replace(/\.[^.]+$/, "") + (EXT[best.type] ?? ""), { type: best.type });
    } finally {
      bmp.close();
    }
  } catch {
    return file;
  }
}
