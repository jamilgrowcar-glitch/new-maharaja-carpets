"use client";

import { useActionState, useState } from "react";
import { customerAddPhotosAction, customerCancelBookingAction, customerRescheduleBookingAction, type BookingFormState } from "@/actions/bookings";
import { FormMessage, keepValuesSubmit } from "@/components/forms/Field";
import { PhotoPicker } from "@/components/booking/BookingForm";
import { SlotPicker } from "@/components/booking/SlotPicker";
import type { DayAvailability } from "@/lib/bookings";

type Ids = { number: string; token: string };

const Hidden = ({ number, token }: Ids) => (
  <>
    <input type="hidden" name="number" value={number} />
    <input type="hidden" name="t" value={token} />
  </>
);

export function CustomerBookingActions({ ids, days, photoRoom, wasConfirmed }: { ids: Ids; days: DayAvailability[]; photoRoom: number; wasConfirmed: boolean }) {
  const [open, setOpen] = useState<"" | "move" | "cancel" | "photos">("");
  const toggle = (k: typeof open) => setOpen((o) => (o === k ? "" : k));
  return (
    <section className="panel p-6" aria-labelledby="change-title">
      <h2 id="change-title" className="font-sans text-base font-semibold text-forest-deep">Need to change something?</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={`btn btn-sm ${open === "move" ? "btn-primary" : "btn-outline"}`} aria-expanded={open === "move"} onClick={() => toggle("move")}>Change date or time</button>
        {photoRoom > 0 && <button type="button" className={`btn btn-sm ${open === "photos" ? "btn-primary" : "btn-outline"}`} aria-expanded={open === "photos"} onClick={() => toggle("photos")}>Add photos</button>}
        <button type="button" className={`btn btn-sm ${open === "cancel" ? "btn-danger" : "btn-outline"}`} aria-expanded={open === "cancel"} onClick={() => toggle("cancel")}>Cancel booking</button>
      </div>
      <div className="mt-4">
        {open === "move" && <MoveForm ids={ids} days={days} wasConfirmed={wasConfirmed} />}
        {open === "photos" && <PhotosForm ids={ids} room={photoRoom} />}
        {open === "cancel" && <CancelForm ids={ids} />}
      </div>
    </section>
  );
}

function MoveForm({ ids, days, wasConfirmed }: { ids: Ids; days: DayAvailability[]; wasConfirmed: boolean }) {
  const [state, action, pending] = useActionState<BookingFormState, FormData>(customerRescheduleBookingAction, null);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4">
      <Hidden {...ids} />
      <FormMessage state={state} />
      {!state?.ok && (
        <>
          <SlotPicker days={days} error={state?.fieldErrors?.slot} idPrefix="mv" />
          {wasConfirmed && <p className="text-sm text-stone">Your booking is confirmed now. A new time needs confirming again; we will call you.</p>}
          <button type="submit" disabled={pending || days.length === 0} className="btn btn-primary btn-sm disabled:opacity-60">{pending ? "Saving…" : "Move my booking"}</button>
        </>
      )}
    </form>
  );
}

function PhotosForm({ ids, room }: { ids: Ids; room: number }) {
  const [state, action, pending] = useActionState<BookingFormState, FormData>(customerAddPhotosAction, null);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4">
      <Hidden {...ids} />
      <FormMessage state={state} />
      {!state?.ok && (
        <>
          <PhotoPicker max={room} numbered={false} />
          <button type="submit" disabled={pending} className="btn btn-primary btn-sm disabled:opacity-60">{pending ? "Uploading…" : "Add these photos"}</button>
        </>
      )}
    </form>
  );
}

function CancelForm({ ids }: { ids: Ids }) {
  const [state, action, pending] = useActionState<BookingFormState, FormData>(customerCancelBookingAction, null);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm("Cancel this booking?")) return e.preventDefault();
        keepValuesSubmit(action)(e);
      }}
      className="space-y-3"
    >
      <Hidden {...ids} />
      <FormMessage state={state} />
      {!state?.ok && (
        <>
          <div>
            <label htmlFor="cx-reason" className="field-label">Reason <span className="font-normal text-stone">(optional)</span></label>
            <input id="cx-reason" name="reason" maxLength={300} className="input" />
          </div>
          <button type="submit" disabled={pending} className="btn btn-danger btn-sm disabled:opacity-60">{pending ? "Cancelling…" : "Cancel booking"}</button>
        </>
      )}
    </form>
  );
}
