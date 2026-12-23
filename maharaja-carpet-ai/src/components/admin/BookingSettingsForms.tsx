"use client";

import { useActionState } from "react";
import { addBlackoutAction, saveBookingRulesAction, saveSlotAction, type AdminBookingState } from "@/actions/admin-bookings";
import { FormMessage, keepValuesSubmit } from "@/components/forms/Field";
import { DAY_NAMES, timeInput } from "@/lib/booking-dates";

type Slot = { id: number; label: string; startMinutes: number; endMinutes: number; capacity: number; isActive: boolean };

export function SlotForm({ slot }: { slot?: Slot }) {
  const [state, action, pending] = useActionState<AdminBookingState, FormData>(saveSlotAction, null);
  const e = state?.fieldErrors ?? {};
  const p = slot ? `s${slot.id}` : "new";
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      {slot && <input type="hidden" name="id" value={slot.id} />}
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem_8rem_7rem]">
        <div>
          <label htmlFor={`${p}-label`} className="field-label">Label shown to customers</label>
          <input id={`${p}-label`} name="label" defaultValue={slot?.label} maxLength={40} placeholder="9 am – 12 pm" className="input" aria-invalid={e.label ? true : undefined} />
          {e.label && <p className="field-error">{e.label}</p>}
        </div>
        <div>
          <label htmlFor={`${p}-start`} className="field-label">Starts</label>
          <input id={`${p}-start`} name="start" type="time" step={900} defaultValue={slot ? timeInput(slot.startMinutes) : ""} className="input" aria-invalid={e.start ? true : undefined} />
          {e.start && <p className="field-error">{e.start}</p>}
        </div>
        <div>
          <label htmlFor={`${p}-end`} className="field-label">Ends</label>
          <input id={`${p}-end`} name="end" type="time" step={900} defaultValue={slot ? timeInput(slot.endMinutes) : ""} className="input" aria-invalid={e.end ? true : undefined} />
          {e.end && <p className="field-error">{e.end}</p>}
        </div>
        <div>
          <label htmlFor={`${p}-cap`} className="field-label">Jobs per day</label>
          <input id={`${p}-cap`} name="capacity" type="number" min={1} max={100} defaultValue={slot?.capacity ?? 2} className="input" aria-invalid={e.capacity ? true : undefined} />
          {e.capacity && <p className="field-error">{e.capacity}</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="isActive" defaultChecked={slot?.isActive ?? true} className="size-4 accent-forest" /> Open for booking
        </label>
        <button type="submit" disabled={pending} className="btn btn-primary btn-sm disabled:opacity-60">{pending ? "Saving…" : slot ? "Save slot" : "Add slot"}</button>
      </div>
    </form>
  );
}

export function RulesForm({ days, noticeHours, maxDays }: { days: number[]; noticeHours: number; maxDays: number }) {
  const [state, action, pending] = useActionState<AdminBookingState, FormData>(saveBookingRulesAction, null);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4">
      <FormMessage state={state} />
      <fieldset>
        <legend className="field-label">Working days</legend>
        <div className="flex flex-wrap gap-3">
          {DAY_NAMES.map((d, i) => (
            <label key={d} className="flex items-center gap-2 rounded-md border border-ivory-deep bg-white px-3 py-2 text-sm">
              <input type="checkbox" name="days" value={i} defaultChecked={days.includes(i)} className="size-4 accent-forest" /> {d}
            </label>
          ))}
        </div>
        {e.days && <p className="field-error">{e.days}</p>}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="noticeHours" className="field-label">Minimum notice (hours)</label>
          <input id="noticeHours" name="noticeHours" type="number" min={0} max={720} defaultValue={noticeHours} className="input" aria-invalid={e.noticeHours ? true : undefined} />
          <p className="field-hint">Customers can’t pick a slot that starts sooner than this.</p>
          {e.noticeHours && <p className="field-error">{e.noticeHours}</p>}
        </div>
        <div>
          <label htmlFor="maxDays" className="field-label">Book up to (days ahead)</label>
          <input id="maxDays" name="maxDays" type="number" min={1} max={365} defaultValue={maxDays} className="input" aria-invalid={e.maxDays ? true : undefined} />
          {e.maxDays && <p className="field-error">{e.maxDays}</p>}
        </div>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary btn-sm disabled:opacity-60">{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}

export function BlackoutForm({ min }: { min: string }) {
  const [state, action, pending] = useActionState<AdminBookingState, FormData>(addBlackoutAction, null);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="bo-date" className="field-label">Date</label>
          <input id="bo-date" name="date" type="date" min={min} className="input" aria-invalid={state?.fieldErrors?.date ? true : undefined} />
        </div>
        <div>
          <label htmlFor="bo-reason" className="field-label">Reason (staff only)</label>
          <input id="bo-reason" name="reason" maxLength={100} placeholder="e.g. Diwali" className="input" />
        </div>
        <button type="submit" disabled={pending} className="btn btn-outline btn-sm h-11 disabled:opacity-60">{pending ? "Saving…" : "Close this day"}</button>
      </div>
    </form>
  );
}
