"use client";

import { memo, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, BookmarkPlus, Copy, Trash2 } from "lucide-react";
import { keepCustomItemAction } from "@/actions/quotations";
import { formatINR } from "@/lib/money";
import type { EditorItem, Errors } from "@/lib/quotation/editor";
import { UNITS, rateText } from "@/lib/quotation/labels";
import type { PickGroup, PickItem } from "@/lib/quotation/master";
import { Combobox, type Option } from "./Combobox";
import { AreaIn, GstIn, SelectIn, TextIn } from "./Inputs";

export type Catalog = { groups: PickGroup[]; items: PickItem[] };
export type RowTotal = { amount: number; ownDiscount: number; tax: number; taxable: number; total: number };
type Props = {
  item: EditorItem; index: number; count: number; catalog: Catalog; total: RowTotal; errors: Errors;
  onChange: (key: string, patch: Partial<EditorItem>) => void;
  onMove: (key: string, by: number) => void; onCopy: (key: string) => void; onRemove: (key: string) => void;
};

/** Field errors of one row arrive as a small object: compare its text so typing in one row doesn't redraw all others. */
const same = (a: Props, b: Props) => (Object.keys(a) as (keyof Props)[]).every((k) => (k === "total" || k === "errors" ? JSON.stringify(a[k]) === JSON.stringify(b[k]) : a[k] === b[k]));

