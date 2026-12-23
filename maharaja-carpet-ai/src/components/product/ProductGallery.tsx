"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { ProductPhoto } from "@/components/ui/ProductPhoto";

type Img = { url: string; alt: string };

/**
 * Product photos: a large image with thumbnails. Arrow keys move between photos,
 * phones can swipe, and "Enlarge" opens a full-screen view.
 */
export function ProductGallery({ images, name }: { images: Img[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const touchX = useRef<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const count = images.length;

  const go = useCallback((d: number) => setIndex((i) => (i + d + count) % count), [count]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (zoom && !dlg.open) dlg.showModal();
    if (!zoom && dlg.open) dlg.close();
  }, [zoom]);

  if (count === 0) {
    return <div className="grid aspect-square place-items-center rounded-card bg-ivory-deep text-stone">No photos yet</div>;
  }
  const current = images[index];

  return (
    <div
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(-1);
        if (e.key === "ArrowRight") go(1);
      }}
    >
      <div
        className="group relative aspect-square overflow-hidden rounded-card bg-ivory-deep"
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current == null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          touchX.current = null;
        }}
      >
        <ProductPhoto key={current.url} src={current.url} alt={current.alt || name} sizes="(min-width: 1024px) 50vw, 100vw" preload={index === 0} />
        {count > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-forest-deep shadow hover:bg-white" aria-label="Previous photo">
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => go(1)} className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-forest-deep shadow hover:bg-white" aria-label="Next photo">
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </>
        )}
        <button type="button" onClick={() => setZoom(true)} className="absolute bottom-3 right-3 inline-flex min-h-10 items-center gap-1.5 rounded-pill bg-white/90 px-3.5 text-sm font-semibold text-forest-deep shadow hover:bg-white">
          <Expand className="size-4" aria-hidden="true" /> Enlarge
        </button>
        <p className="sr-only" aria-live="polite">Photo {index + 1} of {count}</p>
      </div>

      {count > 1 && (
        <ul className="mt-3 grid grid-cols-5 gap-2" aria-label="Product photos">
          {images.map((img, i) => (
            <li key={img.url + i}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === index}
                className={`relative block aspect-square w-full overflow-hidden rounded border-2 ${i === index ? "border-forest" : "border-transparent hover:border-gold"}`}
              >
                <ProductPhoto src={img.url} alt="" sizes="120px" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialogRef}
        onClose={() => setZoom(false)}
        onClick={(e) => e.target === dialogRef.current && setZoom(false)}
        className="m-auto max-h-[94dvh] max-w-[94vw] bg-transparent p-0 backdrop:bg-forest-deep/85"
        aria-label={`${name}: enlarged photo`}
      >
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current.url} alt={current.alt || name} className="max-h-[90dvh] w-auto rounded-card" />
          <button type="button" onClick={() => setZoom(false)} className="absolute right-3 top-3 grid size-11 place-items-center rounded-full bg-white text-forest-deep" aria-label="Close enlarged photo">
            <X className="size-5" aria-hidden="true" />
          </button>
          {count > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-forest-deep" aria-label="Previous photo">
                <ChevronLeft className="size-5" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => go(1)} className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-forest-deep" aria-label="Next photo">
                <ChevronRight className="size-5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </dialog>
    </div>
  );
}
