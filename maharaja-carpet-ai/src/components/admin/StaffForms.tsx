"use client";

import { useActionState } from "react";
import {
  changeOwnPasswordAction, createStaffAction, deleteRoleAction, resetStaffPasswordAction, saveRoleAction, setStaffActiveAction, signOutStaffAction,
  updateOwnProfileAction, updateStaffAction, type StaffFormState,
} from "@/actions/admin-staff";
import { Field, FormMessage, PasswordField, keepValuesSubmit } from "@/components/forms/Field";

type RoleOption = { id: number; name: string; description: string; allowed: boolean };
const useForm = (fn: (p: StaffFormState, fd: FormData) => Promise<StaffFormState>) => useActionState<StaffFormState, FormData>(fn, null);
const Uid = ({ id }: { id: number }) => <input type="hidden" name="userId" value={id} />;
const MIN = 12;

function RolePicker({ roles, selected, error }: { roles: RoleOption[]; selected: number[]; error?: string }) {
  return (
    <fieldset className="min-w-0">
      <legend className="field-label">Roles</legend>
      <ul className="grid gap-2 sm:grid-cols-2">
        {roles.map((r) => (
          <li key={r.id}>
            <label className={`flex h-full gap-3 rounded-md border p-3 text-sm ${r.allowed ? "cursor-pointer border-ivory-deep hover:border-forest" : "border-ivory-deep opacity-60"}`}>
              <input type="checkbox" name="roleIds" value={r.id} defaultChecked={selected.includes(r.id)} disabled={!r.allowed} className="mt-0.5 size-4 shrink-0 accent-forest" />
              <span>
                <span className="font-semibold">{r.name}</span>
                <span className="block text-xs text-stone">{r.description}{!r.allowed && " (you can't give this role)"}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {error && <p className="field-error">{error}</p>}
    </fieldset>
  );
}

export function StaffCreateForm({ roles }: { roles: RoleOption[] }) {
  const [state, action, pending] = useForm(createStaffAction);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="name" label="Full name" required autoComplete="off" error={e.name} />
        <Field name="email" label="Work email" type="email" required autoComplete="off" error={e.email} hint="They sign in with this" />
        <Field name="phone" label="Mobile number" type="tel" error={e.phone} />
        <PasswordField name="password" label="Temporary password" required autoComplete="new-password" error={e.password} hint={`At least ${MIN} characters, letters and numbers. They must change it when they first sign in.`} />
      </div>
      <RolePicker roles={roles} selected={[]} error={e.roleIds} />
      <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Creating…" : "Create staff account"}</button>
    </form>
  );
}

export function StaffEditForm({ user, roles, selected }: { user: { id: number; name: string; phone: string }; roles: RoleOption[]; selected: number[] }) {
  const [state, action, pending] = useForm(updateStaffAction);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-5" noValidate>
      <Uid id={user.id} />
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="name" label="Full name" required defaultValue={user.name} error={e.name} />
        <Field name="phone" label="Mobile number" type="tel" defaultValue={user.phone} error={e.phone} />
      </div>
      <RolePicker roles={roles} selected={selected} error={e.roleIds} />
      <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}

export function StaffActiveForm({ userId, active }: { userId: number; active: boolean }) {
  const [state, action, pending] = useForm(setStaffActiveAction);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (active && !window.confirm("Disable this account? They are signed out at once and can't sign in until it is enabled again.")) return ev.preventDefault();
        keepValuesSubmit(action)(ev);
      }}
      className="space-y-3"
    >
      <Uid id={userId} />
      <input type="hidden" name="active" value={active ? "0" : "1"} />
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={`btn btn-sm disabled:opacity-60 ${active ? "btn-danger" : "btn-primary"}`}>{active ? "Disable account" : "Enable account"}</button>
    </form>
  );
}

export function StaffPasswordForm({ userId }: { userId: number }) {
  const [state, action, pending] = useForm(resetStaffPasswordAction);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3" noValidate>
      <Uid id={userId} />
      <FormMessage state={state} />
      <PasswordField name="password" id="sp-password" label="New temporary password" autoComplete="new-password" error={state?.fieldErrors?.password} hint={`At least ${MIN} characters, letters and numbers`} />
      <button type="submit" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">{pending ? "Saving…" : "Set temporary password"}</button>
    </form>
  );
}

export function StaffSignOutForm({ userId }: { userId: number }) {
  const [state, action, pending] = useForm(signOutStaffAction);
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-3">
      <Uid id={userId} />
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">Sign out everywhere</button>
    </form>
  );
}

export function RoleForm({
  role,
  groups,
  labels,
}: {
  role: { id: number | null; name: string; description: string; permissions: string[] };
  groups: { label: string; keys: string[] }[];
  labels: Record<string, string>;
}) {
  const [state, action, pending] = useForm(saveRoleAction);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-5" noValidate>
      {role.id && <input type="hidden" name="roleId" value={role.id} />}
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="name" label="Role name" required defaultValue={role.name} error={e.name} />
        <Field name="description" label="Description" defaultValue={role.description} />
      </div>
      <fieldset className="min-w-0">
        <legend className="field-label">What people with this role can do</legend>
        <div className="grid gap-4 md:grid-cols-2">
          {groups.map((g) => (
            <div key={g.label} className="rounded-md border border-ivory-deep p-4">
              <p className="text-sm font-semibold text-forest-deep">{g.label}</p>
              <ul className="mt-2 space-y-2">
                {g.keys.map((k) => (
                  <li key={k}>
                    <label className="flex gap-2 text-sm">
                      <input type="checkbox" name="permissions" value={k} defaultChecked={role.permissions.includes(k)} className="mt-0.5 size-4 shrink-0 accent-forest" />
                      <span>{labels[k]} <code className="text-xs text-stone">{k}</code></span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {e.permissions && <p className="field-error">Tick at least one permission</p>}
      </fieldset>
      <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : role.id ? "Save role" : "Create role"}</button>
    </form>
  );
}

export function RoleDeleteForm({ roleId }: { roleId: number }) {
  const [state, action, pending] = useForm(deleteRoleAction);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm("Delete this role?")) return ev.preventDefault();
        keepValuesSubmit(action)(ev);
      }}
      className="space-y-3"
    >
      <input type="hidden" name="roleId" value={roleId} />
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className="btn btn-danger btn-sm disabled:opacity-60">Delete role</button>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useForm(changeOwnPasswordAction);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="max-w-md space-y-4" noValidate>
      <FormMessage state={state} />
      <PasswordField name="current" label="Current password" required autoComplete="current-password" error={e.current} />
      <PasswordField name="password" label="New password" required autoComplete="new-password" error={e.password} hint={`At least ${MIN} characters, letters and numbers`} />
      <PasswordField name="confirm" label="New password again" required autoComplete="new-password" error={e.confirm} />
      <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : "Change password"}</button>
    </form>
  );
}

export function OwnProfileForm({ name, phone }: { name: string; phone: string }) {
  const [state, action, pending] = useForm(updateOwnProfileAction);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="max-w-md space-y-4" noValidate>
      <FormMessage state={state} />
      <Field name="name" id="me-name" label="Your name" required defaultValue={name} error={e.name} />
      <Field name="phone" id="me-phone" label="Mobile number" type="tel" defaultValue={phone} error={e.phone} />
      <button type="submit" disabled={pending} className="btn btn-outline disabled:opacity-60">{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}
