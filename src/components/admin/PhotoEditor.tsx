"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, RefreshCw, Star, Trash2, Undo2, X } from "lucide-react";
import { shrinkPhoto } from "@/lib/shrink";
import { MAX_UPLOAD_BYTES } from "@/lib/upload-limits";

export type ExistingPhoto = {
  id: number;
  url: string;
  alt: string;
  remove: boolean;
  replacement?: { file: File; preview: string };
};
export type NewPhoto = { key: number; file: File; preview: string; alt: string };

export const MAX_UPLOADS_PER_SAVE = 5;
/** Each photo's share of what one save may send. */
const EACH = MAX_UPLOAD_BYTES / MAX_UPLOADS_PER_SAVE;
const ACCEPT = ["image/jpeg", "image/png", "image/webp", "image/avif"];

let nextKey = 0;

/** Makes the photo smaller and checks it, so mistakes show at once. The server checks every file again. */
async function prepare(original: File): Promise<{ f: File; bad?: undefined } | { f?: undefined; bad: string }> {
  if (!ACCEPT.includes(original.type)) return { bad: `“${original.name}” is not a JPG, PNG, WebP or AVIF image.` };
  const f = await shrinkPhoto(original, EACH, 2400);
  return f.size > EACH ? { bad: `“${original.name}” could not be made small enough. Try saving it as JPG first.` } : { f };
}

/**
 * Photo manager for the product form: see every photo, choose the main one,
 * replace, remove, reorder, describe, and preview new photos before saving.
 */