export const ItemRow = memo(function ItemRow({ item, index, count, catalog, total, errors, onChange, onMove, onCopy, onRemove }: Props) {
  const set = (patch: Partial<EditorItem>) => onChange(item.key, patch);
  const master = item.catalogItemId ? catalog.items.find((i) => i.id === item.catalogItemId) : undefined;
  const [custom, setCustom] = useState(item.key.startsWith("x") || (!item.catalogItemId && item.name !== ""));
  const [groupId, setGroupId] = useState<number | null>(master?.groupId ?? catalog.groups.find((g) => g.name === item.groupName && g.id === g.topId)?.id ?? null);
  const group = catalog.groups.find((g) => g.id === groupId);
  const [note, setNote] = useState<{ ok: boolean; message: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const groupOptions = useMemo(() => [{ key: "", label: "All categories", group: null as PickGroup | null }, ...catalog.groups.map((g) => ({ key: String(g.id), label: g.path, group: g as PickGroup | null }))], [catalog]);
  const itemOptions = useMemo(
    () => catalog.items.filter((i) => !group || (group.id === group.topId ? i.topId === group.id : i.groupId === group.id)).map((i): Option & { item: PickItem } => ({ key: String(i.id), label: i.name, detail: group && group.path === i.path ? `per ${i.unit}` : `${i.path}, per ${i.unit}`, item: i })),
    [catalog, group],
  );

  const choose = (i: PickItem) => {
    setGroupId(i.groupId);
    // Text, unit and GST come from the master. A price is only filled in when one is saved there.
    set({ catalogItemId: i.id, groupName: i.topName, name: i.name, description: i.description, kind: i.kind, unit: i.unit, hsnSac: i.hsnSac, gstRate: i.gstRate == null ? "" : String(i.gstRate), rate: i.rate });
  };
  const keep = async () => {
    setSaving(true);
    try {
      const r = await keepCustomItemAction({ groupId: groupId ?? 0, name: item.name, description: item.description, unit: item.unit, kind: item.kind, gstRate: item.gstRate, hsnSac: item.hsnSac });
      setNote(r);
      if (r.ok && r.id) set({ catalogItemId: r.id });
    } catch {
      setNote({ ok: false, message: "Not saved. Reload the page and try again." });
    }
    setSaving(false);
  };
  const units: [string, string][] = [...(UNITS.includes(item.unit) || !item.unit ? [] : [[item.unit, item.unit] as [string, string]]), ...UNITS.map((u): [string, string] => [u, u])];
  const [ownUnit, setOwnUnit] = useState(false);
  const icon = "grid size-10 place-items-center rounded-md border border-ivory-deep text-forest hover:bg-ivory disabled:opacity-35";

  return (
    <li className="rounded-md border border-ivory-deep bg-white" data-row={item.key}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ivory-deep bg-ivory/60 px-4 py-2">
        <p className="flex items-center gap-2 font-semibold text-forest-deep"><span className="grid size-7 place-items-center rounded-full bg-forest text-sm text-white tabular-nums">{index + 1}</span> {item.name || (custom ? "Custom item" : "New item")}{custom && !item.catalogItemId && item.name && <span className="rounded-pill bg-gold-soft/60 px-2 py-0.5 text-xs font-semibold text-charcoal">Custom</span>}</p>
        <div className="flex gap-1">
          <button type="button" className={icon} disabled={index === 0} onClick={() => onMove(item.key, -1)} aria-label={`Move item ${index + 1} up`} title="Move up"><ArrowUp className="size-4" aria-hidden="true" /></button>
          <button type="button" className={icon} disabled={index === count - 1} onClick={() => onMove(item.key, 1)} aria-label={`Move item ${index + 1} down`} title="Move down"><ArrowDown className="size-4" aria-hidden="true" /></button>
          <button type="button" className={icon} onClick={() => onCopy(item.key)} aria-label={`Duplicate item ${index + 1}`} title="Duplicate"><Copy className="size-4" aria-hidden="true" /></button>
          <button type="button" className={`${icon} hover:text-red-800`} onClick={() => onRemove(item.key)} aria-label={`Delete item ${index + 1}`} title="Delete"><Trash2 className="size-4" aria-hidden="true" /></button>
        </div>
      </div>

      <div className="grid gap-x-4 gap-y-3 p-4 md:grid-cols-12">
        <div className="md:col-span-4">
          <Combobox
            label="Category" value={group?.path ?? (custom ? "" : "All categories")} placeholder={custom ? "Choose a category" : undefined} options={groupOptions}
            onPick={(o) => {
              setGroupId(o.group?.id ?? null);
              const keepLink = master && o.group && (o.group.id === o.group.topId ? master.topId === o.group.id : master.groupId === o.group.id);
              set({ groupName: catalog.groups.find((g) => g.id === o.group?.topId)?.name ?? "", ...(keepLink ? {} : { catalogItemId: null }) });
            }}
          />
        </div>
        {custom ? (
          <TextIn className="md:col-span-8" label="Product or service name" required value={item.name} onChange={(v) => set({ name: v })} error={errors.name} maxLength={200} data-first />
        ) : (
          <>
            <div className="md:col-span-4">
              <Combobox label="Product or service" value={master?.name ?? ""} placeholder={`Search ${itemOptions.length} items`} options={itemOptions} onPick={(o) => choose(o.item)} empty="Nothing found. Use “Type my own item” below." />
              {!master && <button type="button" className="mt-1 text-left text-xs font-semibold text-forest underline underline-offset-4" onClick={() => setCustom(true)}>Type my own item</button>}
            </div>
            <TextIn className="md:col-span-4" label="Name on the quotation" required value={item.name} onChange={(v) => set({ name: v })} error={errors.name} maxLength={200} />
          </>
        )}
        <AreaIn className="md:col-span-8" label="Description" rows={2} value={item.description} onChange={(v) => set({ description: v })} maxLength={2000} placeholder="Quality, size, colour, brand…" />
        <div className="grid grid-cols-2 gap-4 md:col-span-4">
          <SelectIn label="Type" value={item.kind} onChange={(v) => set({ kind: v === "service" ? "service" : "goods" })} options={[["goods", "Goods"], ["service", "Service"]]} />
          <TextIn label={item.kind === "service" ? "SAC code" : "HSN code"} value={item.hsnSac} onChange={(v) => set({ hsnSac: v })} inputMode="numeric" maxLength={12} placeholder="Optional" />
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 md:col-span-12 md:grid-cols-[1fr_1.1fr_1.2fr_0.9fr_1.2fr_1.5fr]">
          <TextIn label="Quantity" required value={item.quantity} onChange={(v) => set({ quantity: v })} error={errors.quantity} inputMode="decimal" maxLength={14} />
          {ownUnit ? (
            <TextIn label="Unit" value={item.unit} onChange={(v) => set({ unit: v })} maxLength={30} autoFocus placeholder="e.g. bundle" />
          ) : (
            <SelectIn label="Unit" value={item.unit} onChange={(v) => { if (v === "…") { setOwnUnit(true); set({ unit: "" }); } else set({ unit: v }); }} options={[...units, ["…", "Other unit…"]]} />
          )}
          <TextIn label="Unit price (Rs.)" value={item.rate} onChange={(v) => set({ rate: v })} error={errors.rate} inputMode="decimal" maxLength={20} placeholder="Enter price" />
          <TextIn label="Discount %" value={item.discount} onChange={(v) => set({ discount: v })} error={errors.discount} inputMode="decimal" maxLength={8} placeholder="0" />
          <GstIn label="GST rate" value={item.gstRate} onChange={(v) => set({ gstRate: v })} error={errors.gstRate} />
          <div className="col-span-2 self-end rounded-md bg-ivory px-3 py-2 text-right sm:col-span-1">
            <p className="text-xs text-stone">Amount (Rs.)</p>
            <p className="font-display text-xl font-semibold leading-tight text-forest-deep tabular-nums">{item.rate.trim() ? formatINR(total.amount).replace("₹", "") : "–"}</p>
            {item.rate.trim() !== "" && item.gstRate.trim() !== "" && <p className="text-xs text-stone">GST {rateText(Number(item.gstRate) || 0)}: {formatINR(total.tax).replace("₹", "")}</p>}
          </div>
        </div>
        {custom && !item.catalogItemId && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 md:col-span-12">
            <button type="button" className="btn btn-outline btn-sm" disabled={saving || !item.name.trim() || !groupId} onClick={keep}><BookmarkPlus className="size-4" aria-hidden="true" /> {saving ? "Saving…" : "Save to the product master"}</button>
            <span className="text-xs text-stone">{groupId ? "Keeps the name, description, unit and GST rate for next time. The price is not saved." : "Choose a category first if you want to keep this item for next time."}</span>
          </div>
        )}
        {note && <p role={note.ok ? "status" : "alert"} className={`text-sm md:col-span-12 ${note.ok ? "text-forest" : "text-red-800"}`}>{note.message}</p>}
      </div>
    </li>
  );
}, same);
