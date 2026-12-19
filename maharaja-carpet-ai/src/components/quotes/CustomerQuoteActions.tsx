"use client";

import { useActionState, useState } from "react";
import { Check, MessageSquare, X } from "lucide-react";
import { customerAddQuoteFilesAction, respondToQuotationAction, withdrawQuoteAction, type QuoteFormState } from "@/actions/quotes";
import { FormMessage, keepValuesSubmit } from "@/components/forms/Field";
import { FilePicker } from "@/components/quotes/FilePicker";

type Ids = { number: string; token: string };
const Hidden = ({ number, token }: Ids) => (
  <>
    <input type="hidden" name="number" value={number} />
    <input type="hidden" name="t" value={token} />
  </>
);

/** Approve, ask for changes, or decline the quotation on screen. */
export function RespondToQuotation({ ids, quotationId, totalLabel, defaultName }: { ids: Ids; quotationId: number; totalLabel: string; defaultName: string }) {
  const [state, action, pending] = useActionState<QuoteFormState, FormData>(respondToQuotationAction, null);
  const [mode, setMode] = useState<"approve" | "changes" | "decline">("approve");
  const e = state?.fieldErrors ?? {};
  if (state?.ok) return <FormMessage state={state} />;
  const tab = (m: typeof mode, label: string, Icon: typeof Check) => (
    <button type="button" onClick={() => setMode(m)} aria-pressed={mode === m} className={`btn btn-sm ${mode === m ? (m === "decline" ? "btn-danger" : "btn-primary") : "btn-outline"}`}>
      <Icon className="size-4" aria-hidden="true" /> {label}
    </button>
  );
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4">
      <Hidden {...ids} />
      <input type="hidden" name="quotationId" value={quotationId} />
      <input type="hidden" name="action" value={mode} />
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        {tab("approve", "Approve", Check)}
        {tab("changes", "Ask for changes", MessageSquare)}
        {tab("decline", "Decline", X)}
      </div>
      {mode === "approve" && (
        <div className="space-y-3 rounded-md bg-forest/5 p-4">
          <div>
            <label htmlFor="acceptedName" className="field-label">Your full name<span aria-hidden="true"> *</span></label>
            <input id="acceptedName" name="acceptedName" defaultValue={defaultName} maxLength={80} autoComplete="name" className="input" aria-invalid={e.acceptedName ? true : undefined} />
            {e.acceptedName && <p className="field-error">{e.acceptedName}</p>}
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="confirm" className="mt-0.5 size-4 shrink-0 accent-forest" aria-invalid={e.confirm ? true : undefined} />
            <span>I approve this quotation for <strong>{totalLabel}</strong> including GST, with its terms, and would like the work to go ahead.</span>
          </label>
          {e.confirm && <p className="field-error">{e.confirm}</p>}
          <div>
            <label htmlFor="ap-msg" className="field-label">Message <span className="font-normal text-stone">(optional)</span></label>
            <input id="ap-msg" name="message" maxLength={500} className="input" placeholder="Preferred start date, access details…" />
          </div>
          <button type="submit" disabled={pending} className="btn btn-gold disabled:opacity-60">{pending ? "Sending…" : "Approve quotation"}</button>
          <p className="text-xs text-stone">No payment is taken now. We will contact you to schedule the work{" "}and about payment.</p>
        </div>
      )}
      {mode === "changes" && (
        <div className="space-y-3">
          <div>
            <label htmlFor="ch-msg" className="field-label">What would you like changed?<span aria-hidden="true"> *</span></label>
            <textarea id="ch-msg" name="message" rows={4} maxLength={1500} className="input" aria-invalid={e.message ? true : undefined} placeholder="Different material, quantities, budget, dates…" />
          </div>
          <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Sending…" : "Send"}</button>
        </div>
      )}
      {mode === "decline" && (
        <div className="space-y-3">
          <div>
            <label htmlFor="dc-msg" className="field-label">Reason <span className="font-normal text-stone">(optional, helps us improve)</span></label>
            <textarea id="dc-msg" name="message" rows={3} maxLength={1500} className="input" />
          </div>
          <button type="submit" disabled={pending} className="btn btn-danger disabled:opacity-60">{pending ? "Sending…" : "Decline quotation"}</button>
        </div>
      )}
    </form>
  );
}

export function AddQuoteFiles({ ids, room }: { ids: Ids; room: number }) {
  const [state, action, pending] = useActionState<QuoteFormState, FormData>(customerAddQuoteFilesAction, null);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <Hidden {...ids} />
      <FormMessage state={state} />
      {!state?.ok && (
        <>
          <FilePicker max={room} />
          <button type="submit" disabled={pending} className="btn btn-primary btn-sm disabled:opacity-60">{pending ? "Uploading…" : "Add these files"}</button>
        </>
      )}
    </form>
  );
}

export function WithdrawQuote({ ids }: { ids: Ids }) {
  const [state, action, pending] = useActionState<QuoteFormState, FormData>(withdrawQuoteAction, null);
  const [open, setOpen] = useState(false);
  if (state?.ok) return <FormMessage state={state} />;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="text-sm text-stone underline hover:text-red-800">Withdraw this request</button>;
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm("Withdraw this quotation request?")) return ev.preventDefault();
        keepValuesSubmit(action)(ev);
      }}
      className="space-y-3"
    >
      <Hidden {...ids} />
      <FormMessage state={state} />
      <div>
        <label htmlFor="wd-reason" className="field-label">Reason <span className="font-normal text-stone">(optional)</span></label>
        <input id="wd-reason" name="reason" maxLength={300} className="input" />
      </div>
      <button type="submit" disabled={pending} className="btn btn-danger btn-sm disabled:opacity-60">{pending ? "Withdrawing…" : "Withdraw request"}</button>
    </form>
  );
}
