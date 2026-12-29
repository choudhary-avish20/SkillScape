import { useKeys } from "../app/Keys";
import { useEffect, useRef, useState } from "react";

import type { Entry } from "../progress/construction";
import { week, excerpt, type Clip } from "./week";
import type { Note } from "./Review";

type Skill = { id: string; name: string; plot: number };
type Tour = {
  entries: Entry[];
  clips: Clip[];
  index: number;
  loading: boolean;
};
export function useReplay(
  entries: Entry[],
  notes: Note[],
  skills: Skill[],
  key: string,
) {
  const { send, demo } = useKeys();
  const [tour, set] = useState<Tour>();
  const cache = useRef<{ stamp: string; clips: Clip[] } | null>(null);
  const pending = useRef<AbortController | null>(null);
  const sound = useRef<AudioContext | null>(null);
  useEffect(() => {
    cache.current = null;
    return () => {
      pending.current?.abort();
      void sound.current?.close();
      sound.current = null;
    };
  }, [key]);
  function stop() {
    pending.current?.abort();
    void sound.current?.close();
    sound.current = null;
    set(undefined);
  }
  async function start() {
    const rows = week(entries, notes, Date.now());
    const stamp = JSON.stringify(
      rows.map((e) => [
        e.id,
        e.body,
        e.evidence,
        e.milestone,
        e.created_at,
        skills.find((s) => s.id === e.skill_id)?.name,
      ]),
    );
    const base = {
      index: 0,
      entries: rows,
      loading: false,
      clips: rows.map((e) => ({ id: e.id, text: excerpt(e) })),
    };
    if (!key || !rows.length) {
      set(base);
      return;
    }
    try {
      sound.current = new AudioContext();
      void sound.current.resume().catch(() => {});
    } catch {
      /* captions only */
    }
    if (cache.current?.stamp === stamp) {
      set({ ...base, clips: cache.current.clips });
      return;
    }
    set({ ...base, loading: true });
    const controller = new AbortController();
    pending.current = controller;
    try {
      const response = await send("/api/journal/replay", {
        method: "POST",
        headers: {
          "X-Sarvam-Key": key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          requestId: crypto.randomUUID(),
          ids: rows.map((e) => e.id),
          rows: demo
            ? rows.map(
                ({ id, created_at, evidence, body, skill_id, milestone }) => ({
                  id,
                  created_at,
                  evidence,
                  body,
                  milestone,
                  skills: { name: skills.find((s) => s.id === skill_id)?.name },
                }),
              )
            : undefined,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(48000),
        ]),
        redirect: "error",
      });
      if (!response.ok) {
        console.warn("Replay request failed", response.status);
        throw Error();
      }
      const { clips, fallback } = await response.json();
      if (
        !Array.isArray(clips) ||
        clips.length !== rows.length ||
        !clips.every(
          (c, i) => c.id === rows[i].id && typeof c.text === "string",
        )
      )
        throw Error();
      if (controller.signal.aborted) return;
      if (!fallback && clips.every((c) => c.audio))
        cache.current = { stamp, clips };
      set({ ...base, clips });
    } catch {
      if (!controller.signal.aborted) set(base);
    }
  }
  function next() {
    if (!tour || tour.index + 1 >= tour.entries.length) stop();
    else set({ ...tour, index: tour.index + 1 });
  }
  const entry = tour?.entries[tour.index];
  return {
    start,
    stop,
    next,
    tour,
    entry,
    skill: skills.find((s) => s.id === entry?.skill_id),
    sound: sound.current,
  };
}

export function Replay({
  player,
  open,
}: {
  player: ReturnType<typeof useReplay>;
  open: (entry: Entry) => void;
}) {
  const { tour, entry, skill, stop, next, sound } = player;
  const dialog = useRef<HTMLDialogElement>(null);
  const [paused, pause] = useState(false);
  const [silent, mute] = useState(false);
  const clip = tour?.clips[tour.index];
  const advance = useRef(next);
  useEffect(() => {
    advance.current = next;
  });
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const remaining = useRef(0);
  useEffect(() => {
    if (!clip || tour?.loading) return;
    remaining.current = Math.min(
      12000,
      Math.max(5000, clip.text.split(/\s+/).length * 450),
    );
    pause(false);
    mute(!clip.audio || !sound || sound.state !== "running");
    if (!clip.audio || !sound || sound.state !== "running") return;
    let disposed = false;
    const node = sound.createBufferSource();
    node.connect(sound.destination);
    node.onended = () => {
      if (!disposed) advance.current();
    };
    async function play() {
      try {
        const bytes = Uint8Array.from(atob(clip!.audio!), (c) =>
          c.charCodeAt(0),
        );
        const buffer = await sound!.decodeAudioData(bytes.buffer);
        if (!disposed) {
          node.buffer = buffer;
          node.start();
        }
      } catch {
        if (!disposed) mute(true);
      }
    }
    void play();
    return () => {
      disposed = true;
      node.onended = null;
      node.disconnect();
      if (node.buffer) node.stop();
    };
  }, [clip, tour?.loading, sound]);
  useEffect(() => {
    if (!silent || paused || !clip || tour?.loading) return;
    const started = performance.now();
    const timer = setTimeout(() => advance.current(), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= performance.now() - started;
    };
  }, [silent, paused, clip, tour?.loading]);
  function toggle() {
    if (!silent && sound)
      void (paused ? sound.resume() : sound.suspend()).catch(() => mute(true));
    pause(!paused);
  }
  return (
    <dialog
      className="replay"
      ref={dialog}
      aria-label="Replay my week"
      onCancel={(e) => {
        e.preventDefault();
        stop();
      }}
    >
      <div className="row">
        <strong>My week</strong>
        <button className="plain" onClick={stop}>
          Close
        </button>
      </div>
      <div aria-live="polite">
        {tour?.loading ? (
          <p>Preparing your week…</p>
        ) : entry && clip && tour ? (
          <>
            <small>
              {tour.index + 1} / {tour.entries.length} · {skill?.name}{" "}
              {clip.fallback ? "· Activity only " : ""}
              {silent ? (sound ? "· Audio unavailable" : "· Text only") : ""}
            </small>
            <p>{clip.text}</p>
          </>
        ) : (
          <p>No building updates in the last seven days.</p>
        )}
      </div>
      {entry && !tour?.loading && (
        <div className="row">
          <button
            className="plain"
            onClick={() => {
              stop();
              open(entry);
            }}
          >
            Open{" "}
            {new Date(entry.created_at).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            })}
          </button>
          <button onClick={toggle}>{paused ? "Play" : "Pause"}</button>
          <button
            className="plain"
            onClick={() => {
              if (paused && sound) void sound.resume().catch(() => {});
              next();
            }}
          >
            Skip
          </button>
        </div>
      )}
    </dialog>
  );
}
