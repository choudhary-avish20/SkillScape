import test from "node:test";
import assert from "node:assert/strict";
import { request, decode, split } from "./classify.ts";
import { catalog, placements } from "./engine.ts";
import f from "./fixtures.json" with { type: "json" };
function run(text, mode = "Standard", reverse = false, tf = true) {
  const obj = Object.fromEntries(
    split(text).map((_, j) => ["n0c" + j, "practised"]),
  );
  const skills = catalog(mode);
  return placements(
    text,
    JSON.stringify(decode([text], JSON.stringify(obj))[0]),
    reverse ? skills.reverse() : skills,
    tf,
  );
}
test("synthetic boundaries preserve the original text and avoid crossing reflections", () => {
  for (const x of f)
    assert.deepEqual(
      split(x.clauses.map((c) => c[0]).join(" ")),
      x.clauses.map((c) => c[0]),
    );
  assert.deepEqual(
    request(["one", "two"]).response_format.json_schema.schema.required,
    ["n0c0", "n1c0"],
  );
});
test("invalid siblings and invented fields", () => {
  const a = { evidence: "Tried loops", status: "attempted" };
  const r = placements(
    a.evidence,
    JSON.stringify({
      activities: [
        a,
        { ...a, progress: "100%" },
        { ...a, evidence: "different" },
        null,
      ],
    }),
    catalog(""),
  );
  assert.equal(r[0].item.progress, a.evidence);
  assert.ok(r.slice(1).every((x) => x.error));
  assert.throws(() => decode(["a"], "{"));
});
test("confident misclassifications cannot override obvious non-practice", () => {
  for (const t of [
    "My friend studied Python",
    "I skipped painting",
    "Maybe I sang",
    "I will paint tomorrow",
  ])
    assert.equal(run(t)[0].match.reason, "Excluded");
});
test("technical context and unrelated activities", () => {
  const r = run(
    "Python object oriented programming. और साथ में constructors और comments पढ़े। played guitar. Java syntax",
  );
  assert.deepEqual(
    r.map((x) => x.match.id),
    ["Python", "Python", "", "Code"],
  );
  assert.equal(r[1].match.topic, "oop");
  assert.equal(run("Python practice")[0].match.reason, "Choose topic");
});
test("catalogue variants, order and lexical control", () => {
  for (const mode of ["Standard", "Overlap", "No OOP"])
    for (const reverse of [true, false])
      for (const tf of [true, false]) {
        const r = run(
          f[0].clauses.map((c) => c[0]).join(" "),
          mode,
          reverse,
          tf,
        );
        assert.deepEqual(
          r.map((x) => x.match.id),
          [
            mode === "Standard" ? "Python" : mode === "Overlap" ? "" : "Code",
            "",
            "",
            "Painting",
          ],
        );
      }
});
