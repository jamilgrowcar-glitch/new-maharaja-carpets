"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "@/actions/admin-auth";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, null);
  // AI copy: second step of two-step sign-in.
  if (state?.pass) {
    return (
      <form action={action} className="mt-6 space-y-4" noValidate>
        <input type="hidden" name="pass" value={state.pass} />
        <div>
          <label htmlFor="code" className="field-label">Code from your authenticator app</label>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={20} className="input tracking-widest" aria-invalid={!!state.error} aria-describedby="code-hint" />
          <p id="code-hint" className="field-hint">Six digits. Lost your phone? Type one of your recovery codes instead.</p>
        </div>
        {state.error && <p className="field-error" role="alert">{state.error}</p>}
        <button type="submit" disabled={pending} className="btn btn-primary w-full disabled:opacity-60">
          {pending ? "Checking…" : "Sign in"}
        </button>
        <a href="/admin/login" className="block text-center text-sm text-forest underline underline-offset-4">Start again</a>
      </form>
    );
  }
  return (
    <form action={action} className="mt-6 space-y-4" noValidate>
      <div>
        <label htmlFor="email" className="field-label">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required className="input" aria-invalid={!!state?.error} />
      </div>
      <div>
        <label htmlFor="password" className="field-label">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input" aria-invalid={!!state?.error} />
      </div>
      {state?.error && <p className="field-error" role="alert">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn btn-primary w-full disabled:opacity-60">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
