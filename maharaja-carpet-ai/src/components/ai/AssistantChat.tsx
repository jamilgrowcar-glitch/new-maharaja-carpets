"use client";

import { useActionState, useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { askAssistantAction, type AssistantState } from "@/actions/ai";
import { FormMessage } from "@/components/forms/Field";

type AgentOption = { name: string; label: string; starter?: string };

/** Chat with one of the staff assistants. The conversation lives in this page only and is not stored. */
export function AssistantChat({ agents, initial }: { agents: AgentOption[]; initial: string }) {
  const [agent, setAgent] = useState(agents.find((a) => a.name === initial)?.name ?? agents[0]?.name);
  const [state, run, pending] = useActionState<AssistantState, FormData>(askAssistantAction, { history: [] });
  const [question, setQuestion] = useState("");
  const history = state?.history ?? [];
  const current = agents.find((a) => a.name === agent);
  return (
    <div className="panel flex min-h-[28rem] flex-col">
      <div className="flex flex-wrap items-end gap-3 border-b border-ivory-deep p-4">
        <div>
          <label htmlFor="agent" className="field-label">Assistant</label>
          <select id="agent" className="input" value={agent} onChange={(e) => setAgent(e.target.value)} disabled={history.length > 0}>
            {agents.map((a) => <option key={a.name} value={a.name}>{a.label}</option>)}
          </select>
        </div>
        {history.length > 0 && <a href={`?agent=${agent}`} className="btn btn-outline btn-sm">New conversation</a>}
      </div>
      <ol className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {history.length === 0 && <li className="text-sm text-stone"><Sparkles className="mr-1 inline size-4 text-gold" aria-hidden="true" />Ask in plain words. It looks things up in your shop data; anything important goes to your approval queue.</li>}
        {history.map((m, i) => (
          <li key={i} className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-4 py-3 text-sm ${m.role === "user" ? "ml-auto bg-forest text-white" : "bg-ivory text-forest-deep"}`}>
            <span className="sr-only">{m.role === "user" ? "You: " : "Assistant: "}</span>{m.content}
          </li>
        ))}
        {pending && <li className="text-sm text-stone">Thinking and looking things up…</li>}
      </ol>
      {state?.note && <p role="status" className="mx-4 mb-2 rounded-md border border-gold/40 bg-gold/10 p-3 text-sm">{state.note} <a href="/admin/ai/approvals" className="font-semibold underline">Open approvals</a></p>}
      <form action={(fd) => { run(fd); setQuestion(""); }} className="space-y-2 border-t border-ivory-deep p-4">
        <div className="px-0"><FormMessage state={state?.ok ? null : state} /></div>
        <input type="hidden" name="agent" value={agent} />
        <input type="hidden" name="history" value={JSON.stringify(history)} />
        <label htmlFor="question" className="sr-only">Your question</label>
        <div className="flex gap-2">
          <textarea id="question" name="question" rows={2} className="input flex-1" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={current?.starter ?? "Ask a question"} required maxLength={4000} />
          <button type="submit" disabled={pending} className="btn btn-primary self-end disabled:opacity-60"><Send className="size-4" aria-hidden="true" /> Ask</button>
        </div>
        {history.length === 0 && current?.starter && <button type="button" className="text-sm text-forest underline underline-offset-4" onClick={() => setQuestion(current.starter!)}>Try: “{current.starter}”</button>}
      </form>
    </div>
  );
}
