import test from "node:test";
import assert from "node:assert/strict";
import { configurationErrors } from "../scripts/deployment.mjs";
const env = {
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  SARVAM_API_KEY: "private-sarvam",
  GEMINI_API_KEY: "private-gemini",
};
test("deployment checks accept publishable settings", () => {
  assert.deepEqual(
    configurationErrors({ ...env, SARVAM_API_KEY: "", GEMINI_API_KEY: "" }),
    [],
  );
});
test("misconfigured or public provider credentials fail without printing values", () => {
  for (const change of [
    { NEXT_PUBLIC_SUPABASE_URL: "http://example.invalid" },
    { NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_private" },
    { NEXT_PUBLIC_SUPABASE_URL: "" },
    { NEXT_PUBLIC_EXAMPLE: env.GEMINI_API_KEY },
    { NEXT_PUBLIC_SARVAM_API_KEY: "private" },
  ]) {
    const errors = configurationErrors({ ...env, ...change });
    assert.ok(errors.length);
    assert.ok(!errors.join("").includes("private"));
  }
});
