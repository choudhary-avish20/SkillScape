import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
test("journal ownership, retry, invalid writes and trash expiry", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const [a, b, skill, entry] = Array.from({ length: 4 }, () =>
    crypto.randomUUID(),
  );
  await db.exec(`create role authenticated; create role anon; create schema auth;
create table auth.users(id uuid primary key);
insert into auth.users values ('${a}'),('${b}');
create function auth.uid() returns uuid language sql as $$ select current_setting('app.uid')::uuid $$;
grant usage on schema auth to authenticated;`);
  await db.exec(
    readFileSync("supabase/migrations/20261225091259_journal.sql", "utf8"),
  );
  await db.exec(
    readFileSync("supabase/migrations/20261226073849_curriculum.sql", "utf8"),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20261226140049_reflection_infrastructure.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync("supabase/migrations/20261226164119_speech_usage.sql", "utf8"),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20261228132913_semantic_journal.sql",
      "utf8",
    ),
  );
  await db.exec(`set role authenticated; set app.uid='${a}'; insert into worlds default values;
insert into skills(id,name,plot) values ('${skill}','Rust',0)`);
  const course = crypto.randomUUID(),
    topic = crypto.randomUUID();
  const plan = JSON.stringify([
    { id: topic, unit: "Basics", title: "Types", room: 8 },
  ]);
  await db.exec(`insert into skills(id,name,plot,roadmap) values ('${course}','Python',1,'${plan}');
  update skills set roadmap=replace(roadmap::text,'Types','Loops')::jsonb where id='${course}'`);
  const add = (room: number) =>
    db.exec(
      `insert into entries(id,skill_id,body,topic_id,room) values(gen_random_uuid(),'${course}','practice','${topic}',${room})`,
    );
  await assert.rejects(add(1));
  await db.exec(`update skills set roadmap='${plan}' where id='${course}'`);
  await add(8);
  await db.exec(`update entries set milestone=true where topic_id='${topic}'`);
  assert.deepEqual(
    (await db.query("select room,milestone from entries")).rows,
    [{ room: 8, milestone: true }],
  );
  const change = `update skills set roadmap=replace(roadmap::text,'Types','Loops')::jsonb where id='${course}'`;
  await assert.rejects(db.exec(change), /locked/);
  await db.exec(
    `update entries set deleted_at=now() where topic_id='${topic}'`,
  );
  await assert.rejects(db.exec(change), /locked/);
  await assert.rejects(
    db.exec(`update skills set started=false where id='${course}'`),
    /locked/,
  );
  const save = `insert into entries(id,skill_id,body) values ('${entry}','${skill}','original') on conflict(id) do nothing`;
  await db.exec(save);
  await db.exec(save);
  await db.exec(
    `update entries set progress='attempted',evidence='original' where id='${entry}'`,
  );
  await assert.rejects(
    db.exec(`update entries set evidence='fabricated' where id='${entry}'`),
  );
  await db.exec(`update entries set body='edited' where id='${entry}'`);
  assert.deepEqual(
    (
      await db.query(
        `select progress,evidence from entries where id='${entry}'`,
      )
    ).rows,
    [{ progress: null, evidence: null }],
  );
  await db.exec(`update entries set body='original' where id='${entry}'`);
  await db.exec(
    `insert into interpretation_usage(request_id) values ('${entry}')`,
  );
  await assert.rejects(
    db.exec(`insert into interpretation_usage(request_id) values ('${entry}')`),
    /duplicate/,
  );
  await db.exec(
    "update interpretation_usage set outcome='ok',input_tokens=50; update interpretation_usage set outcome='invalid'",
  );
  assert.deepEqual(
    (await db.query("select outcome from interpretation_usage")).rows,
    [{ outcome: "ok" }],
  );
  await assert.rejects(
    db.exec(
      "insert into interpretation_usage(request_id,model) values(gen_random_uuid(),'unknown')",
    ),
  );
  await db.exec(
    "insert into interpretation_usage(request_id,model) values(gen_random_uuid(),'saaras:v4')",
  );
  await db.exec(
    "insert into interpretation_usage(request_id) select gen_random_uuid() from generate_series(1,4)",
  );
  await assert.rejects(
    db.exec(
      "insert into interpretation_usage(request_id) values(gen_random_uuid())",
    ),
    /limit reached/,
  );

  await assert.rejects(db.exec("update entries set room=1"));
  await db.exec("begin");
  await db.exec(`update entries set body='edited' where id='${entry}';
    update entries set skill_id='${course}', room=8,topic_id='${topic}',milestone=false where id='${entry}';
    update entries set milestone=true where id='${entry}';
    update entries set deleted_at=now() where id='${entry}'`);
  assert.equal(
    (await db.query("select * from entries where deleted_at is null")).rows
      .length,
    0,
  );
  await db.exec(`update entries set deleted_at=null where id='${entry}'`);
  assert.deepEqual(
    (
      await db.query(
        "select skill_id,body,room,milestone from entries where deleted_at is null",
      )
    ).rows,
    [{ skill_id: course, body: "edited", room: 8, milestone: true }],
  );
  await db.exec("rollback");
  await db.exec("update skills set design='timber', palette='mist'");
  await db.exec("update skills set name='Renamed'");
  assert.deepEqual(
    (await db.query("select plot, design, palette from skills where plot=0"))
      .rows,
    [{ plot: 0, design: "timber", palette: "mist" }],
  );
  const read = async () =>
    (await db.query("select body from entries where topic_id is null")).rows;
  assert.deepEqual(await read(), [{ body: "original" }]);
  await db.exec(
    `set app.uid='${b}'; insert into worlds default values; update entries set body='changed'`,
  );
  assert.deepEqual(
    (await db.query("select * from interpretation_usage")).rows,
    [],
  );
  assert.deepEqual(await read(), []);
  assert.deepEqual((await db.query("select * from skills")).rows, []);
  await assert.rejects(
    db.exec(
      `insert into entries(id,skill_id,body) values(gen_random_uuid(),'${skill}','foreign')`,
    ),
  );
  await db.exec(`set app.uid='${a}'`);
  assert.deepEqual(await read(), [{ body: "original" }]);
  await db.exec(
    "update entries set deleted_at=now(); update entries set deleted_at=null",
  );
  assert.deepEqual(await read(), [{ body: "original" }]);
  await db.exec(
    "reset role; alter table entries disable trigger validate_entry; update entries set deleted_at=now()-interval '31 days'; set role authenticated; update entries set deleted_at=null",
  );
  assert.deepEqual(await read(), []);
});

