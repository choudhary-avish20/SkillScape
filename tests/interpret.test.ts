import test from "node:test";
import assert from "node:assert/strict";
import { interpretRequest } from "../src/companion/handler.ts";
import {
  validate,
  validNote,
  extract,
  prompt,
} from "../src/companion/interpret.ts";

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
const item = {
  skill: "s0",
  topic: "t0",
  evidence: "Python loops practice kiye",
  progress: "Practised loops",
  blocker: "",
  intention: "",
};
const content = JSON.stringify({ allocations: [item] });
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
test("bound note scope, exact supporting text and real topic identifiers", () => {
  assert.ok(validNote(note));
  for (const invalid of [
    { text: " " },
    { text: "x".repeat(12001) },
    { skillId: undefined, topicId: skill.roadmap[0].id },
    { owner_id: user },
    { requestId: "bad" },
  ])
    assert.equal(validNote({ ...note, ...invalid }), false);
  const wire = JSON.stringify(prompt(note, [skill]));
  assert.ok(!wire.includes(skill.id) && !wire.includes(skill.roadmap[0].id));
  assert.equal(validate(content, note, [skill])[0].room, 5);
  assert.deepEqual(validate({ allocations: [] }, note, [skill]), []);
  for (const invalid of [
    { skill: "s1" },
    { topic: "t9" },
    { evidence: "invented" },
    { room: 2 },
    { blocker: false },
  ])
    assert.throws(() =>
      validate({ allocations: [{ ...item, ...invalid }] }, note, [skill]),
    );
  assert.throws(() => validate({ allocations: [item, item] }, note, [skill]));
});
test("general input maps multiple skills to their own rooms without inferred milestones", () => {
  const general = {
    requestId: note.requestId,
    text: "Python loops practice kiye. Played guitar.",
  };
  const second = { id: crypto.randomUUID(), name: "Guitar", roadmap: null };
  const result = validate(
    {
      allocations: [
        item,
        {
          ...item,
          skill: "s1",
          topic: "",
          evidence: "Played guitar",
          progress: "Guitar practice",
        },
      ],
    },
    general,
    [skill, second],
  );
  assert.equal(result[1].skillId, second.id);
  assert.equal(result[1].room, null);
  assert.ok(!("milestone" in result[0]));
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
  assert.ok(!wire.includes(user));
  assert.deepEqual(usage, {
    outcome: "ok",
    input_tokens: 150,
    output_tokens: 60,
    latency_ms: (usage as { latency_ms: number }).latency_ms,
  });
  const data = await res.json();
  assert.equal(data.requiresConfirmation, true);
  assert.equal(data.allocations[0].skillId, skill.id);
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

test("live Hinglish regression: discard placeholder-only matches and keep the real blocker", () => {
  const evidence =
    "Aaj Python loops practice kiye, but nested loops abhi bhi confusing hain.";
  const sample = {
    requestId: crypto.randomUUID(),
    text: evidence + " Guitar nahi bajaya. Kal Rust padhunga.",
  };
  const candidates = [
    skill,
    { id: "g", name: "Guitar", roadmap: null },
    { id: "r", name: "Rust", roadmap: null },
  ];
  const missing = {
    topic: "",
    progress: "None",
    blocker: "None",
    intention: "None",
  };
  const allocations = [
    {
      ...item,
      evidence,
      progress: "confusing",
      blocker: "nested loops abhi bhi confusing hain",
      intention: "None",
    },
    { ...missing, skill: "s1", evidence: "Guitar nahi bajaya." },
    { ...missing, skill: "s2", evidence: "Kal Rust padhunga." },
  ];
  assert.deepEqual(validate({ allocations }, sample, candidates), [
    {
      skillId: skill.id,
      topicId: skill.roadmap[0].id,
      room: 5,
      evidence,
      progress: "",
      blocker: "nested loops abhi bhi confusing hain",
      intention: "",
    },
  ]);
  for (const marker of ["None", "n/a", " Null ", "—", ""]) {
    assert.deepEqual(
      validate(
        { allocations: [{ ...item, progress: marker, intention: "Tomorrow" }] },
        note,
        [skill],
      ),
      [],
    );
  }
});

test("mixed-script review retains separate study and practice excerpts without counting unrelated activities", () => {
  const text = "आज joins पढ़े फिर दौड़ा और pottery कठिन लगी पर एक bowl बनाया";
  const candidates = [
    { id: "software", name: "Software", roadmap: null },
    {
      id: "sql",
      name: "SQL",
      roadmap: [{ id: "joins", unit: "Queries", title: "Joins", room: 3 }],
    },
    { id: "art", name: "Pottery", roadmap: null },
    { id: "bike", name: "Cycling", roadmap: null },
  ];
  const result = validate(
    {
      allocations: [
        { ...item, skill: "s1", progress: "joins पढ़े", evidence: "joins पढ़े" },
        {
          ...item,
          skill: "s2",
          topic: "",
          progress: "एक bowl बनाया",
          blocker: "pottery कठिन लगी",
          evidence: "pottery कठिन लगी पर एक bowl बनाया",
        },
      ],
    },
    { text, requestId: crypto.randomUUID() },
    candidates,
  );
  assert.deepEqual(
    result.map((a) => [a.skillId, a.topicId, a.room]),
    [
      ["sql", "joins", 3],
      ["art", null, null],
    ],
  );
  assert.equal(result[1].blocker, "pottery कठिन लगी");
});
