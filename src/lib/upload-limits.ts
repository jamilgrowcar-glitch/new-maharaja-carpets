/**
 * Vercel refuses any request over 4.5 MB. Everything one form sends together (photos, PDFs and text) has to stay
 * under that, so files may add up to 4 MB. Photos are made smaller in the browser before they are sent.
 */
export const MAX_UPLOAD_MB = 4;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

export const totalSize = (files: { size: number }[]) => files.reduce((s, f) => s + f.size, 0);
