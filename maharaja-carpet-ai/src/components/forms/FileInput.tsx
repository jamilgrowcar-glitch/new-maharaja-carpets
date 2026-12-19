"use client";

import { useState } from "react";
import { shrinkPhoto } from "@/lib/shrink";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB, totalSize } from "@/lib/upload-limits";

/**
 * A file box that makes chosen photos smaller straight away, because the website accepts about 4 MB per save.
 * `share` is the part of that this box may use (0.5 when the form has two boxes). The form can't be sent while
 * photos are being prepared, or when the files are still too large.
 */
export function FileInput({ share = 1, onChange, ...rest }: { share?: number } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [note, setNote] = useState("");

  async function prepare(e: React.ChangeEvent<HTMLInputElement>) {
    onChange?.(e);
    const input = e.target;
    const chosen = [...(input.files ?? [])];
    setNote("");
    input.setCustomValidity("");
    if (!chosen.length) return;
    const room = MAX_UPLOAD_BYTES * share;
    input.setCustomValidity("Please wait a moment: the photos are being prepared.");
    setNote("Preparing…");
    const ready = await Promise.all(chosen.map((f) => (f.type.startsWith("image/") ? shrinkPhoto(f, room / chosen.length, 2400) : f)));
    // Something else was chosen in the meantime: that choice has its own run.
    if (input.files?.length !== chosen.length || [...input.files].some((f, i) => f !== chosen[i])) return;
    const list = new DataTransfer();
    ready.forEach((f) => list.items.add(f));
    input.files = list.files;
    const problem = totalSize(ready) > room ? `Too large: ${chosen.length > 1 ? "these files together" : "this file"} must be under ${+(MAX_UPLOAD_MB * share).toFixed(1)} MB.` : "";
    input.setCustomValidity(problem);
    setNote(problem);
  }

  return (
    <>
      <input type="file" {...rest} onChange={(e) => void prepare(e)} />
      <span role="status" className={note ? "mt-1 block text-sm text-gold-ink" : "sr-only"}>{note}</span>
    </>
  );
}
