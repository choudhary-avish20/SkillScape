import test from "node:test";
import assert from "node:assert/strict";
import { groupTopics, achievement, unpack } from "../src/journal/plan.ts";
test("units occupy floors and long courses group within six floors", () => {
  const units = Array.from({ length: 10 }, (_, i) => ({
    name: "Unit " + i,
    lines: "A\nB\nC\nD\nE\nF\nG\nH",
  }));
  const topics = groupTopics(units);
  assert.equal(topics.length, 80);
  assert.equal(new Set(topics.map((t) => t.room)).size, 24);
  assert.equal(topics.at(-1)?.room, 23);
  assert.equal(groupTopics(units.slice(0, 3))[16].room, 16);
  assert.equal(
    groupTopics(units.slice(0, 3).map((u) => ({ ...u, lines: "A\nB" })))[4]
      .room,
    8,
  );
  assert.equal(
    new Set(
      groupTopics([
        { name: "One", lines: units.map((u) => u.lines).join("\n") },
      ]).map((t) => t.room),
    ).size,
    24,
  );
  assert.deepEqual(
    unpack(topics.map((t, i) => ({ ...t, id: String(i) }))),
    units,
  );
});
test("sharing a room does not share completion", () => {
  const plan = ["a", "b"].map((id) => ({
    id,
    title: id,
    unit: "First",
    room: 0,
  }));
  assert.equal(achievement(plan, new Set(["a"])).complete, false);
  assert.equal(achievement(plan, new Set(["a", "b"])).complete, true);
});
