"use client";
import { CityBoundary } from "./CityBoundary";
import { useKeys } from "./Keys";
import { ReturnVisit } from "../journal/ReturnVisit";
import { Replay, useReplay } from "../journal/Replay";
import { Summary } from "../journal/Summary";
import { Review, summary, type Note } from "../journal/Review";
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
  History as HistoryIcon,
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
import type { SupabaseClient } from "@supabase/supabase-js";
import { construction, type Entry } from "../progress/construction";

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
export default function Journal({
  user,
  client,
}: {
  user: string;
  client?: SupabaseClient;
}) {
  const { keys, manage, demo, send } = useKeys();
  const db = client!;
  const [panel, setPanel] = useState<
    "journal" | "curriculum" | "design" | "new" | null
  >(null);
  const [journalOnly, setJournalOnly] = useState(false);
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
  const [fresh, markFresh] = useState<string[]>();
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
  const [notes, setNotes] = useState<Note[]>([]);
  const player = useReplay(entries, notes, skills, keys.Sarvam);
  const [legacy, setLegacy] = useState<Entry>();
  const [book, showBook] = useState<string>();
  const [notice, announce] = useState<string>();
  const [working, processNotes] = useState<string[]>([]);
  const current = notes.find((n) => n.id === book);
  const recent = notes.find((n) => n.id === notice);
  const scope = skills.find((s) => s.id === destination?.skill);
  const [request, setRequest] = useState(() => crypto.randomUUID());
  async function refreshNotes() {
    if (demo) {
      setNotes(demo.notes);
      return;
    }
    const all: Note[] = [];
    for (;;) {
      const { data } = await db
        .from("journal_notes")
        .select("*")
        .eq("owner_id", user)
        .order("created_at", { ascending: false })
        .order("id")
        .range(all.length, all.length + 499)
        .throwOnError();
      all.push(...data);
      if (data.length < 500) break;
    }
    setNotes(all);
  }
  async function classify(id: string) {
    if (!keys.Gemini) return;
    processNotes((prev) => [...prev, id]);
    try {
      const note = demo?.notes.find((n) => n.id === id);
      const response = await send("/api/journal/interpret", {
        method: "POST",
        redirect: "error",
        headers: {
          "X-Gemini-Key": keys.Gemini,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id,
          requestId: crypto.randomUUID(),
          ...(demo && note
            ? {
                text: note.body,
                skills: demo.skills
                  .filter((s) => !note.scope_id || s.id === note.scope_id)
                  .map(({ id, name, roadmap }) => ({ id, name, roadmap })),
              }
            : {}),
        }),
        signal: AbortSignal.timeout(70000),
      });
      if (demo && note && response.ok) {
        const { observations, rejections } = await response.json();
        demo.patch(note, { observations, rejections });
      }
    } catch {
      /* The persisted note remains retryable. */
    } finally {
      try {
        await load(id);
      } catch {
        report("Saved. Refresh to see your journal.");
      }
      processNotes((prev) => prev.filter((n) => n !== id));
    }
  }
  function patch(n: Note, change: Partial<Note>) {
    void run(async () => {
      const { data } = demo
        ? { data: demo.patch(n, change) }
        : await db
            .from("journal_notes")
            .update(change)
            .eq("id", n.id)
            .eq("revision", n.revision)
            .select("*")
            .maybeSingle()
            .throwOnError();
      if (!data) {
        await load();
        throw Error("This note changed. Please check it again.");
      }
      setNotes((list) => list.map((item) => (item.id === n.id ? data : item)));
      announce(n.id);
      if (change.body) {
        showBook(undefined);
        if (demo) setEntries(demo.entries);
        void classify(n.id);
      } else await load(n.id);
    });
  }

  const skill = skills.find((s) => s.id === selected) ?? skills[0];
  const [world, setWorld] = useState<{
    seed: string;
    generator_version: number;
  }>();
  async function load(animate?: string) {
    if (demo) {
      await history(animate);
      setWorld({ seed: "sample-grove", generator_version: 1 });
      setNotes(demo.notes);
      setSkills(demo.skills);
      return;
    }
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
      await Promise.all([history(animate), refreshNotes()]);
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
  async function history(animate?: string) {
    const all: Entry[] = demo?.entries ?? [];
    while (!demo) {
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
    markFresh(
      animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? all
            .filter(
              (e) =>
                e.note_id === animate &&
                !entries.some((old) => old.id === e.id),
            )
            .map((e) => e.id)
        : undefined,
    );
    setEntries(all);
  }
  async function updateEntry(entry: Entry, patch: Change) {
    setBusy(true);
    report("");
    try {
      if (demo) {
        demo.entries = demo.entries.map((e) =>
          e.id === entry.id ? { ...e, ...patch } : e,
        );
        setEntries(demo.entries);
        markFresh(undefined);
        return;
      }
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
  function focusSkills() {
    requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>(".skill-toggle")?.focus(),
    );
  }
  function collapseSkills() {
    setSidebar(false);
    focusSkills();
  }
  function close() {
    if (busy) return;
    focusSkills();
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
      if (demo) demo.saveSkill({ ...candidate, started: false });
      else {
        await db
          .from("worlds")
          .upsert({ owner_id: user }, { ignoreDuplicates: true })
          .throwOnError();
        await db
          .from("skills")
          .insert({ ...candidate, owner_id: user })
          .throwOnError();
      }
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
      onKeyDown={(event) => {
        if (
          event.key !== "Escape" ||
          event.defaultPrevented ||
          document.querySelector("dialog[open]")
        )
          return;
        if (panel) close();
        else if (sidebar) collapseSkills();
      }}
      className={
        "city-shell" +
        (player.tour ? " replaying" : "") +
        (journalOnly ? " journal-only" : "") +
        (panel ? " has-panel" : "") +
        (sidebar ? " has-sidebar" : "")
      }
    >
      <div className="sky" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} />
        ))}
      </div>
      {journalOnly ? (
        !panel && (
          <div className="journal-fallback card">
            <h2>Journal mode</h2>
            <p role="status">
              The 3D city is unavailable. You can still journal and track
              progress.
            </p>
            <button className="plain" onClick={() => setJournalOnly(false)}>
              Retry 3D view
            </button>
          </div>
        )
      ) : (
        <CityBoundary unavailable={() => setJournalOnly(true)}>
          <City
            unavailable={() => setJournalOnly(true)}
            seed={world?.seed ?? user}
            version={world?.generator_version ?? 1}
            skills={visible}
            entries={entries}
            active={
              player.tour
                ? (player.skill?.id ?? "")
                : panel === "new"
                  ? ""
                  : (skill?.id ?? "")
            }
            replay={!!player.tour}
            fresh={fresh}
            focus={player.tour ? player.skill?.plot : focused}
            reset={() => focus(undefined)}
            placing={placing}
            sample={stage === 2 ? candidate : undefined}
            pick={(id) => {
              const s = skills.find((s) => s.id === id);
              if (s) inspect(s);
            }}
          />
        </CityBoundary>
      )}
      <Identity
        manage={() => manage()}
        user={user}
        demo={!!demo}
        logout={() => (demo ? location.reload() : void db.auth.signOut())}
      />
      <ReturnVisit
        user={user}
        entries={entries}
        notes={notes}
        skills={skills}
        open={showBook}
        hidden={Boolean(
          busy ||
          error ||
          panel ||
          recent ||
          composing ||
          book ||
          draft ||
          transcript,
        )}
      />
      {player.tour && (
        <Replay
          player={player}
          open={(entry) =>
            entry.note_id ? showBook(entry.note_id) : setLegacy(entry)
          }
        />
      )}
      {legacy && (
        <Modal
          title="Reflection"
          busy={false}
          close={() => setLegacy(undefined)}
        >
          <small>{new Date(legacy.created_at).toLocaleString()}</small>
          <p className="excerpt">{legacy.body}</p>
        </Modal>
      )}
      {book && (
        <Modal
          title={current ? "Reflection" : "My journal"}
          busy={busy}
          close={() => {
            showBook(undefined);
            report("");
          }}
        >
          {error && <p role="alert">{error}</p>}
          {!current && (
            <button
              className="write"
              disabled={busy}
              onClick={() => {
                showBook(undefined);
                setSidebar(false);
                focus(undefined);
                void player.start();
              }}
            >
              Replay my week{!keys.Sarvam && " · Text only"}
            </button>
          )}
          {current ? (
            <>
              <button className="plain" onClick={() => showBook("all")}>
                All notes
              </button>
              <Review
                key={current.id + current.revision}
                note={current}
                skills={skills}
                patch={(change) => patch(current, change)}
                processing={working.includes(current.id)}
                retry={() => void classify(current.id)}
              />
            </>
          ) : notes.length ? (
            <>
              <Summary
                sources={notes.filter((n) => !n.deleted_at)}
                open={showBook}
              />
              {notes.map((n) => (
                <button
                  className="plain note-row"
                  key={n.id}
                  onClick={() => showBook(n.id)}
                >
                  <small>
                    {new Date(n.created_at).toLocaleDateString()} ·{" "}
                    {working.includes(n.id)
                      ? "Finding buildings…"
                      : summary(n, skills)}
                  </small>
                  <span>{n.body}</span>
                </button>
              ))}
            </>
          ) : (
            <p>Your saved notes will appear here.</p>
          )}
        </Modal>
      )}
      {!panel && (
        <>
          <button
            className="card skill-toggle"
            aria-expanded={sidebar}
            onClick={() => {
              setSidebar(true);
              requestAnimationFrame(() =>
                document
                  .querySelector<HTMLButtonElement>(".skills button")
                  ?.focus(),
              );
            }}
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
                  onClick={collapseSkills}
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
          {recent && !composing && !book && (
            <div role="status" className="card saved-note">
              <button className="plain" onClick={() => showBook(recent.id)}>
                {working.includes(recent.id)
                  ? "Saved · Finding buildings…"
                  : summary(recent, skills)}
              </button>
              {!recent.undone &&
                entries.some((e) => e.note_id === recent.id) && (
                  <button
                    className="plain"
                    disabled={busy}
                    onClick={() => patch(recent, { undone: true })}
                  >
                    Undo
                  </button>
                )}
              <button
                aria-label="Dismiss"
                className="plain"
                onClick={() => announce(undefined)}
              >
                ×
              </button>
            </div>
          )}
          <div className="dock">
            {skills.length ? (
              <>
                <button
                  className="card icon"
                  aria-label="My journal"
                  onClick={() => showBook("all")}
                >
                  <HistoryIcon />
                </button>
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
                  <p>
                    {journalOnly
                      ? "Choose a plot for your building."
                      : "Pick a numbered site on the island or choose one here."}
                  </p>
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
                    {!journalOnly && "Preview only. "}Your first reflection
                    builds the first room.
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
                  {stage === 1
                    ? journalOnly
                      ? "Choose design"
                      : "Preview design"
                    : "Create skill"}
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
                          if (demo) demo.saveSkill({ ...skill, ...preview });
                          else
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
                      if (demo) demo.saveSkill({ ...skill, name });
                      else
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
                          if (demo) demo.saveSkill({ ...skill, roadmap });
                          else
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
              openNote={showBook}
              save={updateEntry}
            />
          )}
        </Sheet>
      )}
      {skills.length > 0 && composing && (
        <Modal
          title="Journal entry"
          busy={busy}
          close={() => {
            compose(false);
            setRecording(false);
            report("");
          }}
        >
          {error && <p role="alert">{error}</p>}
          {voice && (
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
              void run(async () => {
                const { data } = demo
                  ? {
                      data: demo.add({
                        id: request,
                        body: draft,
                        transcript: transcript || null,
                        scope_id: scope?.id ?? null,
                      }),
                    }
                  : await db
                      .from("journal_notes")
                      .upsert(
                        {
                          id: request,
                          body: draft,
                          transcript: transcript || null,
                          scope_id: scope?.id ?? null,
                        },
                        { ignoreDuplicates: true },
                      )
                      .select("*")
                      .maybeSingle()
                      .throwOnError();
                if (data)
                  setNotes((list) => [
                    data,
                    ...list.filter((n) => n.id !== request),
                  ]);
                else {
                  const { data: existing } = await db
                    .from("journal_notes")
                    .select("body")
                    .eq("id", request)
                    .single()
                    .throwOnError();
                  if (existing.body !== draft) {
                    setRequest(crypto.randomUUID());
                    throw Error(
                      "The previous version was saved. Save again to keep this new note separately.",
                    );
                  }
                  await refreshNotes();
                }
                setDraft("");
                keepTranscript("");
                showVoice(false);
                target(undefined);
                compose(false);
                setPanel(null);
                announce(request);
                setRequest(crypto.randomUUID());
                void classify(request);
              });
            }}
          >
            {scope && (
              <button
                type="button"
                className="plain"
                onClick={() => target({ skill: "", topic: "" })}
              >
                {scope.name} only ×
              </button>
            )}
            <label>
              What did you practise?
              <textarea
                required
                maxLength={12000}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
            </label>
            <button
              disabled={
                busy ||
                recording ||
                !draft.trim() ||
                draft.length > 12000 ||
                transcript.length > 12000
              }
            >
              Save
            </button>
            {draft.length > 12000 && (
              <p role="alert">
                Shorten this note to 12,000 characters before saving.
              </p>
            )}
            <small>
              {keys.Gemini
                ? "Gemini matches your note to your skills. You can undo updates."
                : "Save without automatic placement."}
            </small>
            {!keys.Gemini && (
              <button
                type="button"
                className="plain"
                onClick={() => manage("Gemini")}
              >
                Add Gemini key for automatic placement
              </button>
            )}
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
          </form>
        </Modal>
      )}
    </div>
  );
}
