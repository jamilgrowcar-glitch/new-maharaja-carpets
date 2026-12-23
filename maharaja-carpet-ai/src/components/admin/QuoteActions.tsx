"use client";

import { useActionState } from "react";
import {
  convertToOrderAction, createJobAction, deleteDraftAction, quoteAssignAction, quoteNoteAction, quoteStatusAction, recordApprovalAction,
  saveQuoteSettingsAction, sendQuotationAction, staffQuoteFilesAction, type AdminQuoteState,
} from "@/actions/admin-quotes";
import { FormMessage, keepValuesSubmit } from "@/components/forms/Field";
import { FilePicker } from "@/components/quotes/FilePicker";

const Rid = ({ id }: { id: number }) => <input type="hidden" name="requestId" value={id} />;
const Qid = ({ id }: { id: number }) => <input type="hidden" name="quotationId" value={id} />;
const useForm = (fn: (p: AdminQuoteState, fd: FormData) => Promise<AdminQuoteState>) => useActionState<AdminQuoteState, FormData>(fn, null);

export function QuoteStatusForm({ requestId, status }: { requestId: number; status: string }) {
  const [state, action, pending] = useForm(quoteStatusAction);
  const closed = ["closed", "declined"].includes(status);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        const to = (ev.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
        if (to === "closed" && !window.confirm("Close this request? The customer sees the reason and can no longer approve a quotation.")) return ev.preventDefault();
        keepValuesSubmit(action)(ev);
      }}
      className="space-y-3"
    >
      <Rid id={requestId} />
      <FormMessage state={state} />
      {closed ? (
        <button type="submit" name="to" value="reopen" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">Reopen request</button>
      ) : (
        <>
          {status === "new" && <button type="submit" name="to" value="reviewing" disabled={pending} className="btn btn-primary btn-sm disabled:opacity-60">Mark as being prepared</button>}
          <div>
            <label htmlFor="qs-reason" className="field-label">Reason for closing (shown to the customer)</label>
            <input id="qs-reason" name="reason" maxLength={300} className="input" placeholder="e.g. Outside our service area" aria-invalid={state?.fieldErrors?.reason ? true : undefined} />
          </div>
          <button type="submit" name="to" value="closed" disabled={pending} className="btn btn-danger btn-sm disabled:opacity-60">Close request</button>
        </>
      )}
    </form>
  );
}

export function QuoteAssignForm({ requestId, current, staff }: { requestId: number; current: number | null; staff: { id: number; name: string; roles: string }[] }) {
  const [state, action, pending] = useForm(quoteAssignAction);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <Rid id={requestId} />
      <FormMessage state={state} />
      <label htmlFor="qa-to" className="sr-only">Team member</label>
      <select id="qa-to" name="assignedToId" defaultValue={current ?? ""} className="input">
        <option value="">Not assigned</option>
        {staff.map((s) => <option key={s.id} value={s.id}>{s.name}{s.roles ? ` (${s.roles})` : ""}</option>)}
      </select>
      <button type="submit" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}

export function QuoteNoteForm({ requestId, note }: { requestId: number; note: string }) {
  const [state, action, pending] = useForm(quoteNoteAction);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <Rid id={requestId} />
      <FormMessage state={state} />
      <label htmlFor="qn-note" className="sr-only">Team note</label>
      <textarea id="qn-note" name="adminNote" defaultValue={note} rows={4} maxLength={4000} className="input" placeholder="Only staff see this. Supplier rates, margins, follow-up dates…" />
      <button type="submit" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">{pending ? "Saving…" : "Save note"}</button>
    </form>
  );
}

export function SendDraftButton({ quotationId, total }: { quotationId: number; total: string }) {
  const [state, action, pending] = useForm(sendQuotationAction);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm(`Send this quotation (${total}) to the customer?`)) return ev.preventDefault();
        keepValuesSubmit(action)(ev);
      }}
      className="space-y-2"
    >
      <Qid id={quotationId} />
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className="btn btn-gold btn-sm disabled:opacity-60">{pending ? "Sending…" : "Send to customer"}</button>
    </form>
  );
}

export function DeleteDraftButton({ quotationId }: { quotationId: number }) {
  return (
    <form action={deleteDraftAction} onSubmit={(ev) => { if (!window.confirm("Delete this draft?")) ev.preventDefault(); }}>
      <Qid id={quotationId} />
      <button type="submit" className="text-sm text-stone underline hover:text-red-800">Delete draft</button>
    </form>
  );
}

