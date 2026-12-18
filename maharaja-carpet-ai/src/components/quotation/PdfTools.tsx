"use client";

import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, Printer, X } from "lucide-react";

/** Getting, showing, saving and printing the PDF in the browser. */

export async function fetchPdf(url: string, init?: RequestInit): Promise<{ blob: Blob } | { message: string; errors?: Record<string, string> }> {
  try {
    const res = await fetch(url, { cache: "no-store", ...init });
    if (res.ok && res.headers.get("content-type")?.startsWith("application/pdf")) return { blob: await res.blob() };
    const body = await res.json().catch(() => null);
    return { message: body?.message ?? "The PDF could not be made. Reload the page and try again.", errors: body?.errors };
  } catch {
    return { message: "No connection. Check the internet and try again." };
  }
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Phones can't show a PDF inside a page, so there it opens in its own tab. */
const inPage = () => typeof navigator !== "undefined" && (navigator as Navigator & { pdfViewerEnabled?: boolean }).pdfViewerEnabled !== false && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

export function printBlob(blob: Blob) {
  const url = URL.createObjectURL(blob);
  if (!inPage()) {
    window.open(url, "_blank");
    return;
  }
  document.getElementById("quotation-print")?.remove();
  const frame = document.createElement("iframe");
  frame.id = "quotation-print";
  frame.title = "Quotation to print";
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0";
  frame.onload = () => {
    // The PDF viewer needs a moment before it can print.
    setTimeout(() => {
      try {
        frame.contentWindow!.focus();
        frame.contentWindow!.print();
      } catch {
        window.open(url, "_blank");
      }
    }, 400);
  };
  frame.src = url;
  document.body.append(frame);
}

export function PdfFrame({ blob, title, className = "" }: { blob: Blob; title: string; className?: string }) {
  const [url, setUrl] = useState("");
  const [embed, setEmbed] = useState(true);
  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    setEmbed(inPage());
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  if (!url) return null;
  return embed ? (
    <iframe src={`${url}#view=FitH`} title={title} className={`w-full border-0 bg-stone/20 ${className}`} />
  ) : (
    <div className="grid place-items-center gap-3 p-8 text-center">
      <p className="text-sm text-stone">Your phone shows PDFs in their own tab.</p>
      <a href={url} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm"><ExternalLink className="size-4" aria-hidden="true" /> Open the quotation</a>
    </div>
  );
}

/** The whole quotation in a window over the page. */
export function PdfDialog({ blob, title, filename, onClose }: { blob: Blob; title: string; filename: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title} className="m-auto h-[94dvh] max-h-none w-[min(60rem,96vw)] max-w-none overflow-hidden rounded-lg bg-white p-0 shadow-2xl backdrop:bg-black/60">
      <div className="flex h-full flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ivory-deep px-4 py-2">
          <p className="font-display text-xl font-semibold text-forest-deep">{title}</p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => saveBlob(blob, filename)}><Download className="size-4" aria-hidden="true" /> Download</button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => printBlob(blob)}><Printer className="size-4" aria-hidden="true" /> Print</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => ref.current?.close()}><X className="size-4" aria-hidden="true" /> Close</button>
          </div>
        </div>
        <PdfFrame blob={blob} title={title} className="min-h-0 flex-1" />
      </div>
    </dialog>
  );
}
