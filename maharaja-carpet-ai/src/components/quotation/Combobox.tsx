"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

export type Option = { key: string; label: string; detail?: string };
const MAX = 200;

/**
 * A dropdown you can type in. Works with the mouse, touch and keyboard (arrows, Enter, Escape).
 * With `onQuery` the options come from outside (customer search); without it they are filtered here.
 */
export function Combobox<T extends Option>({ label, hideLabel, value, options, onPick, onQuery, placeholder, empty = "Nothing found", error, busy }: {
  label: string; hideLabel?: boolean;
  /** What is chosen now, shown while not searching */
  value: string;
  options: T[]; onPick: (o: T) => void; onQuery?: (q: string) => void; placeholder?: string; empty?: string; error?: string; busy?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(-1);

  const shown = useMemo(() => {
    if (!open) return [];
    const words = (query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    const hits = onQuery || !words.length ? options : options.filter((o) => { const t = `${o.label} ${o.detail ?? ""}`.toLowerCase(); return words.every((w) => t.includes(w)); });
    return hits.slice(0, MAX);
  }, [open, query, options, onQuery]);

  useEffect(() => {
    if (active >= 0) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const show = () => {
    if (open) return;
    setOpen(true);
    setActive(-1);
    onQuery?.("");
  };
  const close = () => {
    setOpen(false);
    setQuery(null);
    setActive(-1);
  };
  const pick = (o: T) => {
    close();
    onPick(o);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return show();
      const n = shown.length;
      if (n) setActive((a) => (e.key === "ArrowDown" ? (a + 1) % n : (a <= 0 ? n : a) - 1));
    } else if (e.key === "Enter") {
      // Enter never sends the form from here.
      e.preventDefault();
      if (open && (shown[active] || (query && shown.length === 1))) pick(shown[active] ?? shown[0]);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };

  return (
    <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) close(); }}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "field-label"}>{label}</label>
      <div className="relative">
        <input
          ref={input} id={id} type="text" role="combobox" autoComplete="off" spellCheck={false}
          aria-expanded={open} aria-controls={`${id}-l`} aria-autocomplete="list" aria-activedescendant={active >= 0 && shown[active] ? `${id}-${active}` : undefined}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-e` : undefined}
          className="input truncate pr-10" placeholder={placeholder}
          value={query ?? value}
          onChange={(e) => { setOpen(true); setQuery(e.target.value); setActive(-1); onQuery?.(e.target.value); }}
          onClick={show}
          onFocus={(e) => e.target.select()}
          onKeyDown={onKey}
        />
        <button type="button" tabIndex={-1} aria-label={`Show the list: ${label}`} className="absolute inset-y-0 right-0 grid w-10 place-items-center text-stone"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => { if (open) close(); else { show(); input.current?.focus(); } }}>
          <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
      </div>
      <div hidden={!open} className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 min-w-56 overflow-y-auto rounded-md border border-ivory-deep bg-white py-1 shadow-xl" onMouseDown={(e) => e.preventDefault()}>
        <ul ref={list} id={`${id}-l`} role="listbox" aria-label={label}>
          {shown.map((o, i) => (
            <li key={o.key} id={`${id}-${i}`} role="option" aria-selected={i === active} onClick={() => pick(o)} onMouseMove={() => active !== i && setActive(i)} className={`cursor-pointer px-3 py-2 text-sm leading-snug ${i === active ? "bg-forest text-white" : ""}`}>
              {o.label}
              {o.detail && <span className={`block text-xs ${i === active ? "text-white/85" : "text-stone"}`}>{o.detail}</span>}
            </li>
          ))}
        </ul>
        {shown.length === 0 && <p className="px-3 py-2 text-sm text-stone">{busy ? "Searching…" : empty}</p>}
      </div>
      <p role="status" className="sr-only">{open ? (shown.length ? `${shown.length} choices` : busy ? "Searching" : empty) : ""}</p>
      {error && <p id={`${id}-e`} className="field-error">{error}</p>}
    </div>
  );
}
