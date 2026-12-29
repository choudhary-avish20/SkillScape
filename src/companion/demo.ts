import { fail, respond } from "./handler.ts";
import { classify, uuid, type Candidate } from "./interpret.ts";
import { replayRequest } from "./replay.ts";
import { summaryRequest } from "./summary.ts";
import { transcribeRequest } from "./speech.ts";
import { importRequest } from "./syllabus.ts";
import { userKey } from "./user-key.ts";

export async function demoRequest(
  req: Request,
  action: string,
  send: typeof fetch = fetch,
  infer = classify,
) {
  const apiKey = userKey(req, action === "interpret" ? "Gemini" : "Sarvam");
  if (!apiKey) return fail(400, "missing_key");
  const config = { demo: true as const, apiKey };
  switch (action) {
    case "transcribe":
      return transcribeRequest(req, config, send);
    case "import":
      return importRequest(req, config, send);
    case "summary":
      return summaryRequest(req, config, send);
    case "replay":
      return replayRequest(req, config, send);
    case "interpret": {
      if (!req.headers.get("content-type")?.startsWith("application/json"))
        return fail(415, "expected_json");
      if (Number(req.headers.get("content-length")) > 300000)
        return fail(413, "too_large");
      const body = await req.json().catch(() => null);
      const skills: Candidate[] = body?.skills;
      if (
        typeof body?.text !== "string" ||
        !body.text.trim() ||
        body.text.length > 12000 ||
        !Array.isArray(skills) ||
        !skills.length ||
        skills.length > 100 ||
        skills.some(
          (s) =>
            !uuid.test(s?.id) ||
            typeof s.name !== "string" ||
            s.name.length > 100 ||
            (s.roadmap !== null &&
              (!Array.isArray(s.roadmap) ||
                s.roadmap.length > 300 ||
                s.roadmap.some(
                  (t) =>
                    typeof t?.id !== "string" ||
                    typeof t.title !== "string" ||
                    typeof t.unit !== "string",
                ))),
        )
      )
        return fail(400, "invalid_input");
      const { result, usage } = await infer(apiKey, body.text, skills);
      if (!result || usage.outcome !== "ok") return fail(502, "unavailable");
      return respond(200, {
        observations: result.observations,
        rejections: result.rejected.length,
      });
    }
    default:
      return fail(404, "unknown_action");
  }
}
