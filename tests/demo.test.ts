import assert from "node:assert/strict";
import test from "node:test";
import { Playground } from "../src/app/demo/playground.ts";
import { demoRequest } from "../src/companion/demo.ts";
import { summaryRequest } from "../src/companion/summary.ts";
import { week } from "../src/journal/week.ts";

test("guest cities have separate notes, keys and construction histories", () => {
  const first = new Playground(),
    other = new Playground();
  assert.equal(first.skills.length, 4);
  assert.equal(first.entries.length, 29);
  assert.equal(first.notes.length, 29);
  assert.ok(
    first.notes.every((n) => first.entries.some((e) => e.note_id === n.id)),
  );
  assert.equal(week(first.entries, first.notes, Date.now()).length, 5);
  assert.notEqual(first.skills[0].id, other.skills[0].id);
  const old = first.notes[0];
  const removed = first.patch(old, { deleted_at: new Date().toISOString() })!;
  assert.equal(first.entries.length, 28);
  assert.equal(other.entries.length, 29);
  assert.equal(first.patch(old, { body: "stale" }), null);
  const restored = first.patch(removed, { deleted_at: null })!;
  assert.equal(first.entries.length, 29);
  const edited = first.patch(restored, { body: "I played guitar." })!;
  assert.equal(edited.observations, null);
  assert.equal(first.entries.length, 28);
  assert.notEqual(other.notes[0].body, edited.body);
});
test("demo supports multi-skill practice, locks started curricula and honors undo", () => {
  const game = new Playground();
  const topic = { id: crypto.randomUUID(), unit: "A", title: "Basic", room: 3 };
  const skill = {
    ...game.skills[0],
    name: "Rust",
    id: crypto.randomUUID(),
    roadmap: [topic],
    plot: 7,
    started: false,
  };
  game.saveSkill(skill);
  const note = game.add({
    id: crypto.randomUUID(),
    body: "Rust, Guitar",
    scope_id: null,
    transcript: "Rust, Guitar",
  });
  const a = {
    skillId: skill.id,
    topicId: topic.id,
    status: "practised",
    evidence: "Rust",
    progress: null,
    blocker: null,
    intention: null,
  };
  const updated = game.patch(note, {
    observations: [
      a,
      a,
      { ...a, skillId: game.skills[1].id, topicId: null, evidence: "Guitar" },
    ],
  })!;
  assert.equal(game.entries.length, 31);
  assert.equal(game.entries.find((e) => e.skill_id === skill.id)?.room, 3);
  assert.throws(() => game.saveSkill({ ...skill, roadmap: [] }));
  const undone = game.patch(updated, { undone: true })!;
  assert.equal(game.entries.length, 29);
  game.patch(undone, { undone: false });
  assert.equal(game.entries.length, 31);
});
const json = (body: object, key = "Sarvam") =>
  new Request("http://localhost/api/demo/test", {
    method: "POST",
    headers: {
      ["X-" + key + "-Key"]: "fixture-" + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
test("guest keys never unlock the account routes or another provider", async () => {
  let calls = 0;
  const mock = async () => {
    calls++;
    throw Error();
  };
  const req = json({ demo: true });
  assert.equal(
    (await summaryRequest(req, { apiKey: "fixture" }, mock)).status,
    401,
  );
  assert.equal((await demoRequest(req, "interpret", mock)).status, 400);
  for (const path of ["summary", "replay", "import", "transcribe"])
    assert.equal(
      (await demoRequest(json({}, "Gemini"), path, mock)).status,
      400,
    );
  assert.equal(calls, 0);
});
test("demo interpretation uses only the provided candidate catalogue", async () => {
  const game = new Playground();
  const res = await demoRequest(
    json({ text: "Guitar", skills: game.skills }, "Gemini"),
    "interpret",
    async () => {
      throw Error();
    },
    async (key, text, skills) => {
      assert.equal(key, "fixture-Gemini");
      assert.equal(text, "Guitar");
      assert.deepEqual(skills, game.skills);
      return {
        usage: {
          outcome: "ok",
          latency_ms: 2,
          input_tokens: 1,
          output_tokens: 2,
        },
        result: { observations: [], rejected: [] },
      };
    },
  );
  assert.deepEqual(await res.json(), { observations: [], rejections: 0 });
});
test("demo voice, PDF, recap and replay use only mocked Sarvam endpoints", async () => {
  const urls: string[] = [];
  const send: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    urls.push(url.hostname);
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("api-subscription-key"), "fixture-Sarvam");
    assert.equal(headers.has("authorization"), false);
    const path = url.pathname;
    if (path.endsWith("speech-to-text"))
      return Response.json({ transcript: "Guitar" });
    if (path.endsWith("parse")) return Response.json({ job_id: "test" });
    if (path.endsWith("status")) return Response.json({ status: "completed" });
    if (path.endsWith("results"))
      return Response.json({
        documents: [{ pages: [{ blocks: [{ text: "Basics" }] }] }],
      });
    if (path.endsWith("text-to-speech"))
      return Response.json({ audios: ["UklGRiQAAABXQVZF"] });
    const msg = JSON.parse(String(init?.body)).messages[0].content;
    const content = msg.includes("subjects")
      ? '{"subjects":[{"name":"Art","units":[{"name":"Basics","topics":["Lines"]}]}]}'
      : msg.includes("spoken")
        ? '{"p0":"You worked on a new guitar chord."}'
        : "You explored a few new chords.";
    return Response.json({ choices: [{ message: { content } }] });
  };
  for (const [action, mime] of [
    ["transcribe", "audio/webm"],
    ["import", "application/pdf"],
  ]) {
    const req = new Request("http://localhost", {
      method: "POST",
      headers: {
        "x-request-id": crypto.randomUUID(),
        "content-type": mime,
        "content-length": "5",
        "x-sarvam-key": "fixture-Sarvam",
      },
      body: "%PDF-",
    });
    assert.equal((await demoRequest(req, action, send)).status, 200);
  }
  const id = crypto.randomUUID();
  const rows = [
    {
      id,
      body: "Practised guitar.",
      created_at: new Date().toISOString(),
      skills: { name: "Guitar" },
      milestone: false,
    },
  ];
  for (const action of ["summary", "replay"]) {
    const result = await demoRequest(
      json({ requestId: crypto.randomUUID(), ids: [id], rows }),
      action,
      send,
    );
    assert.equal(result.status, 200);
    assert.equal(result.headers.get("cache-control"), "no-store");
    if (action === "replay") assert.ok((await result.json()).clips[0].audio);
  }
  assert.deepEqual([...new Set(urls)], ["api.sarvam.ai"]);
});
