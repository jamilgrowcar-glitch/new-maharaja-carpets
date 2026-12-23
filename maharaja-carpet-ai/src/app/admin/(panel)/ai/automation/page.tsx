import type { Metadata } from "next";
import { CheckCircle2, XCircle } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/mail";
import { automationSettings, integrationStatus } from "@/lib/ai/settings";
import { MODEL } from "@/lib/ai/engine";
import { AGENTS, type AgentName } from "@/lib/ai/agents";
import { runAutomationNowAction, saveAutomationAction, testChatAction } from "@/actions/ai";
import { ActionForm } from "@/components/ai/ActionForm";
import { PageHead, Pill, toneOf, when } from "@/components/ai/Bits";

export const metadata: Metadata = { title: "Automation settings" };

function Switch({ name, label, hint, on }: { name: string; label: string; hint: string; on: boolean }) {
  return (
    <label className="flex gap-3 rounded-md border border-ivory-deep p-3">
      <input type="checkbox" name={name} defaultChecked={on} className="mt-1 size-5 shrink-0 accent-forest" />
      <span><span className="font-semibold">{label}</span><span className="block text-sm text-stone">{hint}</span></span>
    </label>
  );
}

function Status({ ok, label, need }: { ok: boolean; label: string; need: string }) {
  return (
    <li className="flex gap-3 py-2.5 text-sm">
      {ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden="true" /> : <XCircle className="mt-0.5 size-5 shrink-0 text-stone" aria-hidden="true" />}
      <span><span className="font-semibold">{label}</span>: {ok ? "set up" : "not set up"}{!ok && <span className="block text-stone">Needs {need}</span>}</span>
    </li>
  );
}

