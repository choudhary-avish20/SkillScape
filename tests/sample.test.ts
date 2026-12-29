import assert from "node:assert/strict";
import test from "node:test";
import { buildings, sampleHistory } from "../src/app/sample/history.ts";
import { construction } from "../src/progress/construction.ts";
import { week } from "../src/journal/week.ts";
import { citySites } from "../src/world/layout.ts";

const now = Date.parse("2026-12-29T12:00:00Z");
test("sample history has distinct sites and predictable building progress", () => {
  const history = sampleHistory(now);
  assert.equal(history.length, 29);
  assert.equal(new Set(history.map((e) => e.id)).size, history.length);
  assert.equal(
    new Set([...buildings.map((s) => s.plot), citySites(buildings).hall]).size,
    5,
  );
  assert.deepEqual(
    buildings.map((s) => construction(s.id, history).floors),
    [3, 2, 2, 1],
  );
});
test("sample replay uses dated sources including the earlier struggle and later solution", () => {
  const history = sampleHistory(now);
  const sources = week(history, [], now);
  assert.equal(new Set(sources.map((e) => e.skill_id)).size, 4);
  const python = sources.filter((e) => e.skill_id === "python");
  assert.match(python[0].body, /twice/);
  assert.match(python[1].body, /totals finally match/);
  for (const entry of sources) assert.ok(history.includes(entry));
});
test("trial updates only affect their sample session", () => {
  const first = sampleHistory(now);
  first.unshift({
    ...first[0],
    id: "trial",
    body: "test",
    created_at: new Date(now).toISOString(),
  });
  const second = sampleHistory(now);
  assert.equal(construction("python", first).count, 12);
  assert.equal(construction("python", second).count, 11);
  assert.equal(
    second.some((e) => e.id === "trial"),
    false,
  );
});
