import test from "node:test";
import assert from "node:assert/strict";
import {
  editReflection,
  restoreReflection,
  expiresAt,
} from "../src/journal/changes.ts";
import { construction, type Entry } from "../src/progress/construction.ts";
const note: Entry = {
  id: "note",
  skill_id: "a",
  created_at: "2026-01-01T00:00:00Z",
  deleted_at: null,
  body: "Initial",
  room: 8,
  topic_id: "x",
  milestone: true,
};
const course = {
  id: "a",
  name: "Python",
  started: true,
  roadmap: [
    { id: "x", unit: "One", title: "Types", room: 8 },
    { id: "y", unit: "One", title: "Loops", room: 8 },
  ],
};
const free = { id: "b", name: "Music", started: false, roadmap: null };
test("text-only edits preserve the original position and completion", () => {
  assert.deepEqual(editReflection(note, "  Revised\n", course, "x"), {
    body: "  Revised\n",
  });
  assert.throws(() => editReflection(note, "   ", course, "x"));
  assert.throws(() => editReflection(note, "text", course, ""));
});
test("moving across skills or shared rooms never transfers completion", () => {
  const moved = { ...note, ...editReflection(note, note.body, free, "") };
  assert.equal(moved.milestone, false);
  assert.equal(moved.topic_id, null);
  assert.equal(construction("a", [moved]).count, 0);
  assert.deepEqual(construction("b", [moved]).rooms[0].ids, ["note"]);
  const back = { ...moved, ...editReflection(moved, moved.body, course, "x") };
  assert.deepEqual(construction("a", [back]).rooms[8].ids, ["note"]);
  assert.equal(editReflection(note, note.body, course, "y").milestone, false);
});
test("restoring preserves the original contribution without duplicating topic completion", () => {
  const trashed = { ...note, deleted_at: "2026-02-01T00:00:00Z" };
  assert.equal(expiresAt(trashed), Date.parse("2026-03-03T00:00:00Z"));
  assert.equal(construction("a", [trashed]).count, 0);
  assert.deepEqual({ ...trashed, ...restoreReflection(trashed, []) }, note);
  assert.equal(
    restoreReflection(trashed, [{ ...note, id: "new" }]).milestone,
    false,
  );
});
