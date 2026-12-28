"use client";
import { useState } from "react";
import { Layers, ArrowRight, FlaskConical } from "lucide-react";
import fixtures from "../fixtures.json";
import { catalog, rank, validate, type Item } from "../engine";
import { validate as baseline } from "../baseline";
const str = (x: unknown) => JSON.stringify(x, null, 2);
const source = (i: number) => fixtures[i].clauses.map((c) => c[0]).join(" ");
function mock(i: number) {
  return str({
    activities: fixtures[i].clauses.map(([evidence, status, , blocker]) => ({
      action: evidence,
      status,
      evidence,
      progress: ["practised", "attempted"].includes(status) ? evidence : "",
      blocker: blocker || "",
      intention: status === "planned" ? evidence : "",
    })),
  });
}
function attempt<T>(fn: () => T) {
  try {
    return { data: fn(), error: "" };
  } catch (e) {
    return { data: null, error: (e as Error).message };
  }
}
type Edit = { id: string; topic: string };
export default function Page() {
  const [index, setIndex] = useState(0),
    [original, setOriginal] = useState(source(0)),
    [text, write] = useState(source(0));
  const [raw, setRaw] = useState(mock(0)),
    [base, setBase] = useState(""),
    [mode, setMode] = useState("Standard"),
    [scope, setScope] = useState(""),
    [reverse, flip] = useState(false),
    [tf, toggle] = useState(true);
  const [busy, wait] = useState(""),
    [edits, edit] = useState<Record<number, Edit>>({}),
    [confirmed, confirm] = useState(false),
    [origin, label] = useState("Labelled replay"),
    [runs, record] = useState<{ summary: string; reply: string }[]>([]);
  const [rate, setRate] = useState("");
  const [voiceSource, fromSpeech] = useState(false);
  const [file, pick] = useState<File>(),
    [error, fail] = useState("");
  const all = catalog(mode),
    skills = all.filter((s) => !scope || s.id === scope);
  if (reverse) skills.reverse();
  const old = attempt(() => baseline(base, { text, requestId: "lab" }, skills));
  const parsed = attempt(() => validate(text, raw));
  const groups = new Map<string, string[]>();
  function reset() {
    confirm(false);
    edit({});
    fail("");
  }
  function clear() {
    reset();
    setBase("");
    setRaw("");
    label("Awaiting extraction");
  }
  function load(i: number) {
    clear();
    setIndex(i);
    fromSpeech(false);
    setMode(fixtures[i].overlap ? "Overlap" : "Standard");
    setScope("");
    flip(false);
    write(source(i));
    setOriginal(source(i));
    setRaw(mock(i));
    label("Labelled replay");
    record([]);
  }
  function revise(s: string) {
    reset();
    label("Manual response");
    setRaw(s);
  }
  async function run(task: string) {
    const f = new FormData();
    for (const [k, v] of Object.entries({
      task,
      text,
      mode,
      scope,
      reverse: String(reverse),
    }))
      f.set(k, v);
    if (task === "speech" && file) f.set("file", file);
    wait(task);
    fail("");
    try {
      const res = await fetch("/api/run", {
        method: "POST",
        headers: { "x-lab": "05" },
        body: f,
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      if (task === "speech") {
        clear();
        fromSpeech(true);
        setOriginal(data.raw);
        write(data.raw);
        setIndex(-1);
        record([]);
      }
      if (task === "hybrid") {
        reset();
        setRaw(data.raw);
        label("Live extraction");
      }
      if (task === "baseline") setBase(data.raw);
      record((prev) => [
        {
          summary:
            task +
            " · " +
            data.ms +
            " ms · " +
            (data.tokens ?? "—") +
            " tokens" +
            (data.tokens && Number(rate) > 0
              ? " · ≈ ₹" + ((Number(rate) * data.tokens) / 1e6).toFixed(4)
              : ""),
          reply: str({
            scope: scope || "All",
            mode,
            reverse,
            tf,
            reply: attempt(() => JSON.parse(data.raw)).data ?? data.raw,
          }),
        },
        ...prev,
      ]);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      if (task === "speech") pick(undefined);
      wait("");
    }
  }
  const cards = parsed.data?.map(({ i, item, error }) => {
    if (!item)
      return (
        <article key={i}>
          <strong>Invalid activity {i + 1}</strong>
          <p className="error">{error}</p>
        </article>
      );
    const r = rank(item, skills, tf),
      selection = edits[i] ?? r;
    const skill = skills.find((s) => s.id === selection.id),
      topic = skill?.roadmap?.find((t) => t.id === selection.topic);
    const excluded = r.reason === "Excluded";
    if (!excluded && skill && (!skill.roadmap || topic))
      groups.set(skill.name, [
        ...(groups.get(skill.name) ?? []),
        topic ? "Room " + topic.room + " · " + topic.title : item.action,
      ]);
    function change(id: string, topic = "") {
      confirm(false);
      edit({ ...edits, [i]: { id, topic } });
    }
    return (
      <article key={i}>
        <small>
          {item.status} · {selection.id === "reject" ? "Rejected" : r.reason}
        </small>
        <h3>{item.action}</h3>
        <blockquote>{item.evidence}</blockquote>
        {["progress", "blocker", "intention"].map(
          (k) =>
            item[k] && (
              <p key={k}>
                {k} · {item[k]}
              </p>
            ),
        )}
        {!excluded && (
          <>
            <details open={i === 0}>
              <summary>Ranking · gap {r.gap.toFixed(2)}</summary>
              {r.rows.map((c) => (
                <div className="rank" key={c.skill.id}>
                  <b>{c.skill.name}</b>
                  <span>
                    {c.terms.join(", ") ||
                      c.topics.map((t) => t.title).join(", ") ||
                      "—"}{" "}
                    · cosine {c.cosine.toFixed(2)}
                  </span>
                  <strong>{c.score.toFixed(2)}</strong>
                </div>
              ))}
            </details>
            <div className="row">
              <select
                aria-label="Building"
                value={selection.id}
                onChange={(e) => change(e.target.value)}
              >
                <option value="">Unassigned</option>
                {skills.map((s) => (
                  <option key={s.id}>{s.name}</option>
                ))}
                <option value="reject">Reject</option>
              </select>
              {skill?.roadmap && (
                <select
                  aria-label="Topic"
                  value={selection.topic}
                  onChange={(e) => change(selection.id, e.target.value)}
                >
                  <option value="">Choose topic</option>
                  {skill.roadmap.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} · Room {t.room}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </>
        )}
      </article>
    );
  });
  return (
    <main>
      <header>
        <Layers /> SkillScape <span>Prototype 0.5</span>
      </header>
      <h1>Interpretation lab</h1>
      <p>
        Compare one reviewed reflection across two pipelines. Live buttons use
        Sarvam credits. Replays stay local.
      </p>
      <fieldset disabled={!!busy}>
        <section>
          <div className="row">
            <select
              aria-label="Example"
              value={index}
              onChange={(e) => load(+e.target.value)}
            >
              <option disabled value={-1}>
                Custom reflection
              </option>
              {fixtures.map((f, i) => (
                <option value={i} key={i}>
                  {f.name}
                </option>
              ))}
            </select>
            <input
              key={busy === "speech" ? "sent" : "ready"}
              aria-label="Audio"
              type="file"
              accept="audio/*"
              onChange={(e) => pick(e.target.files?.[0])}
            />
            <button disabled={!file} onClick={() => run("speech")}>
              {file ? "Transcribe selected clip · live" : "Live transcription"}
            </button>
          </div>
          <details>
            <summary>Original input</summary>
            {original}
          </details>
          <label>
            Reviewed reflection
            <textarea
              maxLength={12000}
              value={text}
              onChange={(e) => {
                clear();
                if (!voiceSource) setOriginal(e.target.value);
                write(e.target.value);
                record([]);
                setIndex(-1);
              }}
            />
          </label>
          <div className="row">
            <select
              aria-label="Scope"
              value={scope}
              onChange={(e) => {
                setScope(e.target.value);
                reset();
                setBase("");
              }}
            >
              <option value="">All buildings</option>
              {all.map((s) => (
                <option key={s.id}>{s.id}</option>
              ))}
            </select>
            <select
              aria-label="Curriculum"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                reset();
                setBase("");
              }}
            >
              {["Standard", "Overlap", "No OOP"].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <label>
              <input
                type="checkbox"
                checked={reverse}
                onChange={() => {
                  flip(!reverse);
                  reset();
                  setBase("");
                }}
              />{" "}
              Reverse catalogue
            </label>
            <label>
              <input
                type="checkbox"
                checked={tf}
                onChange={() => {
                  toggle(!tf);
                  reset();
                }}
              />{" "}
              TF-IDF
            </label>
          </div>
          {index >= 0 && (
            <details>
              <summary>Human labels · scoring pending</summary>
              {fixtures[index].clauses.map(([e, s, a]) => (
                <p key={e}>
                  {e} → {s} · {a || "excluded"}
                </p>
              ))}
            </details>
          )}
        </section>
        {busy && <p role="status">Waiting for {busy}…</p>}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="grid">
          <section>
            <small>Phase 2.3 · frozen</small>
            <h2>Direct assignment</h2>
            <button disabled={!text.trim()} onClick={() => run("baseline")}>
              Run live baseline <ArrowRight size={16} />
            </button>
            {!base ? (
              <p>
                Run once or paste a baseline reply. No live calls run
                automatically.
              </p>
            ) : old.error ? (
              <p className="error">{old.error}</p>
            ) : old.data.length ? (
              old.data.map((a) => (
                <article key={a.skillId}>
                  <h3>
                    {a.skillId} {a.topicId}
                  </h3>
                  <blockquote>{a.evidence}</blockquote>
                  {a.progress} {a.blocker} {a.intention}
                </article>
              ))
            ) : (
              <p>No matches</p>
            )}
            <details>
              <summary>Baseline JSON</summary>
              <textarea
                value={base}
                onChange={(e) => setBase(e.target.value)}
              />
            </details>
            <h3>Live run history</h3>
            <label>
              Optional blended ₹ per million chat tokens
              <input
                style={{ width: "100%" }}
                type="number"
                min="0"
                placeholder="Enter before running to estimate cost"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
              />
            </label>
            {runs.length === 0
              ? "No calls for this reflection"
              : runs.map((line, i) => (
                  <details key={i}>
                    <summary>{line.summary}</summary>
                    <pre style={{ whiteSpace: "pre-wrap" }}>{line.reply}</pre>
                  </details>
                ))}
          </section>
          <section>
            <small>Hybrid · {origin}</small>
            <h2>Extract, then rank</h2>
            <div className="row">
              <button disabled={!text.trim()} onClick={() => run("hybrid")}>
                Run live extraction <ArrowRight size={16} />
              </button>
              {index >= 0 && (
                <button
                  className="light"
                  onClick={() => {
                    reset();
                    setRaw(mock(index));
                    label("Labelled replay");
                  }}
                >
                  <FlaskConical size={16} />
                  Replay
                </button>
              )}
            </div>
            <details>
              <summary>Inspect or correct activity JSON</summary>
              <button
                className="light"
                onClick={() =>
                  revise(
                    str({
                      activities: [
                        ...(parsed.data ? JSON.parse(raw).activities : []),
                        {
                          action: text,
                          evidence: text,
                          status: "uncertain",
                          progress: "",
                          blocker: "",
                          intention: "",
                        },
                      ],
                    }),
                  )
                }
              >
                Add manual draft
              </button>
              <textarea
                aria-label="Activity JSON"
                value={raw}
                onChange={(e) => revise(e.target.value)}
              />
            </details>
            {parsed.data?.length ? (
              <button
                className="light"
                onClick={() => {
                  const data = JSON.parse(raw);
                  data.activities[data.activities.length - 1] = {
                    ...data.activities.at(-1),
                    evidence: "[invalid span]",
                  };
                  revise(str(data));
                }}
              >
                Break last excerpt
              </button>
            ) : null}
            <p>
              Ranking scores are relative signals. Only practice and attempts
              can be placed.
            </p>
            {!raw ? (
              "Extract or paste activity JSON."
            ) : parsed.error ? (
              <p className="error">{parsed.error}</p>
            ) : cards.length ? (
              cards
            ) : (
              "No activities returned."
            )}
            <article>
              <h3>
                {confirmed ? "Simulated confirmation" : "Placement preview"} ·{" "}
                {groups.size} buildings
              </h3>
              {Array.from(groups, ([name, actions]) => (
                <p key={name}>
                  <b>{name}</b> · {[...new Set(actions)].join(", ")}
                </p>
              ))}
              <button
                disabled={confirmed || !groups.size}
                onClick={() => confirm(true)}
              >
                Confirm placed activities
              </button>
              <p>
                One simulated update per building. No topic completion or saved
                changes.
              </p>
            </article>
          </section>
        </div>
      </fieldset>
    </main>
  );
}
