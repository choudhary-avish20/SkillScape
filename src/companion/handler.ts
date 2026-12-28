import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  extract,
  validNote,
  type Candidate,
  type Outcome,
} from "./interpret.ts";
import { split } from "./classify.ts";
export type Config = { url?: string; publishableKey?: string; apiKey?: string };
export const respond = (status: number, data: unknown) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export const fail = (status: number, error: string) =>
  respond(status, { error, manualSave: true });

export async function authenticated(
  req: Request,
  config: Config,
  send: typeof fetch,
  action: (ctx: Context) => Promise<Response>,
) {
  const auth = req.headers.get("authorization");
  if (!auth || !/^Bearer [^\s]+$/.test(auth))
    return fail(401, "sign_in_required");
  const { url, publishableKey, apiKey } = config;
  if (!apiKey || !url || !publishableKey) return fail(503, "not_configured");
  const db = createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { headers: { Authorization: auth }, fetch: send },
  });
  try {
    const {
      data: { user },
      error,
    } = await db.auth.getUser(auth.slice(7));
    if (error || !user) return fail(401, "sign_in_required");
    return await action({ db, userId: user.id, apiKey });
  } catch {
    return fail(503, "unavailable");
  }
}

type Context = {
  db: SupabaseClient;
  userId: string;
  apiKey: string;
};
export async function metered(
  { db, userId }: Context,
  requestId: string,
  model: string,
  call: () => Promise<{
    usage: { outcome: Outcome; latency_ms: number };
    issue?: string;
    data: unknown;
  }>,
) {
  const { error: reservation } = await db
    .from("interpretation_usage")
    .insert({ request_id: requestId, model });
  if (reservation) {
    if (reservation.code === "23505") return fail(409, "already_requested");
    if (reservation.code === "PT429") return fail(429, "usage_limit");
    return fail(503, "usage_unavailable");
  }
  const result = await call();
  const { error: tracking } = await db
    .from("interpretation_usage")
    .update(result.usage)
    .eq("owner_id", userId)
    .eq("request_id", requestId);
  if (tracking) console.warn("Unable to finalize interpretation usage");
  const status = {
    invalid: 502,
    throttled: 429,
    timeout: 504,
    unavailable: 503,
    ok: 200,
  }[result.usage.outcome];
  if (status !== 200) return fail(status, result.issue || result.usage.outcome);
  return respond(200, result.data);
}

export async function interpretRequest(
  req: Request,
  config: Config,
  send: typeof fetch = fetch,
) {
  if (!req.headers.get("authorization")) return fail(401, "sign_in_required");
  if (
    !req.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  )
    return fail(415, "expected_json");
  if (Number(req.headers.get("content-length")) > 65536)
    return fail(413, "note_too_large");
  return authenticated(req, config, send, async (ctx) => {
    const { db, userId, apiKey } = ctx;
    const note: unknown = await req.json().catch(() => null);
    if (!validNote(note)) return fail(400, "invalid_note");
    const count = split(note.text).length;
    if (!count || count > 96) return fail(400, "clause_limit");
    let query = db
      .from("skills")
      .select("id,name,roadmap")
      .eq("owner_id", userId)
      .order("plot")
      .limit(101);
    if (note.skillId) query = query.eq("id", note.skillId);
    const { data, error: loadError } = await query;
    if (loadError || !data) return fail(503, "skills_unavailable");
    const skills = data as Candidate[];
    if (!skills.length) return fail(404, "no_matching_skill");
    if (note.topicId && !skills[0].roadmap?.some((t) => t.id === note.topicId))
      return fail(400, "invalid_topic");
    if (skills.length > 100) return fail(413, "narrow_selection");

    return metered(ctx, note.requestId, "sarvam-105b", async () => {
      const { allocations, review, usage, issue } = await extract(
        note,
        skills,
        apiKey,
        send,
      );
      return {
        usage,
        issue,
        data: {
          requestId: note.requestId,
          allocations,
          review,
          requiresConfirmation: true,
        },
      };
    });
  });
}
