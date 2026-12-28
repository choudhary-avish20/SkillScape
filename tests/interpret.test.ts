import test from "node:test";
import assert from "node:assert/strict";
import { catalogue, validate } from "../src/companion/interpret.ts";
import { interpretRequest } from "../src/companion/handler.ts";
const skills = [
  {
    id: "private",
    name: "Python",
    roadmap: [{ id: "real", title: "Loops", unit: "Basics", room: 3 }],
  },
  { id: "paint", name: "Art", roadmap: null },
];
const row = {
  status: "attempted",
  evidence: "Tried loops",
  skillId: "s0",
  topicId: "t0",
  progress: "Tried loops",
  blocker: null,
  intention: null,
};
test("temporary catalogue and independent validation", () => {
  assert.ok(!JSON.stringify(catalogue(skills)).includes("private"));
  const result = validate(
    "Tried loops",
    {
      activities: [
        row,
        null,
        { ...row, skillId: "s1" },
        { ...row, evidence: "fake" },
        { ...row, progress: "completed" },
        { ...row, topicId: null },
        { ...row, topicId: null, skillId: null },
      ],
    },
    skills,
  );
  assert.deepEqual(result.rejected, ["shape", "destination", "quote", "claim"]);
  assert.equal(result.observations[0].topicId, "real");
  assert.equal(result.observations[1].topicId, null);
  assert.equal(result.observations[2].skillId, null);
  assert.throws(() => validate("x", {}, skills));
});
test("only persisted owner text is classified, failed requests can retry", async () => {
  const id = crypto.randomUUID();
  const cfg = {
    url: "https://test.invalid",
    publishableKey: "test",
    apiKey: "test",
  };
  let written = false;
  for (const mode of ["foreign", "duplicate", "outage", "ok"]) {
    const res = await interpretRequest(
      new Request("http://localhost", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer test",
        },
        body: JSON.stringify({
          id,
          requestId: crypto.randomUUID(),
          text: "spoof",
        }),
      }),
      cfg,
      async (url, init) => {
        const path = String(url);
        if (path.includes("/auth/")) return Response.json({ id });
        if (path.includes("/skills")) return Response.json(skills);
        if (path.includes("/journal_notes")) {
          if (init?.method === "PATCH") {
            written = true;
            return Response.json({ id });
          }
          return Response.json(
            mode === "foreign"
              ? null
              : { id, body: "Tried loops", revision: 0, observations: null },
          );
        }
        if (mode === "duplicate")
          return Response.json({ code: "23505" }, { status: 409 });
        return new Response(null, { status: 204 });
      },
      async (_, text) => {
        assert.equal(text, "Tried loops");
        return {
          usage: {
            outcome: mode === "outage" ? "unavailable" : "ok",
            latency_ms: 1,
            input_tokens: 2,
            output_tokens: 3,
          },
          result: validate(text, { activities: [row] }, skills),
        };
      },
    );
    assert.equal(
      res.status,
      mode === "foreign"
        ? 404
        : mode === "duplicate"
          ? 409
          : mode === "outage"
            ? 503
            : 200,
    );
    assert.equal(written, mode === "ok");
  }
});
