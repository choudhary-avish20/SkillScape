import test from "node:test";
import assert from "node:assert/strict";
import { transcribeRequest } from "../src/companion/speech.ts";

const config = {
  url: "https://test.invalid",
  publishableKey: "test",
  apiKey: "test",
};
function clip(headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/journal/transcribe", {
    method: "POST",
    headers: {
      authorization: "Bearer test",
      "content-length": "3",
      "content-type": "audio/webm;codecs=opus",
      "x-request-id": crypto.randomUUID(),
      ...headers,
    },
    body: new Uint8Array([1, 2, 3]),
  });
}
test("reject invalid clips before authentication or speech calls", async () => {
  let calls = 0;
  for (const [headers, status] of [
    [{ authorization: "" }, 401],
    [{ "content-type": "text/plain" }, 415],
    [{ "content-length": "5000000" }, 413],
  ] as const) {
    const result = await transcribeRequest(clip(headers), config, async () => {
      calls++;
      throw Error();
    });
    assert.equal(result.status, status);
  }
  assert.equal(calls, 0);
});
for (const [scenario, status] of [
  ["ok", 200],
  ["duplicate", 409],
  ["silent", 502],
  ["throttled", 429],
  ["offline", 503],
] as const) {
  test("speech " + scenario, async () => {
    const ledger: unknown[] = [];
    let calls = 0;
    const result = await transcribeRequest(
      clip(),
      config,
      async (url, init) => {
        if (String(url).includes("/auth/v1/user"))
          return Response.json({ id: crypto.randomUUID() });
        if (String(url).includes("/interpretation_usage")) {
          ledger.push(JSON.parse(String(init?.body)));
          if (scenario === "duplicate")
            return Response.json({ code: "23505" }, { status: 409 });
          return new Response(null, { status: 204 });
        }
        const form = init?.body as FormData;
        assert.equal(String(url), "https://api.sarvam.ai/speech-to-text");
        assert.equal(form.get("mode"), "codemix");
        assert.equal(form.get("model"), "saaras:v4");
        assert.equal((form.get("file") as Blob).size, 3);
        calls++;
        if (scenario === "offline") throw Error();
        if (scenario === "throttled")
          return new Response(null, { status: 429 });
        return Response.json({
          transcript: scenario === "silent" ? " " : "private sample",
          extra: true,
        });
      },
    );
    assert.equal(result.status, status);
    assert.equal(calls, scenario === "duplicate" ? 0 : 1);
    assert.equal(ledger.length, calls + 1);
    assert.ok(!JSON.stringify(ledger).includes("private sample"));
    if (status === 200)
      assert.deepEqual(await result.json(), { transcript: "private sample" });
  });
}
