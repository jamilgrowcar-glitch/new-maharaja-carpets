import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { markNotificationsReadAction } from "@/actions/ai";
import { Empty, PageHead, when } from "@/components/ai/Bits";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const staff = await requireStaff();
  const rows = await db.notification.findMany({ where: { userId: staff.id }, orderBy: { createdAt: "desc" }, take: 100 });
  const unread = rows.filter((n) => !n.readAt).length;

  return (
    <div>
      <PageHead title="Notifications" intro="New leads, approvals waiting, chats handed to staff, complaints and due follow-ups.">
        {unread > 0 && <form action={markNotificationsReadAction}><button type="submit" className="btn btn-outline btn-sm">Mark all as read</button></form>}
      </PageHead>
      <ul className="mt-6 divide-y divide-ivory-deep rounded-card border border-ivory-deep bg-white">
        {rows.length === 0 && <li><Empty>No notifications.</Empty></li>}
        {rows.map((n) => (
          <li key={n.id} className={`flex flex-wrap items-start justify-between gap-3 p-4 text-sm ${n.readAt ? "" : "bg-gold/5"}`}>
            <div className="min-w-0">
              <p className={n.readAt ? "" : "font-semibold"}>{!n.readAt && <span className="sr-only">New: </span>}{n.href ? <Link href={n.href} className="underline-offset-4 hover:underline">{n.title}</Link> : n.title}</p>
              {n.body && <p className="text-stone">{n.body}</p>}
              <p className="text-xs text-stone">{when(n.createdAt)}</p>
            </div>
            {!n.readAt && <form action={markNotificationsReadAction}><input type="hidden" name="id" value={n.id} /><button type="submit" className="text-sm text-forest underline underline-offset-4">Mark read</button></form>}
          </li>
        ))}
      </ul>
    </div>
  );
}
