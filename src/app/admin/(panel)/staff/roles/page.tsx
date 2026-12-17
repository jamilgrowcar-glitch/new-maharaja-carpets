import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { PERMISSION_GROUPS, PERMISSIONS, type Permission } from "@/lib/permissions";
import { stackLabels } from "@/lib/stack-table";

export const metadata: Metadata = { title: "Roles" };

type Props = { searchParams: Promise<{ deleted?: string }> };

export default async function RolesPage({ searchParams }: Props) {
  const me = await requireStaff("users.manage");
  const { deleted } = await searchParams;
  const roles = await db.role.findMany({ orderBy: { id: "asc" }, include: { _count: { select: { users: true } } } });
  const isSuper = me.permissions.has("*");
  const keys = PERMISSION_GROUPS.flatMap((g) => g.keys);

  return (
    <div>
      <Link href="/admin/staff" className="inline-flex items-center gap-1 text-sm text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Staff</Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Roles and permissions</h1>
          <p className="mt-1 text-stone">A role is a set of permissions. Each staff member has one or more roles.{!isSuper && " Only a Super Admin can change roles."}</p>
        </div>
        {isSuper && <Link href="/admin/staff/roles/new" className="btn btn-primary btn-sm"><Plus className="size-4" aria-hidden="true" /> New role</Link>}
      </div>
      {deleted && <p role="status" className="mt-4 rounded-md border border-forest/30 bg-forest/5 p-4 text-sm text-forest-deep">Role deleted.</p>}

      <div className="panel mt-6 stack-wrap overflow-x-auto">
        <table className="stack-table stack-last-wide w-full text-left text-sm" style={stackLabels("", "People", "Permissions")}>
          <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
            <tr>
              <th scope="col" className="px-4 py-3">Role</th>
              <th scope="col" className="px-4 py-3">People</th>
              <th scope="col" className="px-4 py-3">Permissions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {roles.map((r) => {
              const perms = r.permissions.split(",").filter(Boolean);
              return (
                <tr key={r.id} className="align-top">
                  <td className="px-4 py-3">
                    {isSuper ? <Link href={`/admin/staff/roles/${r.id}`} className="font-semibold text-forest underline-offset-4 hover:underline">{r.name}</Link> : <span className="font-semibold">{r.name}</span>}
                    <span className="block text-xs text-stone">{r.description}</span>
                  </td>
                  <td className="px-4 py-3">{r._count.users}</td>
                  <td className="px-4 py-3 text-xs text-stone">
                    {perms.includes("*") ? "Everything" : keys.filter((k) => perms.includes(k)).map((k) => PERMISSIONS[k as Permission]).join(" · ")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
