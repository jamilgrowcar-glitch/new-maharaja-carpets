import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { integrationStatus } from "@/lib/ai/settings";
import { Empty, PageHead, Pill, Tabs, toneOf, when } from "@/components/ai/Bits";

export const metadata: Metadata = { title: "Chats" };

type Props = { searchParams: Promise<{ mode?: string; q?: string }> };
const MODE_LABEL: Record<string, string> = { ai: "Assistant", human: "Staff", closed: "Closed" };

export default async function InboxPage({ searchParams }: Props) {
  await requireStaff("inbox.view");
  const sp = await searchParams;
  const mode = sp.mode && (sp.mode in MODE_LABEL || sp.mode === "all") ? sp.mode : "open";
  const q = (sp.q ?? "").trim().slice(0, 100);
  const where: Prisma.ConversationWhereInput = {
    ...(mode === "open" ? { mode: { not: "closed" } } : mode !== "all" ? { mode } : {}),
    ...(q ? { OR: [{ customerName: { contains: q, mode: "insensitive" as const } }, { externalId: { contains: q.replace(/\D/g, "") || q } }] } : {}),
  };
  const [rows, waiting] = await Promise.all([
    db.conversation.findMany({ where, orderBy: { lastMessageAt: "desc" }, take: 100, include: { messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true, direction: true, status: true } } } }),
    db.conversation.count({ where: { mode: "human" } }),
  ]);
  const wa = integrationStatus();

  return (
    <div>
      <PageHead title="Chats" intro="WhatsApp conversations (and test chats). The assistant answers only while a chat is set to Assistant; a person can take over at any time." />
      {!wa.whatsapp && <p className="mt-4 rounded-md border border-gold/40 bg-gold/10 p-3 text-sm">WhatsApp is not connected yet, so only test chats appear here. Connecting needs a WhatsApp Business account from Meta.</p>}
      <Tabs label="Filter" current={mode} href={(k) => `/admin/ai/inbox?${new URLSearchParams({ mode: k, ...(q ? { q } : {}) })}`} tabs={[["open", "Open"], ["human", "With staff", waiting], ["ai", "With assistant"], ["closed", "Closed"], ["all", "All"]]} />
      <form action="/admin/ai/inbox" className="mt-4 flex flex-wrap items-end gap-3">
        <input type="hidden" name="mode" value={mode} />
        <div><label htmlFor="ib-q" className="field-label">Search</label><input id="ib-q" name="q" defaultValue={q} placeholder="Name or number" className="input w-64" /></div>
        <button type="submit" className="btn btn-outline btn-sm h-11">Search</button>
      </form>
      <ul className="mt-6 divide-y divide-ivory-deep rounded-card border border-ivory-deep bg-white">
        {rows.length === 0 && <li><Empty>No chats.</Empty></li>}
        {rows.map((c) => {
          const last = c.messages[0];
          return (
            <li key={c.id}>
              <Link href={`/admin/ai/inbox/${c.id}`} className="flex flex-wrap items-start justify-between gap-3 p-4 hover:bg-ivory">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{c.customerName || `+${c.externalId}`} {c.unread > 0 && <span className="ml-1 rounded-pill bg-forest px-2 text-xs text-white">{c.unread} new</span>}</p>
                  <p className="truncate text-sm text-stone">{last ? `${last.direction === "in" ? "" : "You: "}${last.body}` : "No messages"}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-stone">
                  <Pill tone={toneOf(c.mode)}>{MODE_LABEL[c.mode] ?? c.mode}</Pill>
                  <span>{c.channel === "test" ? "Test chat" : "WhatsApp"} · {when(c.lastMessageAt)}</span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
