"use client";

import { useActionState, useEffect, useRef } from "react";
import { changePasswordAction, saveAddressAction, updateProfileAction, type FormState } from "@/actions/account";
import { AddressFields, Field, FormMessage, PasswordField, keepValuesSubmit, type AddressValues } from "@/components/forms/Field";

export function ProfileForm({ name, phone }: { name: string; phone: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateProfileAction, null);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field name="name" label="Full name" autoComplete="name" required defaultValue={name} error={e.name} />
      <Field name="phone" label="Mobile number" type="tel" autoComplete="tel" required defaultValue={phone} error={e.phone} />
      <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : "Save details"}</button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePasswordAction, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  const e = state?.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <PasswordField name="current" label="Current password" autoComplete="current-password" required error={e.current} />
      <PasswordField name="password" label="New password" autoComplete="new-password" required error={e.password} hint="At least 8 characters, with letters and a number" />
      <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : "Change password"}</button>
    </form>
  );
}

export function AddressForm({ address }: { address?: AddressValues & { id: number; label: string; isDefault: boolean } }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveAddressAction, null);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4" noValidate>
      {address && <input type="hidden" name="id" value={address.id} />}
      <FormMessage state={state} />
      <Field name="label" label="Name this address (optional)" placeholder="Home, Office…" maxLength={30} defaultValue={address?.label} />
      <AddressFields values={address} errors={state?.fieldErrors} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isDefault" defaultChecked={address?.isDefault} className="size-4 accent-forest" /> Use as my default address
      </label>
      <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : "Save address"}</button>
    </form>
  );
}