export default async function AutomationPage() {
  await requireStaff("automation.manage");
  const [s, runs, jobs] = await Promise.all([
    automationSettings(),
    db.agentRun.findMany({ orderBy: { createdAt: "desc" }, take: 25, include: { user: { select: { name: true } } } }),
    // Answered chats are listed under "Recent assistant runs"; here only the ones that failed.
    db.automationJob.findMany({ where: { OR: [{ kind: { not: "answer_chat" } }, { status: "failed" }] }, orderBy: { createdAt: "desc" }, take: 15 }),
  ]);
  const i = integrationStatus();

  return (
    <div className="space-y-8">
      <PageHead title="Automation settings" intro="Switch the AI on and off, see which outside services are connected, and try the assistant before customers can reach it. Only the owner sees this page." />

      <section className="panel p-5" aria-labelledby="switches">
        <h2 id="switches" className="text-xl">Switches</h2>
        <ActionForm action={saveAutomationAction} className="mt-4 space-y-3">
          <Switch name="aiEnabled" on={s.aiEnabled} label="AI assistants on" hint="Off: no AI runs at all and nothing is billed by Anthropic. Leads, follow-ups and complaints still work." />
          <Switch name="whatsappAutoReply" on={s.whatsappAutoReply} label="Let the assistant answer WhatsApp by itself" hint="Off: every answer it writes waits in Approvals. On: it sends routine answers itself; answers with a price it could not check, bookings and quotations still wait for you." />
          <Switch name="multilingual" on={s.multilingual} label="Answer in Hindi and Bengali" hint="The assistant replies in the customer's language. Off: always English." />
          <Switch name="autoCreateLeads" on={s.autoCreateLeads} label="Add website enquiries as leads" hint="Quote requests and bookings from the website are added to Leads by themselves." />
          <Switch name="bookingReminders" on={s.bookingReminders} label="Booking reminders the day before" hint="By WhatsApp template if one is set and WhatsApp is connected; otherwise a reminder to staff." />
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label htmlFor="au-days" className="field-label">Plan a follow-up when a lead is quiet for (days)</label><input id="au-days" name="followUpAfterDays" type="number" min={1} max={30} defaultValue={s.followUpAfterDays} className="input w-32" /></div>
            <div><label htmlFor="au-tpl" className="field-label">WhatsApp reminder template name</label><input id="au-tpl" name="followUpTemplate" defaultValue={s.followUpTemplate} maxLength={100} placeholder="e.g. booking_reminder" className="input w-full" /><p className="field-hint">Must be approved by Meta first.</p></div>
          </div>
          <div><label htmlFor="au-kw" className="field-label">Extra words that hand a chat to staff</label><input id="au-kw" name="handoverKeywords" defaultValue={s.handoverKeywords} maxLength={1000} placeholder="manager, owner, urgent" className="input w-full" /><p className="field-hint">Comma-separated. Complaint, refund, legal and police words (also in Hindi and Bengali) always hand over.</p></div>
          <button type="submit" className="btn btn-primary btn-sm">Save</button>
        </ActionForm>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel p-5" aria-labelledby="conn">
          <h2 id="conn" className="text-xl">Connections</h2>
          <p className="text-sm text-stone">Keys are set in the hosting settings, never on this page. Only “set up” or “not set up” is shown.</p>
          <ul className="mt-2 divide-y divide-ivory-deep">
            <Status ok={i.claude} label="Claude (AI)" need="ANTHROPIC_API_KEY from the Claude Console" />
            <Status ok={i.whatsapp} label="WhatsApp sending" need="WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID from Meta" />
            <Status ok={i.whatsappWebhook} label="WhatsApp receiving" need="WHATSAPP_VERIFY_TOKEN and WHATSAPP_APP_SECRET" />
            <Status ok={i.email} label="Email" need="SMTP settings" />
            <Status ok={i.cron} label="Automation (every 15 minutes)" need="CRON_SECRET" />
            <Status ok={i.n8n} label="n8n events (optional)" need="N8N_WEBHOOK_URL" />
          </ul>
          <dl className="mt-3 space-y-2 text-sm">
            <div><dt className="text-stone">WhatsApp webhook address (give this to Meta)</dt><dd className="font-mono text-xs [overflow-wrap:anywhere]">{siteUrl("/api/webhooks/whatsapp")}</dd></div>
            <div><dt className="text-stone">AI model</dt><dd className="font-mono text-xs">{MODEL()}</dd></div>
          </dl>
        </section>
        <section className="panel p-5" aria-labelledby="try">
          <h2 id="try" className="text-xl">Try it as a customer</h2>
          <p className="text-sm text-stone">Write as a customer would. The answer appears in Chats under “Test chat”; nothing is sent to WhatsApp. Each try is billed by Anthropic.</p>
          <ActionForm action={testChatAction} className="mt-3 space-y-3" resetOnOk>
            <label htmlFor="tc-text" className="sr-only">Customer message</label>
            <textarea id="tc-text" name="text" rows={3} required maxLength={2000} placeholder="Do you have carpet tiles for an office of 1,500 sq ft in Kolkata?" className="input w-full" />
            <button type="submit" className="btn btn-outline btn-sm">Send test message</button>
          </ActionForm>
          <h3 className="mt-6 text-base font-semibold">Run the automations now</h3>
          <p className="text-sm text-stone">Plans follow-ups, sends due reminders, expires old approvals. Safe to run twice: nothing is done twice. Follow-up planning and booking reminders only run between 9 am and 9 pm.</p>
          <ActionForm action={runAutomationNowAction} className="mt-2"><button type="submit" className="btn btn-outline btn-sm">Run now</button></ActionForm>
        </section>
      </div>

      <section aria-labelledby="runs">
        <h2 id="runs" className="text-xl">Recent assistant runs</h2>
        <div className="mt-3 overflow-x-auto rounded-card border border-ivory-deep bg-white">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="bg-ivory text-xs uppercase tracking-wide text-stone"><tr><th className="p-3">When</th><th className="p-3">Assistant</th><th className="p-3">From</th><th className="p-3">Result</th><th className="p-3">Tools used</th><th className="p-3 text-right">Tokens</th></tr></thead>
            <tbody className="divide-y divide-ivory-deep">
              {runs.length === 0 && <tr><td colSpan={6} className="p-4 text-stone">No runs yet.</td></tr>}
              {runs.map((r) => (
                <tr key={r.id}>
                  <td className="p-3 whitespace-nowrap">{when(r.createdAt)}</td>
                  <td className="p-3">{AGENTS[r.agent as AgentName]?.label ?? r.agent}</td>
                  <td className="p-3">{r.user?.name ?? r.trigger}</td>
                  <td className="p-3"><Pill tone={toneOf(r.status)}>{r.status}</Pill>{r.error && <span className="mt-1 block text-xs text-red-900">{r.error.slice(0, 200)}</span>}</td>
                  <td className="p-3 text-xs [overflow-wrap:anywhere]">{r.toolsUsed.replace(/,/g, ", ") || "—"}</td>
                  <td className="p-3 text-right tabular-nums">{(r.inputTokens + r.outputTokens).toLocaleString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="jobs">
        <h2 id="jobs" className="text-xl">Recent automation jobs</h2>
        <ul className="mt-3 divide-y divide-ivory-deep rounded-card border border-ivory-deep bg-white text-sm">
          {jobs.length === 0 && <li className="p-4 text-stone">None yet.</li>}
          {jobs.map((j) => <li key={j.id} className="flex flex-wrap justify-between gap-3 p-3"><span>{j.kind.replace(/_/g, " ")}{j.result && <span className="text-stone"> · {j.result}</span>}{j.lastError && <span className="text-red-900"> · {j.lastError}</span>}</span><span className="flex items-center gap-2 text-stone"><Pill tone={toneOf(j.status)}>{j.status}</Pill>{when(j.createdAt)}</span></li>)}
        </ul>
      </section>
    </div>
  );
}
