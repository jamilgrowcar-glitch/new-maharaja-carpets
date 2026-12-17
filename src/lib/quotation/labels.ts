/** Words, statuses and small rules of Quotation Management. No database code. */
import { isYmd } from "@/lib/booking-dates";
import { fyStart } from "@/lib/report-periods";

export const BASE = "/admin/quotation";

export const STATUS = {
  draft: { label: "Draft", tone: "bg-ivory-deep text-charcoal" },
  final: { label: "Finalised", tone: "bg-gold-soft/60 text-charcoal" },
  sent: { label: "Sent", tone: "bg-gold text-on-gold" },
  accepted: { label: "Accepted", tone: "bg-emerald-800 text-white" },
  rejected: { label: "Rejected", tone: "bg-red-800 text-white" },
  expired: { label: "Expired", tone: "bg-stone text-white" },
  revised: { label: "Replaced by a revision", tone: "border border-stone/40 text-stone" },
} as const;
export type QuoteStatus = keyof typeof STATUS;

/** The status people see. "Expired" depends on the date, so it is never stored. */
export function statusOf(q: { status: string; validUntil: string; supersededAt: Date | null }, today: string): QuoteStatus {
  if (q.supersededAt) return "revised";
  if ((q.status === "final" || q.status === "sent") && q.validUntil < today) return "expired";
  return q.status in STATUS ? (q.status as QuoteStatus) : "draft";
}

export const UNITS = ["sq ft", "sq m", "running ft", "metre", "roll", "piece", "set", "seat", "window", "panel", "box", "job", "visit", "hour", "day", "month", "year", "lump sum"];
export const GST_CHOICES = [0, 5, 12, 18, 28];

export const PDF_COLOURS: Record<string, { label: string; hex: string }> = {
  maroon: { label: "Maroon", hex: "#6b1f2a" },
  brown: { label: "Brown", hex: "#5a3a22" },
  green: { label: "Green", hex: "#1f392a" },
  black: { label: "Black", hex: "#222222" },
};

export const rateText = (n: number) => `${Number(n.toFixed(3))}%`;
export const qtyText = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 3 });
/** "16/12/2026" */
export const dmy = (ymd: string) => (isYmd(ymd) ? ymd.split("-").reverse().join("/") : "");

/** Financial year of a date: "2026-27" */
export function fyOf(ymd: string) {
  const y = Number(fyStart(ymd).slice(0, 4));
  return `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
}

/** Checks a number format. Returns a message, or "" when it is fine. */
export function formatProblem(f: string) {
  if (f.length > 40) return "Use at most 40 characters";
  if ((f.match(/\{0+\}/g) ?? []).length !== 1) return "Include the running number once, e.g. {0000}";
  const rest = f.replace(/\{0+\}|\{FY\}|\{YYYY\}/g, "");
  if (!/^[A-Za-z0-9/_. -]*$/.test(rest)) return "Use letters, numbers, / - _ . and {FY}, {YYYY}, {0000}";
  return "";
}
/** The format with the year filled in. Each result counts separately, so numbering restarts every year when the year is in it. */
export const numberSeries = (format: string, ymd: string) => format.replace(/\{FY\}/g, fyOf(ymd)).replace(/\{YYYY\}/g, ymd.slice(0, 4));
export const fillNumber = (series: string, n: number) => series.replace(/\{(0+)\}/, (_, z: string) => String(n).padStart(z.length, "0"));
export const fileNameOf = (number: string) => `Quotation-${number.replace(/[^A-Za-z0-9]+/g, "-")}.pdf`;

const list = (names: string[]) => (names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
/** "Quotation for Supply of Roller Blind, Curtain Track and Blind Installation" */
export function subjectFrom(items: { name: string; kind: string }[]) {
  const names = [...new Set(items.map((i) => i.name.trim()).filter(Boolean))];
  if (!names.length) return "";
  const shown = names.length > 4 ? [...names.slice(0, 3), "other items"] : names;
  return `Quotation for ${items.some((i) => i.kind === "goods") ? "Supply of " : ""}${list(shown)}`;
}

/** Lines of text, without empty ones. */
export const linesOf = (s: string) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
