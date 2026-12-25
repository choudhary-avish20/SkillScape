import test from "node:test";
import assert from "node:assert/strict";
import { construction } from "../src/progress/construction.ts";
const entries = Array.from({ length: 25 }, (_, i) => ({
  id: String(i),
  skill_id: "a",
  created_at: new Date(i * 1000).toISOString(),
  room: null,
  deleted_at: null,
  milestone: i === 24,
  body: "hello",
}));
const first = entries[0]!;
test("freeform boundaries, retries, milestones and continued practice", () => {
  for (const n of [0, 1, 4, 12, 24, 25]) {
    const rows = entries.slice(0, n);
    const result = construction("a", [...rows, ...rows].reverse());
    assert.equal(result.count, n);
    assert.equal(result.floors, Math.min(6, Math.ceil(n / 4)));
  }
  const city = construction("a", entries);
  assert.deepEqual(city.rooms[0]?.ids, ["0", "24"]);
  assert.equal(city.rooms[0]?.lights, 1);
  assert.deepEqual(city.milestones, ["24"]);
});
test("edit, transfer, compact and restore", () => {
  const original = construction("a", entries);
  assert.deepEqual(
    construction("a", [{ ...first, body: "changed" }, ...entries.slice(1)]),
    original,
  );
  for (const change of [{ deleted_at: "today" }, { skill_id: "b" }]) {
    const rows = [{ ...first, ...change }, ...entries.slice(1)];
    assert.deepEqual(construction("a", rows).rooms[0]?.ids, ["1"]);
    assert.equal(construction("b", rows).count, "skill_id" in change ? 1 : 0);
    assert.deepEqual(construction("a", [first, ...rows.slice(1)]), original);
  }
});
test("unit three first and repeat practice", () => {
  const city = construction(
    "a",
    entries.slice(0, 2).map((e) => ({ ...e, room: 8 })),
  );
  assert.ok(city.rooms.slice(0, 8).every((r) => r.scaffold));
  assert.equal(city.rooms[8]?.lights, 1);
  assert.equal(city.floors, 3);
});
