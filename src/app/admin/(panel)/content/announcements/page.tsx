import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { ContentTabs } from "@/components/admin/ContentTabs";
import { AnnouncementForm } from "@/components/admin/ContentForms";

export const metadata: Metadata = { title: "Announcements" };

export default async function AnnouncementsAdmin() {
  await requireStaff("content.edit");
  const items = await db.announcement.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
  return (
    <div>
      <h1 className="text-4xl">Website content</h1>
      <ContentTabs current="announcements" />
      <p className="mt-6 text-stone">Short messages in the bar at the very top of the website. Announce only offers you will honour.</p>
      <section className="panel mt-4 p-6" aria-labelledby="list-title">
        <h2 id="list-title" className="text-2xl">Announcements ({items.length})</h2>
        {items.length === 0 && <p className="mt-2 text-sm text-stone">None yet.</p>}
        <div className="mt-3 divide-y divide-ivory-deep">
          {items.map((a) => (
            <details key={a.id} className="py-3">
              <summary className="cursor-pointer text-sm"><span className="font-semibold">{a.message}</span>{!a.isActive && <span className="text-xs text-stone"> · hidden</span>}</summary>
              <div className="mt-4 max-w-2xl"><AnnouncementForm item={{ ...a, linkUrl: a.linkUrl ?? "" }} /></div>
            </details>
          ))}
        </div>
      </section>
      <section className="panel mt-6 p-6" aria-labelledby="new-title">
        <h2 id="new-title" className="text-2xl">Add an announcement</h2>
        <div className="mt-4 max-w-2xl"><AnnouncementForm /></div>
      </section>
    </div>
  );
}