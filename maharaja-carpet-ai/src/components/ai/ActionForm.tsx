"use client";

import { useActionState } from "react";
import { FormMessage, keepValuesSubmit } from "@/components/forms/Field";
import type { AiState } from "@/actions/ai";

/** A form for one of the AI actions: shows the answer above the fields and keeps what was typed. */
export function ActionForm({ action, children, className = "space-y-3", confirm, resetOnOk = false }: { action: (p: AiState, fd: FormData) => Promise<AiState>; children: React.ReactNode; className?: string; confirm?: Record<string, string>; resetOnOk?: boolean }) {
  const [state, run, pending] = useActionState<AiState, FormData>(action, null);
  return (
    <form
      action={run}
      onSubmit={(ev) => {
        const intent = ((ev.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value ?? "";
        if (confirm?.[intent] && !window.confirm(confirm[intent])) return ev.preventDefault();
        if (resetOnOk) return;
        keepValuesSubmit(run)(ev);
      }}
      className={className}
      aria-busy={pending}
    >
      <FormMessage state={state} />
      <fieldset disabled={pending} className="contents">{children}</fieldset>
    </form>
  );
}
