import Link from "next/link";
import { dateTimeIN } from "@/components/orders/OrderBits";

/** Coloured pill for a status word. Colour is never the only signal: the word is always shown. */
const TONE: Record<string, string> = {
  good: "bg-ok/10 text-ok",
  warn: "bg-gold/15 text-[#6b4f1f]",
  bad: "bg-red-50 text-red-900",
  plain: "bg-ivory-deep text-charcoal",
};
export function Pill({ tone = "plain", children }: { tone?: keyof typeof TONE; children: React.ReactNode }) {
  return <span className={`inline-block whitespace-nowrap rounded-pill px-2.5 py-0.5 text-xs font-semibold ${TONE[tone]}`}>{children}</span>;
}

const STATUS_TONE: Record<string, keyof typeof TONE> = {
  pending: "warn", awaiting_approval: "warn", open: "warn", in_progress: "warn", new: "warn", human: "warn",
  approved: "good", done: "good", sent: "good", won: "good", resolved: "good", qualified: "good", ok: "good", received: "plain", ai: "good",
  rejected: "bad", failed: "bad", lost: "bad", error: "bad", urgent: "bad", high: "bad",
};
export const toneOf = (status: string) => STATUS_TONE[status] ?? "plain";

export function PageHead({ title, intro, children }: { title: string; intro: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-gold">AI Business Centre</p>
        <h1 className="text-4xl">{title}</h1>
        <p className="mt-1 max-w-2xl text-stone">{intro}</p>
      </div>
      {children}
    </div>
  );
}

/** Filter tabs that keep the other search words. */
export function Tabs({ label, tabs, current, href }: { label: string; tabs: [string, string, number?][]; current: string; href: (k: string) => string }) {
  return (
    <nav aria-label={label} className="mt-6 flex flex-wrap gap-2">
      {tabs.map(([k, text, n]) => (
        <Link key={k} href={href(k)} aria-current={current === k ? "page" : undefined} className={`rounded-pill px-3 py-1.5 text-sm ${current === k ? "bg-forest text-white" : "bg-white text-charcoal hover:bg-ivory-deep"}`}>
          {text}{n !== undefined && <span className="ml-1 opacity-70">{n}</span>}
        </Link>
      ))}
    </nav>
  );
}

export function Kpi({ label, value, note, href }: { label: string; value: React.ReactNode; note?: string; href?: string }) {
  const body = (
    <>
      <p className="text-sm text-stone">{label}</p>
      <p className="mt-1 font-display text-3xl font-semibold tabular-nums text-forest-deep">{value}</p>
      {note && <p className="mt-1 text-xs text-stone">{note}</p>}
    </>
  );
  return href ? <Link href={href} className="panel block p-5 hover:border-forest">{body}</Link> : <div className="panel p-5">{body}</div>;
}

export const when = (d: Date | null | undefined) => (d ? dateTimeIN(d) : "—");

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="panel p-6 text-sm text-stone">{children}</p>;
}
