import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/lib/db";
import type { StaffUser } from "@/lib/auth";
import { AGENTS, type AgentName } from "@/lib/ai/agents";
import { runTool, toolDefinitions, type RunContext } from "@/lib/ai/tools";
import { automationSettings } from "@/lib/ai/settings";
import { LANG_LABEL, type Lang } from "@/lib/ai/grounding";

/**
 * The orchestrator: runs one agent on Claude with its tools until it has an answer, and records every run in
 * AgentRun (agent, model, tokens, tools used, outcome). A manual tool loop is used on purpose: each tool call is
 * checked against the person's permissions before it runs, and sensitive actions only ever become approval requests.
 *
 * Needs ANTHROPIC_API_KEY in the environment and the master switch in Admin > AI Business Centre > Automation.
 * Without either, runAgent returns status "disabled" with the reason; it never makes up an answer.
 */

export const MODEL = () => process.env.AI_MODEL?.trim() || "claude-opus-5-5";
const MAX_ROUNDS = 8;
/** Keeps the bill in check whatever happens: runs of all assistants together in 24 hours (AI_RUNS_PER_DAY changes it). */
export const runsPerDay = () => {
  const n = Number(process.env.AI_RUNS_PER_DAY);
  return Number.isInteger(n) && n > 0 ? n : 300;
};

type CreateParams = Anthropic.Beta.MessageCreateParamsNonStreaming;
export type ModelCaller = (params: CreateParams) => Promise<Anthropic.Beta.BetaMessage>;

let client: Anthropic | null = null;
const callClaude: ModelCaller = (params) => {
  client ??= new Anthropic({ maxRetries: 2, timeout: 90_000 });
  return client.beta.messages.create(params);
};
let caller: ModelCaller = callClaude;
/** Tests replace Claude with a script of answers. */
export function setModelCaller(c: ModelCaller | null) {
  caller = c ?? callClaude;
}

export type RunInput = {
  agent: AgentName;
  /** The conversation so far, oldest first. Must end with a user message. */
  messages: Anthropic.Beta.BetaMessageParam[];
  trigger: "whatsapp" | "admin" | "automation" | "test";
  staff: StaffUser | null;
  language?: Lang;
  conversationId?: number;
  leadId?: number;
  relatedType?: string;
  relatedId?: string;
};

export type RunResult = {
  status: "ok" | "error" | "disabled";
  text: string;
  error?: string;
  ctx: RunContext;
  runId: number;
};

export async function aiAvailable(): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!process.env.ANTHROPIC_API_KEY?.trim() && caller === callClaude) return { ok: false, reason: "The Claude API key (ANTHROPIC_API_KEY) is not set." };
  if (!(await automationSettings()).aiEnabled) return { ok: false, reason: "The AI assistant is switched off in AI Business Centre > Automation." };
  const today = await db.agentRun.count({ where: { status: { not: "disabled" }, createdAt: { gte: new Date(Date.now() - 86400_000) } } });
  if (today >= runsPerDay()) return { ok: false, reason: `The assistants reached the safety limit of ${runsPerDay()} runs in 24 hours. They start again by themselves later.` };
  return { ok: true };
}

const textOf = (content: Anthropic.Beta.BetaContentBlock[]) => content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
const firstUserText = (m: Anthropic.Beta.BetaMessageParam[]) => {
  const last = [...m].reverse().find((x) => x.role === "user");
  return typeof last?.content === "string" ? last.content : (last?.content ?? []).flatMap((b) => (b.type === "text" ? [b.text] : [])).join(" ");
};

export async function runAgent(input: RunInput): Promise<RunResult> {
  const agent = AGENTS[input.agent];
  const ctx: RunContext = { agent: agent.name, staff: input.staff, conversationId: input.conversationId, leadId: input.leadId, evidence: [], toolsUsed: [], approvals: [] };
  const started = Date.now();
  const log = (r: { status: string; text?: string; error?: string; model?: string; inTok?: number; outTok?: number }) =>
    db.agentRun.create({
      data: {
        agent: agent.name, trigger: input.trigger, status: r.status, model: r.model ?? "", inputTokens: r.inTok ?? 0, outputTokens: r.outTok ?? 0,
        toolsUsed: [...new Set(ctx.toolsUsed)].join(","), input: firstUserText(input.messages).slice(0, 2000), output: (r.text ?? "").slice(0, 2000), error: (r.error ?? "").slice(0, 1000),
        durationMs: Date.now() - started, userId: input.staff?.id ?? null, relatedType: input.relatedType ?? "", relatedId: input.relatedId ?? "",
      },
    });

  if (agent.audience === "staff" && !input.staff) throw new Error(`Agent ${agent.name} needs a staff member.`);
  const ready = await aiAvailable();
  if (!ready.ok) {
    const run = await log({ status: "disabled", error: ready.reason });
    return { status: "disabled", text: "", error: ready.reason, ctx, runId: run.id };
  }

  const tools = toolDefinitions(agent.tools, input.staff);
  const system: Anthropic.Beta.BetaTextBlockParam[] = [
    // Fixed text first and marked for caching; what changes per run comes after it.
    { type: "text", text: agent.rules, cache_control: { type: "ephemeral" } },
    { type: "text", text: `Today is ${new Date().toISOString().slice(0, 10)} (India).${input.language ? ` The customer writes in ${LANG_LABEL[input.language]}: answer in ${LANG_LABEL[input.language]}.` : ""}${input.staff ? ` You are helping ${input.staff.name}.` : ""}` },
  ];
  const messages = [...input.messages];
  let inTok = 0;
  let outTok = 0;
  let model = MODEL();

  try {
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const res = await caller({
        model: MODEL(),
        max_tokens: 16000,
        system,
        tools,
        messages,
        output_config: { effort: agent.effort },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      } as CreateParams);
      model = res.model;
      inTok += res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0);
      outTok += res.usage.output_tokens;

      if (res.stop_reason === "refusal") throw new Error("The model declined to answer this request.");
      if (res.stop_reason === "max_tokens") throw new Error("The answer was too long and was cut off.");
      if (res.stop_reason === "tool_use") {
        messages.push({ role: "assistant", content: res.content as Anthropic.Beta.BetaContentBlockParam[] });
        const calls = res.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
        const results = await Promise.all(
          calls.map(async (c) => {
            const r = await runTool(c.name, c.input, ctx);
            return { type: "tool_result" as const, tool_use_id: c.id, content: r.content, is_error: r.isError };
          }),
        );
        messages.push({ role: "user", content: results });
        continue;
      }
      if (res.stop_reason === "pause_turn") {
        messages.push({ role: "assistant", content: res.content as Anthropic.Beta.BetaContentBlockParam[] });
        continue;
      }
      const text = textOf(res.content);
      if (!text) throw new Error("The model gave an empty answer.");
      const run = await log({ status: "ok", text, model, inTok, outTok });
      return { status: "ok", text, ctx, runId: run.id };
    }
    throw new Error(`No answer after ${MAX_ROUNDS} rounds of tool use.`);
  } catch (e) {
    const error =
      e instanceof Anthropic.AuthenticationError ? "The Claude API key was refused."
      : e instanceof Anthropic.RateLimitError ? "Claude is busy (rate limit). Try again in a minute."
      : e instanceof Anthropic.APIError ? `Claude API error ${e.status ?? ""}: ${e.message}`
      : (e as Error).message;
    console.error(`AI agent ${agent.name} failed:`, error);
    const run = await log({ status: "error", error, model, inTok, outTok });
    return { status: "error", text: "", error, ctx, runId: run.id };
  }
}
