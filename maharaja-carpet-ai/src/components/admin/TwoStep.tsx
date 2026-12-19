"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/forms/Field";
import { confirmMfaAction, disableMfaAction, newRecoveryCodesAction, type MfaState } from "@/actions/mfa";

function CodeForm({ id, action, button, tone = "btn-primary", label = "Code from the app" }: { id: string; action: (p: MfaState, fd: FormData) => Promise<MfaState>; button: string; tone?: string; label?: string }) {
  const [state, run, pending] = useActionState<MfaState, FormData>(action, null);
  return (
    <div className="space-y-3">
      <FormMessage state={state} />
      {state?.codes && (
        <div className="rounded-md border border-gold/50 bg-gold/10 p-4">
          <p className="text-sm font-semibold">Recovery codes: write these down or print them now. They are shown only once.</p>
          <p className="mt-1 text-sm text-stone">Each one signs you in once if you lose your phone.</p>
          <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-base">{state.codes.map((c) => <li key={c}>{c}</li>)}</ul>
          {/* A plain link: the page is drawn afresh only once the person has the codes. */}
          <a href="/admin/account" className="btn btn-primary btn-sm mt-4">I&apos;ve saved them</a>
        </div>
      )}
      {!state?.codes && (
        <form action={run} className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor={id} className="field-label">{label}</label>
            <input id={id} name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={20} className="input w-40 tracking-widest" />
          </div>
          <button type="submit" disabled={pending} className={`btn ${tone} btn-sm h-11 disabled:opacity-60`}>{button}</button>
        </form>
      )}
    </div>
  );
}

export const ConfirmTwoStep = () => <CodeForm id="mfa-confirm" action={confirmMfaAction} button="Turn on" />;
export const NewRecoveryCodes = () => <CodeForm id="mfa-new-codes" action={newRecoveryCodesAction} button="Make new recovery codes" tone="btn-outline" />;
export const DisableTwoStep = () => <CodeForm id="mfa-off" action={disableMfaAction} button="Turn off" tone="btn-outline" label="Code from the app (or a recovery code)" />;
