"use client";

import { useActionState, startTransition } from "react";
import { FormMessage } from "@/components/forms/Field";
import { saveCategoryAction, type FormState } from "@/actions/admin-catalog";

type Initial = {
  id?: number;
  name: string;
  slug: string;
  parentId: number | "";
  description: string;
  sortOrder: number;
  isActive: boolean;
  showInNav: boolean;
  seoTitle: string;
  seoDescription: string;
};

export function CategoryForm({ initial, parents }: { initial: Initial; parents: { id: number; name: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveCategoryAction, null);
  const err = state?.fieldErrors ?? {};
  const p = initial.id ? `c${initial.id}` : "new";
  return (
    <form
      action={action}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="space-y-4"
      noValidate
    >
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${p}-name`} className="field-label">Name *</label>
          <input id={`${p}-name`} name="name" defaultValue={initial.name} required maxLength={100} className="input" aria-invalid={!!err.name} />
          {err.name && <p className="field-error">{err.name}</p>}
        </div>
        <div>
          <label htmlFor={`${p}-slug`} className="field-label">Web address</label>
          <input id={`${p}-slug`} name="slug" defaultValue={initial.slug} maxLength={120} className="input" placeholder="Made from the name if empty" aria-invalid={!!err.slug} />
          {err.slug && <p className="field-error">{err.slug}</p>}
        </div>
        <div>
          <label htmlFor={`${p}-parent`} className="field-label">Inside</label>
          <select id={`${p}-parent`} name="parentId" defaultValue={initial.parentId} className="input" aria-invalid={!!err.parentId}>
            <option value="">Nothing (top-level category)</option>
            {parents.filter((x) => x.id !== initial.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
          {err.parentId && <p className="field-error">{err.parentId}</p>}
        </div>
        <div>
          <label htmlFor={`${p}-sort`} className="field-label">Sort order</label>
          <input id={`${p}-sort`} name="sortOrder" type="number" defaultValue={initial.sortOrder} className="input" />
        </div>
      </div>
      <div>
        <label htmlFor={`${p}-desc`} className="field-label">Description</label>
        <textarea id={`${p}-desc`} name="description" defaultValue={initial.description} maxLength={500} rows={3} className="input" />
      </div>
      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={initial.isActive} /> Visible on the website</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="showInNav" defaultChecked={initial.showInNav} /> Own menu in the main navigation (top-level only)</label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${p}-seot`} className="field-label">Search page title</label>
          <input id={`${p}-seot`} name="seoTitle" defaultValue={initial.seoTitle} maxLength={70} className="input" />
        </div>
        <div>
          <label htmlFor={`${p}-seod`} className="field-label">Search description</label>
          <input id={`${p}-seod`} name="seoDescription" defaultValue={initial.seoDescription} maxLength={170} className="input" />
        </div>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary btn-sm disabled:opacity-60">{pending ? "Saving…" : initial.id ? "Save changes" : "Add category"}</button>
    </form>
  );
}
