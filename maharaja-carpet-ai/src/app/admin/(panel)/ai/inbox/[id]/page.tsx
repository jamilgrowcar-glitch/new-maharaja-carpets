import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { insideWindow } from "@/lib/ai/grounding";
import { chatModeAction, staffReplyAction } from "@/actions/ai";
import { ActionForm } from "@/components/ai/ActionForm";
import { PageHead, Pill, toneOf, when } from "@/components/ai/Bits";

export const metadata: Metadata = { title: "Chat" };

const STATUS: Record<string, string> = { received: "", sent: "Sent", draft: "Draft", awaiting_approval: "Waiting for approval", failed: "Not sent", rejected: "Rejected" };
const MODE: Record<string, string> = { ai: "Assistant answers", human: "Staff answer", closed: "Closed" };

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff("inbox.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const conv = await db.conversation.findUnique({
    where: { id },
    include: { messages: { orderBy: { createdAt: "asc" }, take: 300, include: { sentBy: { select: { name: true } } } }, lead: { select: { id: true, name: true, status: true } } },
  });
  if (!conv) notFound();
  // Opening the chat counts as reading it.
  if (conv.unread > 0) await db.conversation.update({ where: { id }, data: { unread: 0 } });
  const mayReply = can(staff, "inbox.reply");
  const open = conv.channel !== "whatsapp" || insideWindow(conv.lastInboundAt);

  return (
    <div className="space-y-6">
      <p><Link href="/admin/ai/inbox" className="text-sm text-forest underline underline-offset-4">← All chats</Link></p>
      <PageHead title={conv.customerName || `+${conv.externalId}`} intro={`${conv.channel === "whatsapp" ? `WhatsApp +${conv.externalId}` : "Test chat"} · language ${{ en: "English", hi: "Hindi", bn: "Bengali" }[conv.language] ?? conv.language}`}>
        <Pill tone={toneOf(conv.mode)}>{MODE[conv.mode] ?? conv.mode}</Pill>
      </PageHead>
      {conv.handoverReason && conv.mode === "human" && <p role="status" className="rounded-md border border-gold/40 bg-gold/10 p-3 text-sm">Handed to staff: {conv.handoverReason}</p>}
      {conv.lead && <p className="text-sm">Lead: <Link href={`/admin/ai/leads/${conv.lead.id}`} className="text-forest underline underline-offset-4">{conv.lead.name}</Link></p>}

      <ol className="panel space-y-3 p-4" aria-label="Messages">
        {conv.messages.length === 0 && <li className="text-sm text-stone">No messages.</li>}
        {conv.messages.map((m) => (
          <li key={m.id} className={`max-w-[85%] rounded-lg px-4 py-3 text-sm ${m.direction === "in" ? "bg-ivory" : m.direction === "note" ? "mx-auto bg-gold/10 italic" : "ml-auto bg-forest/10"}`}>
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.body}</p>
            <p className="mt-1 text-xs text-stone">
              {m.direction === "in" ? "Customer" : m.aiGenerated ? "Assistant" : m.sentBy?.name ?? "Staff"} · {when(m.createdAt)}
              {STATUS[m.status] && <> · <span className={m.status === "failed" || m.status === "rejected" ? "font-semibold text-red-900" : ""}>{STATUS[m.status]}</span></>}
              {m.error && <> ({m.error})</>}
            </p>
          </li>
        ))}
      </ol>

      {mayReply && (
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="panel p-5 lg:col-span-2" aria-labelledby="reply">
            <h2 id="reply" className="text-xl">Reply as staff</h2>
            {!open && <p className="mt-1 text-sm text-red-900">The customer last wrote more than 24 hours ago. WhatsApp only accepts approved template messages now, so a typed reply will not be delivered.</p>}
            <ActionForm action={staffReplyAction} className="mt-3 space-y-3" resetOnOk>
              <input type="hidden" name="conversationId" value={conv.id} />
              <label htmlFor="rp-text" className="sr-only">Message</label>
              <textarea id="rp-text" name="text" rows={3} required maxLength={4000} className="input w-full" />
              <button type="submit" className="btn btn-primary btn-sm">Send</button>
            </ActionForm>
          </section>
          <section className="panel p-5" aria-labelledby="who">
            <h2 id="who" className="text-xl">Who answers</h2>
            <form action={chatModeAction} className="mt-3 flex flex-col gap-2">
              <input type="hidden" name="conversationId" value={conv.id} />
              {conv.mode !== "human" && <button type="submit" name="mode" value="human" className="btn btn-outline btn-sm">Take over (assistant stays quiet)</button>}
              {conv.mode !== "ai" && <button type="submit" name="mode" value="ai" className="btn btn-outline btn-sm">Give back to the assistant</button>}
              {conv.mode !== "closed" && <button type="submit" name="mode" value="closed" className="btn btn-outline btn-sm">Close chat</button>}
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