test("one growth per note and building, pending answers, undo and ownership", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const user = crypto.randomUUID(),
    other = crypto.randomUUID(),
    a = crypto.randomUUID(),
    b = crypto.randomUUID(),
    topic = crypto.randomUUID();
  await db.exec(
    `create role authenticated;create role anon;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${user}'),('${other}');create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;grant usage on schema auth to authenticated;`,
  );
  for (const file of readdirSync("supabase/migrations")
    .filter((x) => x.endsWith(".sql"))
    .sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  await db.exec(`set role authenticated;set app.uid='${user}';insert into worlds default values;
insert into skills(id,name,plot) values('${a}','Art',0);
insert into skills(id,name,plot,roadmap) values('${b}','Python',1,'[{"id":"${topic}","title":"Loops","unit":"Basics","room":6}]');
insert into journal_notes(id,body) values(gen_random_uuid(),'Art and loops');`);
  const work = { skillId: a, evidence: "Art", status: "practised" };
  const write = (rows: unknown[]) =>
    db.exec(`update journal_notes set observations='${JSON.stringify(rows)}'`);
  const count = async (n: number) =>
    assert.equal((await db.query("select * from entries")).rows.length, n);
  await write([
    work,
    work,
    { ...work, skillId: b },
    { ...work, status: "planned", skillId: b, topicId: topic },
  ]);
  await count(1);
  await write([work, { ...work, skillId: b, topicId: topic }]);
  await count(2);
  await write([{ ...work, skillId: b, topicId: topic }]);
  await count(1);
  assert.equal(
    (await db.query<{ room: number }>("select room from entries")).rows[0].room,
    6,
  );
  await db.exec("update journal_notes set undone=true");
  await count(0);
  await db.exec("update journal_notes set undone=false");
  await count(1);
  await db.exec(`set app.uid='${other}'`);
  await count(0);
  assert.equal((await db.query("select * from journal_notes")).rows.length, 0);
});
