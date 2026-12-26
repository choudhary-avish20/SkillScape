"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
const City = dynamic(() => import("../world/City"), { ssr: false });
import { styles, palettes, type Choice } from "../world/design";
import { client } from "../lib/supabase/client";
import { construction, type Entry } from "../progress/construction";

export default function Home() {
  const [user, setUser] = useState<string>();
  const [message, notify] = useState("");
  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_, session) => {
      setUser(session?.user.id);
      if (session) notify("");
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <main>
      <header>
        <strong>SkillScape</strong>
        {user && (
          <button onClick={() => client?.auth.signOut()}>Sign out</button>
        )}
      </header>
      {!client ? (
        <section>
          <h1>Connect your journal</h1>
          <p>
            Add your Supabase project URL and publishable key to .env.local and
            restart the app. See the README for setup.
          </p>
        </section>
      ) : user ? (
        <Journal key={user} user={user} />
      ) : (
        <section>
          <small>Practice journal</small>
          <h1>Your city tells your story.</h1>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const email = String(new FormData(e.currentTarget).get("email"));
              const { error } = await client!.auth.signInWithOtp({
                email,
                options: { emailRedirectTo: location.origin },
              });
              notify(error?.message ?? "Check your inbox for a sign-in link.");
            }}
          >
            <label>
              Email
              <input name="email" type="email" required />
            </label>
            <button>Email me a sign-in link</button>
          </form>
          <p role="status">{message}</p>
        </section>
      )}
    </main>
  );
}

