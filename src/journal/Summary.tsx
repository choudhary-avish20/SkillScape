import { useKeys } from "../app/Keys";
import { useEffect, useRef, useState } from "react";

type Source = { id: string; body: string; created_at: string };
type Highlight = { id: string; text: string; kind: string; summary: string };
const date = (s: Source) =>
  new Date(s.created_at).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export function Summary({
  sources,
  skillId,
  open,
}: {
  sources: Source[];
  skillId?: string;
  open: (id: string) => void;
}) {
  const { keys, manage, send, demo } = useKeys();
  const [custom, customize] = useState(false);
  const [chosen, choose] = useState<string[]>([]);
  const [result, setResult] = useState<Highlight[] | string>();
  const [error, report] = useState("");
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const latest = sources.slice(0, 7);
  const selected = custom
    ? sources.filter((s) => chosen.includes(s.id))
    : latest;
  const tooLong = selected.reduce((n, s) => n + s.body.length, 0) > 24000;
  const fingerprint = JSON.stringify(selected.map((s) => [s.id, s.body]));
  const previous = useRef(fingerprint);
  useEffect(() => {
    if (previous.current !== fingerprint) {
      previous.current = fingerprint;
      controller.current?.abort();
      setBusy(false);
      setResult(undefined);
      report("");
    }
  }, [fingerprint]);
  async function summarize() {
    if (!keys.Sarvam) return manage("Sarvam");
    if (busy || !selected.length || tooLong) return;
    const c = new AbortController();
    controller.current = c;
    setBusy(true);
    report("");
    try {
      const res = await send("/api/journal/summary", {
        method: "POST",
        redirect: "error",
        headers: {
          "X-Sarvam-Key": keys.Sarvam,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          requestId: crypto.randomUUID(),
          skillId,
          ids: selected.map((s) => s.id),
          rows: demo
            ? selected.map(({ id, body, created_at }) => ({
                id,
                body,
                created_at,
              }))
            : undefined,
          skill: demo?.skills.find((s) => s.id === skillId)?.name,
        }),
        signal: AbortSignal.any([c.signal, AbortSignal.timeout(40000)]),
      });
      const data = await res.json();
      if (c.signal.aborted) return;
      if (!res.ok) {
        report(
          res.status === 429
            ? "Request limit reached. Try later."
            : res.status === 413
              ? "Choose fewer or shorter notes."
              : res.status === 409
                ? "Your selection changed. Refresh the journal."
                : "Summary unavailable. Your notes are safe.",
        );
        return;
      }
      if (typeof data.summary === "string" && data.summary.trim()) {
        setResult(data.summary);
        return;
      }
      if (
        !Array.isArray(data.highlights) ||
        !data.highlights.every(
          (h: Highlight) =>
            typeof h.summary === "string" &&
            h.summary.trim() &&
            selected.some((s) => s.id === h.id && s.body.includes(h.text)),
        )
      )
        throw Error();
      setResult(data.highlights);
    } catch {
      if (!c.signal.aborted)
        report("Summary unavailable. Your notes are safe.");
    } finally {
      if (!c.signal.aborted) setBusy(false);
    }
  }
  if (!sources.length) return null;
  return (
    <section className="journal-summary">
      {result &&
      (typeof result === "string" ||
        result.every(
          (h) =>
            typeof h.summary === "string" &&
            h.summary.trim() &&
            selected.some((s) => s.id === h.id && s.body.includes(h.text)),
        )) ? (
        <>
          <strong>Your recap</strong>
          {typeof result === "string" ? (
            <>
              <p>{result}</p>
              <details>
                <summary>Source notes ({selected.length})</summary>
                {selected.map((source, i) => (
                  <button
                    type="button"
                    key={source.id}
                    className="plain citation"
                    onClick={() => open(source.id)}
                  >
                    {i + 1}. {date(source)} ↗
                  </button>
                ))}
              </details>
            </>
          ) : (
            <>
              {!result.length && (
                <p>No practice or plans stood out in these notes.</p>
              )}
              {Object.entries({
                practice: "Practice",
                difficulty: "Difficulties",
                intention: "Plans you mentioned",
              }).map(([kind, title]) => {
                const items = result.filter((h) => h.kind === kind);
                return items.length ? (
                  <div key={kind}>
                    <h4>{title}</h4>
                    {items.map((h, i) => (
                      <p key={i}>
                        {h.summary}{" "}
                        <button
                          type="button"
                          className="plain citation"
                          onClick={() => open(h.id)}
                        >
                          {date(selected.find((s) => s.id === h.id)!)} ↗
                        </button>
                      </p>
                    ))}
                  </div>
                ) : null;
              })}
            </>
          )}
          <button
            type="button"
            className="plain"
            onClick={() => setResult(undefined)}
          >
            Close summary
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            disabled={busy || !selected.length || tooLong}
            onClick={summarize}
          >
            {busy ? "Summarizing…" : error ? "Retry summary" : "Summarize"}
          </button>
          <small>
            {custom ? "Selected" : "Latest"} · {selected.length}{" "}
            {selected.length === 1 ? "note" : "notes"} via Sarvam
          </small>
          {sources.length > 1 && (
            <button
              type="button"
              className="plain"
              disabled={busy}
              onClick={() => {
                if (!custom) choose([]);
                customize(!custom);
                report("");
              }}
            >
              {custom ? "Use latest notes" : "Choose notes"}
            </button>
          )}
          {custom && (
            <div className="source-picker">
              {sources.map((s) => (
                <label key={s.id}>
                  <input
                    type="checkbox"
                    checked={chosen.includes(s.id)}
                    disabled={
                      busy || (chosen.length >= 20 && !chosen.includes(s.id))
                    }
                    onChange={(e) =>
                      choose(
                        e.target.checked
                          ? [...chosen, s.id]
                          : chosen.filter((id) => id !== s.id),
                      )
                    }
                  />
                  <span>
                    {date(s)} · {s.body}
                  </span>
                </label>
              ))}
            </div>
          )}
          {(error || tooLong) && (
            <p role="alert">
              {tooLong
                ? "Choose shorter notes (24,000 characters maximum)."
                : error}
            </p>
          )}
        </>
      )}
    </section>
  );
}
