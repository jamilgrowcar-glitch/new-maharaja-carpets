"use client";

import { useId, useState } from "react";
import { INDIAN_STATES } from "@/lib/india";
import { GST_CHOICES } from "@/lib/quotation/labels";

/** Form fields that keep their value in the form's state, so totals can follow while typing. */

type Base = { label: string; value: string; onChange: (v: string) => void; error?: string; hint?: React.ReactNode; className?: string; required?: boolean };

function Frame({ id, label, error, hint, className, required, children }: { id: string; children: React.ReactNode } & Pick<Base, "label" | "error" | "hint" | "className" | "required">) {
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">{label}{required && <span aria-hidden="true"> *</span>}</label>
      {children}
      {hint && <p id={`${id}-h`} className="field-hint">{hint}</p>}
      {error && <p id={`${id}-e`} className="field-error">{error}</p>}
    </div>
  );
}
const aria = (id: string, error?: string, hint?: React.ReactNode) => ({ id, "aria-invalid": error ? (true as const) : undefined, "aria-describedby": [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(" ") || undefined });

export function TextIn({ label, value, onChange, error, hint, className, required, ...rest }: Base & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const id = useId();
  return (
    <Frame {...{ id, label, error, hint, className, required }}>
      <input type="text" className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-required={required || undefined} {...aria(id, error, hint)} {...rest} />
    </Frame>
  );
}

export function AreaIn({ label, value, onChange, error, hint, className, required, rows = 3, ...rest }: Base & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange">) {
  const id = useId();
  return (
    <Frame {...{ id, label, error, hint, className, required }}>
      <textarea rows={rows} className="input" style={{ minHeight: 0 }} value={value} onChange={(e) => onChange(e.target.value)} {...aria(id, error, hint)} {...rest} />
    </Frame>
  );
}

export function SelectIn({ label, value, onChange, error, hint, className, required, options, name }: Base & { options: [string, string][]; name?: string }) {
  const id = useId();
  return (
    <Frame {...{ id, label, error, hint, className, required }}>
      <select name={name} className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-required={required || undefined} {...aria(id, error, hint)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </Frame>
  );
}

const STATES: [string, string][] = [["", "Choose a state"], ...INDIAN_STATES.map((s): [string, string] => [s.name, s.name])];
export const StateIn = (p: Base & { name?: string }) => <SelectIn {...p} options={STATES} />;

export function CheckIn({ label, checked, onChange, hint }: { label: React.ReactNode; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-forest" /> <span>{label}</span></label>
      {hint && <p className="field-hint ml-6">{hint}</p>}
    </div>
  );
}

/** GST: the usual rates, or any other one. Empty = not chosen yet. */
export function GstIn({ label = "GST", value, onChange, error, className, unset = "Choose" }: { label?: string; value: string; onChange: (v: string) => void; error?: string; className?: string; unset?: string }) {
  const id = useId();
  const known = value === "" || GST_CHOICES.includes(Number(value));
  const [other, setOther] = useState(!known);
  const custom = other || !known;
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">{label}</label>
      <div className="flex gap-1">
        <select
          className="input" value={custom ? "other" : value === "" ? "" : String(Number(value))}
          onChange={(e) => { const v = e.target.value; setOther(v === "other"); onChange(v === "other" ? "" : v); }}
          {...aria(id, custom ? undefined : error)}
        >
          <option value="">{unset}</option>
          {GST_CHOICES.map((g) => <option key={g} value={g}>{g}%</option>)}
          <option value="other">Other</option>
        </select>
        {custom && <input type="text" inputMode="decimal" aria-label={`${label}: other rate in percent`} placeholder="%" className="input w-16 shrink-0 px-2" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-e` : undefined} />}
      </div>
      {error && <p id={`${id}-e`} className="field-error">{error}</p>}
    </div>
  );
}
