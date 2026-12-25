"use client";
import { useState, useRef, useEffect } from "react";
import { Layers, Mic, FileText, Headphones, Tags } from "lucide-react";
const tabs = ["Transcription", "Skill extraction", "Syllabus", "Voice recap"];
const icons = [Mic, Tags, FileText, Headphones];
const cases = [
  [
    "Aaj Rust ownership samajh aaya, guitar pe chords practice kiye.",
    "Rust, Guitar",
  ],
  ["I did not practise Python. I played guitar.", "Guitar"],
  ["Kal SQL karunga.", ""],
  ["Python loops try kiye but stuck hoon.", "Python"],
  ["आज गिटार बजाया और SQL joins लिखे।", "Guitar, SQL"],
  ["Read about rust on iron.", ""],
  ["Rust lifetimes are still confusing after practice.", "Rust"],
  ["आज Python नहीं पढ़ा।", ""],
  ["I wrote SQL queries and debugged Python scripts.", "SQL, Python"],
  ["Guitar ka video kal dekhunga. Rust ka code likha.", "Rust"],
  ["मेरे दोस्त ने गिटार सीखा। मैंने कुछ नहीं किया।", ""],
  ["मैंने Python में function लिखा और Rust में tests चलाए।", "Python, Rust"],
];
const candidates = "Rust, Guitar, Python, SQL";
const normalize = (s: string) =>
  [
    ...new Set(
      s
        .toLowerCase()
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ]
    .sort()
    .join(",");
function Options({
  value,
  set,
  list,
}: {
  value: string;
  set: (s: string) => void;
  list: string[];
}) {
  return (
    <select
      aria-label="Test setting"
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      {list.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  );
}
export default function Page() {
  const [raw, setRaw] = useState("");
  const [tab, show] = useState(0),
    [busy, wait] = useState(""),
    [error, fail] = useState(""),
    [info, status] = useState("");
  const [file, upload] = useState<File>(),
    [pdf, documentFile] = useState<File>(),
    [recording, record] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const [url, preview] = useState("");
  useEffect(() => {
    if (file) {
      const src = URL.createObjectURL(file);
      preview(src);
      return () => URL.revokeObjectURL(src);
    }
  }, [file]);
  useEffect(
    () => () => {
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  const [mode, selectMode] = useState("codemix"),
    [speech, transcribe] = useState("");
  const [note, write] = useState(cases[0][0]),
    [skills, list] = useState(candidates),
    [result, report] = useState(""),
    [scores, score] = useState<Record<number, string>>({});
  const [lang, language] = useState("en-IN"),
    [source, edit] = useState(
      "Python fundamentals\nUnit 1: Variables, strings, numbers\nUnit 2: Conditions, loops",
    ),
    [map, mapped] = useState("");
  const [history, journal] = useState(
      "21 Dec · Rust · Ownership samajh aa gaya, mutable references abhi confusing hain.\n23 Dec · Guitar · Practised chord changes slowly.\n25 Dec · Rust · Wrote a small borrowing example. Still stuck on lifetimes.",
    ),
    [script, draft] = useState(""),
    [voice, speaker] = useState("shubh"),
    [format, scriptType] = useState("Mixed Devanagari and English"),
    [audio, play] = useState(""),
    [sources, cite] = useState("");
  const sample = cases.findIndex(([n]) => n === note && skills === candidates);
  async function capture() {
    if (recording) {
      recorder.current?.stop();
      return;
    }
    let stream: MediaStream | undefined;
    try {
      fail("");
      record(true);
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
        upload(
          new File(
            chunks,
            m.mimeType.includes("mp4") ? "note.mp4" : "note.webm",
            { type: m.mimeType.split(";")[0] },
          ),
        );
        transcribe("");
      };
      m.start();
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      record(false);
      fail("Microphone unavailable. Allow access or upload audio.");
    }
  }
  async function run(task: string, text = "", option = "", input?: File) {
    const f = new FormData();
    f.set("task", task);
    f.set("text", text);
    f.set("option", option);
    if (input) f.set("file", input);
    setRaw("");
    wait(task);
    fail("");
    status("");
    const start = performance.now();
    try {
      const res = await fetch("/api/test", {
        method: "POST",
        headers: { "x-skillscape": "lab" },
        body: f,
      });
      const d = await res.json();
      if (!res.ok) {
        setRaw(d.unparsed ?? "");
        throw Error(d.error);
      }
      status(
        [
          ((performance.now() - start) / 1000).toFixed(1) + " s",
          d.language,
          d.status,
          d.usage?.total_tokens && d.usage.total_tokens + " tokens",
        ]
          .filter(Boolean)
          .join(" · "),
      );
      if (task === "speech") transcribe(d.text);
      if (task === "pdf") {
        edit(d.text);
        mapped("");
      }
      if (task === "map") mapped(JSON.stringify(d.output, null, 2));
      if (task === "extract") {
        report(JSON.stringify(d.output.skills, null, 2));
        if (sample >= 0) {
          const actual = d.output.skills
            .map((s: { name: string }) => s.name)
            .join(",");
          score({
            ...scores,
            [sample]:
              normalize(actual) === normalize(cases[sample][1])
                ? "Match"
                : "Mismatch",
          });
        }
      }
      if (task === "recap") {
        draft(d.output.script);
        cite(JSON.stringify(d.output.sources, null, 2));
        play("");
      }
      if (task === "voice") play("data:audio/wav;base64," + d.audio);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Request failed");
    } finally {
      wait("");
    }
  }
  return (
    <main>
      <header>
        <Layers /> SkillScape <span>Prototype 0.4</span>
      </header>
      <h1>Sarvam lab</h1>
      <p>
        Only action buttons send data to Sarvam and use credits. Recording and
        editing stay local.
      </p>
      <nav>
        {tabs.map((t, i) => {
          const Icon = icons[i];
          return (
            <button
              key={t}
              disabled={!!busy || recording}
              aria-pressed={tab === i}
              onClick={() => {
                show(i);
                fail("");
                status("");
              }}
            >
              <Icon size={18} />
              {t}
            </button>
          );
        })}
      </nav>
      <fieldset disabled={!!busy}>
        {tab === 0 && (
          <>
            <section>
              <small>Saaras v4</small>
              <h2>Mixed-language note</h2>
              <p>Speak for up to 29 seconds or upload a short clip.</p>
              <button onClick={capture}>
                {recording ? "Stop recording" : "Record audio"}
              </button>
              <input
                disabled={recording}
                type="file"
                accept="audio/*"
                onChange={(e) => {
                  upload(e.target.files?.[0]);
                  transcribe("");
                }}
              />
              {file && <audio controls src={url} />}
              <Options
                value={mode}
                set={selectMode}
                list={["codemix", "translit"]}
              />
              <button
                disabled={!file || recording}
                onClick={() => run("speech", "", mode, file)}
              >
                Transcribe
              </button>
            </section>
            <section>
              <small>Review</small>
              <h2>Transcript</h2>
              <textarea
                value={speech}
                onChange={(e) => transcribe(e.target.value)}
                placeholder="Check names and technical terms here."
              />
              <button
                disabled={!speech || recording}
                onClick={() => {
                  write(speech);
                  report("");
                  show(1);
                  status("");
                }}
              >
                Use in extraction →
              </button>
            </section>
          </>
        )}
        {tab === 1 && (
          <>
            <section>
              <small>Sarvam 105B</small>
              <h2>Journal note</h2>
              <select
                aria-label="Example"
                value={sample}
                onChange={(e) => {
                  write(cases[+e.target.value][0]);
                  list(candidates);
                  report("");
                }}
              >
                <option value={-1} disabled>
                  Custom note
                </option>
                {cases.map(([n], i) => (
                  <option key={i} value={i}>
                    Case {i + 1} · {n.slice(0, 26)} {scores[i]}
                  </option>
                ))}
              </select>
              <textarea
                value={note}
                onChange={(e) => {
                  write(e.target.value);
                  report("");
                }}
              />
              <label>
                Candidate skills
                <input
                  value={skills}
                  onChange={(e) => {
                    list(e.target.value);
                    report("");
                  }}
                />
              </label>
              <button
                onClick={() =>
                  run("extract", note, "Candidate skills: " + skills)
                }
              >
                Extract skills
              </button>
            </section>
            <section>
              <small>
                {Object.values(scores).filter((s) => s === "Match").length}{" "}
                exact matches · {Object.keys(scores).length}/12 tested
              </small>
              <h2>Evidence & drafts</h2>
              {sample >= 0 && (
                <p>
                  Expected {cases[sample][1] || "no skills"} ·{" "}
                  {scores[sample] || "Untested"}
                </p>
              )}
              <pre>
                {result ||
                  "Run one case at a time. Verified means the quoted words occur in the note. Check each claim manually."}
              </pre>
            </section>
          </>
        )}
        {tab === 2 && (
          <>
            <section>
              <small>Document AI</small>
              <h2>Subject syllabus</h2>
              <input
                type="file"
                accept=".pdf"
                onChange={(e) => {
                  documentFile(e.target.files?.[0]);
                  edit("");
                  mapped("");
                }}
              />
              <Options value={lang} set={language} list={["en-IN", "indic"]} />
              <button disabled={!pdf} onClick={() => run("pdf", "", lang, pdf)}>
                Parse PDF
              </button>
              <p>Review parsed text or paste a syllabus directly.</p>
              <textarea
                value={source}
                onChange={(e) => {
                  edit(e.target.value);
                  mapped("");
                }}
              />
              <button disabled={!source} onClick={() => run("map", source)}>
                Map units & topics
              </button>
            </section>
            <section>
              <small>Sarvam 105B</small>
              <h2>Editable blueprint</h2>
              <textarea
                rows={18}
                value={map}
                onChange={(e) => mapped(e.target.value)}
                placeholder="Subjects → units → topics"
              />
            </section>
          </>
        )}
        {tab === 3 && (
          <>
            <section>
              <small>Sarvam 105B</small>
              <h2>Dated reflections</h2>
              <textarea
                rows={9}
                value={history}
                onChange={(e) => {
                  journal(e.target.value);
                  draft("");
                  play("");
                  cite("");
                }}
              />
              <Options
                value={format}
                set={scriptType}
                list={["Mixed Devanagari and English", "Roman Hinglish"]}
              />
              <button onClick={() => run("recap", history, format)}>
                Draft recap
              </button>
              {sources && (
                <details>
                  <summary>Source lines</summary>
                  <pre>{sources}</pre>
                </details>
              )}
            </section>
            <section>
              <small>Bulbul v3</small>
              <h2>Hinglish playback</h2>
              <textarea
                value={script}
                onChange={(e) => {
                  draft(e.target.value);
                  play("");
                }}
                placeholder="Review the recap or type a script."
              />
              <Options
                value={voice}
                set={(v) => {
                  speaker(v);
                  play("");
                }}
                list={["shubh", "priya"]}
              />
              <button
                disabled={!script}
                onClick={() => run("voice", script, voice)}
              >
                Generate voice
              </button>
              {audio && <audio src={audio} controls />}
            </section>
          </>
        )}
      </fieldset>
      <p role="status">{busy ? "Waiting for Sarvam…" : info}</p>
      {error && <p role="alert">{error}</p>}
      {error && raw && (
        <details>
          <summary>Inspect unprocessed reply</summary>
          <pre>{raw}</pre>
        </details>
      )}
    </main>
  );
}
