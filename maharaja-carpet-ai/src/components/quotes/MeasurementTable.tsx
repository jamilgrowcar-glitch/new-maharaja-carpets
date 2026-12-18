"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { fmtNum, LENGTH_UNITS, rowAreaSqFt, type LengthUnit } from "@/lib/quote-math";

type Row = { id: number; area: string; length: string; width: string; height: string; unit: LengthUnit; qty: string; note: string };
const blank = (id: number): Row => ({ id, area: "", length: "", width: "", height: "", unit: "ft", qty: "1", note: "" });
const MAX = 40;

/**
 * Rows of measurements. Every row posts every field (m_area, m_length, …) so the server can read
 * them back in order. Areas are worked out as you type.
 */
export function MeasurementTable({ dims, errors }: { dims: [string, string, string?]; errors: Record<string, string> }) {
  const [rows, setRows] = useState<Row[]>([blank(1)]);
  const [nextId, setNextId] = useState(2);
  const set = (id: number, k: keyof Row, v: string) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [k]: v } : r)));
  const num = (s: string) => (s.trim() === "" ? null : Number(s));
  const area = (r: Row) => rowAreaSqFt({ area: r.area, length: num(r.length), width: num(r.width), height: num(r.height), unit: r.unit, quantity: Number(r.qty) || 1, note: r.note });
  const total = rows.reduce((s, r) => s + (area(r) ?? 0), 0);

  return (
    <div className="mt-4">
      <ul className="space-y-3">
        {rows.map((r, i) => {
          const a = area(r);
          const err = errors[`m_${i}`];
          const id = (k: string) => `m-${r.id}-${k}`;
          return (
            <li key={r.id} className={`rounded-lg border p-3 ${err ? "border-red-300" : "border-ivory-deep"}`}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1.4fr_repeat(3,minmax(0,1fr))_5.5rem_4.5rem]">
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor={id("area")} className="field-label">Room / wall / window</label>
                  <input id={id("area")} name="m_area" value={r.area} onChange={(e) => set(r.id, "area", e.target.value)} maxLength={60} placeholder={`e.g. ${dims[0] === "Width" ? "Living room window" : "Master bedroom"}`} className="input" />
                </div>
                <div>
                  <label htmlFor={id("l")} className="field-label">{dims[0]}</label>
                  <input id={id("l")} name="m_length" value={r.length} onChange={(e) => set(r.id, "length", e.target.value)} inputMode="decimal" className="input" />
                </div>
                <div>
                  <label htmlFor={id("w")} className="field-label">{dims[1]}</label>
                  <input id={id("w")} name="m_width" value={r.width} onChange={(e) => set(r.id, "width", e.target.value)} inputMode="decimal" className="input" />
                </div>
                {dims[2] ? (
                  <div>
                    <label htmlFor={id("h")} className="field-label">{dims[2]}</label>
                    <input id={id("h")} name="m_height" value={r.height} onChange={(e) => set(r.id, "height", e.target.value)} inputMode="decimal" className="input" />
                  </div>
                ) : (
                  <input type="hidden" name="m_height" value="" />
                )}
                <div>
                  <label htmlFor={id("u")} className="field-label">Unit</label>
                  <select id={id("u")} name="m_unit" value={r.unit} onChange={(e) => set(r.id, "unit", e.target.value)} className="input">
                    {Object.entries(LENGTH_UNITS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor={id("q")} className="field-label">How many</label>
                  <input id={id("q")} name="m_qty" value={r.qty} onChange={(e) => set(r.id, "qty", e.target.value)} inputMode="numeric" className="input" />
                </div>
                <div className={`col-span-2 ${dims[2] ? "sm:col-span-5" : "sm:col-span-4"}`}>
                  <label htmlFor={id("n")} className="sr-only">Note for row {i + 1}</label>
                  <input id={id("n")} name="m_note" value={r.note} onChange={(e) => set(r.id, "note", e.target.value)} maxLength={200} placeholder="Note (optional): pillar, slope, door opening…" className="input" />
                </div>
                <div className="col-span-2 flex items-center justify-between gap-2 sm:col-span-1 sm:justify-end">
                  {a != null && <span className="text-sm text-stone sm:hidden">≈ {fmtNum(a)} sq ft</span>}
                  {rows.length > 1 && (
                    <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} className="grid size-10 place-items-center rounded-md text-stone hover:bg-red-50 hover:text-red-800" aria-label={`Remove row ${i + 1}`}>
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
              {a != null && <p className="mt-2 hidden text-sm text-stone sm:block">≈ {fmtNum(a)} sq ft</p>}
              {err && <p className="field-error">{err}</p>}
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        {rows.length < MAX && (
          <button
            type="button"
            onClick={() => {
              setRows((rs) => [...rs, { ...blank(nextId), unit: rs[rs.length - 1]?.unit ?? "ft" }]);
              setNextId((x) => x + 1);
            }}
            className="btn btn-outline btn-sm"
          >
            <Plus className="size-4" aria-hidden="true" /> Add another
          </button>
        )}
        {total > 0 && <p className="text-sm font-semibold text-forest-deep" aria-live="polite">Total ≈ {fmtNum(total)} sq ft</p>}
      </div>
    </div>
  );
}
