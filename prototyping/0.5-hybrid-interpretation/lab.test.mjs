import { test } from "node:test";
import assert from "node:assert/strict";
import { validate, rank, catalog } from "./engine.ts";
import { prompt, validate as baseline } from "./baseline.ts";
const text = "Studied classes and inheritance\nआज   painting की";
const row = {
  action: "classes",
  status: "practised",
  progress: "",
  blocker: "",
  intention: "",
  evidence: "Studied classes and inheritance",
};
const run = (...activities) => validate(text, JSON.stringify({ activities }));
test("literal span and malformed sibling", () => {
  const rows = run(
    row,
    null,
    { ...row, evidence: "आज painting की" },
    { ...row, evidence: "other" },
  );
  assert.ok(rows[0].item);
  assert.match(rows[1].error, /action/);
  assert.equal(rows[2].item.evidence, "आज   painting की");
  assert.ok(rows[3].error);
  assert.throws(() => validate(text, "{"));
  assert.throws(() => validate(text, "{}"));
  assert.deepEqual(run(), []);
});
test("catalogue changes, ambiguity and order", () => {
  for (const mode of ["Standard", "No OOP", "Overlap"]) {
    const skills = catalog(mode);
    const result = rank(row, skills);
    assert.equal(
      result.id,
      mode === "Standard" ? "Python" : mode === "Overlap" ? "" : "Code",
    );
    assert.deepEqual(result, rank(row, skills.reverse()));
  }
  assert.equal(
    rank({ ...row, status: "planned" }, catalog("")).reason,
    "Excluded",
  );
  assert.equal(
    rank({ ...row, action: "guitar", evidence: "played guitar" }, catalog(""))
      .reason,
    "Unassigned",
  );
});
test("frozen baseline rejects the full batch on unsupported evidence", () => {
  const skills = catalog("");
  const note = { requestId: "lab", text };
  assert.match(JSON.stringify(prompt(note, skills)), /candidates/);
  assert.throws(() =>
    baseline(
      {
        allocations: [
          {
            skill: "s0",
            topic: "",
            progress: "study",
            blocker: "",
            intention: "",
            evidence: "not there",
          },
        ],
      },
      note,
      skills,
    ),
  );
});
