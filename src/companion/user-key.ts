export type Provider = "Gemini" | "Sarvam";
export function validKey(key: string) {
  return (
    /^[\x21-\x7e]{8,512}$/.test(key) &&
    !key.includes(",") &&
    !key.startsWith("sb_")
  );
}
export function userKey(request: Request, provider: Provider) {
  const key = request.headers.get("x-" + provider + "-key")?.trim() ?? "";
  return validKey(key) ? key : undefined;
}
