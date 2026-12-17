"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Paperclip, X } from "lucide-react";
import { shrinkPhoto } from "@/lib/shrink";
import { MAX_UPLOAD_MB } from "@/lib/upload-limits";

const MB = 1024 * 1024;

/**
 * Chooser for photos and PDF documents, with previews. Photos are made smaller in the browser before
 * upload (the server re-checks and re-saves everything).
 */
export function FilePicker({ error, max = 10, totalMb = MAX_UPLOAD_MB }: { error?: string; max?: number; totalMb?: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<{ file: File; url: string | null }[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => () => files.forEach((f) => f.url && URL.revokeObjectURL(f.url)), [files]);

  function sync(list: File[]) {
    const dt = new DataTransfer();
    list.forEach((f) => dt.items.add(f));
    if (input.current) input.current.files = dt.files;
    setFiles(list.map((file) => ({ file, url: file.type.startsWith("image/") ? URL.createObjectURL(file) : null })));
  }

  async function add(chosen: FileList | null) {
    setBusy(true);
    const current = files.map((f) => f.file);
    const picked = [...(chosen ?? [])];
    const usable = picked.filter((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name) || f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    const prepared = await Promise.all(usable.map((f) => (f.type.startsWith("image/") ? shrinkPhoto(f, (totalMb * MB) / 10) : Promise.resolve(f))));
    const tooBig = prepared.filter((f) => f.size > totalMb * MB);
    let merged = [...current, ...prepared.filter((f) => f.size <= totalMb * MB)].slice(0, max);
    while (merged.reduce((s, f) => s + f.size, 0) > totalMb * MB) merged = merged.slice(0, -1);
    const msgs = [
      picked.length > usable.length ? `${picked.length - usable.length} file(s) skipped: only photos and PDFs can be added.` : "",
      tooBig.length ? `${tooBig.length} file(s) over ${totalMb} MB left out. Send large documents by WhatsApp or email.` : "",
      current.length + prepared.length - tooBig.length > merged.length ? `Only ${max} files, ${totalMb} MB in total, can be added.` : "",
    ];
    setNote(msgs.filter(Boolean).join(" "));
    sync(merged);
    setBusy(false);
  }

  return (
    <div className="mt-4">
      <input ref={input} id="f-files" aria-label="Photos and documents to upload" type="file" name="files" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf,.pdf" className="sr-only" onChange={(e) => void add(e.target.files)} />
      <ul className="flex flex-wrap gap-3">
        {files.map((f, i) => (
          <li key={`${f.file.name}-${i}`} className="relative">
            {f.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={f.url} alt={`Photo ${i + 1} to upload`} className="size-24 rounded-md border border-ivory-deep object-cover" />
            ) : (
              <span className="flex size-24 flex-col items-center justify-center gap-1 rounded-md border border-ivory-deep bg-ivory p-2 text-center text-xs">
                <FileText className="size-6 text-forest" aria-hidden="true" />
                <span className="line-clamp-2 break-all">{f.file.name}</span>
              </span>
            )}
            <button type="button" onClick={() => sync(files.filter((_, j) => j !== i).map((x) => x.file))} className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-white/90 text-charcoal shadow" aria-label={`Remove ${f.file.name}`}>
              <X className="size-4" aria-hidden="true" />
            </button>
          </li>
        ))}
        {files.length < max && (
          <li>
            <button type="button" onClick={() => input.current?.click()} disabled={busy} className="grid size-24 place-items-center rounded-md border-2 border-dashed border-ivory-deep text-sm text-stone hover:border-forest hover:text-forest disabled:opacity-60">
              <span className="flex flex-col items-center gap-1"><Paperclip className="size-5" aria-hidden="true" /> {busy ? "Preparing…" : "Add files"}</span>
            </button>
          </li>
        )}
      </ul>
      {note && <p role="status" className="mt-2 text-sm text-gold-ink">{note}</p>}
      {error && <p className="field-error">{error}</p>}
      <p className="mt-2 text-xs text-stone">Photos (JPG, PNG, WebP) or PDF, up to {max} files and {totalMb} MB together. Large photos are made smaller before sending. Location data stored in photos is removed.</p>
    </div>
  );
}
