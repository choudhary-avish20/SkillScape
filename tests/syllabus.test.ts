import assert from "node:assert/strict";
import test from "node:test";
import {
  importRequest,
  readingOrder,
  subjects,
} from "../src/companion/syllabus.ts";
import { groupTopics } from "../src/journal/plan.ts";
import { construction } from "../src/progress/construction.ts";
const config = {
  url: "https://example.invalid",
  publishableKey: "fake",
  apiKey: "test",
};
const sample = {
  subjects: [
    {
      name: "Chemistry",
      units: [
        { name: "Matter", topics: ["Atoms", "Elements"] },
        { name: "Reactions", topics: ["Rates"] },
      ],
    },
    { name: "Physics", units: [{ name: "Motion", topics: ["Speed"] }] },
  ],
};
const parsed = {
  documents: [
    {
      pages: [
        {
          blocks: [
            { reading_order: 2, text: "Atoms | Elements" },
            { reading_order: 1, text: "Matter" },
          ],
        },
        { blocks: [{ text: "Reactions | Rates" }] },
      ],
    },
  ],
};
test("ordered pages, tables, subject choice and later unit placement", () => {
  assert.equal(
    readingOrder(parsed),
    "Matter\nAtoms | Elements\n\nReactions | Rates",
  );
  const list = subjects(JSON.stringify(sample));
  assert.equal(list[1].name, "Physics");
  const plan = groupTopics(list[0].units);
  assert.deepEqual(
    plan.map((t) => t.title),
    ["Atoms", "Elements", "Rates"],
  );
  assert.equal(plan[2].room, 4);
  assert.equal(construction("chem", []).rooms.flat().length, 0);
  const city = construction("chem", [
    {
      skill_id: "chem",
      room: plan[2].room,
      id: "entry",
      body: "Rates",
      created_at: "2026-01-01",
      deleted_at: null,
      milestone: false,
    },
  ]);
  assert.deepEqual(city.rooms[4].ids, ["entry"]);
  assert.deepEqual(city.rooms[0].ids, []);
});
test("invalid mapping cannot replace a draft", () => {
  for (const bad of [
    null,
    {},
    "bad",
    { subjects: [] },
    { subjects: [{ name: "Maths", units: [{ name: "Basics", topics: [3] }] }] },
  ])
    assert.throws(() => subjects(bad));
});
function pdf(content = "%PDF-test", extra: Record<string, string> = {}) {
  return new Request("http://localhost/api/curriculum/import", {
    method: "POST",
    headers: {
      authorization: "Bearer fake",
      "x-request-id": crypto.randomUUID(),
      "content-type": "application/pdf",
      "content-length": String(content.length),
      ...extra,
    },
    body: content,
  });
}
test("refuse wrong type, oversized or unauthenticated uploads before provider work", async () => {
  let calls = 0;
  for (const [req, expected] of [
    [pdf("xxxxx"), 415],
    [pdf(undefined, { authorization: "" }), 401],
    [pdf(undefined, { "content-length": "20000000" }), 413],
  ] as const) {
    const res = await importRequest(req, config, async () => {
      calls++;
      return Response.json({ id: "user" });
    });
    assert.equal(res.status, expected);
  }
  assert.equal(calls, 1);
});
for (const [mode, status] of [
  ["completed", 200],
  ["partially_completed", 200],
  ["failed", 503],
  ["duplicate", 409],
  ["empty", 502],
  ["truncated", 502],
  ["limited", 429],
] as const) {
  test("offline syllabus handler · " + mode, async () => {
    const ledger: string[] = [];
    const endpoints: string[] = [];
    const response = await importRequest(
      pdf(undefined, { "x-language": "indic" }),
      config,
      async (url, init) => {
        const path = new URL(String(url));
        if (path.pathname === "/auth/v1/user")
          return Response.json({ id: crypto.randomUUID() });
        if (path.pathname === "/rest/v1/interpretation_usage") {
          ledger.push(String(init?.body));
          if (mode === "duplicate")
            return Response.json({ code: "23505" }, { status: 409 });
          return new Response(null, { status: 204 });
        }
        assert.equal(path.hostname, "api.sarvam.ai");
        endpoints.push(path.pathname);
        if (path.pathname.endsWith("/parse")) {
          const form = init?.body as FormData;
          assert.equal(form.get("language"), "indic");
          assert.equal(form.get("output_format"), "json");
          assert.equal(await (form.get("file") as Blob).text(), "%PDF-test");
          return Response.json({ job_id: "abc" });
        }
        if (path.pathname.endsWith("/status"))
          return Response.json({
            status: ["failed", "partially_completed"].includes(mode)
              ? mode
              : "completed",
          });
        if (path.pathname.endsWith("/results"))
          return Response.json(mode === "empty" ? { documents: [] } : parsed);
        assert.equal(path.pathname, "/v2/chat/completions");
        const data = JSON.parse(String(init?.body));
        assert.equal(data.model, "sarvam-105b");
        assert.equal(
          JSON.parse(data.messages[1].content).text,
          readingOrder(parsed),
        );
        if (mode === "limited") return new Response(null, { status: 429 });
        return Response.json({
          choices: [
            {
              finish_reason: mode === "truncated" ? "length" : "stop",
              message: { content: JSON.stringify(sample) },
            },
          ],
        });
      },
    );
    assert.equal(response.status, status);
    assert.doesNotMatch(ledger.join(""), /Atoms|Chemistry|%PDF/);
    if (mode === "duplicate") assert.equal(endpoints.length, 0);
    if (status === 200) {
      const data = await response.json();
      assert.equal(data.partial, mode === "partially_completed");
      assert.deepEqual(data.subjects, subjects(sample));
    }
  });
}
