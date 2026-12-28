import { GoogleGenAI } from "@google/genai";
import {
  instruction,
  schema,
  statuses,
  version,
  type Activity,
} from "./semantic.ts";
import type { Topic } from "../journal/plan.ts";
export type Candidate = { id: string; name: string; roadmap: Topic[] | null };
export type Outcome =
  "ok" | "invalid" | "timeout" | "unavailable" | "throttled";
export const model = "gemini-3.5-flash-lite";
export const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export function catalogue(skills: Candidate[]) {
  return skills.map((s, i) => ({
    id: "s" + i,
    name: s.name,
    topics: (s.roadmap ?? []).map((t, j) => ({
      id: "t" + j,
      name: t.unit + " · " + t.title,
    })),
  }));
}
export function validate(text: string, raw: unknown, skills: Candidate[]) {
  if (
    !raw ||
    typeof raw !== "object" ||
    !("activities" in raw) ||
    !Array.isArray(raw.activities) ||
    raw.activities.length > 128 ||
    Object.keys(raw).length !== 1
  )
    throw Error("Invalid envelope");
  const cat = catalogue(skills);
  const rejected: string[] = [];
  const observations: Activity[] = [];
  for (const a of raw.activities) {
    if (
      !a ||
      typeof a !== "object" ||
      Object.keys(a).length !== 7 ||
      !schema.properties.activities.items.required.every((k) =>
        Object.hasOwn(a, k),
      ) ||
      !statuses.includes(a.status) ||
      typeof a.evidence !== "string"
    ) {
      rejected.push("shape");
      continue;
    }
    if (!a.evidence.trim() || !text.includes(a.evidence)) {
      rejected.push("quote");
      continue;
    }
    if (
      [a.progress, a.blocker, a.intention].some(
        (x) =>
          x !== null &&
          (typeof x !== "string" || !x.trim() || !a.evidence.includes(x)),
      )
    ) {
      rejected.push("claim");
      continue;
    }
    const i = cat.findIndex((s) => s.id === a.skillId);
    const j = cat[i]?.topics.findIndex((t) => t.id === a.topicId) ?? -1;
    if ((a.skillId !== null && i < 0) || (a.topicId !== null && j < 0)) {
      rejected.push("destination");
      continue;
    }
    observations.push({
      ...a,
      skillId: skills[i]?.id ?? null,
      topicId: skills[i]?.roadmap?.[j]?.id ?? null,
    });
  }
  return { observations, rejected };
}
export async function classify(key: string, text: string, skills: Candidate[]) {
  const start = Date.now();
  let input_tokens: number | null = null,
    output_tokens: number | null = null;
  const done = (outcome: Outcome, result?: ReturnType<typeof validate>) => {
    const usage = {
      outcome,
      input_tokens,
      output_tokens,
      latency_ms: Date.now() - start,
    };
    console.info("Journal", {
      model,
      version,
      ...usage,
      rejected: result?.rejected,
    });
    return { usage, result };
  };
  try {
    const ai = new GoogleGenAI({
      apiKey: key,
      httpOptions: { timeout: 60000, retryOptions: { attempts: 1 } },
    });
    const result = await ai.interactions.create({
      model,
      store: false,
      system_instruction: instruction,
      input: JSON.stringify({ reflection: text, catalogue: catalogue(skills) }),
      response_format: { type: "text", mime_type: "application/json", schema },
    });
    input_tokens = result.usage?.total_input_tokens ?? null;
    output_tokens = result.usage?.total_output_tokens ?? null;
    try {
      const parsed = validate(
        text,
        JSON.parse(result.output_text ?? ""),
        skills,
      );
      return done(
        parsed.rejected.length && !parsed.observations.length
          ? "invalid"
          : "ok",
        parsed,
      );
    } catch {
      return done("invalid");
    }
  } catch (e) {
    const error = e as { status?: number; name?: string };
    return done(
      error.status === 429
        ? "throttled"
        : /timeout|abort/i.test(error.name ?? "")
          ? "timeout"
          : "unavailable",
    );
  }
}
