"use client";

import { useCallback, useState } from "react";
import { formatINR } from "@/lib/money";

/** Chart colours, checked for colour blindness: maroon = quoted, gold = accepted. */
const QUOTED = "#9c3a4a";
const ACCEPTED = "#b07d2b";

/** ₹ in thousands, lakh and crore, for the axis. */
const short = (paise: number) => {
  const r = paise / 100;
  const n = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 1 });
  return r >= 1e7 ? `₹${n(r / 1e7)} cr` : r >= 1e5 ? `₹${n(r / 1e5)} lakh` : r >= 1000 ? `₹${n(r / 1000)}k` : `₹${n(r)}`;
};
function scale(max: number) {
  const raw = max / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw)!;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

export type Month = { month: string; label: string; quoted: number; accepted: number; count: number };

export function MonthChart({ data }: { data: Month[] }) {
  const [hover, setHover] = useState<number | null>(null);
  // Drawn at its real width, so the labels keep a readable size on a phone.
  const [W, setWidth] = useState(720);
  const measure = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const watch = new ResizeObserver(([e]) => setWidth(Math.max(240, Math.round(e.contentRect.width))));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const max = Math.max(...data.map((d) => d.quoted));
  if (max <= 0) return <p className="mt-4 text-sm text-stone">No finalised quotations in this period.</p>;
  const ticks = scale(max);
  const top = ticks.at(-1)!;
  const [H, L, B, T] = [250, 62, 26, 10];
  const slot = (W - L) / data.length;
  const bar = Math.max(3, Math.min(26, (slot - 8) / 2));
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const column = (x: number, v: number, fill: string) => {
    if (v <= 0) return null;
    const h = Math.max(1, H - B - y(v));
    const r = Math.min(4, h, bar / 2);
    return <path d={`M${x} ${H - B}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bar - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`} fill={fill} />;
  };
  const every = Math.max(1, Math.ceil(54 / slot));
  const d = hover == null ? null : data[hover];
  return (
    <figure className="mt-4">
      <ul className="flex gap-5 text-sm" aria-hidden="true">
        {[[QUOTED, "Quoted"], [ACCEPTED, "Accepted"]].map(([c, l]) => <li key={l} className="flex items-center gap-2"><span className="size-3 rounded-sm" style={{ background: c }} />{l}</li>)}
      </ul>
      <div ref={measure} className="relative mt-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Value of quotations by month, quoted and accepted. The same figures are in the table below." onPointerLeave={() => setHover(null)}>
          {ticks.map((t) => <g key={t}><line x1={L} x2={W} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#8a8279" : "#e8dfd1"} /><text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill="#5d625f">{short(t)}</text></g>)}
          {data.map((m, i) => {
            const x = L + slot * i + slot / 2;
            return (
              <g key={m.month}>
                {hover === i && <rect x={L + slot * i} y={T} width={slot} height={H - T - B} fill="#f4ece0" />}
                {column(x - bar - 1, m.quoted, QUOTED)}
                {column(x + 1, m.accepted, ACCEPTED)}
                {i % every === 0 && <text x={x} y={H - 8} textAnchor="middle" fontSize="12" fill="#5d625f">{m.label}</text>}
                <rect x={L + slot * i} y={0} width={slot} height={H} fill="transparent" onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)} />
              </g>
            );
          })}
        </svg>
        {d && hover != null && (
          <div className="pointer-events-none absolute top-0 z-10 w-48 rounded-md border border-ivory-deep bg-white p-3 text-sm shadow-lg" style={{ left: `clamp(0px, calc(${((L + slot * (hover + 0.5)) / W) * 100}% - 6rem), calc(100% - 12rem))` }}>
            <p className="font-semibold text-forest-deep">{d.label}</p>
            <p className="flex justify-between gap-3"><span>Quoted</span><span className="tabular-nums">{formatINR(d.quoted)}</span></p>
            <p className="flex justify-between gap-3"><span>Accepted</span><span className="tabular-nums">{formatINR(d.accepted)}</span></p>
            <p className="text-stone">{d.count} {d.count === 1 ? "quotation" : "quotations"}</p>
          </div>
        )}
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer font-semibold text-forest">Show as a table</summary>
        <table className="mt-2 w-full max-w-xl text-left">
          <thead className="text-xs uppercase tracking-wide text-stone"><tr><th scope="col" className="py-1">Month</th><th scope="col" className="py-1 text-right">Quotations</th><th scope="col" className="py-1 text-right">Quoted</th><th scope="col" className="py-1 text-right">Accepted</th></tr></thead>
          <tbody className="divide-y divide-ivory-deep">{data.map((m) => <tr key={m.month}><td className="py-1">{m.label}</td><td className="py-1 text-right tabular-nums">{m.count}</td><td className="py-1 text-right tabular-nums">{formatINR(m.quoted)}</td><td className="py-1 text-right tabular-nums">{formatINR(m.accepted)}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

/** Names with a bar for their share of the largest value. The figures are always written out. */
export function BarList({ rows, empty }: { rows: { key: string; name: React.ReactNode; value: number; note?: string }[]; empty: string }) {
  if (!rows.length) return <p className="mt-4 text-sm text-stone">{empty}</p>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ol className="mt-4 space-y-3 text-sm">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="flex justify-between gap-4"><span className="min-w-0 [overflow-wrap:anywhere]">{r.name}</span><span className="shrink-0 tabular-nums">{formatINR(r.value)}</span></div>
          <div className="mt-1 h-2 rounded-r-[4px]" style={{ width: `${Math.max(0.6, (r.value / max) * 100)}%`, background: QUOTED }} aria-hidden="true" />
          {r.note && <p className="mt-0.5 text-xs text-stone">{r.note}</p>}
        </li>
      ))}
    </ol>
  );
}
