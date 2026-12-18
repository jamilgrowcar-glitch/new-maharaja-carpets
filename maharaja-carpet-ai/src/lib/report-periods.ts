/**
 * Report periods in India time, and CSV helpers. Pure functions (no database), so they can be tested.
 * Dates are "YYYY-MM-DD"; `to` is inclusive.
 */
import { addDays, isYmd } from "./booking-dates";

const IST_OFFSET_MS = 330 * 60_000;

export const PERIODS = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  month: "This month",
  lastmonth: "Last month",
  fy: "This financial year",
  lastfy: "Last financial year",
  custom: "Custom dates",
} as const;
export type PeriodKey = keyof typeof PERIODS;

export type Period = { key: PeriodKey; from: string; to: string; label: string };

/** Start of the Indian financial year (1 April) that contains this date. */
export function fyStart(ymd: string) {
  const [y, m] = ymd.split("-").map(Number);
  return `${m >= 4 ? y : y - 1}-04-01`;
}

const monthStart = (ymd: string) => `${ymd.slice(0, 7)}-01`;

export function resolvePeriod(key: string | undefined, today: string, from?: string, to?: string): Period {
  const k: PeriodKey = key && key in PERIODS ? (key as PeriodKey) : "30d";
  let f = today;
  let t = today;
  switch (k) {
    case "today": break;
    case "7d": f = addDays(today, -6); break;
    case "30d": f = addDays(today, -29); break;
    case "month": f = monthStart(today); break;
    case "lastmonth": t = addDays(monthStart(today), -1); f = monthStart(t); break;
    case "fy": f = fyStart(today); break;
    case "lastfy": t = addDays(fyStart(today), -1); f = fyStart(t); break;
    case "custom":
      if (from && to && isYmd(from) && isYmd(to)) {
        [f, t] = from <= to ? [from, to] : [to, from];
        // Keep reports to five years at most.
        if (f < addDays(t, -366 * 5)) f = addDays(t, -366 * 5);
      } else {
        f = addDays(today, -29);
      }
      break;
  }
  const label = k === "custom" ? `${f} to ${t}` : PERIODS[k];
  return { key: k, from: f, to: t, label };
}

/** The moments that bound a period, for database queries: from 00:00 IST on `from` up to (not including) 00:00 IST after `to`. */
export function istRange(p: { from: string; to: string }) {
  const at = (ymd: string) => {
    const [y, m, d] = ymd.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d) - IST_OFFSET_MS);
  };
  return { gte: at(p.from), lt: at(addDays(p.to, 1)) };
}

/** Number of days in the period, counting both ends. */
export function periodDays(p: { from: string; to: string }) {
  const r = istRange(p);
  return Math.round((r.lt.getTime() - r.gte.getTime()) / 86_400_000);
}

/** A CSV cell. Text starting with = + - @ is prefixed with ' so spreadsheet apps don't run it as a formula. */
export function csvCell(v: string | number | boolean | null | undefined) {
  if (v == null) return "";
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  let s = v;
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: (string | number | boolean | null | undefined)[][]) {
  // BOM so Excel opens the ₹ sign and Indian names correctly.
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** Paise as a plain rupee number for spreadsheets, e.g. 123456 -> 1234.56. */
export const rupees = (paise: number) => Math.round(paise) / 100;