function Options({ options }: { options: Record<string, string> }) {
  return Object.entries(options).map(([key, label]) => (
    <option key={key} value={key}>
      {label}
    </option>
  ));
}
type Skill = Choice & {
  id: string;
  name: string;
  plot: number;
  roadmap: string[] | null;
};
function Journal({ user }: { user: string }) {
  const db = client!;
  const [preview, previewDesign] = useState<Choice>();
  const [fresh, markFresh] = useState<string>();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, select] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, report] = useState("");
  const [draft, setDraft] = useState("");
  const [request, setRequest] = useState("");
  const skill = skills.find((s) => s.id === selected) ?? skills[0];
  const [world, setWorld] = useState<{
    seed: string;
    generator_version: number;
  }>();
  async function load() {
    const { data } = await db
      .from("skills")
      .select("id,name,plot,roadmap,design,palette")
      .eq("owner_id", user)
      .order("plot")
      .throwOnError();
    if (data.length) {
      const { data: world } = await db
        .from("worlds")
        .select("seed,generator_version")
        .eq("owner_id", user)
        .single()
        .throwOnError();
      await history();
      setWorld(world);
    }
    setSkills(data);
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    report("");
    try {
      await action();
    } catch (e) {
      report((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void run(load);
  }, [user]);
  async function history() {
    const all: Entry[] = [];
    for (;;) {
      const { data } = await db
        .from("entries")
        .select("*")
        .eq("owner_id", user)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .order("id")
        .range(all.length, all.length + 499)
        .throwOnError();
      all.push(...data);
      if (data.length < 500) break;
    }
    setEntries(all);
  }
  const city = construction(skill?.id ?? "", entries);
  return (
    <>
      <h1>{skill?.name ?? "Practice journal"}</h1>
      {world && skill && (
        <City
          seed={world.seed}
          version={world.generator_version}
          active={skill.id}
          entries={entries}
          fresh={fresh}
          skills={
            preview
              ? skills.map((s) =>
                  s.id === skill.id ? { ...s, ...preview } : s,
                )
              : skills
          }
          pick={(id) => {
            if (!draft && !busy && !preview) select(id);
          }}
        />
      )}
      <p role="alert">{error}</p>
      <fieldset disabled={busy}>
        {skill && (
          <div className="designer">
            <div className="choices">
              <label>
                Architecture
                <select
                  value={(preview ?? skill).design}
                  onChange={(e) =>
                    previewDesign({
                      design: e.target.value,
                      palette: (preview ?? skill).palette,
                    })
                  }
                >
                  <Options options={styles} />
                </select>
              </label>
              <label>
                Variant
                <select
                  value={(preview ?? skill).palette}
                  onChange={(e) =>
                    previewDesign({
                      palette: e.target.value,
                      design: (preview ?? skill).design,
                    })
                  }
                >
                  <Options options={palettes} />
                </select>
              </label>
            </div>
            {preview && (
              <div className="actions">
                <button
                  onClick={() =>
                    void run(async () => {
                      await db
                        .from("skills")
                        .update(preview)
                        .eq("owner_id", user)
                        .eq("id", skill.id)
                        .select("id")
                        .single()
                        .throwOnError();
                      setSkills((list) =>
                        list.map((s) =>
                          s.id === skill.id ? { ...s, ...preview } : s,
                        ),
                      );
                      previewDesign(undefined);
                    })
                  }
                >
                  Save design
                </button>
                <button onClick={() => previewDesign(undefined)}>Cancel</button>
              </div>
            )}
            {!city.count && (
              <small>
                Save your first reflection to build a room on the foundation.
              </small>
            )}
          </div>
        )}
        <fieldset disabled={!!preview}>
          <details open={!skill}>
            <summary>Add a skill</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const fields = new FormData(form);
                const name = String(fields.get("name")).trim();
                void run(async () => {
                  await db
                    .from("worlds")
                    .upsert({ owner_id: user }, { ignoreDuplicates: true })
                    .throwOnError();
                  const { data } = await db
                    .from("skills")
                    .insert({
                      owner_id: user,
                      name,
                      design: fields.get("design"),
                      palette: fields.get("palette"),
                      plot: (skills.at(-1)?.plot ?? -1) + 1,
                    })
                    .select("id")
                    .single()
                    .throwOnError();
                  await load();
                  select(data.id);
                  form.reset();
                });
              }}
            >
              <label>
                New skill
                <input
                  required
                  name="name"
                  maxLength={100}
                  placeholder="e.g. Watercolour"
                />
              </label>
              <div className="choices">
                <label>
                  Building
                  <select name="design">
                    <Options options={styles} />
                  </select>
                </label>
                <label>
                  Variant
                  <select name="palette">
                    <Options options={palettes} />
                  </select>
                </label>
              </div>
              <button disabled={!!draft}>Add skill</button>
            </form>
          </details>
          {skill && (
            <section>
              <label>
                Current skill
                <select
                  value={skill.id}
                  disabled={!!draft}
                  onChange={(e) => select(e.target.value)}
                >
                  {skills.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <details key={skill.id}>
                <summary>Rename skill</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const name = String(
                      new FormData(e.currentTarget).get("name"),
                    ).trim();
                    if (!name) return report("Enter a skill name.");
                    const panel = e.currentTarget.closest("details");
                    void run(async () => {
                      await db
                        .from("skills")
                        .update({ name })
                        .eq("owner_id", user)
                        .eq("id", skill.id)
                        .select("id")
                        .single()
                        .throwOnError();
                      await load();
                      if (panel) panel.open = false;
                    });
                  }}
                >
                  <label>
                    Skill name
                    <input
                      name="name"
                      required
                      maxLength={100}
                      defaultValue={skill.name}
                    />
                  </label>
                  <button>Save name</button>
                </form>
              </details>
              <p>
                {city.count} reflections ·{" "}
                {city.rooms.filter((r) => r.ids.length).length} rooms ·{" "}
                {city.floors} floors
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const room = skill.roadmap
                    ? Number(new FormData(e.currentTarget).get("room"))
                    : null;
                  void run(async () => {
                    const { data: inserted } = await db
                      .from("entries")
                      .upsert(
                        { id: request, skill_id: skill.id, body: draft, room },
                        { ignoreDuplicates: true },
                      )
                      .select("*")
                      .maybeSingle()
                      .throwOnError();
                    if (inserted) {
                      const reduced = window.matchMedia(
                        "(prefers-reduced-motion: reduce)",
                      ).matches;
                      document
                        .querySelector(".island")
                        ?.scrollIntoView({
                          block: "center",
                          behavior: "instant",
                        });
                      markFresh(reduced ? undefined : inserted.id);
                      setEntries((rows) => [inserted, ...rows]);
                    } else {
                      markFresh(undefined);
                      await history();
                    }
                    setDraft("");
                  });
                }}
              >
                {skill.roadmap && (
                  <label>
                    Topic
                    <select name="room">
                      {skill.roadmap.map((topic, i) => (
                        <option key={i} value={i}>
                          {topic}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  What did you practise?
                  <textarea
                    required
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      setRequest(crypto.randomUUID());
                    }}
                  />
                </label>
                <button disabled={!draft.trim()}>Save reflection</button>
              </form>
              {entries
                .filter((e) => e.skill_id === skill.id)
                .map((e) => (
                  <article key={e.id}>
                    <small>{new Date(e.created_at).toLocaleDateString()}</small>
                    <p>{e.body}</p>
                  </article>
                ))}
            </section>
          )}
        </fieldset>
      </fieldset>
    </>
  );
}
