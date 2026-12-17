"use client";

import { useActionState, useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { archiveContactAction, deleteGroupAction, deleteTemplateAction, importMasterAction, removeMasterItemAction, saveContactAction, saveGroupAction, saveMasterItemAction, type QState } from "@/actions/quotations";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { CheckBox, SelectBox, TextArea } from "@/components/admin/FormKit";
import { Field, FormMessage, keepValuesSubmit } from "@/components/forms/Field";
import type { CustomerState } from "@/lib/quotation/editor";
import { UNITS } from "@/lib/quotation/labels";
import { CustomerFields } from "./Editor";
import { AreaIn } from "./Inputs";
import { FileInput } from "@/components/forms/FileInput";

const FILE = "block w-full text-sm file:mr-3 file:min-h-11 file:rounded-pill file:border-0 file:bg-forest file:px-4 file:font-semibold file:text-white";

/* ---------------- Product or service ---------------- */

export type MasterItem = { id: number; groupId: number; name: string; description: string; kind: string; unit: string; hsnSac: string; gstRate: string; price: string; cost: string; image: string; isActive: boolean };

export function MasterItemForm({ item, groups, showCost, inherited }: { item: MasterItem; groups: { value: number; label: string }[]; showCost: boolean; inherited: string }) {
  const [state, act, pending] = useActionState(saveMasterItemAction, null);
  const e = state?.fieldErrors ?? {};
  return (
    <form onSubmit={keepValuesSubmit(act)} className="panel grid gap-4 p-5 md:grid-cols-6 md:p-6">
      <input type="hidden" name="id" value={item.id} />
      <Field className="md:col-span-4" name="name" label="Name" required maxLength={200} defaultValue={item.name} error={e.name} />
      <SelectBox className="md:col-span-2" name="groupId" label="Category" required defaultValue={item.groupId || ""} options={[...(item.groupId ? [] : [{ value: "", label: "Choose a category" }]), ...groups]} error={e.groupId} />
      <TextArea className="md:col-span-6" name="description" label="Description" rows={3} maxLength={2000} defaultValue={item.description} hint="Filled in on the quotation, where it can still be changed." />
      <SelectBox className="md:col-span-2" name="kind" label="Type" defaultValue={item.kind} options={[{ value: "goods", label: "Goods" }, { value: "service", label: "Service" }]} />
      <div className="md:col-span-2">
        <Field name="unit" label="Unit" list="units" maxLength={30} defaultValue={item.unit} />
        <datalist id="units">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
      </div>
      <Field className="md:col-span-2" name="hsnSac" label="HSN or SAC code" inputMode="numeric" maxLength={8} placeholder="Optional" defaultValue={item.hsnSac} error={e.hsnSac} />
      <Field className="md:col-span-2" name="gstRate" label="GST rate in %" inputMode="decimal" maxLength={6} defaultValue={item.gstRate} error={e.gstRate} hint={inherited} />
      <Field className="md:col-span-2" name="price" label="Selling price in Rs." inputMode="decimal" maxLength={20} placeholder="Optional" defaultValue={item.price} error={e.price} hint="Empty = type the price on each quotation." />
      {showCost && <Field className="md:col-span-2" name="cost" label="Purchase cost in Rs." inputMode="decimal" maxLength={20} placeholder="Optional" defaultValue={item.cost} error={e.cost} hint="Only seen by people with permission. Never on a quotation." />}
      <div className="md:col-span-6">
        <label htmlFor="f-image" className="field-label">Picture</label>
        {item.image && (
          <div className="mb-3 flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/admin/quotation/file/${item.image}`} alt={`Picture of ${item.name}`} className="h-28 w-auto rounded-md border border-ivory-deep" />
            <CheckBox name="removeImage" label="Remove this picture" />
          </div>
        )}
        <FileInput id="f-image" name="image" accept="image/jpeg,image/png,image/webp" className={FILE} aria-describedby={e.image ? "f-image-e" : "f-image-h"} />
        <p id="f-image-h" className="field-hint">JPG, PNG or WebP. For your team only.</p>
        {e.image && <p id="f-image-e" className="field-error">{e.image}</p>}
      </div>
      <div className="md:col-span-6"><CheckBox name="isActive" label="Active (shows in the dropdowns)" defaultChecked={item.isActive} /></div>
      <div className="space-y-4 md:col-span-6">
        <FormMessage state={state} />
        <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}

export function RemoveItem({ id, name, isActive }: { id: number; name: string; isActive: boolean }) {
  const [state, act] = useActionState(removeMasterItemAction, null);
  return (
    <div>
      <form action={act} className="flex flex-wrap gap-2">
        <input type="hidden" name="id" value={id} />
        <button type="submit" name="do" value="archive" className="btn btn-outline btn-sm">{isActive ? "Archive" : "Make active again"}</button>
      </form>
      <form action={act} className="mt-2">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="do" value="delete" />
        <ConfirmButton message={`Delete “${name}” for good? Quotations that use it keep their text. To only hide it, use Archive.`} className="text-sm font-semibold text-red-800 underline underline-offset-4">Delete for good</ConfirmButton>
      </form>
      {state?.message && <div className="mt-3"><FormMessage state={state} /></div>}
    </div>
  );
}

/* ---------------- Categories ---------------- */

export type Group = { id: number; name: string; parentId: number | null; gstRate: string; sortOrder: number; isActive: boolean; items: number; children: number; path: string };

export function GroupForm({ group, parents, onlyNew = false }: { group: Group; parents: { value: string | number; label: string }[]; onlyNew?: boolean }) {
  const [state, act, pending] = useActionState(saveGroupAction, null);
  const [del, delAct] = useActionState(deleteGroupAction, null);
  const e = state?.fieldErrors ?? {};
  const p = `g${group.id}`;
  return (
    <div className="space-y-3">
      <form onSubmit={onlyNew ? undefined : keepValuesSubmit(act)} action={onlyNew ? act : undefined} className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.6fr)_7rem_6rem]">
        <input type="hidden" name="id" value={group.id} />
        <Field name="name" id={`${p}-n`} label="Name" required maxLength={100} defaultValue={group.name} error={e.name} />
        <SelectBox name="parentId" id={`${p}-p`} label="Belongs to" defaultValue={group.parentId ?? ""} options={[{ value: "", label: "Main category" }, ...parents.filter((x) => x.value !== group.id)]} error={e.parentId} />
        <Field name="gstRate" id={`${p}-g`} label="GST in %" inputMode="decimal" maxLength={6} defaultValue={group.gstRate} error={e.gstRate} />
        <Field name="sortOrder" id={`${p}-s`} label="Order" inputMode="numeric" maxLength={5} defaultValue={group.sortOrder} error={e.sortOrder} />
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2 lg:col-span-4">
          {!onlyNew && <CheckBox name="isActive" id={`${p}-a`} label="Active" defaultChecked={group.isActive} />}
          <button type="submit" disabled={pending} className="btn btn-primary btn-sm">{pending ? "Saving…" : onlyNew ? "Add category" : "Save"}</button>
        </div>
      </form>
      {!onlyNew && (
        <form action={delAct}>
          <input type="hidden" name="id" value={group.id} />
          <ConfirmButton message={`Delete the category “${group.name}”?`} className="text-sm font-semibold text-red-800 underline underline-offset-4">Delete category</ConfirmButton>
        </form>
      )}
      <FormMessage state={del ?? state} />
    </div>
  );
}

