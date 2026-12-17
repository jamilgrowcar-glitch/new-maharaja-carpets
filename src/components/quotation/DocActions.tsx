"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { Copy, Download, Eye, FilePenLine, Mail, Printer } from "lucide-react";
import {
  approveAction, askApprovalAction, deleteDraftAction, duplicateAction, emailQuotationAction, finaliseAction, outcomeAction, reviseAction, templateFromAction, whatsappOpenedAction, type QState,
} from "@/actions/quotations";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Field, FormMessage, keepValuesSubmit } from "@/components/forms/Field";
import { TextArea } from "@/components/admin/FormKit";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { whatsappHref } from "@/lib/whatsapp";
import { PdfDialog, PdfFrame, fetchPdf, printBlob, saveBlob } from "./PdfTools";

type Act = (p: QState, fd: FormData) => Promise<QState>;

/** One button that does one thing to a quotation. */
export function ActionButton({ action, id, children, confirm, className = "btn btn-outline btn-sm", fields = {} }: { action: "finalise" | "ask" | "duplicate" | "revise" | "delete" | "sent"; id: number; children: React.ReactNode; confirm?: string; className?: string; fields?: Record<string, string> }) {
  const fn: Act = { finalise: finaliseAction, ask: askApprovalAction, duplicate: duplicateAction, revise: reviseAction, delete: deleteDraftAction, sent: outcomeAction }[action];
  const [state, act, pending] = useActionState(fn, null);
  return (
    <form action={act} className="contents">
      <input type="hidden" name="id" value={id} />
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {confirm ? <ConfirmButton message={confirm} className={className}>{children}</ConfirmButton> : <button type="submit" disabled={pending} className={className}>{pending ? "Working…" : children}</button>}
      {state?.message && !state.ok && <p role="alert" className="basis-full rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900">{state.message}</p>}
    </form>
  );
}

