"use client";

import { useActionState, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Plus, Ruler, Send, Trash2 } from "lucide-react";
import { saveQuotationAction, type AdminQuoteState } from "@/actions/admin-quotes";
import { FormMessage, keepValuesSubmit } from "@/components/forms/Field";
import { formatINR } from "@/lib/money";
import { fmtNum, GST_RATES, quoteTotals, rupeesToPaise } from "@/lib/quote-math";
import { ITEM_UNITS } from "@/lib/quote-labels";
import type { TaxType } from "@/lib/order-math";

export type BuilderItem = { kind: string; description: string; details: string; hsnSac: string; unit: string; quantity: string; rate: string; discount: string; gstRate: string };
type Row = BuilderItem & { id: number };

const blank = (): BuilderItem => ({ kind: "goods", description: "", details: "", hsnSac: "", unit: "piece", quantity: "1", rate: "", discount: "", gstRate: "18" });

export function QuoteBuilder({
  requestId,
  quotationId,
  taxType,
  initial,
  areaSqFt,
}: {
  requestId: number;
  quotationId: number | null;
  taxType: TaxType;
  initial: { title: string; validUntil: string; advancePercent: number; terms: string; message: string; items: BuilderItem[] };
  areaSqFt: number;
}) {
  const [state, action, pending] = useActionState<AdminQuoteState, FormData>(saveQuotationAction, null);
  const e = state?.fieldErrors ?? {};
  const [rows, setRows] = useState<Row[]>(() => (initial.items.length ? initial.items : [blank()]).map((it, i) => ({ ...it, id: i + 1 })));
  const [nextId, setNextId] = useState(rows.length + 1);
  const add = (it: BuilderItem, at = rows.length) => {
    setRows((rs) => [...rs.slice(0, at), { ...it, id: nextId }, ...rs.slice(at)]);
    setNextId((x) => x + 1);
  };
  const set = (id: number, k: keyof BuilderItem, v: string) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [k]: v } : r)));
  const move = (i: number, d: number) =>
    setRows((rs) => {
      const j = i + d;
      if (j < 0 || j >= rs.length) return rs;
      const c = [...rs];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  const valid = rows
    .map((r) => ({ quantity: Number(r.quantity), ratePaise: rupeesToPaise(r.rate) ?? NaN, discountPercent: Number(r.discount || 0), gstRate: Number(r.gstRate) }))
    .map((l) => (Number.isFinite(l.quantity) && l.quantity > 0 && Number.isFinite(l.ratePaise) && l.discountPercent >= 0 && l.discountPercent <= 100 ? l : null));
  const t = quoteTotals(valid.filter((l): l is NonNullable<typeof l> => l != null), taxType);
  let li = 0;
  const lineTotal = valid.map((l) => (l ? t.lines[li++].total : null));

  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-5" noValidate>
      <input type="hidden" name="requestId" value={requestId} />
      {(state?.quotationId ?? quotationId) && <input type="hidden" name="quotationId" value={state?.quotationId ?? quotationId ?? ""} />}
      <FormMessage state={state} />

      <div className="grid gap-4 sm:grid-cols-[1fr_11rem_8rem]">
        <div>
          <label htmlFor="qb-title" className="field-label">Subject</label>
          <input id="qb-title" name="title" defaultValue={initial.title} maxLength={150} className="input" placeholder="e.g. Wooden flooring for 3BHK, Indiranagar" />
        </div>
        <div>
          <label htmlFor="qb-valid" className="field-label">Valid until</label>
          <input id="qb-valid" name="validUntil" type="date" defaultValue={initial.validUntil} className="input" aria-invalid={e.validUntil ? true : undefined} />
          {e.validUntil && <p className="field-error">{e.validUntil}</p>}
        </div>
        <div>
          <label htmlFor="qb-adv" className="field-label">Advance %</label>
          <input id="qb-adv" name="advancePercent" type="number" min={0} max={100} step={1} defaultValue={initial.advancePercent} className="input" aria-invalid={e.advancePercent ? true : undefined} />
          {e.advancePercent && <p className="field-error">{e.advancePercent}</p>}
        </div>
      </div>

      <fieldset className="min-w-0">
        <legend className="field-label">Items <span className="font-normal text-stone">(rates before GST, in ₹)</span></legend>
        <ol className="mt-2 space-y-3">
          {rows.map((r, i) => {
            const id = (k: string) => `it-${r.id}-${k}`;
            const err = e[`it_${i}`];
            return (
              <li key={r.id} className={`rounded-lg border bg-white p-3 ${err ? "border-red-300" : "border-ivory-deep"}`}>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-[6.5rem_1fr_6rem]">
                  <div>
                    <label htmlFor={id("kind")} className="field-label">Type</label>
                    <select id={id("kind")} name="it_kind" value={r.kind} onChange={(ev) => set(r.id, "kind", ev.target.value)} className="input">
                      <option value="goods">Goods</option>
                      <option value="service">Service</option>
                    </select>
                  </div>
                  <div className="col-span-2 md:col-span-1 md:row-start-1 md:col-start-2">
                    <label htmlFor={id("desc")} className="field-label">Item {i + 1}</label>
                    <input id={id("desc")} name="it_desc" value={r.description} onChange={(ev) => set(r.id, "description", ev.target.value)} maxLength={200} className="input" placeholder="What is supplied or done" />
                  </div>
                  <div className="row-start-1 col-start-2 md:col-start-3">
                    <label htmlFor={id("hsn")} className="field-label">{r.kind === "service" ? "SAC" : "HSN"}</label>
                    <input id={id("hsn")} name="it_hsn" value={r.hsnSac} onChange={(ev) => set(r.id, "hsnSac", ev.target.value)} maxLength={10} inputMode="numeric" className="input" />
                  </div>
                  <div className="col-span-2 md:col-span-3">
                    <label htmlFor={id("det")} className="sr-only">Details for item {i + 1}</label>
                    <input id={id("det")} name="it_details" value={r.details} onChange={(ev) => set(r.id, "details", ev.target.value)} maxLength={300} className="input" placeholder="Details (optional): material, size, colour, brand, what is included" />
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-[6rem_7rem_8rem_5.5rem_6rem_1fr]">
                  <div>
                    <label htmlFor={id("qty")} className="field-label">Qty</label>
                    <input id={id("qty")} name="it_qty" value={r.quantity} onChange={(ev) => set(r.id, "quantity", ev.target.value)} inputMode="decimal" className="input" />
                  </div>
                  <div>
                    <label htmlFor={id("unit")} className="field-label">Unit</label>
                    <select id={id("unit")} name="it_unit" value={r.unit} onChange={(ev) => set(r.id, "unit", ev.target.value)} className="input">
                      {[...new Set([...ITEM_UNITS, r.unit])].map((u) => <option key={u}>{u}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={id("rate")} className="field-label">Rate (₹)</label>
                    <input id={id("rate")} name="it_rate" value={r.rate} onChange={(ev) => set(r.id, "rate", ev.target.value)} inputMode="decimal" className="input" />
                  </div>
                  <div>
                    <label htmlFor={id("disc")} className="field-label">Disc. %</label>
                    <input id={id("disc")} name="it_disc" value={r.discount} onChange={(ev) => set(r.id, "discount", ev.target.value)} inputMode="decimal" placeholder="0" className="input" />
                  </div>
                  <div>
                    <label htmlFor={id("gst")} className="field-label">GST</label>
                    <select id={id("gst")} name="it_gst" value={r.gstRate} onChange={(ev) => set(r.id, "gstRate", ev.target.value)} className="input">
                      {GST_RATES.map((g) => <option key={g} value={g}>{g}%</option>)}
                    </select>
                  </div>
                  <div className="col-span-2 flex items-end justify-between gap-1 sm:col-span-1">
                    <p className="pb-2 text-sm font-semibold">{lineTotal[i] != null ? formatINR(lineTotal[i]!) : "–"}</p>
                    <div className="flex">
                      <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="grid size-9 place-items-center rounded text-stone hover:bg-ivory disabled:opacity-30" aria-label={`Move item ${i + 1} up`}><ArrowUp className="size-4" aria-hidden="true" /></button>
                      <button type="button" onClick={() => move(i, 1)} disabled={i === rows.length - 1} className="grid size-9 place-items-center rounded text-stone hover:bg-ivory disabled:opacity-30" aria-label={`Move item ${i + 1} down`}><ArrowDown className="size-4" aria-hidden="true" /></button>
                      <button type="button" onClick={() => add({ ...r }, i + 1)} className="grid size-9 place-items-center rounded text-stone hover:bg-ivory" aria-label={`Copy item ${i + 1}`}><Copy className="size-4" aria-hidden="true" /></button>
                      {rows.length > 1 && (
                        <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} className="grid size-9 place-items-center rounded text-stone hover:bg-red-50 hover:text-red-800" aria-label={`Remove item ${i + 1}`}><Trash2 className="size-4" aria-hidden="true" /></button>
                      )}
                    </div>
                  </div>
                </div>
                {err && <p className="field-error">{err}</p>}
              </li>
            );
          })}
        </ol>
        {e.items && <p className="field-error">{e.items}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => add(blank())} className="btn btn-outline btn-sm"><Plus className="size-4" aria-hidden="true" /> Add item</button>
          {areaSqFt > 0 && (
            <button type="button" onClick={() => add({ ...blank(), unit: "sq ft", quantity: fmtNum(Math.ceil(areaSqFt)).replace(/,/g, "") })} className="btn btn-outline btn-sm text-left max-sm:whitespace-normal">
              <Ruler className="size-4" aria-hidden="true" /> Add item for {fmtNum(Math.ceil(areaSqFt))} sq ft (customer’s measurements)
            </button>
          )}
        </div>
      </fieldset>

      <dl className="ml-auto max-w-xs space-y-1 rounded-md bg-ivory p-4 text-sm" aria-live="polite">
        <div className="flex justify-between gap-4"><dt className="text-stone">Sub-total</dt><dd>{formatINR(t.subtotal)}</dd></div>
        {t.discount > 0 && <div className="flex justify-between gap-4"><dt className="text-stone">Discount</dt><dd>− {formatINR(t.discount)}</dd></div>}
        <div className="flex justify-between gap-4"><dt className="text-stone">Taxable</dt><dd>{formatINR(t.taxable)}</dd></div>
        {taxType === "intra" ? (
          <>
            <div className="flex justify-between gap-4"><dt className="text-stone">CGST</dt><dd>{formatINR(t.cgst)}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-stone">SGST</dt><dd>{formatINR(t.sgst)}</dd></div>
          </>
        ) : taxType === "inter" ? (
          <div className="flex justify-between gap-4"><dt className="text-stone">IGST</dt><dd>{formatINR(t.igst)}</dd></div>
        ) : (
          <div className="flex justify-between gap-4"><dt className="text-stone">GST</dt><dd>{formatINR(t.tax)}</dd></div>
        )}
        <div className="flex justify-between gap-4 border-t border-ivory-deep pt-2 text-base font-semibold text-forest-deep"><dt>Total</dt><dd>{formatINR(t.total)}</dd></div>
      </dl>
      {taxType === "unknown" && <p className="text-sm text-gold-ink">Your business state is not set in Settings, so GST can’t be split into CGST/SGST or IGST yet.</p>}

      <div>
        <label htmlFor="qb-msg" className="field-label">Message to the customer <span className="font-normal text-stone">(optional, shown above the items)</span></label>
        <textarea id="qb-msg" name="message" rows={3} maxLength={2000} defaultValue={initial.message} className="input" />
      </div>
      <div>
        <label htmlFor="qb-terms" className="field-label">Terms and conditions</label>
        <textarea id="qb-terms" name="terms" rows={6} maxLength={6000} defaultValue={initial.terms} className="input" placeholder="Payment schedule, what is excluded, delivery time, warranty given by the manufacturer…" />
        <p className="field-hint">Your standard terms can be set under Quotations → Settings. Only state what your business actually offers.</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="submit" name="intent" value="save" disabled={pending} className="btn btn-outline disabled:opacity-60">{pending ? "Saving…" : "Save draft"}</button>
        <button
          type="submit"
          name="intent"
          value="send"
          disabled={pending}
          onClick={(ev) => {
            if (!window.confirm(`Send this quotation (${formatINR(t.total)}) to the customer? Earlier versions will be replaced.`)) ev.preventDefault();
          }}
          className="btn btn-gold disabled:opacity-60"
        >
          <Send className="size-4" aria-hidden="true" /> Save and send
        </button>
      </div>
    </form>
  );
}
