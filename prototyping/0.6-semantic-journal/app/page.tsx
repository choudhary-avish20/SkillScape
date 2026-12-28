"use client";
import { useState, useEffect, useRef } from "react";
import {
  Layers,
  Mic,
  Undo2,
  RotateCw,
  ArrowUpRight,
  Plus,
  Square,
} from "lucide-react";
import {
  catalogue,
  example,
  replay,
  validate,
  growth,
  type Entry,
  type Activity,
} from "../journal";
import { score, version } from "../journal";
import cases from "../cases.json";
const key = "skillscape-lab-06";
const colors = ["#3587a8", "#d46842", "#53956b", "#8a72b6"];
function Tower({ level, index }: { level: number; index: number }) {
  const n = Math.min(5, level + 1);
  return (
    <svg viewBox="0 0 88 94" width="76" height="86" aria-hidden="true">
      <path d="M3 68 44 49 85 68 44 89Z" fill="#c5cdbd" />
      <path d="M3 64 44 45 85 64 44 85Z" fill="#fdf6de" />
      {Array.from({ length: n }, (_, j) => (
        <g
          key={j}
          className={j ? "floor" : ""}
          transform={"translate(0 " + -j * 10 + ")"}
        >
          <path d="M16 54 44 68 44 79 16 65Z" fill={colors[index]} />
          <path d="M44 68 72 54 72 65 44 79Z" fill={colors[index]} />
          <path d="M44 68 72 54 72 65 44 79Z" fill="#0003" />
          {[0, 1, 2].map((k) => (
            <g key={k}>
              <path
                transform={"translate(" + k * 8 + " " + k * 4 + ")"}
                d="M20 59l5 2.5v5l-5-2.5Z"
                fill="#fff0bc"
              />
              <path
                transform={"translate(" + -k * 8 + " " + k * 4 + ")"}
                d="M68 59l-5 2.5v5l5-2.5Z"
                fill="#fff0bc"
              />
            </g>
          ))}
          <path d="M16 54 44 40 72 54 44 68Z" fill={colors[index]} />
          <path d="M16 54 44 40 72 54 44 68Z" fill="#fff6" />
        </g>
      ))}
    </svg>
  );
}
async function request(body: FormData | object) {
  const form = body instanceof FormData;
  const r = await fetch("/api/interpret", {
    method: "POST",
    headers: {
      "x-lab": "06",
      ...(!form ? { "Content-Type": "application/json" } : {}),
    },
    body: form ? body : JSON.stringify(body),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error);
  return d;
}
export default function Lab() {
  const [config, setConfig] = useState({ model: "Gemini", configured: false }),
    [entries, set] = useState<Entry[]>([]),
    [selected, select] = useState(""),
    [text, write] = useState(example),
    [original, keep] = useState(""),
    [overlap, toggle] = useState(false),
    [busy, wait] = useState(""),
    [notice, warn] = useState(""),
    [recording, record] = useState(false),
    [fixture, choose] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  useEffect(() => {
    fetch("/api/interpret")
      .then((r) => r.json())
      .then(setConfig)
      .catch(() => warn("Configuration unavailable"));
    const saved: Entry[] = JSON.parse(localStorage.getItem(key) || "[]");
    set(saved);
    select(saved[0]?.id || "");
    return () => recorder.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);
  function persist(next: Entry[]) {
    localStorage.setItem(key, JSON.stringify(next));
    set(next);
  }
  function update(e: Entry) {
    persist(entries.map((x) => (x.id === e.id ? e : x)));
  }
  const trials = cases
    .slice(1)
    .flatMap((c) => {
      const entry = entries.find(
        (e) =>
          e.source === config.model &&
          e.text === c.text &&
          e.overlap === c.overlap &&
          (e.rows || e.error),
      );
      return entry
        ? [
            {
              ...score(entry, c.expected),
              name: c.name,
              ms: entry.ms ?? 0,
              expected: c.expected,
              choice: c.choice,
            },
          ]
        : [];
    })
    .sort((a, b) => b.ms - a.ms);
  const median = trials.length
    ? (trials[Math.floor(trials.length / 2)].ms +
        trials[Math.floor((trials.length - 1) / 2)].ms) /
      2
    : 0;
  const current = entries.find((e) => e.id === selected);
  const visible = current ? growth(current) : new Map();
  const skills = catalogue(current?.overlap ?? overlap);
  const counts = skills.map(
    (s) => entries.filter((e) => growth(e).has(s.id)).length,
  );
  async function save(demo: boolean, retry?: Entry) {
    const item: Entry = retry ?? {
      id: crypto.randomUUID(),
      text: demo ? example : text,
      original: demo ? "" : original,
      overlap,
      source: demo ? "Sample replay" : config.model,
    };
    const next = [item, ...entries.filter((e) => e.id !== item.id)];
    try {
      persist(next);
    } catch {
      warn("Local storage unavailable. No request sent.");
      return;
    }
    select(item.id);
    wait("Saving");
    warn("");
    const start = performance.now();
    let raw: unknown;
    try {
      const data = demo
        ? {
            raw: JSON.stringify(replay(item.overlap)),
            tokens: 0,
            model: "Sample replay",
          }
        : await request({ text: item.text, overlap: item.overlap });
      raw = data.raw;
      raw = JSON.parse(data.raw);
      const rows = validate(item.text, raw, item.overlap);
      persist([
        {
          ...item,
          raw,
          rows,
          source: data.model,
          tokens: data.tokens,
          ms: Math.round(performance.now() - start),
          error: undefined,
        },
        ...next.slice(1),
      ]);
    } catch (e) {
      persist([
        {
          ...item,
          raw,
          ms: Math.round(performance.now() - start),
          error:
            e instanceof SyntaxError
              ? "Invalid JSON response"
              : (e as Error).message,
        },
        ...next.slice(1),
      ]);
    } finally {
      wait("");
    }
  }
  async function transcribe(file: File) {
    const f = new FormData();
    f.set("file", file);
    wait("Transcribing");
    warn("");
    try {
      const d = await request(f);
      keep(d.transcript);
      write(d.transcript);
      choose(-1);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait("");
    }
  }
  async function capture() {
    if (recording) {
      recorder.current?.stop();
      return;
    }
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const m = (recorder.current = new MediaRecorder(stream)),
        chunks: Blob[] = [];
      m.ondataavailable = (e) => chunks.push(e.data);
      const timer = setTimeout(() => {
        if (m.state === "recording") m.stop();
      }, 29000);
      m.onstop = () => {
        clearTimeout(timer);
        m.stream.getTracks().forEach((t) => t.stop());
        record(false);
        if (chunks.length)
          void transcribe(
            new File(
              chunks,
              m.mimeType.includes("mp4") ? "sample.mp4" : "sample.webm",
              { type: m.mimeType.split(";")[0] },
            ),
          );
      };
      m.start();
      record(true);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      warn("Microphone unavailable. Upload a short clip instead.");
    }
  }
  function load(i: number) {
    choose(i);
    write(cases[i].text);
    toggle(cases[i].overlap);
    keep("");
    select("");
    warn("");
  }
  return (
    <main>
      <header>
        <Layers /> SkillScape <span>LAB / 0.6</span>
        <small className={config.configured ? "ready" : ""}>
          {config.model} · {config.configured ? "Key loaded" : "Key needed"}
        </small>
      </header>
      <div className="bar">
        <h1>Semantic journal</h1>
        <button
          disabled={!!busy || recording}
          onClick={() => {
            select("");
            write("");
            choose(-1);
            keep("");
            warn("");
          }}
        >
          <Plus />
          New note
        </button>
      </div>
      <div className="sky">
        {skills.map((s, i) => (
          <div key={s.id} className={visible.has(s.id) ? "active" : ""}>
            <Tower level={counts[i]} index={i} />
            <div>
              <strong>{s.name}</strong>
              <small>{counts[i]} updates</small>
            </div>
          </div>
        ))}
      </div>
      {notice && <p role="alert">{notice}</p>}
      {!current ? (
        <section>
          <div className="bar">
            <h2>What did you practise?</h2>
            <select
              aria-label="Synthetic example"
              value={fixture}
              onChange={(e) => load(+e.target.value)}
              disabled={!!busy || recording}
            >
              <option disabled value={-1}>
                Custom note
              </option>
              {cases.map((c, i) => (
                <option key={i} value={i}>
                  {i ? i + " · " : ""}
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <textarea
            aria-label="Reflection"
            maxLength={12000}
            value={text}
            disabled={!!busy || recording}
            onChange={(e) => {
              write(e.target.value);
              choose(-1);
            }}
          />
          {original && (
            <details>
              <summary>Original transcript</summary>
              {original}
            </details>
          )}
          <div className="bar">
            <label>
              <input
                disabled={!!busy || recording}
                type="checkbox"
                checked={overlap}
                onChange={(e) => toggle(e.target.checked)}
              />{" "}
              Add Java with overlapping OOP
            </label>
            <div className="actions">
              <button disabled={!!busy} onClick={capture}>
                {recording ? (
                  <>
                    <Square />
                    Stop & transcribe
                  </>
                ) : (
                  <>
                    <Mic />
                    Record
                  </>
                )}
              </button>
              <label className="upload">
                Upload clip
                <input
                  type="file"
                  accept="audio/*"
                  disabled={!!busy || recording}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void transcribe(file);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </div>
          <details>
            <summary>Inspect shared catalogue</summary>
            <pre>{JSON.stringify(skills, null, 2)}</pre>
          </details>
          <p>
            Synthetic notes only. Audio goes to Saaras (up to 29s). Save sends
            the reviewed text to Gemini. Notes stay in this browser.
          </p>
          <div className="actions">
            <button
              className="primary"
              disabled={
                !!busy || recording || !text.trim() || !config.configured
              }
              onClick={() => save(false)}
            >
              Save & interpret <ArrowUpRight />
            </button>
            <button disabled={!!busy || recording} onClick={() => save(true)}>
              Replay proposal example · free
            </button>
          </div>
          {busy && <p>{busy}…</p>}
        </section>
      ) : (
        <>
          <section>
            <div className="bar">
              <h2 role="status">
                Journal saved ·{" "}
                {busy
                  ? "Interpreting…"
                  : current.undone
                    ? "Growth undone"
                    : current.error || !current.rows
                      ? "Awaiting interpretation"
                      : visible.size
                        ? skills
                            .filter((s) => visible.has(s.id))
                            .map((s) => s.name)
                            .join(" + ") + " updated"
                        : "No building updated"}
              </h2>
              {!busy && (current.error || !current.rows) ? (
                <button
                  disabled={!config.configured}
                  onClick={() => save(false, current)}
                >
                  <RotateCw />
                  Retry
                </button>
              ) : (
                visible.size > 0 && (
                  <button
                    disabled={!!busy}
                    onClick={() => update({ ...current, undone: true })}
                  >
                    <Undo2 />
                    Undo growth
                  </button>
                )
              )}
            </div>
            <p>{current.text}</p>
            {current.original && (
              <details>
                <summary>Original transcript</summary>
                {current.original}
              </details>
            )}
            <small>
              {current.source} ·{" "}
              {current.overlap ? "Shared OOP" : "Python only for OOP"}{" "}
              {current.ms !== undefined &&
                " · " +
                  current.ms +
                  " ms · " +
                  (current.tokens ?? "—") +
                  " tokens"}
            </small>
            {current.source === "Sample replay" && (
              <button
                disabled={!config.configured || !!busy}
                onClick={() => {
                  write(current.text);
                  toggle(current.overlap);
                  keep("");
                  choose(current.overlap ? -1 : 0);
                  select("");
                }}
              >
                Use this note with Gemini
              </button>
            )}
            {current.error && <p role="alert">{current.error}</p>}
          </section>
          <div className="grid">
            <section>
              <small>01 / MODEL</small>
              <h2>Proposals</h2>
              {current.rows?.map((_, i) => {
                const a = (current.raw as { activities: Activity[] })
                  .activities[i];
                return (
                  <article key={i}>
                    <b>
                      {i + 1} · {String(a?.status ?? "Invalid")}
                    </b>
                    <p>{String(a?.evidence ?? "")}</p>
                    <small>
                      {String(a?.skillId ?? "No building")} /{" "}
                      {String(a?.topicId ?? "No room")}
                    </small>
                    {["progress", "blocker", "intention"].map(
                      (k) =>
                        a?.[k] && (
                          <p key={k}>
                            {k} · {String(a[k])}
                          </p>
                        ),
                    )}
                  </article>
                );
              })}
              <details>
                <summary>Raw response</summary>
                <pre>{JSON.stringify(current.raw, null, 2)}</pre>
              </details>
            </section>
            <section>
              <small>02 / RULES</small>
              <h2>Validation</h2>
              {current.rows?.map((r, i) => (
                <article key={i}>
                  <b>
                    {i + 1} · {r.reason}
                  </b>
                  {r.quote && !r.eligible && (
                    <select
                      aria-label={"Placement " + (i + 1)}
                      disabled={current.undone}
                      value={current.manual?.[i] ?? ""}
                      onChange={(e) =>
                        update({
                          ...current,
                          manual: { ...current.manual, [i]: e.target.value },
                        })
                      }
                    >
                      <option value="">Leave pending</option>
                      {skills
                        .filter((s) => !r.skill || r.skill === s.id)
                        .map((s) =>
                          s.topics.length ? (
                            s.topics.map((t) => (
                              <option key={t.id} value={s.id + "/" + t.id}>
                                {s.name} · {t.name}
                              </option>
                            ))
                          ) : (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ),
                        )}
                    </select>
                  )}
                </article>
              ))}
              {current.rows?.length === 0 && <p>Empty activity list</p>}
            </section>
            <section>
              <small>03 / SIMULATION</small>
              <h2>Growth</h2>
              {skills.map((s) => (
                <article key={s.id}>
                  <b>
                    {s.name} · {visible.has(s.id) ? "+1" : "0"}
                  </b>
                  {visible.has(s.id) && (
                    <p>
                      From observations{" "}
                      {visible
                        .get(s.id)
                        .map((i: number) => i + 1)
                        .join(", ")}
                    </p>
                  )}
                </article>
              ))}
              <p>
                One update per building per note. No automatic topic completion.
              </p>
            </section>
          </div>
        </>
      )}
      {entries.length > 0 && (
        <section>
          <h2>Local journal</h2>
          {entries.map((e) => (
            <button
              className="entry"
              key={e.id}
              disabled={!!busy || recording}
              onClick={() => select(e.id)}
            >
              <small>
                {e.source} · {growth(e).size} updates
              </small>
              {e.text.slice(0, 95)}
            </button>
          ))}
          <button
            disabled={!!busy || recording}
            onClick={() => {
              if (window.confirm("Clear all locally saved lab notes?")) {
                persist([]);
                select("");
              }
            }}
          >
            Clear local journal
          </button>
        </section>
      )}
      <section>
        <details>
          <summary>
            Benchmark · {trials.length}/30 tested · {config.model} · {version}
          </summary>
          <p>
            Latest live result for each unchanged synthetic case, before manual
            changes. Invalid results fail. Compare evidence manually for
            unsupported claims and missed activities.
          </p>
          <p>
            {trials.filter((t) => t.exact).length} exact sets ·{" "}
            {trials.filter((t) => t.pending).length} needing placement ·{" "}
            {median} ms median
          </p>
          {trials.map((t) => (
            <article key={t.name}>
              <strong>
                {t.name} ·{" "}
                {t.invalid ? "Invalid" : t.exact ? "Exact set" : "Mismatch"} ·{" "}
                {t.ms} ms
              </strong>
              <p>
                Expected {t.expected.join(", ") || "no growth"} · Choice
                expected {t.choice ? "yes" : "no"} · Pending{" "}
                {t.pending ? "yes" : "no"} · Missing{" "}
                {t.missed.join(", ") || "—"} · Extra {t.extra.join(", ") || "—"}{" "}
                · Wrong room {t.wrong.join(", ") || "—"}
              </p>
            </article>
          ))}
        </details>
      </section>
    </main>
  );
}
