import test from "node:test";
import assert from "node:assert/strict";
import {
  readSummary,
  passages,
  highlights,
  summaryRequest,
} from "../src/companion/summary.ts";
const config = {
  url: "https://example.invalid",
  publishableKey: "test",
  apiKey: "fake",
};
const owner = crypto.randomUUID(),
  skill = crypto.randomUUID();
const sources = [
  {
    id: crypto.randomUUID(),
    created_at: "2026-12-25T10:00:00Z",
    body: "आज Python loops पढ़े।",
  },
  {
    id: crypto.randomUUID(),
    created_at: "2026-12-26T10:00:00Z",
    body: "Nested loops abhi confusing hain. Tomorrow I might try again.",
  },
];
const selection = [
  { key: "p0", kind: "practice", summary: "You studied Python loops." },
  {
    key: "p1",
    kind: "difficulty",
    summary: "You found nested loops confusing.",
  },
  {
    key: "p2",
    kind: "intention",
    summary: "You considered another attempt tomorrow.",
  },
];
const ids = sources.map((s) => s.id);
function request(extra: object = {}, auth = "Bearer mock") {
  return new Request("http://localhost/api/journal/summary", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: auth },
    body: JSON.stringify({ ids, requestId: crypto.randomUUID(), ...extra }),
  });
}
test("paraphrases retain original evidence and real dates", () => {
  const lines = passages(sources);
  assert.equal(lines.length, 3);
  const result = highlights({ highlights: selection }, lines);
  assert.equal(result[1].summary, "You found nested loops confusing.");
  assert.equal(result[1].text, "Nested loops abhi confusing hain.");
  assert.equal(result[1].date, sources[1].created_at);
  assert.equal(result[2].id, ids[1]);
  assert.deepEqual(highlights({ highlights: [] }, lines), []);
  assert.equal(
    highlights(
      { highlights: [...selection, selection[0], { key: "p9" }] },
      lines,
    ).length,
    3,
  );
  for (const bad of [
    [{ ...selection[0], summary: lines[0].text }],
    [{ ...selection[0], kind: "advice" }],
    [{ ...selection[0], key: "p9" }],
    [{ ...selection[0], summary: " " }],
    [{ ...selection[0], text: "Mastered Python by Friday" }],
  ]) {
    assert.throws(() => highlights({ highlights: bad }, lines));
  }
});
test("invalid requests never reach a provider", async () => {
  let calls = 0;
  for (const req of [
    request({}, ""),
    request({ ids: [] }),
    request({ ids: [ids[0], ids[0]] }),
    request({ skillId: "invalid" }),
    request({ ids: Array.from({ length: 21 }, () => crypto.randomUUID()) }),
  ]) {
    const res = await summaryRequest(req, config, async () => {
      calls++;
      throw Error();
    });
    assert.ok(res.status >= 400);
  }
  assert.equal(calls, 0);
});
for (const [mode, status] of [
  ["journal", 200],
  ["prose", 200],
  ["building", 200],
  ["missing", 409],
  ["oversized", 413],
  ["duplicate", 409],
  ["busy", 429],
  ["outage", 503],
  ["timeout", 504],
  ["truncated", 502],
  ["invalid", 502],
] as const) {
  test("summary · " + mode, async () => {
    const ledger: string[] = [];
    let calls = 0;
    const send: typeof fetch = async (url, init) => {
      const u = new URL(String(url));
      if (u.pathname === "/auth/v1/user") return Response.json({ id: owner });
      if (u.pathname === "/rest/v1/interpretation_usage") {
        ledger.push(String(init?.body));
        if (mode === "duplicate")
          return Response.json({ code: "23505" }, { status: 409 });
        return new Response(null, { status: 204 });
      }
      if (u.hostname === "example.invalid") {
        assert.equal(init?.method, "GET");
        assert.equal(u.searchParams.get("owner_id"), "eq." + owner);
        if (u.pathname.endsWith("/skills"))
          return Response.json({ name: "Python" });
        assert.equal(
          u.pathname,
          mode === "building" ? "/rest/v1/entries" : "/rest/v1/journal_notes",
        );
        assert.equal(u.searchParams.get("deleted_at"), "is.null");
        assert.equal(u.searchParams.get("id"), "in.(" + ids.join(",") + ")");
        if (mode === "building")
          assert.equal(u.searchParams.get("skill_id"), "eq." + skill);
        return Response.json(
          mode === "missing"
            ? sources.slice(1)
            : mode === "oversized"
              ? sources.map((s) => ({ ...s, body: "x".repeat(12001) }))
              : sources,
        );
      }
      calls++;
      assert.equal(u.href, "https://api.sarvam.ai/v2/chat/completions");
      const wire = String(init?.body);
      for (const id of [...ids, owner, skill]) assert.ok(!wire.includes(id));
      const body = JSON.parse(wire);
      assert.equal(body.model, "sarvam-105b");
      assert.equal(
        JSON.parse(body.messages[1].content).skill,
        mode === "building" ? "Python" : undefined,
      );
      if (mode === "outage" || mode === "busy")
        return new Response("private", { status });
      if (mode === "timeout")
        throw new DOMException("timed out", "TimeoutError");
      return Response.json({
        choices: [
          {
            finish_reason: mode === "truncated" ? "length" : "stop",
            message: {
              content:
                mode === "prose"
                  ? "Nested loops still feel tricky after your Python practice."
                  : mode === "invalid"
                    ? "bad"
                    : JSON.stringify({ highlights: selection }),
            },
          },
        ],
      });
    };
    const res = await summaryRequest(
      request(mode === "building" ? { skillId: skill } : {}),
      config,
      send,
    );
    assert.equal(res.status, status);
    assert.equal(
      calls,
      ["duplicate", "missing", "oversized"].includes(mode) ? 0 : 1,
    );
    assert.doesNotMatch(ledger.join(""), /Python|confusing/);
    if (mode === "prose")
      assert.deepEqual(await res.json(), {
        summary: "Nested loops still feel tricky after your Python practice.",
      });
    else if (status === 200)
      assert.deepEqual(
        (await res.json()).highlights,
        highlights({ highlights: selection }, passages(sources)),
      );
    else assert.doesNotMatch(await res.text(), /private|Python|confusing/);
  });
}

test("summaries with no highlights wrapper accept ordinary prose and a summary field", () => {
  const summary =
    "You studied Python loops, but nested loops are still confusing.";
  for (const value of [summary, { summary }, JSON.stringify({ summary })])
    assert.deepEqual(readSummary(value, passages(sources)), { summary });
});
