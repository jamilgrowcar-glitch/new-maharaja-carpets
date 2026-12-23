import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { PERMISSION_GROUPS, PERMISSIONS } from "@/lib/permissions";
import { RoleDeleteForm, RoleForm } from "@/components/admin/StaffForms";

export const metadata: Metadata = { title: "Role" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> };

/** Edit a role ("new" creates one). Super Admins only. */
export default async function RolePage({ params, searchParams }: Props) {
  const me = await requireStaff("users.manage");
  if (!me.permissions.has("*")) redirect("/admin/staff/roles");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const role = id === "new" ? null : await db.role.findUnique({ where: { id: Number(id) || 0 }, include: { users: { include: { user: { select: { id: true, name: true, isActive: true } } } } } });
  if (id !== "new" && !role) notFound();
  const locked = role?.permissions.includes("*");

  return (
    <div className="max-w-4xl">
      <Link href="/admin/staff/roles" className="inline-flex items-center gap-1 text-sm text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Roles</Link>
      <h1 className="mt-3 text-4xl">{role ? role.name : "New role"}</h1>
      {sp.created && <p role="status" className="mt-4 rounded-md border border-forest/30 bg-forest/5 p-4 text-sm text-forest-deep">Role created. Give it to staff from their page.</p>}
      {locked ? (
        <p className="mt-4 text-stone">The Super Admin role always has every permission, so it can&apos;t be edited or deleted.</p>
      ) : (
        <section className="panel mt-6 p-6">
          <RoleForm
            role={{ id: role?.id ?? null, name: role?.name ?? "", description: role?.description ?? "", permissions: role?.permissions.split(",") ?? [] }}
            groups={PERMISSION_GROUPS}
            labels={PERMISSIONS}
          />
        </section>
      )}
      {role && (
        <section className="panel mt-6 p-6">
          <h2 className="text-2xl">People with this role</h2>
          {role.users.length === 0 ? (
            <p className="mt-2 text-sm text-stone">Nobody.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {role.users.map(({ user }) => <li key={user.id}><Link href={`/admin/staff/${user.id}`} className="text-forest underline">{user.name}</Link>{!user.isActive && " (disabled)"}</li>)}
            </ul>
          )}
          {!locked && <div className="mt-5 border-t border-ivory-deep pt-5"><RoleDeleteForm roleId={role.id} /></div>}
        </section>
      )}
    </div>
  );
}
