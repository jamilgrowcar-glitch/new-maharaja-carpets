"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  adjustStockAction, cancelOrderAdminAction, markRefundedAction, saveAdminNoteAction, updateOrderStatusAction, type AdminFormState,
} from "@/actions/admin-orders";
import { FormMessage, keepValuesSubmit } from "@/components/forms/Field";
import { ORDER_STATUS_LABEL } from "@/lib/order-labels";

export function StatusForm({ orderId, next, tracking }: { orderId: number; next: string[]; tracking: string }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(updateOrderStatusAction, null);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <input type="hidden" name="orderId" value={orderId} />
      <FormMessage state={state} />
      <div>
        <label htmlFor="status" className="field-label">Move to</label>
        <select id="status" name="status" className="input" defaultValue={next[0]}>
          {next.map((s) => <option key={s} value={s}>{ORDER_STATUS_LABEL[s]}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="trackingInfo" className="field-label">Courier and tracking number</label>
        <input id="trackingInfo" name="trackingInfo" className="input" defaultValue={tracking} maxLength={300} placeholder="e.g. Delhivery 1234567890, or 'Own vehicle'" />
        <p className="field-hint">Shown to the customer.</p>
      </div>
      <div>
        <label htmlFor="snote" className="field-label">Note for the customer (optional)</label>
        <input id="snote" name="note" className="input" maxLength={500} />
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary btn-sm disabled:opacity-60">{pending ? "Saving…" : "Update status"}</button>
    </form>
  );
}

export function CancelForm({ orderId, paid }: { orderId: number; paid: boolean }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(cancelOrderAdminAction, null);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(paid ? "Cancel this PAID order? Stock goes back; you must refund the customer in Razorpay." : "Cancel this order? Its stock goes back.")) {
          e.preventDefault();
          return;
        }
        keepValuesSubmit(action)(e);
      }}
      className="space-y-3"
    >
      <input type="hidden" name="orderId" value={orderId} />
      <FormMessage state={state} />
      <div>
        <label htmlFor="reason" className="field-label">Reason (shown to the customer)</label>
        <input id="reason" name="reason" className="input" maxLength={300} aria-invalid={state?.fieldErrors?.reason ? true : undefined} />
      </div>
      <button type="submit" disabled={pending} className="btn btn-danger btn-sm disabled:opacity-60">{pending ? "Cancelling…" : "Cancel order"}</button>
    </form>
  );
}

export function RefundForm({ orderId }: { orderId: number }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(markRefundedAction, null);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <input type="hidden" name="orderId" value={orderId} />
      <FormMessage state={state} />
      <p className="text-sm text-stone">After issuing the refund in the Razorpay dashboard, record its reference here.</p>
      <div>
        <label htmlFor="reference" className="field-label">Refund reference</label>
        <input id="reference" name="reference" className="input" maxLength={100} placeholder="rfnd_…" />
      </div>
      <button type="submit" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">Record refund</button>
    </form>
  );
}

export function NoteForm({ orderId, note }: { orderId: number; note: string }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(saveAdminNoteAction, null);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <input type="hidden" name="orderId" value={orderId} />
      <FormMessage state={state} />
      <label htmlFor="adminNote" className="sr-only">Staff note</label>
      <textarea id="adminNote" name="adminNote" rows={4} defaultValue={note} maxLength={2000} className="input" />
      <button type="submit" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">Save note</button>
    </form>
  );
}

export function StockAdjustForm({ productId, variantId, label }: { productId: number; variantId: number | null; label: string }) {
  const [state, action, pending] = useActionState<AdminFormState, FormData>(adjustStockAction, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} onSubmit={keepValuesSubmit(action)} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="variantId" value={variantId ?? ""} />
      <select name="mode" aria-label={`How to change stock of ${label}`} className="input h-9 w-auto py-1 text-sm" defaultValue="add">
        <option value="add">Add</option>
        <option value="remove">Remove</option>
        <option value="set">Set to</option>
      </select>
      <input name="amount" type="number" min={0} required aria-label={`Units for ${label}`} className="input h-9 w-20 py-1 text-sm" />
      <input name="note" maxLength={200} placeholder="Reason" aria-label={`Reason for ${label}`} className="input h-9 w-36 py-1 text-sm" />
      <button type="submit" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">Apply</button>
      {state?.message && <span role={state.ok ? "status" : "alert"} className={`w-full text-xs ${state.ok ? "text-forest" : "text-red-800"}`}>{state.message}</span>}
    </form>
  );
}