/** Preview, download, print and WhatsApp, plus the quotation itself on the page. */
export function PdfPanel({ id, number, filename, draft, phone, text, children }: { id: number; number: string; filename: string; draft: boolean; phone: string; text: string; children?: React.ReactNode }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  const url = `/admin/quotation/${id}/pdf`;
  const load = useCallback(async () => {
    setError("");
    const r = await fetchPdf(url);
    if ("blob" in r) setBlob(r.blob);
    else setError(r.message);
  }, [url]);
  // Loaded at once, so printing and sharing start directly when the button is pressed.
  useEffect(() => void load(), [load]);

  const whatsapp = async () => {
    if (!blob) return;
    setNote("");
    const file = new File([blob], filename, { type: "application/pdf" });
    const phoneWithApp = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (phoneWithApp && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text });
        setNote("The share menu was opened with the PDF. Press “Mark as sent” once you have sent it.");
        void whatsappOpenedAction(id);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setNote("Sharing did not start. Download the PDF and attach it in WhatsApp.");
      }
      return;
    }
    // On a computer WhatsApp can't receive a file from a web page: open the chat and save the PDF to attach.
    window.open(phone.replace(/\D/g, "").length >= 10 ? whatsappHref(phone.split(/[/,]/)[0], text) : `https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    saveBlob(blob, filename);
    setNote("WhatsApp opened with the message, and the PDF was saved to your Downloads. Attach it in the chat with the paper clip, then press “Mark as sent”.");
    void whatsappOpenedAction(id);
  };

  const b = "btn btn-outline btn-sm";
  return (
    <section className="panel overflow-hidden" aria-label={`Quotation ${number}`}>
      <div className="flex flex-wrap gap-2 border-b border-ivory-deep p-3">
        <button type="button" className={b} disabled={!blob} onClick={() => setOpen(true)}><Eye className="size-4" aria-hidden="true" /> Preview</button>
        <button type="button" className={b} disabled={!blob} onClick={() => blob && saveBlob(blob, filename)}><Download className="size-4" aria-hidden="true" /> Download PDF</button>
        <button type="button" className={b} disabled={!blob} onClick={() => blob && printBlob(blob)}><Printer className="size-4" aria-hidden="true" /> Print (A4)</button>
        {!draft && <button type="button" className={b} disabled={!blob} onClick={whatsapp}><WhatsAppIcon className="size-4" /> WhatsApp</button>}
        {!draft && <a href="#email" className={b}><Mail className="size-4" aria-hidden="true" /> Email</a>}
        {children}
      </div>
      {note && <p role="status" className="border-b border-ivory-deep bg-ivory px-4 py-3 text-sm">{note}</p>}
      {error && <p role="alert" className="p-4 text-sm text-red-900">{error} <button type="button" className="font-semibold underline" onClick={load}>Try again</button></p>}
      {blob ? <PdfFrame blob={blob} title={`Quotation ${number}`} className="h-[34rem] lg:h-[52rem]" /> : !error && <p className="p-10 text-center text-sm text-stone">Making the PDF…</p>}
      {open && blob && <PdfDialog blob={blob} title={`Quotation ${number}`} filename={filename} onClose={() => setOpen(false)} />}
    </section>
  );
}

export function EmailForm({ id, to, subject, message, ready }: { id: number; to: string; subject: string; message: string; ready: boolean }) {
  const [state, act, pending] = useActionState(emailQuotationAction, null);
  const form = useRef<HTMLFormElement>(null);
  const e = state?.fieldErrors ?? {};
  const openApp = () => {
    const fd = new FormData(form.current!);
    window.location.href = `mailto:${encodeURIComponent(String(fd.get("to")))}?subject=${encodeURIComponent(String(fd.get("subject")))}&body=${encodeURIComponent(String(fd.get("message")).replace(/\n/g, "\r\n"))}`;
  };
  return (
    <form ref={form} onSubmit={keepValuesSubmit(act)} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      {!ready && <p className="rounded-md border border-gold bg-gold-soft/25 p-3 text-sm">The website&rsquo;s own email is not set up yet. Until then: download the PDF, press “Open in my email app”, and attach the file there.</p>}
      <Field name="to" id="mail-to" label="To" type="email" required defaultValue={to} error={e.to} />
      <Field name="subject" id="mail-s" label="Subject" required maxLength={200} defaultValue={subject} error={e.subject} />
      <TextArea name="message" id="mail-m" label="Message" required rows={7} maxLength={5000} defaultValue={message} error={e.message} hint={ready ? "The PDF is attached automatically." : undefined} />
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        {ready && <button type="submit" disabled={pending} className="btn btn-primary btn-sm">{pending ? "Sending…" : "Send email with PDF"}</button>}
        <button type="button" onClick={openApp} className="btn btn-outline btn-sm">Open in my email app</button>
      </div>
    </form>
  );
}

/** What the customer answered. */
export function OutcomeForm({ id, status }: { id: number; status: string }) {
  const [state, act, pending] = useActionState(outcomeAction, null);
  const answered = status === "accepted" || status === "rejected";
  return (
    <form onSubmit={keepValuesSubmit(act)} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <TextArea name="note" id="out-note" label="Note" rows={2} maxLength={500} placeholder="Optional, e.g. purchase order number or reason" />
      <div className="flex flex-wrap gap-2">
        {status !== "accepted" && <button name="to" value="accepted" disabled={pending} className="btn btn-primary btn-sm">Accepted</button>}
        {status !== "rejected" && <button name="to" value="rejected" disabled={pending} className="btn btn-outline btn-sm">Rejected</button>}
        {status !== "sent" && <button name="to" value="sent" disabled={pending} className="btn btn-outline btn-sm">{answered ? "No answer yet" : "Mark as sent"}</button>}
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function ApprovalForm({ id }: { id: number }) {
  const [state, act, pending] = useActionState(approveAction, null);
  return (
    <form onSubmit={keepValuesSubmit(act)} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <TextArea name="note" id="appr-note" label="Note for the person who prepared it" rows={2} maxLength={500} />
      <div className="flex flex-wrap gap-2">
        <button name="decision" value="approve" disabled={pending} className="btn btn-primary btn-sm">Approve</button>
        <button name="decision" value="return" disabled={pending} className="btn btn-outline btn-sm">Send back</button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function TemplateFrom({ id }: { id: number }) {
  const [state, act, pending] = useActionState(templateFromAction, null);
  return (
    <form action={act} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <Field name="name" id="tpl-name" label="Template name" required maxLength={120} error={state?.fieldErrors?.name} />
      <button type="submit" disabled={pending} className="btn btn-outline btn-sm">{pending ? "Saving…" : "Save as template"}</button>
      <FormMessage state={state} />
    </form>
  );
}

export const CopyIcon = () => <Copy className="size-4" aria-hidden="true" />;
export const ReviseIcon = () => <FilePenLine className="size-4" aria-hidden="true" />;
