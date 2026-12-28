import test from "node:test";
import assert from "node:assert/strict";
import { authenticated } from "../src/companion/handler.ts";
import { userKey } from "../src/companion/user-key.ts";
const request = (headers: Record<string, string>) =>
  new Request("https://app.invalid", {
    headers: { authorization: "Bearer test", ...headers },
  });
const config = {
  url: "https://db.invalid",
  publishableKey: "sb_publishable_test",
};
test("missing, malformed and wrong-provider keys stop before any network call", async () => {
  for (const value of [
    "",
    "two keys",
    "first-key,second-key",
    "sb_secret_invalid",
  ]) {
    const req = request({
      "X-Sarvam-Key": "only-sarvam",
      "X-Gemini-Key": value,
    });
    assert.equal(userKey(req, "Sarvam"), "only-sarvam");
    let calls = 0;
    const unexpected = async () => {
      calls++;
      return new Response();
    };
    const res = await authenticated(
      req,
      { ...config, apiKey: userKey(req, "Gemini") },
      unexpected,
      unexpected,
    );
    assert.equal(res.status, 503);
    assert.equal(calls, 0);
  }
});
test("concurrent credentials stay request-local and out of Supabase auth", async () => {
  await Promise.all(
    ["first-user-key", "second-user-key"].map(async (key) => {
      const req = request({ "X-Gemini-Key": key });
      const res = await authenticated(
        req,
        { ...config, apiKey: userKey(req, "Gemini") },
        async (input, init) => {
          const auth = new Request(input, init);
          assert.ok(
            !JSON.stringify([
              auth.url,
              Array.from(auth.headers),
              await auth.text(),
            ]).includes(key),
          );
          return Response.json({ id: "mock-user" });
        },
        async (ctx) => {
          assert.equal(ctx.apiKey, key);
          return Response.json({ ok: true });
        },
      );
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { ok: true });
    }),
  );
});
