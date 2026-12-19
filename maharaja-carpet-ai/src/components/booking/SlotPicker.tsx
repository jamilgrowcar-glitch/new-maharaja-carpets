"use client";

import { useState } from "react";
import type { DayAvailability } from "@/lib/bookings";

/** Date chips and slot cards. Posts `date` and `slotId`. */
export function SlotPicker({ days, error, idPrefix = "sp" }: { days: DayAvailability[]; error?: string; idPrefix?: string }) {
  const [date, setDate] = useState(days[0]?.date ?? "");
  const [slotId, setSlotId] = useState<number | null>(null);
  const day = days.find((d) => d.date === date);
  if (days.length === 0) return <p className="text-sm text-stone">No other times are open online. Please contact us to change the booking.</p>;
  return (
    <div>
      <fieldset className="min-w-0">
        <legend className="field-label">New date</legend>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
          {days.map((d) => {
            const [wd, rest] = d.label.split(", ");
            return (
              <label key={d.date} className={`relative flex min-w-[4.6rem] shrink-0 cursor-pointer flex-col items-center rounded-lg border px-2 py-2 text-center text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-forest ${date === d.date ? "border-forest bg-forest text-white" : "border-ivory-deep bg-white hover:border-forest"}`}>
                <input type="radio" name="date" value={d.date} checked={date === d.date} onChange={() => { setDate(d.date); setSlotId(null); }} className="sr-only" id={`${idPrefix}-d-${d.date}`} />
                <span className="text-xs uppercase tracking-wide opacity-80">{wd}</span>
                <span className="font-semibold">{rest}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <fieldset className="mt-3">
        <legend className="field-label">New time</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {day?.slots.map((s) => (
            <label key={s.id} className={`relative flex flex-col rounded-lg border p-3 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-forest ${!s.bookable ? "cursor-not-allowed bg-ivory text-stone" : slotId === s.id ? "cursor-pointer border-forest bg-forest/5" : "cursor-pointer border-ivory-deep bg-white hover:border-forest"}`}>
              <input type="radio" name="slotId" value={s.id} checked={slotId === s.id} disabled={!s.bookable} onChange={() => setSlotId(s.id)} className="sr-only" />
              <span className="font-semibold">{s.label}</span>
              <span className="text-xs">{!s.bookable ? (s.left === 0 ? "Fully booked" : "Too soon to book") : s.left === 1 ? "1 place left" : "Available"}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
