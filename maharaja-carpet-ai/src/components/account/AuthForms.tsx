"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  customerLoginAction, registerAction, requestPasswordResetAction, resetPasswordAction, type FormState,
} from "@/actions/account";
import { Field, FormMessage, PasswordField, keepValuesSubmit } from "@/components/forms/Field";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(customerLoginAction, null);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <FormMessage state={state} />
      <Field name="email" label="Email" type="email" autoComplete="email" required />
      <PasswordField name="password" label="Password" autoComplete="current-password" required />
      <div className="flex justify-end text-sm">
        <Link href="/account/forgot-password" className="font-semibold text-forest hover:underline underline-offset-4">Forgot password?</Link>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary w-full disabled:opacity-60">{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

export function RegisterForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(registerAction, null);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <FormMessage state={state} />
      <Field name="name" label="Full name" autoComplete="name" required error={e.name} />
      <Field name="email" label="Email" type="email" autoComplete="email" required error={e.email} />
      <Field name="phone" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" required error={e.phone} hint="10-digit Indian mobile number, for order updates" />
      <PasswordField name="password" label="Password" autoComplete="new-password" required error={e.password} hint="At least 8 characters, with letters and a number" />
      <button type="submit" disabled={pending} className="btn btn-primary w-full disabled:opacity-60">{pending ? "Creating account…" : "Create account"}</button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestPasswordResetAction, null);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field name="email" label="Email" type="email" autoComplete="email" required error={state?.fieldErrors?.email} />
      <button type="submit" disabled={pending} className="btn btn-primary w-full disabled:opacity-60">{pending ? "Please wait…" : "Send reset link"}</button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetPasswordAction, null);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4" noValidate>
      <input type="hidden" name="token" value={token} />
      <FormMessage state={state} />
      <PasswordField name="password" label="New password" autoComplete="new-password" required error={state?.fieldErrors?.password} hint="At least 8 characters, with letters and a number" />
      <button type="submit" disabled={pending} className="btn btn-primary w-full disabled:opacity-60">{pending ? "Saving…" : "Save new password"}</button>
    </form>
  );
}
