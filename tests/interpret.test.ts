import test from "node:test";
import assert from "node:assert/strict";
import { interpretRequest } from "../src/companion/handler.ts";
import { validNote, extract } from "../src/companion/interpret.ts";

const user = crypto.randomUUID();
const skill = {
  id: crypto.randomUUID(),
  name: "Python",
  roadmap: [
    { id: crypto.randomUUID(), title: "Loops", unit: "Basics", room: 5 },
  ],
};
const note = {
  text: "Aaj Python loops practice kiye. Kal guitar.",
  requestId: crypto.randomUUID(),
  skillId: skill.id,
};
const content = JSON.stringify({ n0c1: "planned", n0c0: "practised" });
const config = {
  apiKey: "test-only",
  url: "https://example.supabase.co",
  publishableKey: "public-example",
};
const request = (body: unknown = note, auth = "Bearer abc") =>
  new Request("http://localhost/api/journal/interpret", {
    method: "POST",
    headers: { authorization: auth, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
test("bound note scope and reject invalid identifiers", () => {
  assert.ok(validNote(note));
  for (const invalid of [
    { text: " " },
    { text: "x".repeat(12001) },
    { skillId: undefined, topicId: skill.roadmap[0].id },
    { owner_id: user },
    { requestId: "bad" },
  ])
    assert.equal(validNote({ ...note, ...invalid }), false);
});
test("authenticated interpretation reserves once, stores usage only, and never inserts journal entries", async () => {
  const calls: string[] = [];
  let usage: unknown,
    wire = "";
  const send: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    calls.push(url.pathname);
    if (url.hostname === "api.sarvam.ai") {
      wire = String(init?.body);
      return Response.json({
        choices: [{ finish_reason: "stop", message: { content } }],
        usage: { prompt_tokens: 150, completion_tokens: 60 },
      });
    }
    if (url.pathname === "/auth/v1/user") return Response.json({ id: user });
    if (url.pathname === "/rest/v1/skills")
      return Response.json(
        url.searchParams.get("owner_id") === "eq." + user &&
          url.searchParams.get("id") === "eq." + skill.id
          ? [skill]
          : [],
      );
    if (init?.method === "PATCH") usage = JSON.parse(String(init.body));
    return new Response(null, { status: 204 });
  };
  const res = await interpretRequest(request(), config, send);
  assert.equal(res.status, 200);
  assert.deepEqual(calls, [
    "/auth/v1/user",
    "/rest/v1/skills",
    "/rest/v1/interpretation_usage",
    "/v2/chat/completions",
    "/rest/v1/interpretation_usage",
  ]);
  assert.ok(
    !wire.includes(user) &&
      !wire.includes(skill.id) &&
      !wire.includes("Basics"),
  );
  assert.deepEqual(JSON.parse(JSON.parse(wire).messages[1].content), [
    { n0c0: "Aaj Python loops practice kiye", n0c1: "Kal guitar" },
  ]);
  assert.deepEqual(usage, {
    outcome: "ok",
    input_tokens: 150,
    output_tokens: 60,
    latency_ms: (usage as { latency_ms: number }).latency_ms,
  });
  const data = await res.json();
  assert.equal(data.requiresConfirmation, true);
  assert.equal(data.allocations[0].skillId, skill.id);
  assert.equal(data.allocations[0].room, 5);
  assert.equal(data.review[1].reason, "Excluded");
});
test("no provider call for missing auth, no key, foreign skills, rate limits or retries", async () => {
  assert.equal((await interpretRequest(request(note, ""), config)).status, 401);
  assert.equal(
    (await interpretRequest(request(), { ...config, apiKey: "" })).status,
    503,
  );
  for (const [reason, status] of [
    ["auth", 401],
    ["foreign", 404],
    ["23505", 409],
    ["PT429", 429],
  ] as const) {
    const send: typeof fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/auth/v1/user")
        return reason === "auth"
          ? Response.json({ message: "invalid" }, { status: 401 })
          : Response.json({ id: user });
      if (url.pathname === "/rest/v1/skills")
        return Response.json(reason === "foreign" ? [] : [skill]);
      return Response.json(
        { code: reason, message: "reservation rejected" },
        { status: 409 },
      );
    };
    assert.equal(
      (await interpretRequest(request(), config, send)).status,
      status,
    );
  }
});
test("provider errors never echo private input and return a manual fallback", async () => {
  for (const [outcome, send] of [
    [
      "timeout",
      async () => {
        throw new DOMException("timeout", "TimeoutError");
      },
    ],
    [
      "invalid",
      async () => Response.json({ choices: [{ message: { content: "bad" } }] }),
    ],
    ["throttled", async () => new Response(note.text, { status: 429 })],
    ["unavailable", async () => new Response(note.text, { status: 503 })],
  ] as const) {
    const result = await extract(note, [skill], "fake", send);
    assert.equal(result.usage.outcome, outcome);
    assert.ok(!JSON.stringify(result).includes(note.text));
  }
});

test("invalid envelopes, truncation and partial classification have distinct results", async () => {
  const run = (content: string, finish_reason = "stop") =>
    extract(note, [skill], "fake", async () =>
      Response.json({ choices: [{ finish_reason, message: { content } }] }),
    );
  assert.equal((await run("{}", "length")).issue, "truncated");
  assert.equal((await run("[]")).issue, "invalid_envelope");
  const partial = await run('{"n0c0":"practised","extra":"practised"}');
  assert.equal(partial.allocations.length, 1);
  assert.equal(partial.review[1].status, "invalid");
  assert.equal(
    (await run('{"n0c0":"skipped","n0c1":"planned"}')).allocations.length,
    0,
  );
});
test("reject too many clauses before reserving usage", async () => {
  let calls = 0;
  const res = await interpretRequest(
    request({ ...note, text: "hello! ".repeat(97) }),
    config,
    async () => {
      calls++;
      return Response.json({ id: user });
    },
  );
  assert.equal(res.status, 400);
  assert.equal(calls, 1);
});
