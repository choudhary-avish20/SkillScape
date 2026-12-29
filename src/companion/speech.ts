import { withProvider, fail, metered, type Config } from "./handler.ts";
import type { Outcome } from "./interpret.ts";

const formats = new Map([
  ["audio/webm", "webm"],
  ["audio/mp4", "mp4"],
  ["audio/ogg", "ogg"],
  ["audio/wav", "wav"],
]);
const model = "saaras:v4";
const limit = 4 * 1024 * 1024;

export async function transcribeRequest(
  req: Request,
  config: Config,
  send: typeof fetch = fetch,
) {
  if (!config.demo && !req.headers.get("authorization"))
    return fail(401, "sign_in_required");
  const mime = req.headers.get("content-type")?.split(";")[0].trim() ?? "";
  const extension = formats.get(mime);
  if (!extension) return fail(415, "unsupported_audio");
  const id = req.headers.get("x-request-id") ?? "";
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  )
    return fail(400, "invalid_request");
  const length = Number(req.headers.get("content-length"));
  if (!Number.isSafeInteger(length) || length < 1 || length > limit)
    return fail(413, "invalid_size");
  return withProvider(req, config, send, async (ctx) => {
    const audio = await req.blob();
    if (audio.size !== length) return fail(400, "invalid_audio");
    return metered(ctx, id, model, async () => {
      const start = Date.now();
      const finish = (outcome: Outcome, transcript = "") => ({
        usage: { outcome, latency_ms: Date.now() - start },
        data: { transcript },
      });
      const body = new FormData();
      body.set("file", audio, "reflection." + extension);
      body.set("model", model);
      body.set("mode", "codemix");
      body.set("language_code", "unknown");
      const signal = AbortSignal.any([req.signal, AbortSignal.timeout(30000)]);
      try {
        const res = await send("https://api.sarvam.ai/speech-to-text", {
          method: "POST",
          headers: { "api-subscription-key": ctx.apiKey },
          body,
          signal,
          cache: "no-store",
          redirect: "error",
        });
        if (!res.ok)
          return finish(res.status === 429 ? "throttled" : "unavailable");
        const transcript = (await res.json())?.transcript;
        if (
          typeof transcript !== "string" ||
          !transcript.trim() ||
          transcript.length > 12000
        )
          return finish("invalid");
        return finish("ok", transcript);
      } catch {
        return finish(signal.aborted ? "timeout" : "unavailable");
      }
    });
  });
}
