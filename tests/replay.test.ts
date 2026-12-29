import assert from "node:assert/strict";
import test from "node:test";
import { replayRequest, script } from "../src/companion/replay.ts";
import { week, weekMs } from "../src/journal/week.ts";
const now = Date.now();
const owner = crypto.randomUUID();
const config = {
  url: "https://example.invalid",
  publishableKey: "test",
  apiKey: "fixture-sarvam",
};
const rows = [
  "आज मैंने loops पढ़े।",
  "Guitar bajaya but chords abhi tough hain.",
  "I tried mixing colours.",
].map((body, i) => ({
  body,
  id: crypto.randomUUID(),
  skill_id: String(i),
  skills: { name: ["Python", "Guitar", "Painting"][i] },
  created_at: new Date(now - (3 - i) * 60000).toISOString(),
  evidence: null,
  room: null,
  milestone: false,
  deleted_at: null,
}));
const moments = rows.map((r, i) => ({
  key: "p" + i,
  summary: [
    "आपने Python में लूप्स पढ़े।",
    "Guitar practice mein tumhe chords abhi bhi mushkil lage.",
    "You tried blending colours in painting.",
  ][i],
  language: ["Hindi", "Hinglish", "English"][i],
}));
test("seven days only, with deleted, missing, future and undone activity excluded", () => {
  const e = rows[0];
  assert.deepEqual(
    week(
      [
        { ...e, deleted_at: e.created_at },
        { ...e, note_id: "missing" },
        { ...e, note_id: "undo" },
        ...[-weekMs, 1].map((t) => ({
          ...e,
          created_at: new Date(now + t).toISOString(),
        })),
      ],
      [{ id: "undo", undone: true, deleted_at: null }],
      now,
    ),
    [],
  );
  assert.deepEqual(week(rows, [], now), rows);
});
test("weekly selection gives each building a turn, deduplicates and caps at five", () => {
  const more = Array.from({ length: 10 }, (_, i) => ({
    ...rows[2],
    body: "lesson " + i,
    id: String(i),
    created_at: new Date(now - i).toISOString(),
  }));
  const result = week([...rows, ...more, ...more], [], now);
  assert.equal(result.length, 5);
  assert.deepEqual(
    result.map((x) => x.id),
    [rows[0].id, rows[1].id, "2", "1", "0"],
  );
});
test("script uses new wording and ties reordered responses to the correct building", () => {
  const lines = script(
    JSON.stringify({ moments: [...moments].reverse() }),
    rows,
  );
  assert.match(lines[0].text, /आपने/);
  assert.match(lines[1].text, /tumhe/);
  assert.match(lines[2].text, /You tried/);
  for (const change of [
    { summary: rows[0].body },
    { key: "p2" },
    { summary: "" },
    { summary: "x".repeat(281) },
  ]) {
    assert.throws(() =>
      script(JSON.stringify({ moments: [{ ...moments[0], ...change }] }), [
        rows[0],
      ]),
    );
  }
});
function request(ids = rows.map((r) => r.id)) {
  return new Request("http://localhost/api/journal/replay", {
    method: "POST",
    headers: {
      authorization: "Bearer fixture",
      "content-type": "application/json",
    },
    body: JSON.stringify({ ids, requestId: crypto.randomUUID() }),
  });
}
test("invalid selections and missing keys cannot start a replay request", async () => {
  let calls = 0;
  const send = async () => {
    calls++;
    throw Error();
  };
  for (const ids of [
    [],
    [rows[0].id, rows[0].id],
    ["invalid"],
    Array.from({ length: 6 }, () => crypto.randomUUID()),
  ]) {
    assert.equal((await replayRequest(request(ids), config, send)).status, 400);
  }
  assert.equal(
    (await replayRequest(request(), { ...config, apiKey: undefined }, send))
      .status,
    503,
  );
  assert.equal(calls, 0);
});
for (const mode of ["ok", "stale", "invalid", "partial", "limit"]) {
  test("offline replay · " + mode, async () => {
    const voices: string[] = [];
    let scripts = 0;
    const send: typeof fetch = async (url, init) => {
      const u = new URL(String(url));
      if (u.hostname === "example.invalid") {
        assert.ok(!JSON.stringify(init).includes(config.apiKey));
        if (u.pathname === "/auth/v1/user") return Response.json({ id: owner });
        if (u.pathname.endsWith("/entries")) {
          assert.equal(u.searchParams.get("owner_id"), "eq." + owner);
          assert.equal(u.searchParams.get("deleted_at"), "is.null");
          assert.equal(u.searchParams.getAll("created_at").length, 2);
          return Response.json(mode === "stale" ? rows.slice(1) : rows);
        }
        assert.ok(u.pathname.endsWith("/interpretation_usage"));
        assert.ok(!String(init?.body).includes(rows[0].body));
        return mode === "limit"
          ? Response.json({ code: "PT429" }, { status: 429 })
          : new Response(null, { status: 204 });
      }
      assert.equal(u.hostname, "api.sarvam.ai");
      assert.equal(
        new Headers(init?.headers).get("api-subscription-key"),
        config.apiKey,
      );
      const body = JSON.parse(String(init?.body));
      if (u.pathname.endsWith("/chat/completions")) {
        scripts++;
        assert.equal(body.model, "sarvam-105b");
        return Response.json({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  moments: mode === "invalid" ? [] : moments,
                }),
              },
            },
          ],
        });
      }
      assert.equal(u.pathname, "/text-to-speech");
      assert.equal(body.model, "bulbul:v3");
      voices.push(body.language_code);
      if (mode === "partial" && body.text.includes("Guitar"))
        return new Response(null, { status: 429 });
      return Response.json({ audios: ["UklGRiQAAABXQVZF"] });
    };
    const res = await replayRequest(request(), config, send);
    assert.equal(
      res.status,
      mode === "stale" ? 409 : mode === "limit" ? 429 : 200,
    );
    assert.equal(scripts, ["limit", "stale"].includes(mode) ? 0 : 1);
    assert.deepEqual(voices, res.ok ? ["hi-IN", "hi-IN", "en-IN"] : []);
    if (res.ok) {
      const { clips } = await res.json();
      assert.equal(clips.length, 3);
      assert.ok(!clips[1].text.includes(rows[1].body));
      if (mode !== "invalid") assert.equal(clips[1].text, moments[1].summary);
      assert.equal(!!clips[1].audio, mode !== "partial");
      assert.ok(clips[2].audio);
    }
  });
}

test("a copied fragment cannot become a spoken recap", () => {
  assert.throws(() =>
    script(
      {
        moments: [
          { key: "p0", summary: "mastered loops", language: "English" },
        ],
      },
      [{ ...rows[0], body: "I have not mastered loops yet." }],
    ),
  );
});

test("one missing segment keeps the other generated lines and dates the fallback", () => {
  const clips = script(
    JSON.stringify({ p0: moments[0].summary, p1: moments[1].summary }),
    rows,
    ["Monday", "Tuesday", "Friday"],
  );
  assert.deepEqual(
    clips.map((c) => c.fallback),
    [false, false, true],
  );
  assert.equal(clips[0].text, moments[0].summary);
  assert.match(clips[2].text, /Friday/);
});
test("activity narration varies and mentions milestones only when confirmed", () => {
  const clips = script(
    null,
    rows.map((r, i) => ({ ...r, body: "Practiced", milestone: i === 2 })),
    ["Monday", "Tuesday", "Friday"],
  );
  assert.match(clips[0].text, /Monday/);
  assert.match(clips[1].text, /Next came/);
  assert.match(clips[2].text, /milestone/);
  assert.doesNotMatch(clips.map((c) => c.text).join(" "), /you logged/i);
});
