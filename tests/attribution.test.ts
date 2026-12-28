import { pending as needsChoice } from "../src/journal/placement.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { validate } from "../src/companion/interpret.ts";
import { groupTopics } from "../src/journal/plan.ts";

// Synthetic provider output. Expected rooms and building names are independent labels.
// Each row gives the literal excerpt, status and temporary skill/topic codes.
type Row = [string, string, string?, string?];
type Case = [string, Row[], string[], string[], string[]?];
const cases: Case[] = [
  [
    "EN · later unit and freeform",
    [
      ["I studied Python inheritance", "practised", "s0", "t1"],
      ["I blended watercolours", "practised", "s1"],
    ],
    ["Python/4", "Painting"],
    [],
  ],
  [
    "EN · no work",
    [
      ["My friend played guitar", "mentioned", "s2"],
      ["I might paint tomorrow", "planned", "s1"],
    ],
    [],
    [],
  ],
  [
    "EN · overlap and clear work",
    [
      ["I tried extending a class", "attempted"],
      ["I practised guitar chords", "practised", "s2"],
    ],
    ["Guitar"],
    ["building"],
  ],
  [
    "EN · repeated building",
    [
      ["I drew a landscape", "practised", "s1"],
      ["I practised brush strokes", "practised", "s1"],
    ],
    ["Painting"],
    [],
  ],
  [
    "HI · negation",
    [
      ["आज गिटार नहीं बजाया", "skipped", "s2"],
      ["मैंने रंग मिलाए", "practised", "s1"],
    ],
    ["Painting"],
    [],
  ],
  [
    "HI · missing building",
    [
      ["मैंने तबला बजाया", "practised"],
      ["पाइथन में लूप लिखे", "practised", "s0", "t0"],
    ],
    ["Python/0"],
    ["building"],
  ],
  [
    "HI · effort",
    [
      ["गिटार पर नया कॉर्ड बजाने की कोशिश की", "attempted", "s2"],
      ["कल चित्र बनाऊँगा", "planned", "s1"],
    ],
    ["Guitar"],
    [],
  ],
  [
    "HI · no topic",
    [
      ["आज पाइथन पढ़ी", "practised", "s0"],
      ["शायद मैंने गिटार बजाया था", "uncertain", "s2"],
    ],
    [],
    ["topic"],
  ],
  [
    "Mixed · correction",
    [
      ["Painting nahi ki", "skipped", "s1"],
      ["actually guitar scales practice ki", "practised", "s2"],
    ],
    ["Guitar"],
    [],
  ],
  [
    "Mixed · two curricula",
    [
      ["Java mein inheritance padha", "practised", "s3", "t0"],
      ["Python में for loop लिखा", "practised", "s0", "t0"],
    ],
    ["Java/0", "Python/0"],
    [],
  ],
  [
    "Mixed · difficulty",
    [
      ["Python loops try kiye but stuck tha", "attempted", "s0", "t0"],
      ["painting कल करूँगा", "planned", "s1"],
    ],
    ["Python/0"],
    [],
  ],
  [
    "Mixed · partial failure",
    [
      ["Guitar practice ki", "practised", "s2"],
      ["Java पढ़ा", "practised", "s3", "t1"],
      ["Python padha", "practised", "s0", "t0"],
    ],
    ["Guitar"],
    [],
    ["destination", "claim"],
  ],
];

test("0.6 offline attribution with synthetic replies", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const user = crypto.randomUUID();
  await db.exec(`create role authenticated;create role anon;create schema auth;create table auth.users(id uuid primary key);
insert into auth.users values ('${user}');create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;grant usage on schema auth to authenticated;`);
  for (const file of readdirSync("supabase/migrations")
    .filter((x) => x.endsWith(".sql"))
    .sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  await db.exec(
    `set role authenticated;set app.uid='${user}';insert into worlds default values;`,
  );
  const skills = ["Python", "Painting", "Guitar", "Java"].map((name, i) => ({
    name,
    id: crypto.randomUUID(),
    roadmap:
      i === 0 || i === 3
        ? groupTopics([
            ...(i === 0 ? [{ name: "Basics", lines: "Loops" }] : []),
            { name: "OOP", lines: "Inheritance" },
          ]).map((topic) => ({ ...topic, id: crypto.randomUUID() }))
        : null,
  }));
  for (const [i, s] of skills.entries())
    await db.query(
      "insert into skills(id,name,plot,roadmap) values($1,$2,$3,$4)",
      [s.id, s.name, i, s.roadmap ? JSON.stringify(s.roadmap) : null],
    );
  for (const [name, rows, expected, pending, rejections = []] of cases)
    await t.test(name, async () => {
      const body = rows.map((r) => r[0]).join(". ");
      const activities = rows.map(
        ([evidence, status, skillId = null, topicId = null]) => ({
          evidence,
          status,
          skillId,
          topicId,
          progress: evidence === "Python padha" ? "Mastered Python" : null,
          blocker: null,
          intention: null,
        }),
      );
      const result = validate(body, { activities }, skills);
      assert.deepEqual(result.rejected, rejections);
      const choices = result.observations
        .filter((a) => needsChoice(a, skills))
        .map((a) => (a.skillId ? "topic" : "building"));
      assert.deepEqual(choices, pending);
      const id = crypto.randomUUID();
      await db.query("insert into journal_notes(id,body) values($1,$2)", [
        id,
        body,
      ]);
      for (let attempt = 0; attempt < 2; attempt++) {
        await db.query("update journal_notes set observations=$1 where id=$2", [
          JSON.stringify(result.observations),
          id,
        ]);
        const { rows: updates } = await db.query<{
          name: string;
          room: number | null;
          milestone: boolean;
        }>(
          "select s.name,e.room,e.milestone from entries e join skills s on s.id=e.skill_id where note_id=$1",
          [id],
        );
        assert.deepEqual(
          updates
            .map((u) => u.name + (u.room === null ? "" : "/" + u.room))
            .sort(),
          [...expected].sort(),
        );
        assert.ok(updates.every((u) => !u.milestone));
      }
    });
});
