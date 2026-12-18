import { describe, expect, it } from "vitest";
import {
  addDays, formatYmd, isOpenDate, isSlotBookable, istParts, isYmd, minutesLabel, openDates, parseDays, parseTime, slotStart, timeInput, weekdayOf,
  type BookingRules,
} from "../src/lib/booking-dates";
import { parseAnswers, questionsFor, readAnswers } from "../src/lib/booking-questions";

// 14 Dec 2026 is a Monday. 03:30 UTC = 9:00 am in India.
const at = (iso: string) => new Date(iso);
const rules = (over: Partial<BookingRules> = {}): BookingRules => ({ days: [1, 2, 3, 4, 5, 6], noticeHours: 24, maxDays: 30, blackouts: [], ...over });

describe("India dates", () => {
  it("uses the India calendar date, not UTC", () => {
    // 20:00 UTC on 14 Dec is 1:30 am on 15 Dec in India
    expect(istParts(at("2026-12-14T20:00:00Z"))).toEqual({ ymd: "2026-12-15", minutes: 90 });
    expect(istParts(at("2026-12-14T18:29:00Z")).ymd).toBe("2026-12-14");
    expect(istParts(at("2026-12-14T18:30:00Z")).ymd).toBe("2026-12-15");
  });

  it("validates dates", () => {
    expect(isYmd("2026-12-14")).toBe(true);
    expect(isYmd("2026-02-30")).toBe(false);
    expect(isYmd("2028-02-29")).toBe(true);
    expect(isYmd("14-12-2026")).toBe(false);
    expect(isYmd("")).toBe(false);
  });

  it("adds days across months and years", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("knows the weekday", () => {
    expect(weekdayOf("2026-12-14")).toBe(1);
    expect(weekdayOf("2026-12-20")).toBe(0);
  });

  it("works out when a slot starts", () => {
    expect(slotStart("2026-12-15", 9 * 60).toISOString()).toBe("2026-12-15T03:30:00.000Z");
  });

  it("formats dates and times for people", () => {
    expect(formatYmd("2026-12-15")).toBe("Tue, 15 Dec 2026");
    expect(formatYmd("2026-12-15", { long: true, year: false })).toBe("Tuesday, 15 Dec");
    expect(minutesLabel(9 * 60)).toBe("9 am");
    expect(minutesLabel(12 * 60)).toBe("12 pm");
    expect(minutesLabel(15 * 60 + 30)).toBe("3:30 pm");
    expect(minutesLabel(0)).toBe("12 am");
  });

  it("reads time inputs", () => {
    expect(parseTime("09:30")).toBe(570);
    expect(parseTime("9:05")).toBe(545);
    expect(parseTime("24:00")).toBeNull();
    expect(parseTime("10:60")).toBeNull();
    expect(parseTime("noon")).toBeNull();
    expect(timeInput(570)).toBe("09:30");
  });

  it("reads the working-days setting", () => {
    expect(parseDays("1,2,3,4,5,6")).toEqual([1, 2, 3, 4, 5, 6]);
    expect(parseDays("6, 1, 1, 9, x")).toEqual([1, 6]);
    expect(parseDays("")).toEqual([]);
  });
});

describe("booking rules", () => {
  const now = at("2026-12-14T03:30:00Z"); // Mon 14 Dec, 9 am India

  it("closes non-working days, closed dates and dates outside the window", () => {
    expect(isOpenDate("2026-12-15", rules(), now)).toBe(true);
    expect(isOpenDate("2026-12-20", rules(), now)).toBe(false); // Sunday
    expect(isOpenDate("2026-12-13", rules(), now)).toBe(false); // yesterday
    expect(isOpenDate("2027-01-13", rules(), now)).toBe(true); // exactly 30 days
    expect(isOpenDate("2027-01-14", rules(), now)).toBe(false); // 31 days
    expect(isOpenDate("2026-12-15", rules({ blackouts: new Set(["2026-12-15"]) }), now)).toBe(false);
    expect(isOpenDate("not-a-date", rules(), now)).toBe(false);
  });

  it("needs the minimum notice before a slot starts", () => {
    // Tomorrow 9 am is exactly 24 hours away: allowed. Tomorrow 8:45 am is not.
    expect(isSlotBookable("2026-12-15", 9 * 60, rules(), now)).toBe(true);
    expect(isSlotBookable("2026-12-15", 8 * 60 + 45, rules(), now)).toBe(false);
    expect(isSlotBookable("2026-12-14", 15 * 60, rules(), now)).toBe(false);
    expect(isSlotBookable("2026-12-14", 15 * 60, rules({ noticeHours: 2 }), now)).toBe(true);
    expect(isSlotBookable("2026-12-14", 10 * 60, rules({ noticeHours: 2 }), now)).toBe(false);
  });

  it("lists open dates in order", () => {
    const d = openDates(rules({ maxDays: 7 }), now);
    expect(d).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-21"]);
  });
});

describe("booking questions", () => {
  it("picks questions by service", () => {
    expect(questionsFor("sofa-cleaning", "fabric-sofa-cleaning").map((q) => q.key)).toContain("seats");
    expect(questionsFor("installation-services", "artificial-grass-installation").map((q) => q.key)).toContain("currentFloor");
    expect(questionsFor("installation-services", "wallpaper-installation").map((q) => q.key)).toContain("walls");
    expect(questionsFor("installation-services", "curtain-blind-installation").map((q) => q.key)).toContain("windows");
    expect(questionsFor("installation-services", "something-else").map((q) => q.key)).toContain("scope");
    expect(questionsFor("unknown-category", "x").map((q) => q.key)).toEqual(["scope"]);
  });

  it("checks answers and reports missing or invalid ones", () => {
    const qs = questionsFor("sofa-cleaning", "x");
    const form: Record<string, string> = { q_seats: "abc", q_material: "Plastic" };
    const { answers, errors } = readAnswers(qs, (k) => form[k] ?? "");
    expect(answers).toEqual([]);
    expect(errors.q_seats).toMatch(/number/);
    expect(errors.q_material).toMatch(/options/);
    expect(errors.q_stains).toBeUndefined(); // optional
  });

  it("keeps valid answers as label and value", () => {
    const qs = questionsFor("sofa-cleaning", "x");
    const form: Record<string, string> = { q_seats: "5", q_material: "Fabric", q_stains: "A few stains" };
    const { answers, errors } = readAnswers(qs, (k) => form[k] ?? "");
    expect(errors).toEqual({});
    expect(answers).toEqual([
      { label: "Number of seats in total", value: "5" },
      { label: "Material", value: "Fabric" },
      { label: "Any stains or smells?", value: "A few stains" },
    ]);
    expect(parseAnswers(JSON.stringify(answers))).toEqual(answers);
  });

  it("ignores broken stored answers", () => {
    expect(parseAnswers("not json")).toEqual([]);
    expect(parseAnswers('[{"label":1}]')).toEqual([]);
  });
});
