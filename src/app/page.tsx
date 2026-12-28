"use client";
import { quotes } from "../journal/proposals";
import { Review, interpret, type ReviewState } from "../journal/Review";
import { Identity, Sheet, Modal } from "./overlays";
import {
  BookOpen,
  Mic,
  Plus,
  PanelLeft,
  House,
  Building2,
  Trees,
  Feather,
  ArrowLeft,
} from "lucide-react";
import { citySites } from "../world/layout";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
const City = dynamic(() => import("../world/City"), { ssr: false });
import { styles, palettes, type Choice } from "../world/design";
import { Builder, Progress } from "../journal/PlanControls";
import type { Topic } from "../journal/plan";
import { Recorder } from "../journal/Recorder";
import { History } from "../journal/History";
import type { Change } from "../journal/changes";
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
    <main className={user ? "city-app" : "welcome"}>
      {!user && (
        <header>
          <strong>SkillScape</strong>
        </header>
      )}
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
  roadmap: Topic[] | null;
  started: boolean;
};
function Journal({ user }: { user: string }) {
  const db = client!;
  const [panel, setPanel] = useState<
    "journal" | "curriculum" | "design" | "new" | null
  >(null);
  const [sidebar, setSidebar] = useState(() => window.innerWidth >= 900);
  const [composing, compose] = useState(false);
  const [focused, focus] = useState<number>();
  const [stage, step] = useState(0);
  const [candidate, plan] = useState<
    { id: string; name: string; plot: number; roadmap: Topic[] | null } & Choice
  >();
  const [planned, planMode] = useState(false);
  const [editing, edit] = useState(false);
  const [topicId, choose] = useState("");
  const [preview, previewDesign] = useState<Choice>();
  const [fresh, markFresh] = useState<string>();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, select] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, report] = useState("");
  const [voice, showVoice] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcript, keepTranscript] = useState("");
  const [draft, setDraft] = useState("");
  const [destination, target] = useState<{ skill: string; topic: string }>();
  const [review, setReview] = useState<ReviewState>();
  const journalSkill = skills.find((s) => s.id === review?.skill);
  const journalTopic = journalSkill?.roadmap?.find(
    (t) => t.id === review?.topic,
  );
  const canSave =
    journalSkill &&
    (!journalSkill.roadmap || journalTopic) &&
    (!review?.rows.some((r) => r.evidence) || review.included.length > 0);
  const scope = skills.find((s) => s.id === destination?.skill);
  const [request, setRequest] = useState("");
  const skill = skills.find((s) => s.id === selected) ?? skills[0];
  const [world, setWorld] = useState<{
    seed: string;
    generator_version: number;
  }>();
  async function load() {
    const { data } = await db
      .from("skills")
      .select("id,name,plot,roadmap,design,palette,started")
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
        .order("created_at", { ascending: false })
        .order("id")
        .range(all.length, all.length + 499)
        .throwOnError();
      all.push(...data);
      if (data.length < 500) break;
    }
    setEntries(all);
  }
  async function updateEntry(entry: Entry, patch: Change) {
    setBusy(true);
    report("");
    try {
      let query = db
        .from("entries")
        .update(patch)
        .eq("owner_id", user)
        .eq("id", entry.id)
        .eq("skill_id", entry.skill_id)
        .eq("milestone", entry.milestone);
      query = entry.deleted_at
        ? query.eq("deleted_at", entry.deleted_at)
        : query.is("deleted_at", null);
      if (entry.topic_id) query = query.eq("topic_id", entry.topic_id);
      const { data } = await query.select("*").maybeSingle().throwOnError();
      if (!data)
        throw Error(
          "This reflection changed or expired. Refresh to see the latest journal.",
        );
      markFresh(undefined);
      setEntries((rows) => rows.map((e) => (e.id === entry.id ? data : e)));
      if (data.topic_id)
        setSkills((list) =>
          list.map((s) =>
            s.id === data.skill_id ? { ...s, started: true } : s,
          ),
        );
    } finally {
      setBusy(false);
    }
  }

  const topic =
    skill?.roadmap?.find((t) => t.id === topicId) ?? skill?.roadmap?.[0];
  const city = construction(skill?.id ?? "", entries);
  const { vacant } = citySites(skills);
  function close() {
    if (busy) return;
    setPanel(null);
    previewDesign(undefined);
    edit(false);
    report("");
    focus(undefined);
    plan(undefined);
    step(0);
    planMode(false);
  }
  function inspect(s: Skill) {
    if (busy || editing || panel === "new") return;
    report("");
    previewDesign(undefined);
    select(s.id);
    choose("");
    focus(s.plot);
    setPanel("journal");
    setSidebar(false);
  }
  function begin() {
    close();
    setPanel("new");
    setSidebar(false);
  }
  function startVoice() {
    showVoice(true);
    if (!draft && !transcript)
      target({
        skill: panel && skill ? skill.id : "",
        topic: panel ? topicId : "",
      });
    compose(true);
    setSidebar(false);
    report("");
  }
  function startJournal() {
    showVoice(false);
    report("");
    if (!draft && !transcript && skill)
      target({ skill: panel ? skill.id : "", topic: panel ? topicId : "" });
    compose(true);
    setSidebar(false);
  }
  function prepare(form: HTMLFormElement, roadmap: Topic[] | null) {
    if (!form.reportValidity()) return;
    const name = String(new FormData(form).get("name")).trim();
    if (!name) return report("Enter a skill name.");
    plan({
      id: candidate?.id ?? crypto.randomUUID(),
      name,
      plot: candidate?.plot ?? vacant[0],
      roadmap,
      design: candidate?.design ?? "brick",
      palette: candidate?.palette ?? "clay",
    });
    step(1);
    report("");
    focus(undefined);
  }
  function create() {
    if (!candidate) return;
    void run(async () => {
      await db
        .from("worlds")
        .upsert({ owner_id: user }, { ignoreDuplicates: true })
        .throwOnError();
      await db
        .from("skills")
        .insert({ ...candidate, owner_id: user })
        .throwOnError();
      await load();
      select(candidate.id);
      setPanel("journal");
      focus(candidate.plot);
      plan(undefined);
      step(0);
      planMode(false);
      choose("");
    });
  }
  const visible =
    preview && skill
      ? skills.map((s) => (s.id === skill.id ? { ...s, ...preview } : s))
      : skills;
  const placing =
    stage === 1 && candidate
      ? {
          plot: candidate.plot,
          choose: (plot: number) => plan({ ...candidate, plot }),
        }
      : undefined;
  return (
    <div
      className={
        "city-shell" +
        (panel ? " has-panel" : "") +
        (sidebar ? " has-sidebar" : "")
      }
    >
      <div className="sky" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} />
        ))}
      </div>
      <City
        seed={world?.seed ?? user}
        version={world?.generator_version ?? 1}
        skills={visible}
        entries={entries}
        active={panel === "new" ? "" : (skill?.id ?? "")}
        fresh={fresh}
        focus={focused}
        reset={() => focus(undefined)}
        placing={placing}
        sample={stage === 2 ? candidate : undefined}
        pick={(id) => {
          const s = skills.find((s) => s.id === id);
          if (s) inspect(s);
        }}
      />
      <Identity user={user} logout={() => void db.auth.signOut()} />
      {!panel && (
        <>
          <button
            className="card skill-toggle"
            aria-expanded={sidebar}
            onClick={() => setSidebar(!sidebar)}
          >
            <PanelLeft /> Skills <span>{skills.length}</span>
          </button>
          {sidebar && (
            <aside className="skills card" aria-label="My skills">
              <div className="row">
                <h2>Skills</h2>
                <button
                  className="icon"
                  aria-label="Collapse skills"
                  onClick={() => setSidebar(false)}
                >
                  <PanelLeft />
                </button>
              </div>
              {skills.map((s) => {
                const Icon =
                  s.design === "timber"
                    ? Trees
                    : s.design === "glass"
                      ? Building2
                      : House;
                const count = entries.filter(
                  (e) => e.skill_id === s.id && !e.deleted_at,
                ).length;
                return (
                  <button
                    disabled={busy}
                    className="skill-item"
                    key={s.id}
                    onClick={() => inspect(s)}
                  >
                    <span className={s.design}>
                      <Icon />
                    </span>
                    <div>
                      <b>{s.name}</b>
                      <small>
                        {count} {count === 1 ? "reflection" : "reflections"}
                      </small>
                    </div>
                  </button>
                );
              })}
              <button className="add" disabled={busy} onClick={begin}>
                <Plus /> Add skill
              </button>
            </aside>
          )}
          <div className="dock">
            {skills.length ? (
              <>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={startJournal}
                >
                  <Feather />{" "}
                  {draft || transcript ? "Resume reflection" : "Journal entry"}
                </button>
                <button
                  className="card icon"
                  disabled={busy}
                  aria-label="Voice journal"
                  onClick={startVoice}
                >
                  <Mic />
                </button>
                <button
                  className="card icon"
                  disabled={busy}
                  aria-label="Add a skill"
                  onClick={begin}
                >
                  <Plus />
                </button>
              </>
            ) : (
              <button className="primary" disabled={busy} onClick={begin}>
                <Plus />
                Create your first skill
              </button>
            )}
          </div>
        </>
      )}
      {error && !composing && (
        <div role="alert" className="notice card">
          {error}
          <button
            className="plain"
            onClick={() => {
              report("");
              void run(load);
            }}
          >
            Reload
          </button>
        </div>
      )}
      {panel === "new" && (
        <Sheet
          title={["New skill", "Choose a plot", "Choose a design"][stage]}
          close={close}
          busy={busy}
        >
          <small>Step {stage + 1} of 3</small>
          <form
            hidden={stage !== 0}
            onSubmit={(e) => {
              e.preventDefault();
              if (!planned) prepare(e.currentTarget, null);
            }}
          >
            <label>
              Skill name
              <input
                name="name"
                required
                maxLength={100}
                placeholder="e.g. Watercolour"
              />
            </label>
            <label>
              Learning mode
              <select
                value={planned ? "course" : "free"}
                onChange={(e) => planMode(e.target.value === "course")}
              >
                <option value="free">Explore freely</option>
                <option value="course">Follow a curriculum</option>
              </select>
            </label>
            {planned ? (
              <Builder save={(items, form) => form && prepare(form, items)} />
            ) : (
              <button>Choose a plot</button>
            )}
          </form>
          {candidate && stage > 0 && (
            <>
              <h3 className="site-name">{candidate.name}</h3>
              {placing ? (
                <>
                  <p>Pick a numbered site on the island or choose one here.</p>
                  <label>
                    Plot
                    <select
                      value={candidate.plot}
                      onChange={(e) => placing.choose(+e.target.value)}
                    >
                      {vacant.map((i) => (
                        <option key={i} value={i}>
                          Plot {i + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              ) : (
                <>
                  <div className="choices">
                    <label>
                      Architecture
                      <select
                        value={candidate.design}
                        onChange={(e) =>
                          plan({ ...candidate, design: e.target.value })
                        }
                      >
                        <Options options={styles} />
                      </select>
                    </label>
                    <label>
                      Variant
                      <select
                        value={candidate.palette}
                        onChange={(e) =>
                          plan({ ...candidate, palette: e.target.value })
                        }
                      >
                        <Options options={palettes} />
                      </select>
                    </label>
                  </div>
                  <p>
                    Preview only. Your first reflection builds the first room.
                  </p>
                </>
              )}
              <div className="actions">
                <button
                  onClick={() => {
                    if (stage === 1) {
                      step(2);
                      focus(candidate.plot);
                    } else create();
                  }}
                >
                  {stage === 1 ? "Preview design" : "Create skill"}
                </button>
                <button
                  onClick={() => {
                    step(stage - 1);
                    focus(undefined);
                  }}
                >
                  <ArrowLeft size={16} /> Back
                </button>
              </div>
            </>
          )}
        </Sheet>
      )}
      {skill && panel && panel !== "new" && (
        <Sheet key={skill.id} title={skill.name} close={close} busy={busy}>
          <small>
            {styles[skill.design as keyof typeof styles]} · Plot{" "}
            {skill.plot + 1}
          </small>
          <div className="counts">
            {[
              [city.count, "Reflection"],
              [city.rooms.filter((r) => r.ids.length).length, "Room"],
              [city.floors, "Floor"],
            ].map(([n, label]) => (
              <div key={label}>
                <b>{n}</b>
                {label}
                {n === 1 ? "" : "s"}
              </div>
            ))}
          </div>
          <div className="panel-tabs">
            {(["journal", "curriculum", "design"] as const)
              .filter((t) => t !== "curriculum" || skill.roadmap)
              .map((t) => (
                <button
                  key={t}
                  disabled={editing}
                  aria-pressed={panel === t}
                  onClick={() => {
                    previewDesign(undefined);
                    setPanel(t);
                  }}
                >
                  {t}
                </button>
              ))}
          </div>
          {panel === "design" && (
            <>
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
                    <button onClick={() => previewDesign(undefined)}>
                      Cancel
                    </button>
                  </div>
                )}
                {!city.count && (
                  <small>
                    Save your first reflection to build a room on the
                    foundation.
                  </small>
                )}
              </div>
              <details key={`rename:${skill.id}`}>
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
            </>
          )}
          {panel === "curriculum" && (
            <>
              {" "}
              {skill.roadmap && topic && (
                <>
                  {editing ? (
                    <Builder
                      initial={skill.roadmap}
                      cancel={() => edit(false)}
                      save={(roadmap) =>
                        void run(async () => {
                          await db
                            .from("skills")
                            .update({ roadmap })
                            .eq("id", skill.id)
                            .eq("started", false)
                            .select("id")
                            .single()
                            .throwOnError();
                          await load();
                          edit(false);
                        })
                      }
                    />
                  ) : (
                    <>
                      {skill.started ? (
                        <small>Curriculum locked after first reflection</small>
                      ) : (
                        <button
                          type="button"
                          disabled={!!draft}
                          onClick={() => edit(true)}
                        >
                          Edit curriculum
                        </button>
                      )}
                      <Progress
                        plan={skill.roadmap}
                        entries={entries.filter(
                          (e) => e.skill_id === skill.id && !e.deleted_at,
                        )}
                        topic={topic}
                        choose={(id) => {
                          choose(id);
                        }}
                        toggle={(entry) =>
                          void updateEntry(entry, {
                            milestone: !entry.milestone,
                          }).catch((e) => report(e.message))
                        }
                      />
                    </>
                  )}
                </>
              )}
            </>
          )}
          {!editing && panel !== "design" && (
            <button className="write" onClick={startJournal}>
              <BookOpen size={18} />{" "}
              {draft || transcript ? "Resume reflection" : "Add reflection"}
            </button>
          )}
          {!editing && panel !== "design" && (
            <button className="plain voice-link" onClick={startVoice}>
              <Mic /> Voice reflection
            </button>
          )}
          {panel === "journal" && (
            <History
              key={skill.id}
              skill={skill}
              skills={skills}
              entries={entries}
              save={updateEntry}
            />
          )}
        </Sheet>
      )}
      {skills.length > 0 && composing && (
        <Modal
          title={review ? "Review reflection" : "Journal entry"}
          busy={busy}
          close={() => {
            compose(false);
            setRecording(false);
            report("");
          }}
        >
          {error && <p role="alert">{error}</p>}
          {voice && !review && (
            <Recorder
              onActive={setRecording}
              onText={(text) => {
                setDraft((prev) => (prev ? prev + "\n" + text : text));
                keepTranscript((prev) => (prev ? prev + "\n" + text : text));
                showVoice(false);
              }}
            />
          )}
          {transcript && (
            <>
              <details>
                <summary>Original transcript</summary>
                <p className="excerpt">{transcript}</p>
              </details>
              <small>
                The original transcript will be saved alongside your reflection.
              </small>
            </>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (busy || recording || !draft.trim()) return;
              if (!review) {
                showVoice(false);
                void run(async () => {
                  setReview(
                    await interpret(
                      draft,
                      scope?.id ?? "",
                      scope?.roadmap?.find((t) => t.id === destination?.topic)
                        ?.id ?? "",
                    ),
                  );
                  setRequest(crypto.randomUUID());
                });
                return;
              }
              if (!canSave || !journalSkill) return;
              const room = journalTopic?.room ?? null;
              const evidence = quotes(review);
              void run(async () => {
                const { data: inserted } = await db
                  .from("entries")
                  .upsert(
                    {
                      id: request,
                      skill_id: journalSkill.id,
                      body: draft,
                      progress: review.fields.progress.trim() || null,
                      blocker: review.fields.blocker.trim() || null,
                      intention: review.fields.intention.trim() || null,
                      evidence: evidence[0] ?? null,
                      ...(evidence.length > 1
                        ? { evidence_spans: evidence }
                        : {}),
                      ...(transcript ? { transcript } : {}),
                      room,
                      topic_id: journalTopic?.id ?? null,
                    },
                    { ignoreDuplicates: true },
                  )
                  .select("*")
                  .maybeSingle()
                  .throwOnError();
                if (inserted) {
                  const reduced = window.matchMedia(
                    "(prefers-reduced-motion: reduce)",
                  ).matches;
                  markFresh(reduced ? undefined : inserted.id);
                  setEntries((rows) => [inserted, ...rows]);
                  if (journalTopic)
                    setSkills((list) =>
                      list.map((s) =>
                        s.id === journalSkill.id ? { ...s, started: true } : s,
                      ),
                    );
                } else {
                  markFresh(undefined);
                  await load();
                }
                setDraft("");
                keepTranscript("");
                showVoice(false);
                target(undefined);
                setReview(undefined);
                select(journalSkill.id);
                choose(journalTopic?.id ?? "");
                compose(false);
                setPanel(null);
                focus(journalSkill.plot);
                setSidebar(false);
              });
            }}
          >
            {review ? (
              <>
                <details>
                  <summary>Full reflection</summary>
                  <p className="excerpt">{draft}</p>
                </details>
                <Review
                  skills={skills}
                  value={review}
                  change={(next) => {
                    setReview(next);
                    report("");
                  }}
                />
                <button disabled={!canSave || busy}>Save reflection</button>
                <button
                  type="button"
                  className="plain"
                  onClick={() => {
                    setReview(undefined);
                    report("");
                  }}
                >
                  Edit reflection
                </button>
              </>
            ) : (
              <>
                <label>
                  Look for practice in
                  <select
                    value={scope?.id ?? ""}
                    onChange={(e) =>
                      target({ skill: e.target.value, topic: "" })
                    }
                  >
                    <option value="">All skills</option>
                    {skills.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                {scope?.roadmap && (
                  <label>
                    Topic
                    <select
                      value={destination?.topic ?? ""}
                      onChange={(e) =>
                        target({ skill: scope.id, topic: e.target.value })
                      }
                    >
                      <option value="">All topics</option>
                      {scope.roadmap.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.unit} · {t.title}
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
                    onChange={(e) => setDraft(e.target.value)}
                  />
                </label>
                <small>
                  Sarvam classifies excerpts from your reflection. SkillScape
                  matches them to your skills locally. Your city changes only
                  after saving.
                </small>
                <button
                  disabled={
                    busy ||
                    recording ||
                    !draft.trim() ||
                    transcript.length > 12000
                  }
                >
                  {busy ? "Reading reflection…" : "Review reflection"}
                </button>
                {!voice && !transcript && (
                  <button
                    className="plain voice-link"
                    type="button"
                    onClick={() => showVoice(true)}
                  >
                    <Mic /> Record instead
                  </button>
                )}
                {transcript && (
                  <button
                    className="plain"
                    type="button"
                    onClick={() => {
                      keepTranscript("");
                      setRequest(crypto.randomUUID());
                    }}
                  >
                    Remove original transcript
                  </button>
                )}
              </>
            )}{" "}
          </form>
        </Modal>
      )}
    </div>
  );
}