export function PhotoEditor({
  images,
  setImages,
  newPhotos,
  setNewPhotos,
  serverError,
  disabled,
}: {
  images: ExistingPhoto[];
  setImages: React.Dispatch<React.SetStateAction<ExistingPhoto[]>>;
  newPhotos: NewPhoto[];
  setNewPhotos: React.Dispatch<React.SetStateAction<NewPhoto[]>>;
  serverError?: string;
  disabled?: boolean;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const addInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replacingId = useRef<number | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const uploadsQueued = newPhotos.length + images.filter((i) => i.replacement && !i.remove).length;
  const kept = images.filter((i) => !i.remove);

  // Free preview memory when previews go away.
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const set = previews.current;
    return () => set.forEach((u) => URL.revokeObjectURL(u));
  }, []);
  const preview = (f: File) => {
    const u = URL.createObjectURL(f);
    previews.current.add(u);
    return u;
  };

  async function addFiles(list: FileList | File[]) {
    const files = [...list];
    const room = MAX_UPLOADS_PER_SAVE - uploadsQueued;
    const problems: string[] = [];
    const ok: NewPhoto[] = [];
    if (files.length) setMessage("Preparing photos…");
    for (const original of files) {
      if (ok.length >= room) {
        problems.push(`Up to ${MAX_UPLOADS_PER_SAVE} new photos per save. Save, then add more.`);
        break;
      }
      const { f, bad } = await prepare(original);
      if (bad !== undefined) problems.push(bad);
      else ok.push({ key: ++nextKey, file: f, preview: preview(f), alt: "" });
    }
    if (ok.length) setNewPhotos((l) => [...l, ...ok]);
    setMessage(problems.length ? [...new Set(problems)].join(" ") : null);
  }

  async function replaceWith(id: number, original: File) {
    const already = images.find((i) => i.id === id)?.replacement;
    if (!already && uploadsQueued >= MAX_UPLOADS_PER_SAVE) return setMessage(`Up to ${MAX_UPLOADS_PER_SAVE} new photos per save. Save, then continue.`);
    setMessage("Preparing the photo…");
    const { f, bad } = await prepare(original);
    if (bad !== undefined) return setMessage(bad);
    setImages((l) => l.map((i) => (i.id === id ? { ...i, remove: false, replacement: { file: f, preview: preview(f) } } : i)));
    setMessage(null);
  }

  const update = (id: number, patch: Partial<ExistingPhoto>) => setImages((l) => l.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const move = (from: number, to: number) =>
    setImages((l) => {
      if (to < 0 || to >= l.length) return l;
      const next = [...l];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });

  const mainId = kept[0]?.id;

  return (
    <section className="panel p-6" aria-labelledby="photos-title">
      <h2 id="photos-title" className="text-2xl">Photos</h2>
      <p className="field-hint">
        The main photo appears in the shop. Use your own photos or ones you have permission to use. JPG, PNG, WebP or AVIF; large photos are made smaller.
        Changes are applied when you save.
      </p>

      {images.length > 0 && (
        <ul className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
          {images.map((im, i) => {
            const shown = im.replacement?.preview ?? im.url;
            const isMain = im.id === mainId;
            return (
              <li key={im.id} className={`overflow-hidden rounded-lg border ${isMain ? "border-forest" : "border-ivory-deep"} ${im.remove ? "opacity-50" : ""}`}>
                <div className="relative aspect-square bg-ivory-deep">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={shown} alt="" className="size-full object-cover" />
                  <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
                    {isMain && <span className="rounded-full bg-forest px-2 py-0.5 text-xs font-semibold text-ivory">Main photo</span>}
                    {im.replacement && !im.remove && <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-semibold text-on-gold">New photo, not saved yet</span>}
                    {im.remove && <span className="rounded-full bg-red-800 px-2 py-0.5 text-xs font-semibold text-white">Will be removed</span>}
                  </div>
                </div>
                <div className="space-y-2 p-3">
                  <label className="sr-only" htmlFor={`alt-${im.id}`}>Description of photo {i + 1}</label>
                  <input
                    id={`alt-${im.id}`}
                    value={im.alt}
                    placeholder="Describe the photo"
                    onChange={(e) => update(im.id, { alt: e.target.value })}
                    className="input text-sm"
                  />
                  <div className="flex flex-wrap items-center gap-1">
                    {!isMain && !im.remove && (
                      <button type="button" onClick={() => move(i, 0)} className="inline-flex h-8 items-center gap-1 rounded px-2 text-xs font-semibold text-forest hover:bg-ivory" aria-label={`Make photo ${i + 1} the main photo`}>
                        <Star className="size-3.5" aria-hidden="true" /> Make main
                      </button>
                    )}
                    {!im.remove && (
                      <button
                        type="button"
                        onClick={() => {
                          replacingId.current = im.id;
                          replaceInput.current?.click();
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded px-2 text-xs font-semibold text-forest hover:bg-ivory"
                        aria-label={`Replace photo ${i + 1}`}
                      >
                        <RefreshCw className="size-3.5" aria-hidden="true" /> Replace
                      </button>
                    )}
                    {im.replacement && !im.remove && (
                      <button type="button" onClick={() => update(im.id, { replacement: undefined })} className="inline-flex h-8 items-center gap-1 rounded px-2 text-xs text-stone hover:bg-ivory" aria-label={`Keep the original photo ${i + 1}`}>
                        <Undo2 className="size-3.5" aria-hidden="true" /> Keep original
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => update(im.id, { remove: !im.remove })}
                      className={`inline-flex h-8 items-center gap-1 rounded px-2 text-xs font-semibold ${im.remove ? "text-forest hover:bg-ivory" : "text-red-800 hover:bg-red-50"}`}
                      aria-label={im.remove ? `Keep photo ${i + 1}` : `Remove photo ${i + 1}`}
                    >
                      {im.remove ? <Undo2 className="size-3.5" aria-hidden="true" /> : <Trash2 className="size-3.5" aria-hidden="true" />}
                      {im.remove ? "Undo remove" : "Remove"}
                    </button>
                    <span className="ml-auto flex">
                      <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} className="grid size-8 place-items-center rounded hover:bg-ivory disabled:opacity-30" aria-label={`Move photo ${i + 1} earlier`}>
                        <ArrowUp className="size-4" aria-hidden="true" />
                      </button>
                      <button type="button" onClick={() => move(i, i + 1)} disabled={i === images.length - 1} className="grid size-8 place-items-center rounded hover:bg-ivory disabled:opacity-30" aria-label={`Move photo ${i + 1} later`}>
                        <ArrowDown className="size-4" aria-hidden="true" />
                      </button>
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {newPhotos.length > 0 && (
        <>
          <h3 className="mt-6 font-sans text-sm font-semibold text-forest-deep">New photos (added when you save)</h3>
          <ul className="mt-2 grid grid-cols-2 gap-3 lg:grid-cols-3">
            {newPhotos.map((p, i) => (
              <li key={p.key} className="overflow-hidden rounded-lg border border-gold">
                <div className="relative aspect-square bg-ivory-deep">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.preview} alt="" className="size-full object-cover" />
                  {kept.length === 0 && i === 0 && <span className="absolute left-2 top-2 rounded-full bg-forest px-2 py-0.5 text-xs font-semibold text-ivory">Main photo</span>}
                  <button
                    type="button"
                    onClick={() => setNewPhotos((l) => l.filter((x) => x.key !== p.key))}
                    className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-white/90 text-red-800 shadow"
                    aria-label={`Don't add ${p.file.name}`}
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="p-3">
                  <label className="sr-only" htmlFor={`newalt-${p.key}`}>Description of {p.file.name}</label>
                  <input
                    id={`newalt-${p.key}`}
                    value={p.alt}
                    placeholder="Describe the photo"
                    onChange={(e) => setNewPhotos((l) => l.map((x) => (x.key === p.key ? { ...x, alt: e.target.value } : x)))}
                    className="input text-sm"
                  />
                  <p className="mt-1 truncate text-xs text-stone">{p.file.name}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Drop zone / picker for new photos */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (!disabled && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
        }}
        className={`mt-6 flex flex-col items-center gap-2 rounded-lg border-2 border-dashed p-6 text-center ${dragOver ? "border-forest bg-forest/5" : "border-ivory-deep"}`}
      >
        <ImagePlus className="size-7 text-gold" aria-hidden="true" />
        <p className="text-sm">Drag photos here, or</p>
        <button type="button" onClick={() => addInput.current?.click()} className="btn btn-outline btn-sm" disabled={disabled}>
          Choose photos
        </button>
        <p className="text-xs text-stone">Up to {MAX_UPLOADS_PER_SAVE} new or replacement photos per save.</p>
      </div>

      <input
        ref={addInput}
        type="file"
        multiple
        accept={ACCEPT.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          if (e.target.files?.length) addFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={replaceInput}
        type="file"
        accept={ACCEPT.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && replacingId.current != null) replaceWith(replacingId.current, f);
          e.target.value = "";
        }}
      />

      {(message || serverError) && (
        <p className="field-error mt-3" role="alert">{message ?? serverError}</p>
      )}
    </section>
  );
}
