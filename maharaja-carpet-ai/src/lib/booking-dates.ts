/**
 * Booking dates and slot rules, in India time (UTC+5:30, no daylight saving).
 * Dates are calendar dates written "YYYY-MM-DD". Pure functions, so they can be tested on their own.
 */

const IST_OFFSET_MIN = 330;
const DAY_MS = 24 * 60 * 60 * 1000;

export type BookingRules = {
  /** Weekdays open for bookings: 0 = Sunday … 6 = Saturday */
  days: number[];
  noticeHours: number;
  maxDays: number;
  /** Closed dates, "YYYY-MM-DD" */
  blackouts: Set<string> | string[];
};

const pad = (n: number) => String(n).padStart(2, "0");

/** India calendar date and minutes after midnight for a moment in time. */
export function istParts(at: Date) {
  const t = new Date(at.getTime() + IST_OFFSET_MIN * 60_000);
  return {
    ymd: `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`,
    minutes: t.getUTCHours() * 60 + t.getUTCMinutes(),
  };
}

export function isYmd(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function ymdToUtc(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(ymd: string, n: number) {
  const t = new Date(ymdToUtc(ymd) + n * DAY_MS);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** 0 = Sunday … 6 = Saturday */
export function weekdayOf(ymd: string) {
  return new Date(ymdToUtc(ymd)).getUTCDay();
}

/** The moment a slot starts on a date (India time). */
export function slotStart(ymd: string, startMinutes: number) {
  return new Date(ymdToUtc(ymd) + (startMinutes - IST_OFFSET_MIN) * 60_000);
}

const has = (s: Set<string> | string[], v: string) => (s instanceof Set ? s.has(v) : s.includes(v));

/** Is the date open at all (working day, not closed, within the booking window)? */
export function isOpenDate(ymd: string, rules: BookingRules, now: Date) {
  if (!isYmd(ymd)) return false;
  const today = istParts(now).ymd;
  if (ymd < today || ymd > addDays(today, rules.maxDays)) return false;
  if (!rules.days.includes(weekdayOf(ymd))) return false;
  return !has(rules.blackouts, ymd);
}

/** Can a customer still choose this slot? (open date and at least `noticeHours` away) */
export function isSlotBookable(ymd: string, startMinutes: number, rules: BookingRules, now: Date) {
  if (!isOpenDate(ymd, rules, now)) return false;
  return slotStart(ymd, startMinutes).getTime() >= now.getTime() + rules.noticeHours * 3_600_000;
}

/** Open dates from today to the end of the booking window. */
export function openDates(rules: BookingRules, now: Date) {
  const today = istParts(now).ymd;
  const out: string[] = [];
  for (let i = 0; i <= rules.maxDays; i++) {
    const d = addDays(today, i);
    if (isOpenDate(d, rules, now)) out.push(d);
  }
  return out;
}

export function parseDays(s: string) {
  return [...new Set(s.split(",").map((x) => x.trim()).filter((x) => /^[0-6]$/.test(x)).map(Number))].sort((a, b) => a - b);
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export { DAY_NAMES };

/** "Tue, 15 Dec 2026" (or "Tuesday, 15 December…" style kept short on purpose) */
export function formatYmd(ymd: string, opts: { year?: boolean; long?: boolean } = {}) {
  const [y, m, d] = ymd.split("-").map(Number);
  const day = DAY_NAMES[weekdayOf(ymd)];
  return `${opts.long ? day : day.slice(0, 3)}, ${d} ${MONTHS[m - 1]}${opts.year === false ? "" : ` ${y}`}`;
}

/** 570 → "9:30 am", 720 → "12 pm" */
export function minutesLabel(m: number) {
  const h = Math.floor(m / 60) % 24;
  const min = m % 60;
  const suffix = h < 12 ? "am" : "pm";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${min ? `:${pad(min)}` : ""} ${suffix}`;
}

/** "09:30" → 570; null if not a valid time */
export function parseTime(s: string) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function timeInput(m: number) {
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}
