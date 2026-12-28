import test from "node:test";
import assert from "node:assert/strict";
import { validate, growth, replay, example, score } from "./journal.ts";
import cases from "./cases.json" with { type: "json" };
const entry = (overlap = false) => ({
  id: "note",
  text: example,
  overlap,
  rows: validate(example, replay(overlap), overlap),
});
test("practice grows, plans stay visible, duplicates group", () => {
  const e = entry();
  e.rows.push(e.rows[0]);
  assert.deepEqual(
    [...growth(e)],
    [
      ["s1", [0, 3]],
      ["s2", [1]],
    ],
  );
  assert.ok(score(e, ["s1/t2", "s2"]).exact);
  assert.equal(growth({ ...e, undone: true }).size, 0);
});
test("overlap leaves painting untouched and accepts one chosen room", () => {
  const e = entry(true);
  assert.deepEqual([...growth(e).keys()], ["s2"]);
  assert.equal(growth({ ...e, manual: { 0: "s4/t2" } }).size, 1);
  assert.equal(growth({ ...e, manual: { 0: "s4/t3" } }).size, 2);
});
test("reject unsupported quotes, claims and invalid membership independently", () => {
  for (const patch of [
    { evidence: "made up" },
    { skillId: "s8" },
    { topicId: "t3" },
    { progress: "100%" },
    { status: "done" },
  ]) {
    const raw = replay(false);
    Object.assign(raw.activities[0], patch);
    const e = { ...entry(), rows: validate(example, raw, false) };
    assert.deepEqual([...growth(e).keys()], ["s2"]);
    assert.equal(score(e, ["s2"]).exact, false);
  }
  assert.throws(() => validate(example, {}, false));
});
test("unresolved curriculum, failed attempt, and frozen cases", () => {
  const raw = replay(false);
  Object.assign(raw.activities[0], { topicId: null, status: "attempted" });
  assert.equal(validate(example, raw, false)[0].reason, "Choose room");
  raw.activities[0].topicId = "t1";
  assert.equal(
    score({ ...entry(), rows: validate(example, raw, false) }, ["s1/t2", "s2"])
      .wrong.length,
    1,
  );
  assert.equal(new Set(cases.slice(1).map((c) => c.text)).size, 30);
});
