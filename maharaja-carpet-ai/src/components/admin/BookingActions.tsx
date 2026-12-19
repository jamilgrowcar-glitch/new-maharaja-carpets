"use client";

import { useActionState } from "react";
import {
  bookingAssignAction, bookingCancelAction, bookingNoteAction, bookingRescheduleAction, bookingStaffPhotosAction, bookingStatusAction,
  type AdminBookingState,
} from "@/actions/admin-bookings";
import { FormMessage, keepValuesSubmit } from "@/components/forms/Field";
import { PhotoPicker } from "@/components/booking/BookingForm";
import { BOOKING_ACTION_LABEL } from "@/lib/booking-labels";

const Id = ({ id }: { id: number }) => <input type="hidden" name="bookingId" value={id} />;

export function BookingStatusButtons({ bookingId, next }: { bookingId: number; next: string[] }) {
  const [state, action, pending] = useActionState<AdminBookingState, FormData>(bookingStatusAction, null);
  if (next.length === 0) return null;
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <Id id={bookingId} />
      <FormMessage state={state} />
      <div>
        <label htmlFor="bs-note" className="field-label">Note for the customer (optional)</label>
        <input id="bs-note" name="note" className="input" maxLength={500} placeholder="e.g. Ravi will arrive around 10 am" />
      </div>
      <div className="flex flex-wrap gap-2">
        {next.map((s) => (
          <button key={s} type="submit" name="status" value={s} disabled={pending} className="btn btn-primary btn-sm disabled:opacity-60">
            {BOOKING_ACTION_LABEL[s] ?? s}
          </button>
        ))}
      </div>
    </form>
  );
}

export function BookingAssignForm({ bookingId, current, staff }: { bookingId: number; current: number | null; staff: { id: number; name: string; roles: string }[] }) {
  const [state, action, pending] = useActionState<AdminBookingState, FormData>(bookingAssignAction, null);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <Id id={bookingId} />
      <FormMessage state={state} />
      <div>
        <label htmlFor="assignedToId" className="field-label">Team member</label>
        <select id="assignedToId" name="assignedToId" defaultValue={current ?? ""} className="input">
          <option value="">Not assigned</option>
          {staff.map((s) => <option key={s.id} value={s.id}>{s.name}{s.roles ? ` (${s.roles})` : ""}</option>)}
        </select>
        <p className="field-hint">Technicians see only the jobs assigned to them.</p>
      </div>
      <button type="submit" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}

export function BookingRescheduleForm({ bookingId, slots, defaultDate }: { bookingId: number; slots: { id: number; label: string; isActive: boolean }[]; defaultDate: string }) {
  const [state, action, pending] = useActionState<AdminBookingState, FormData>(bookingRescheduleAction, null);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <Id id={bookingId} />
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="rs-date" className="field-label">Date</label>
          <input id="rs-date" name="date" type="date" defaultValue={defaultDate} className="input" aria-invalid={e.date ? true : undefined} />
        </div>
        <div>
          <label htmlFor="rs-slot" className="field-label">Slot</label>
          <select id="rs-slot" name="slotId" defaultValue="" className="input" aria-invalid={e.slotId ? true : undefined}>
            <option value="" disabled>Choose</option>
            {slots.map((s) => <option key={s.id} value={s.id}>{s.label}{s.isActive ? "" : " (switched off)"}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="rs-note" className="field-label">Note for the customer (optional)</label>
        <input id="rs-note" name="note" className="input" maxLength={300} />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="force" className="mt-0.5 size-4 accent-forest" />
        <span>Book even if the slot is full, closed or too soon <span className="text-stone">(only after agreeing it with the customer and the team)</span></span>
      </label>
      <button type="submit" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">{pending ? "Moving…" : "Move booking"}</button>
    </form>
  );
}

export function BookingCancelForm({ bookingId }: { bookingId: number }) {
  const [state, action, pending] = useActionState<AdminBookingState, FormData>(bookingCancelAction, null);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm("Cancel this booking? The customer sees the reason, and the slot becomes free.")) return ev.preventDefault();
        keepValuesSubmit(action)(ev);
      }}
      className="space-y-3"
    >
      <Id id={bookingId} />
      <FormMessage state={state} />
      <div>
        <label htmlFor="bc-reason" className="field-label">Reason (shown to the customer)</label>
        <input id="bc-reason" name="reason" className="input" maxLength={300} aria-invalid={state?.fieldErrors?.reason ? true : undefined} />
      </div>
      <button type="submit" disabled={pending} className="btn btn-danger btn-sm disabled:opacity-60">{pending ? "Cancelling…" : "Cancel booking"}</button>
    </form>
  );
}

export function BookingNoteForm({ bookingId, note }: { bookingId: number; note: string }) {
  const [state, action, pending] = useActionState<AdminBookingState, FormData>(bookingNoteAction, null);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <Id id={bookingId} />
      <FormMessage state={state} />
      <label htmlFor="adminNote" className="sr-only">Team note</label>
      <textarea id="adminNote" name="adminNote" defaultValue={note} rows={4} maxLength={2000} className="input" placeholder="Only staff see this. Quote amount, materials, access details…" />
      <button type="submit" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">{pending ? "Saving…" : "Save note"}</button>
    </form>
  );
}

export function BookingStaffPhotosForm({ bookingId }: { bookingId: number }) {
  const [state, action, pending] = useActionState<AdminBookingState, FormData>(bookingStaffPhotosAction, null);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <Id id={bookingId} />
      <FormMessage state={state} />
      {!state?.ok && (
        <>
          <PhotoPicker numbered={false} />
          <button type="submit" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">{pending ? "Uploading…" : "Upload photos"}</button>
        </>
      )}
    </form>
  );
}
