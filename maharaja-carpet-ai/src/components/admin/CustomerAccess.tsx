"use client";

import { useActionState } from "react";
import { customerAccessAction, type CustomerState } from "@/actions/admin-customers";
import { FormMessage, keepValuesSubmit } from "@/components/forms/Field";

export function CustomerAccess({ id, active }: { id: number; active: boolean }) {
  const [state, action, pending] = useActionState<CustomerState, FormData>(customerAccessAction, null);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        const intent = ((ev.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value;
        if (intent === "disable" && !window.confirm("Disable this account? The customer is signed out and can't sign in until you enable it again.")) return ev.preventDefault();
        keepValuesSubmit(action)(ev);
      }}
      className="space-y-3"
    >
      <input type="hidden" name="id" value={id} />
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-2">
        {active && <button type="submit" name="intent" value="signout" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">Sign out everywhere</button>}
        <button type="submit" name="intent" value={active ? "disable" : "enable"} disabled={pending} className={`btn btn-sm disabled:opacity-60 ${active ? "btn-danger" : "btn-primary"}`}>{active ? "Disable account" : "Enable account"}</button>
      </div>
    </form>
  );
}