export function RecordApprovalForm({ quotationId }: { quotationId: number }) {
  const [state, action, pending] = useForm(recordApprovalAction);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm("Record that the customer approved this quotation?")) return ev.preventDefault();
        keepValuesSubmit(action)(ev);
      }}
      className="space-y-3"
    >
      <Qid id={quotationId} />
      <FormMessage state={state} />
      <div>
        <label htmlFor="ra-note" className="field-label">How did the customer approve?</label>
        <input id="ra-note" name="note" maxLength={200} className="input" placeholder="e.g. WhatsApp from Mr Rao, 14 Dec, 4:10 pm" aria-invalid={state?.fieldErrors?.note ? true : undefined} />
        <p className="field-hint">Keep the message or signed copy; this note is the record.</p>
      </div>
      <button type="submit" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">{pending ? "Saving…" : "Record approval"}</button>
    </form>
  );
}

export function ConvertToOrderForm({ requestId, total }: { requestId: number; total: string }) {
  const [state, action, pending] = useForm(convertToOrderAction);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm(`Create an order for ${total} from the approved quotation? The customer can then pay online.`)) return ev.preventDefault();
        keepValuesSubmit(action)(ev);
      }}
      className="space-y-3"
    >
      <Rid id={requestId} />
      <FormMessage state={state} />
      <p className="text-sm text-stone">Creates an order with the approved prices. It appears in Orders; the invoice is issued only after payment is confirmed.</p>
      <button type="submit" disabled={pending} className="btn btn-primary btn-sm disabled:opacity-60">{pending ? "Creating…" : "Create order"}</button>
    </form>
  );
}

export function CreateJobForm({
  requestId,
  slots,
  staff,
  defaultDate,
  defaultTitle,
}: {
  requestId: number;
  slots: { id: number; label: string; isActive: boolean }[];
  staff: { id: number; name: string; roles: string }[];
  defaultDate: string;
  defaultTitle: string;
}) {
  const [state, action, pending] = useForm(createJobAction);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <Rid id={requestId} />
      <FormMessage state={state} />
      <div>
        <label htmlFor="cj-title" className="field-label">Job title</label>
        <input id="cj-title" name="title" defaultValue={defaultTitle} maxLength={150} className="input" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="cj-date" className="field-label">Date</label>
          <input id="cj-date" name="date" type="date" defaultValue={defaultDate} className="input" aria-invalid={e.date ? true : undefined} />
        </div>
        <div>
          <label htmlFor="cj-slot" className="field-label">Slot</label>
          <select id="cj-slot" name="slotId" defaultValue="" className="input" aria-invalid={e.slotId ? true : undefined}>
            <option value="" disabled>Choose</option>
            {slots.map((s) => <option key={s.id} value={s.id}>{s.label}{s.isActive ? "" : " (switched off)"}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="cj-who" className="field-label">Assign to</label>
        <select id="cj-who" name="assigneeId" defaultValue="" className="input">
          <option value="">Not assigned yet</option>
          {staff.map((s) => <option key={s.id} value={s.id}>{s.name}{s.roles ? ` (${s.roles})` : ""}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="cj-note" className="field-label">Note for the customer (optional)</label>
        <input id="cj-note" name="note" maxLength={500} className="input" />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="force" className="mt-0.5 size-4 accent-forest" />
        <span>Book even if the slot is full or closed <span className="text-stone">(only after agreeing it with the team)</span></span>
      </label>
      <button type="submit" disabled={pending} className="btn btn-primary btn-sm disabled:opacity-60">{pending ? "Scheduling…" : "Schedule job"}</button>
    </form>
  );
}

export function StaffQuoteFilesForm({ requestId }: { requestId: number }) {
  const [state, action, pending] = useForm(staffQuoteFilesAction);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <Rid id={requestId} />
      <FormMessage state={state} />
      {!state?.ok && (
        <>
          <FilePicker />
          <button type="submit" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">{pending ? "Uploading…" : "Upload"}</button>
        </>
      )}
    </form>
  );
}

export function QuoteSettingsForm({ days, terms }: { days: number; terms: string }) {
  const [state, action, pending] = useForm(saveQuoteSettingsAction);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4">
      <FormMessage state={state} />
      <div className="max-w-xs">
        <label htmlFor="qs-days" className="field-label">Quotations are valid for (days)</label>
        <input id="qs-days" name="quoteValidityDays" type="number" min={1} max={180} defaultValue={days} className="input" aria-invalid={e.quoteValidityDays ? true : undefined} />
        {e.quoteValidityDays && <p className="field-error">{e.quoteValidityDays}</p>}
      </div>
      <div>
        <label htmlFor="qs-terms" className="field-label">Standard terms and conditions</label>
        <textarea id="qs-terms" name="quoteTerms" rows={12} maxLength={6000} defaultValue={terms} className="input" />
        <p className="field-hint">Filled into every new quotation, where it can still be changed. Write your real payment, delivery, cancellation and warranty terms; the website does not add any of its own.</p>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}
