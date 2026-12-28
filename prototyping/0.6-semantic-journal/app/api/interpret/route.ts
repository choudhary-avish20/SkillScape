import { GoogleGenAI } from "@google/genai";
import { catalogue, instruction, schema, version } from "../../../journal";
import { readFile } from "node:fs/promises";
import { parseEnv } from "node:util";
const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const configured = () =>
  !!process.env.GEMINI_API_KEY?.trim() &&
  !process.env.GEMINI_API_KEY.trim().startsWith("replace_");
export function GET() {
  return Response.json({ model, configured: configured(), version });
}
export async function POST(req: Request) {
  const fail = (error: string, status = 400) =>
    Response.json({ error }, { status });
  if (
    req.headers.get("x-lab") !== "06" ||
    !["http://127.0.0.1:3047", "http://localhost:3047"].includes(
      req.headers.get("origin") || "",
    )
  )
    return fail("Use the local lab.", 403);
  try {
    if (req.headers.get("content-type")?.includes("multipart/form-data")) {
      const file = (await req.formData()).get("file");
      if (!(file instanceof File) || !file.size || file.size > 15000000)
        return fail("Use a short audio clip under 15 MB.");
      const key =
        process.env.SARVAM_API_KEY ||
        parseEnv(await readFile("../0.4-sarvam/.env.local", "utf8"))
          .SARVAM_API_KEY;
      if (!key || key.startsWith("replace_"))
        return fail("Configure the Saaras key.");
      const f = new FormData();
      f.set("file", file);
      f.set("model", "saaras:v4");
      f.set("mode", "codemix");
      f.set("language_code", "unknown");
      const res = await fetch("https://api.sarvam.ai/speech-to-text", {
        method: "POST",
        headers: { "api-subscription-key": key },
        body: f,
        redirect: "error",
        signal: AbortSignal.timeout(45000),
      });
      if (!res.ok) return fail("Saaras returned HTTP " + res.status);
      const { transcript } = await res.json();
      return transcript
        ? Response.json({ transcript })
        : fail("No speech detected.");
    }
    if (!configured())
      return fail("Set GEMINI_API_KEY in .env.local and restart the lab.");
    const { text, overlap } = await req.json();
    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.length > 12000 ||
      typeof overlap !== "boolean"
    )
      return fail("Invalid journal input.");
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY!.trim(),
      httpOptions: { timeout: 60000, retryOptions: { attempts: 1 } },
    });
    const result = await ai.interactions.create({
      model,
      store: false,
      system_instruction: instruction,
      input: JSON.stringify({
        reflection: text,
        catalogue: catalogue(overlap),
      }),
      response_format: { type: "text", mime_type: "application/json", schema },
    });
    if (!result.output_text)
      return fail("Gemini returned no text. Your note is saved.", 502);
    return Response.json(
      { raw: result.output_text, tokens: result.usage?.total_tokens, model },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    const code = (err as { status?: number }).status;
    return fail(
      code
        ? "Provider returned HTTP " +
            code +
            ". Check model access, key and quota."
        : "Provider unavailable. Check configuration and retry.",
      502,
    );
  }
}
