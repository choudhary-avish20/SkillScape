// Only fixed reason codes reach logs. Provider responses can contain private notes.
export class RecapError extends Error {}
export function items(
  raw: unknown,
  field: "highlights" | "moments",
): unknown[] {
  let obj = raw;
  if (typeof obj === "string") {
    try {
      obj = JSON.parse(
        obj
          .trim()
          .replace(/^\x60{3}(?:json)?\s*/i, "")
          .replace(/\s*\x60{3}$/, ""),
      );
    } catch {
      throw new RecapError("invalid JSON");
    }
  }
  if (Array.isArray(obj)) return obj;
  const list = (obj as Record<string, unknown> | null)?.[field];
  if (!Array.isArray(list)) throw new RecapError("missing " + field);
  return list;
}
export function paraphrase(value: unknown, source: string) {
  if (typeof value !== "string" || !value.trim() || value.length > 280)
    throw new RecapError("invalid sentence");
  const normalize = (s: string) =>
    s
      .normalize("NFC")
      .toLowerCase()
      .replace(/[\p{P}\s]/gu, "");
  const text = normalize(value);
  if (!text || normalize(source).includes(text))
    throw new RecapError("verbatim sentence");
  return value.trim();
}
