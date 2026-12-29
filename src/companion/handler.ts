import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  classify,
  model,
  uuid,
  type Candidate,
  type Outcome,
} from "./interpret.ts";
export type Config = {
  demo?: true;
  url?: string;
  publishableKey?: string;
  apiKey?: string;
};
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
type ProviderContext = Context | { db: null; userId: null; apiKey: string };
// Only the dedicated demo handler supplies this server-side flag. No guest DB client exists.
export async function withProvider(
  req: Request,
  config: Config,
  send: typeof fetch,
  action: (ctx: ProviderContext) => Promise<Response>,
) {
  if (!config.demo) return authenticated(req, config, send, action);
  if (!config.apiKey) return fail(400, "missing_key");
  try {
    return await action({ db: null, userId: null, apiKey: config.apiKey });
  } catch {
    return fail(503, "unavailable");
  }
}
export async function metered(
  { db, userId }: ProviderContext,
  requestId: string,
  model: string,
  call: () => Promise<{
    usage: { outcome: Outcome; latency_ms: number };
    data: unknown;
  }>,
) {
  if (db) {
    const { error: reservation } = await db
      .from("interpretation_usage")
      .insert({ request_id: requestId, model });
    if (reservation) {
      if (reservation.code === "23505") return fail(409, "already_requested");
      if (reservation.code === "PT429") return fail(429, "usage_limit");
      return fail(503, "usage_unavailable");
    }
  }
  const result = await call();
  if (db) {
    const { error: tracking } = await db
      .from("interpretation_usage")
      .update(result.usage)
      .eq("owner_id", userId)
      .eq("request_id", requestId);
    if (tracking) console.warn("Unable to finalize interpretation usage");
  }
  const status = {
    invalid: 502,
    throttled: 429,
    timeout: 504,
    unavailable: 503,
    ok: 200,
  }[result.usage.outcome];
  if (status !== 200) return fail(status, result.usage.outcome);
  return respond(200, result.data);
}

export async function interpretRequest(
  req: Request,
  config: Config,
  send: typeof fetch = fetch,
  infer = classify,
) {
  if (!req.headers.get("authorization")) return fail(401, "sign_in_required");
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail(415, "expected_json");
  if (Number(req.headers.get("content-length")) > 1024)
    return fail(413, "invalid_request");
  const payload = await req.json().catch(() => null);
  if (!payload || !uuid.test(payload.id) || !uuid.test(payload.requestId))
    return fail(400, "invalid_request");
  return authenticated(req, config, send, async (ctx) => {
    const { db, userId } = ctx;
    const { data: note } = await db
      .from("journal_notes")
      .select("*")
      .eq("id", payload.id)
      .eq("owner_id", userId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!note) return fail(404, "missing_note");
    if (note.observations !== null || note.undone)
      return respond(200, { saved: true });
    let q = db
      .from("skills")
      .select("id,name,roadmap")
      .eq("owner_id", userId)
      .order("plot")
      .limit(101);
    if (note.scope_id) q = q.eq("id", note.scope_id);
    const { data, error } = await q;
    if (error || !data?.length || data.length > 100)
      return fail(422, "catalogue");
    return metered(ctx, payload.requestId, model, async () => {
      const { usage, result } = await infer(
        ctx.apiKey,
        note.body,
        data as Candidate[],
      );
      if (result && usage.outcome === "ok") {
        const { data: updated, error } = await db
          .from("journal_notes")
          .update({
            observations: result.observations,
            rejections: result.rejected.length,
          })
          .eq("owner_id", userId)
          .eq("id", note.id)
          .eq("revision", note.revision)
          .select("id")
          .maybeSingle();
        if (error || !updated)
          return {
            usage: { ...usage, outcome: "unavailable" as const },
            data: {},
          };
      }
      return { usage, data: { saved: true } };
    });
  });
}
