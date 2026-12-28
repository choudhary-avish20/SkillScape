import { decode, request, split } from "./classify.ts";
import { place, type Clause } from "./placement.ts";
import type { Topic } from "../journal/plan.ts";

export type Candidate = { id: string; name: string; roadmap: Topic[] | null };
export type Note = {
  requestId: string;
  text: string;
  skillId?: string;
  topicId?: string;
};
export type Allocation = {
  skillId: string;
  topicId: string | null;
  room: number | null;
  evidence: string;
  progress: string;
  blocker: string;
  intention: string;
};
export type Outcome =
  "ok" | "invalid" | "timeout" | "unavailable" | "throttled";
export const model = "sarvam-105b";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export function validNote(value: unknown): value is Note {
  return (
    record(value) &&
    Object.keys(value).every((k) =>
      ["requestId", "text", "skillId", "topicId"].includes(k),
    ) &&
    typeof value.text === "string" &&
    !!value.text.trim() &&
    value.text.length <= 12000 &&
    typeof value.requestId === "string" &&
    uuid.test(value.requestId) &&
    [value.skillId, value.topicId].every(
      (v) => v === undefined || (typeof v === "string" && uuid.test(v)),
    ) &&
    (!value.topicId || !!value.skillId)
  );
}

export async function extract(
  note: Note,
  skills: Candidate[],
  key: string,
  send: typeof fetch = fetch,
) {
  const start = Date.now();
  let input_tokens: number | null = null,
    output_tokens: number | null = null;
  const clauses = split(note.text).length;
  let finishReason = "unknown";
  const finish = (
    outcome: Outcome,
    issue = "",
    result: { allocations: Allocation[]; review: Clause[] } = {
      allocations: [],
      review: [],
    },
  ) => {
    const usage = {
      outcome,
      latency_ms: Date.now() - start,
      input_tokens,
      output_tokens,
    };
    const rules: Record<string, number> = {};
    for (const row of result.review)
      rules[row.reason] = (rules[row.reason] ?? 0) + 1;
    console.info("Journal classification", {
      version: "0.5.1",
      clauses,
      finishReason,
      issue,
      rules,
      ...usage,
    });
    return { ...result, usage, issue };
  };
  if (!clauses || clauses > 96) return finish("invalid", "clause_limit");
  const signal = AbortSignal.timeout(20000);
  try {
    const res = await send("https://api.sarvam.ai/v2/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": key,
      },
      body: JSON.stringify(request([note.text])),
      cache: "no-store",
      redirect: "error",
      signal,
    });
    if (!res.ok)
      return finish(res.status === 429 ? "throttled" : "unavailable");
    const data = await res.json();
    const tokens = (v: unknown) =>
      typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : null;
    input_tokens = tokens(data?.usage?.prompt_tokens);
    output_tokens = tokens(data?.usage?.completion_tokens);
    const choice = data?.choices?.[0];
    if (["stop", "length", "content_filter"].includes(choice?.finish_reason))
      finishReason = choice.finish_reason;
    if (finishReason === "length") return finish("invalid", "truncated");
    let decoded;
    try {
      if (typeof choice?.message?.content !== "string") throw Error();
      decoded = decode([note.text], choice.message.content)[0];
    } catch {
      return finish("invalid", "invalid_envelope");
    }
    return finish("ok", "", place(note, skills, decoded.activities));
  } catch (e) {
    if (signal.aborted || (e instanceof Error && e.name === "TimeoutError"))
      return finish("timeout");
    return finish(e instanceof TypeError ? "unavailable" : "invalid");
  }
}
