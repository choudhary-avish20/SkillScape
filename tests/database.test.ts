import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
  await db.exec(`set role authenticated; set app.uid='${a}'; insert into worlds default values;
insert into skills(id,name,plot) values ('${skill}','Rust',0)`);
  const save = `insert into entries(id,skill_id,body) values ('${entry}','${skill}','original') on conflict(id) do nothing`;
  await db.exec(save);
  await db.exec(save);
  await assert.rejects(db.exec("update entries set room=1"));
  await db.exec("update skills set design='timber', palette='mist'");
  await db.exec("update skills set name='Renamed'");
  assert.deepEqual(
    (await db.query("select plot, design, palette from skills")).rows,
    [{ plot: 0, design: "timber", palette: "mist" }],
  );
  const read = async () => (await db.query("select body from entries")).rows;
  assert.deepEqual(await read(), [{ body: "original" }]);
  await db.exec(
    `set app.uid='${b}'; insert into worlds default values; update entries set body='changed'`,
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
