"use client";

import { useActionState, useEffect, useRef, startTransition } from "react";
import { saveBrandAction, type FormState } from "@/actions/admin-catalog";

/** One-line brand form: used for "Add brand" and for editing each row. */
export function BrandForm({ initial }: { initial?: { id: number; name: string; slug: string; isActive: boolean } }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveBrandAction, null);
  const p = initial ? `b${initial.id}` : "bnew";
  const err = state?.fieldErrors ?? {};
  const formRef = useRef<HTMLFormElement>(null);
  // Clear the "Add brand" form after a successful add (keep the text if there was an error).
  useEffect(() => {
    if (state?.ok && !initial) formRef.current?.reset();
  }, [state, initial]);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      ref={formRef}
      className="flex flex-wrap items-end gap-3"
      noValidate
    >
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <div className="min-w-48 flex-1">
        <label htmlFor={`${p}-name`} className="field-label">{initial ? "Name" : "New brand name"}</label>
        <input id={`${p}-name`} name="name" defaultValue={initial?.name} required maxLength={100} className="input" aria-invalid={!!err.name} />
      </div>
      <div className="min-w-40 flex-1">
        <label htmlFor={`${p}-slug`} className="field-label">Web address</label>
        <input id={`${p}-slug`} name="slug" defaultValue={initial?.slug} maxLength={120} className="input" placeholder="Automatic" aria-invalid={!!err.slug} />
      </div>
      <label className="flex h-10 items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={initial?.isActive ?? true} /> Active</label>
      <button type="submit" disabled={pending} className="btn btn-primary btn-sm disabled:opacity-60">{pending ? "Saving…" : initial ? "Save" : "Add brand"}</button>
      {state?.message && (
        <p role={state.ok ? "status" : "alert"} className={`w-full text-sm ${state.ok ? "text-forest" : "text-red-800"}`}>
          {state.message} {Object.values(err).join(" ")}
        </p>
      )}
    </form>
  );
}
