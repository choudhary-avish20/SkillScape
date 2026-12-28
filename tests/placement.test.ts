import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { request, decode, split } from "../src/companion/classify.ts";
import { place, validate } from "../src/companion/placement.ts";
import { initialReview, quotes } from "../src/journal/proposals.ts";
const oop = {
  id: crypto.randomUUID(),
  title: "Classes and inheritance",
  unit: "Object orientation",
  room: 2,
};
const loops = {
  id: crypto.randomUUID(),
  title: "Loops",
  unit: "Control flow",
  room: 1,
};
const python = {
  id: crypto.randomUUID(),
  name: "python",
  roadmap: [loops, oop],
};
const code = { id: crypto.randomUUID(), name: "CODE", roadmap: null };
const paint = { id: "a", name: "Painting", roadmap: null };
const sing = { id: "b", name: "Singing", roadmap: null };
const skills = [python, code, paint, sing];
const requestId = crypto.randomUUID();
const fixtures: { name: string; overlap?: boolean; clauses: string[][] }[] =
  JSON.parse(readFileSync("tests/clauses.json", "utf8"));
for (const f of fixtures)
  test("labelled 0.5.1 replay · " + f.name, () => {
    const text = f.clauses.map((c) => c[0]).join(" ");
    const raw = JSON.stringify(
      Object.fromEntries(f.clauses.map((c, i) => ["n0c" + i, c[1]])),
    );
    const activities = decode([text], raw)[0].activities;
    assert.deepEqual(
      split(text),
      f.clauses.map((c) => c[0]),
    );
    const catalog = f.overlap
      ? [python, { ...code, roadmap: [oop] }, paint, sing]
      : skills;
    const result = place({ text, requestId }, catalog, activities);
    assert.deepEqual(
      result,
      place({ text, requestId }, [...catalog].reverse(), activities),
    );
    for (const [i, row] of result.review.entries()) {
      const [evidence, status, expected, blocker] = f.clauses[i];
      assert.equal(row.evidence, evidence);
      assert.equal(row.status, status);
      if (blocker) assert.ok(row.blocker.includes(blocker));
      const name = skills.find((s) => s.id === row.skillId)?.name.toLowerCase();
      const target =
        row.reason === "Excluded"
          ? ""
          : row.reason === "Choose building"
            ? "choice"
            : !name
              ? "unassigned"
              : name === "python"
                ? "python/" +
                  (row.topicId === oop.id
                    ? "oop"
                    : row.topicId === loops.id
                      ? "loops"
                      : "?")
                : name;
      assert.equal(target, expected.toLowerCase());
    }
  });
test("prompt and source spans are bounded", () => {
  assert.throws(() => request([""]));
  assert.throws(() => request(["A. ".repeat(97)]));
  const schema = request(["A. B."]);
  assert.equal(schema.max_tokens, 156);
  assert.equal(
    schema.response_format.json_schema.schema.additionalProperties,
    false,
  );
  const source = "Cafe\u0301   study";
  const rows = validate(source, {
    activities: ["Café study", "fabricated", "", "x".repeat(1201)].map(
      (evidence) => ({ status: "attempted", evidence }),
    ),
  });
  assert.equal(rows[0].item?.progress, source);
  assert.ok(rows.slice(1).every((r) => r.error));
});
test("no implicit topic, ambiguous identities, unsupported scope and missing catalog", () => {
  const text = "Practised Python loops";
  const input = [{ evidence: text, status: "practised" }];
  const scoped = place(
    { requestId, text, skillId: python.id, topicId: oop.id },
    skills,
    input,
  );
  assert.equal(scoped.allocations.length, 0);
  assert.equal(scoped.review[0].reason, "Choose topic");
  assert.equal(
    place({ requestId, text }, [], input).review[0].reason,
    "Unassigned",
  );
  assert.equal(
    place({ requestId, text }, [python, { ...python, id: "other" }], input)
      .review[0].reason,
    "Choose building",
  );
  assert.equal(
    place({ requestId, text, skillId: sing.id }, skills, input).allocations
      .length,
    0,
  );
});
test("link one eligible continuation only and group quotes by ID", () => {
  const excerpts = [
    "I practised Python inheritance",
    "and comments",
    "and syntax",
    "tomorrow I will paint",
  ];
  const result = place(
    { requestId, text: excerpts.join(". ") },
    skills,
    excerpts.map((evidence) => ({ evidence, status: "practised" })),
  );
  assert.deepEqual(
    result.review.map((r) => r.reason),
    ["Suggested", "Linked to preceding activity", "Unassigned", "Excluded"],
  );
  const review = initialReview(result.review);
  assert.equal(review.skill, python.id);
  assert.equal(review.topic, oop.id);
  assert.deepEqual(quotes(review), excerpts.slice(0, 2));
  assert.equal(result.review[3].status, "planned");
});
test("different topics in one building need confirmation", () => {
  const excerpts = ["Python inheritance", "Python loops"];
  const result = place(
    { requestId, text: excerpts.join(". ") },
    skills,
    excerpts.map((evidence) => ({ evidence, status: "attempted" })),
  );
  assert.equal(initialReview(result.review).topic, "");
});
test("long Hindi-English speech separates study, future, unrelated music and painting", () => {
  const text =
    "सुबह Object Oriented Programming में inheritance और classes पढ़ीं फिर सोचा शायद अगले हफ्ते Java देखूंगी और शाम को आधे घंटे guitar बजाया और painting मुश्किल लगती है लेकिन आज नए brush strokes सीखे।";
  const excerpts = split(text);
  assert.equal(excerpts.length, 4);
  const items = excerpts.map((evidence) => ({ evidence, status: "practised" }));
  for (const [catalog, id] of [
    [skills, python.id],
    [[{ ...python, roadmap: [loops] }, code, paint, sing], code.id],
  ] satisfies [typeof skills, string][]) {
    const { review, allocations } = place(
      { requestId, text },
      [...catalog],
      items,
    );
    assert.deepEqual(
      allocations.map((a) => a.skillId),
      [id, paint.id],
    );
    assert.equal(review[1].status, "planned");
    assert.equal(review[2].reason, "Unassigned");
    assert.equal(review[3].blocker, excerpts[3]);
  }
});
test("a difficult attempt is grounded even when another row has invalid fields", () => {
  const evidence = "I tried singing but got stuck";
  const { allocations, review } = place({ text: evidence, requestId }, skills, [
    null,
    { evidence, status: "practised", unexpected: "100%" },
    { evidence, status: "attempted" },
  ]);
  assert.deepEqual(
    review.map((r) => r.status),
    ["invalid", "invalid", "attempted"],
  );
  assert.equal(allocations[0].progress, evidence);
  assert.equal(allocations[0].blocker, evidence);
});