/* ---------------- Excel / CSV import ---------------- */

export function ImportForm() {
  const [state, act, pending] = useActionState(importMasterAction, null);
  const [picked, setPicked] = useState("");
  const c = state?.check;
  // A different file has to be checked again before it can be imported.
  const checked = state?.ok && !state.done && picked === "checked";
  return (
    <form onSubmit={keepValuesSubmit((fd) => { setPicked("checked"); act(fd); })} className="space-y-4">
      <div>
        <label htmlFor="imp" className="field-label">Excel (.xlsx) or CSV file</label>
        <FileInput id="imp" name="file" required accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className={FILE} onChange={() => setPicked("new")} />
      </div>
      {picked !== "new" && <FormMessage state={state} />}
      {c && picked === "checked" && c.errors.length > 0 && (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <ul className="list-disc space-y-1 pl-5">{c.errors.slice(0, 50).map((m) => <li key={m}>{m}</li>)}</ul>
          {c.errors.length > 50 && <p className="mt-2">… and {c.errors.length - 50} more.</p>}
        </div>
      )}
      {c && checked && (
        <dl className="grid max-w-xl grid-cols-3 gap-4 rounded-md border border-ivory-deep bg-ivory p-4 text-center">
          {([["New", c.created], ["Changed", c.changed], ["Unchanged", c.same]] as const).map(([l, n]) => <div key={l}><dt className="text-sm text-stone">{l}</dt><dd className="font-display text-3xl font-semibold text-forest-deep">{n}</dd></div>)}
          {c.newCategories.length > 0 && <div className="col-span-3 text-left text-sm"><dt className="font-semibold">New categories that will be made</dt><dd>{c.newCategories.join(", ")}</dd></div>}
        </dl>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" name="do" value="check" disabled={pending} className={`btn btn-sm ${checked ? "btn-outline" : "btn-primary"}`}><FileSpreadsheet className="size-4" aria-hidden="true" /> {pending ? "Working…" : "Check the file"}</button>
        {checked && c && c.created + c.changed > 0 && <button type="submit" name="do" value="import" disabled={pending} className="btn btn-primary btn-sm">Import {c.created + c.changed} products</button>}
      </div>
    </form>
  );
}

/* ---------------- Customers and templates ---------------- */

export function ContactForm({ id, initial, note }: { id: number; initial: CustomerState; note: string }) {
  const [state, act, pending] = useActionState(saveContactAction, null);
  const [c, setC] = useState(initial);
  const [text, setText] = useState(note);
  return (
    <form onSubmit={(e) => { const fd = keepValuesSubmit(act); fd(e); }} className="panel p-5 md:p-6">
      <input type="hidden" name="id" value={id} />
      {c.shipSame && <input type="hidden" name="shipSame" value="on" />}
      <CustomerFields c={c} errors={state?.fieldErrors ?? {}} onChange={(p) => setC((x) => ({ ...x, ...p }))} />
      <AreaIn className="mt-4" label="Note" hint="Only for your team. Never printed." rows={2} name="note" value={text} onChange={setText} maxLength={2000} />
      <div className="mt-5 space-y-4">
        <FormMessage state={state} />
        <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Saving…" : id ? "Save customer" : "Add customer"}</button>
      </div>
    </form>
  );
}

function OneButton({ action, id, children, confirm }: { action: (p: QState, fd: FormData) => Promise<QState>; id: number; children: string; confirm?: string }) {
  const [state, act, pending] = useActionState(action, null);
  return (
    <form action={act} className="inline-flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      {confirm ? <ConfirmButton message={confirm} className="btn btn-outline btn-sm">{children}</ConfirmButton> : <button type="submit" disabled={pending} className="btn btn-outline btn-sm">{children}</button>}
      {state?.message && <span role={state.ok ? "status" : "alert"} className="text-sm">{state.message}</span>}
    </form>
  );
}
export const ArchiveContact = ({ id, isActive }: { id: number; isActive: boolean }) => <OneButton action={archiveContactAction} id={id}>{isActive ? "Archive customer" : "Make active again"}</OneButton>;
export const DeleteTemplate = ({ id, name }: { id: number; name: string }) => <OneButton action={deleteTemplateAction} id={id} confirm={`Delete the template “${name}”? Quotations made from it stay as they are.`}>Delete template</OneButton>;
