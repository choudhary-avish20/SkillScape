import { parseEnv } from "node:util";
import { readFile } from "node:fs/promises";
import { prompt } from "../../../baseline";
import { catalog } from "../../../engine";
import { request, decode } from "../../../classify";
export async function POST(req: Request) {
  const fail = (error: string) => Response.json({ error }, { status: 400 });
  if (
    req.headers.get("x-lab") !== "05" ||
    (req.headers.get("origin") !== new URL(req.url).origin &&
      req.headers.get("origin") !== "http://127.0.0.1:3046" &&
      req.headers.get("origin") !== "http://localhost:3046")
  )
    return fail("Use the local lab.");
  try {
    const f = await req.formData();
    const get = (k: string) => String(f.get(k) ?? "");
    const task = get("task"),
      text = get("text");
    const key = parseEnv(
      await readFile("../0.4-sarvam/.env.local", "utf8"),
    ).SARVAM_API_KEY;
    if (!key || key.startsWith("replace_"))
      return fail("Check the local 0.4 lab key.");
    const headers: Record<string, string> = { "api-subscription-key": key };
    let body: string | FormData;
    if (task === "speech") {
      const file = f.get("file");
      if (!(file instanceof File) || !file.size || file.size > 15e6)
        return fail("Choose a short audio file under 15 MB.");
      body = new FormData();
      body.set("file", file);
      body.set("model", "saaras:v4");
      body.set("mode", "codemix");
      body.set("language_code", "unknown");
    } else {
      if (
        !["baseline", "hybrid"].includes(task) ||
        !text.trim() ||
        text.length > 12000
      )
        return fail("Check task and reflection length.");
      const skills = catalog(get("mode")).filter(
        (s) => !get("scope") || get("scope") === s.id,
      );
      if (get("reverse") === "true") skills.reverse();
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(
        task === "baseline"
          ? prompt({ text, requestId: "lab" }, skills)
          : request([text]),
      );
    }
    const start = Date.now();
    const response = await fetch(
      "https://api.sarvam.ai/" +
        (task === "speech" ? "speech-to-text" : "v2/chat/completions"),
      {
        method: "POST",
        headers,
        body,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(90000),
      },
    );
    if (!response.ok) return fail("Sarvam returned HTTP " + response.status);
    const d = await response.json();
    const raw =
      task === "speech" ? d.transcript : d.choices?.[0]?.message?.content;
    if (typeof raw !== "string" || !raw.trim())
      return fail("Empty provider response");
    if (d.choices?.[0]?.finish_reason === "length")
      return fail("Output truncated. Split the reflection.");
    return Response.json(
      {
        raw:
          task === "hybrid"
            ? JSON.stringify(decode([text], raw)[0], null, 2)
            : raw,
        ms: Date.now() - start,
        tokens: d.usage?.total_tokens,
        finish: d.choices?.[0]?.finish_reason,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return fail("Request failed. Check the lab key, connection and input.");
  }
}
