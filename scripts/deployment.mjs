import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const secrets = ["GEMINI_API_KEY", "SARVAM_API_KEY"];
export function configurationErrors(env) {
  const errors = [];
  for (const key of [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  ]) {
    const value = env[key]?.trim();
    if (!value || /^replace_|^your_/i.test(value))
      errors.push("Missing " + key);
  }
  try {
    const url = new URL(env.NEXT_PUBLIC_SUPABASE_URL);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== "/"
    )
      throw Error();
  } catch {
    errors.push("Use an HTTPS Supabase project origin");
  }
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
  if (key && !key.startsWith("sb_publishable_")) {
    try {
      const claims = JSON.parse(
        Buffer.from(key.split(".")[1], "base64url").toString(),
      );
      if (claims.role !== "anon") throw Error();
    } catch {
      errors.push("Expected a Supabase publishable or legacy anon key");
    }
  }
  for (const [name, value] of Object.entries(env)) {
    if (
      name.startsWith("NEXT_PUBLIC_") &&
      value &&
      (/GEMINI|SARVAM|SERVICE_ROLE|SECRET/.test(name) ||
        secrets.some((k) => env[k] && value.includes(env[k].trim())))
    )
      errors.push("Private credential in " + name);
  }
  return errors;
}
export function checkBuild(root, env) {
  const errors = [];
  const routes = JSON.parse(
    readFileSync(resolve(root, "server/app-paths-manifest.json"), "utf8"),
  );
  for (const path of [
    "/page",
    "/sample/page",
    "/demo/page",
    "/api/demo/[action]/route",
    "/api/journal/interpret/route",
    "/api/journal/transcribe/route",
    "/api/journal/summary/route",
    "/api/journal/replay/route",
    "/api/curriculum/import/route",
  ]) {
    if (!Object.hasOwn(routes, path)) errors.push("Missing route " + path);
  }
  for (const directory of ["static", "server/app"]) {
    for (const file of readdirSync(resolve(root, directory), {
      recursive: true,
    })) {
      if (directory !== "static" && !/\.(html|rsc|txt)$/.test(file)) continue;
      const path = resolve(root, directory, file);
      if (!/\.[a-z0-9]+$/i.test(file)) continue;
      const bytes = readFileSync(path);
      for (const key of secrets)
        if (env[key]?.trim() && bytes.includes(env[key].trim()))
          errors.push("Exposed " + key + " in " + file);
    }
  }
  return errors;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const errors = configurationErrors(process.env);
  if (process.argv.includes("--built"))
    errors.push(...checkBuild(".next", process.env));
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  } else
    console.log(
      process.argv.includes("--built")
        ? "Production routes present and configured provider keys absent from public assets."
        : "Deployment settings present. Credentials have not been tested online.",
    );
}
