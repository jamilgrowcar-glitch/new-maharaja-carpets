import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { STAFF_AGENTS } from "@/lib/ai/agents";
import { allowed, toolByName } from "@/lib/ai/tools";
import { aiAvailable } from "@/lib/ai/engine";
import { AssistantChat } from "@/components/ai/AssistantChat";
import { PageHead } from "@/components/ai/Bits";

export const metadata: Metadata = { title: "AI assistants" };

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ agent?: string }> }) {
  const staff = await requireStaff("ai.assistant");
  const sp = await searchParams;
  const ready = await aiAvailable();
  // Only assistants that can use at least one of their tools with this person's role.
  const agents = STAFF_AGENTS.filter((a) => a.tools.some((t) => allowed(toolByName.get(t)!, staff))).map((a) => ({ name: a.name, label: a.label, starter: a.starter }));

  return (
    <div className="space-y-6">
      <PageHead title="AI assistants" intro="Each assistant reads your shop data through fixed, checked tools. It cannot change prices, send campaigns, confirm bookings or finalise quotations; it only prepares them for the owner's approval." />
      {!ready.ok && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900">The assistants can't answer: {ready.reason} <Link href="/admin/ai/automation" className="font-semibold underline">Automation settings</Link></p>}
      {agents.length ? <AssistantChat agents={agents} initial={sp.agent ?? ""} /> : <p className="text-stone">Your role has no assistant it can use.</p>}
    </div>
  );
}
