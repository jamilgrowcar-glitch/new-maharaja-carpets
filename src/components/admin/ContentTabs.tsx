import Link from "next/link";
import { CONTENT_GROUPS } from "@/lib/content-defs";

/** Links between the website content screens. */
export function ContentTabs({ current }: { current: string }) {
  const tabs = [
    ...CONTENT_GROUPS.map((g) => ({ id: g.id, label: g.label })),
    { id: "faqs", label: "Questions" },
    { id: "announcements", label: "Announcements" },
    { id: "projects", label: "Projects" },
  ];
  return (
    <nav aria-label="Website content" className="mt-5 flex flex-wrap gap-2">
      {tabs.map((t) => (
        <Link key={t.id} href={`/admin/content/${t.id}`} aria-current={t.id === current ? "page" : undefined} className={`btn btn-sm ${t.id === current ? "btn-primary" : "btn-outline"}`}>{t.label}</Link>
      ))}
    </nav>
  );
}