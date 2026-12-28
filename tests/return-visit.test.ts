import test from "node:test";
import assert from "node:assert/strict";
import { construction, type Entry } from "../src/progress/construction.ts";
import { returnVisit } from "../src/journal/return-visit.ts";

const note = {
  id: "note",
  body: "Loops पढ़े, nested loops अभी भी मुश्किल हैं",
  created_at: "2026-12-01T12:00:00Z",
  deleted_at: null,
  undone: false,
};
const entry: Entry = {
  ...note,
  id: "entry",
  note_id: note.id,
  skill_id: "python",
  room: 0,
  topic_id: "loops",
  milestone: false,
  blocker: "nested loops अभी भी मुश्किल हैं",
};
const now = Date.parse(note.created_at) + 48 * 3600000;
test("return after 48 hours quotes the saved question and preserves the skyline after months", () => {
  const entries = [
    entry,
    ...Array.from({ length: 25 }, (_, i) => ({
      ...entry,
      id: "room" + i,
      room: i % 24,
      blocker: null,
    })),
  ];
  const skyline = construction("python", entries);
  assert.equal(returnVisit([], [], now), undefined);
  assert.equal(returnVisit(entries, [note], now - 1), undefined);
  assert.equal(returnVisit(entries, [note], now)?.blocker, entry.blocker);
  assert.equal(
    returnVisit(entries, [note], now + 180 * 86400000)?.note_id,
    note.id,
  );
  assert.deepEqual(construction("python", entries), skyline);
});
test("a recent manual note without placements restarts the gap", () => {
  const recent = {
    ...note,
    id: "recent",
    created_at: new Date(now - 1).toISOString(),
  };
  assert.equal(returnVisit([entry], [note, recent], now), undefined);
  assert.equal(
    returnVisit(
      [entry],
      [note, { ...recent, deleted_at: recent.created_at }],
      now,
    ),
    entry,
  );
});
test("skip absent, undone, deleted, edited and completed sources", () => {
  for (const notes of [
    [],
    [{ ...note, undone: true }],
    [{ ...note, deleted_at: note.created_at }],
    [{ ...note, body: "Updated" }],
  ]) {
    assert.equal(returnVisit([entry], notes, now), undefined);
  }
  for (const patch of [
    { deleted_at: note.created_at },
    { blocker: " " },
    { milestone: true },
  ]) {
    assert.equal(returnVisit([{ ...entry, ...patch }], [note], now), undefined);
  }
  assert.equal(
    returnVisit(
      [entry, { ...entry, id: "done", milestone: true, blocker: null }],
      [note],
      now,
    ),
    undefined,
  );
});
test("latest difficulty wins regardless of order, including legacy entries", () => {
  const old = {
    ...entry,
    id: "older",
    note_id: null,
    created_at: "2026-11-15T00:00:00Z",
  };
  assert.equal(returnVisit([old, entry], [note], now), entry);
  assert.equal(returnVisit([old], [], now), old);
  assert.equal(
    returnVisit(
      [{ ...old, created_at: new Date(now).toISOString() }, entry],
      [note],
      now,
    ),
    undefined,
  );
});
