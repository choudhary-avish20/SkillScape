import { Summary } from "./Summary";
import { useEffect, useRef, useState } from "react";
import type { Entry } from "../progress/construction";
import {
  editReflection,
  expiresAt,
  restoreReflection,
  type Change,
  type Destination,
} from "./changes";
import { address } from "./plan";

type Save = (entry: Entry, patch: Change) => Promise<void>;

function Editor({
  entry,
  remove,
  skills,
  save,
  close,
}: {
  entry: Entry;
  remove: boolean;
  skills: Destination[];
  save: Save;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [body, write] = useState(entry.body);
  const [id, select] = useState(entry.skill_id);
  const [topicId, choose] = useState(entry.topic_id ?? "");
  const [error, report] = useState("");
  const [saving, pending] = useState(false);
  const dest = skills.find((s) => s.id === id)!;
  const topic = dest.roadmap?.find((t) => t.id === topicId);
  const moving = id !== entry.skill_id || topicId !== (entry.topic_id ?? "");
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="entry-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) close();
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          pending(true);
          try {
            await save(
              entry,
              remove
                ? { deleted_at: new Date().toISOString() }
                : editReflection(entry, body, dest, topicId),
            );
            close();
          } catch (err) {
            report((err as Error).message);
            pending(false);
          }
        }}
      >
        <fieldset disabled={saving}>
          <h2 id="entry-title">
            {remove ? "Move reflection to Trash?" : "Edit reflection"}
          </h2>
          <small>{new Date(entry.created_at).toLocaleString()}</small>
          {remove ? (
            <>
              <p className="excerpt">{entry.body}</p>
              <p>
                This removes its contribution from the building
                {entry.milestone ? " and its topic completion mark" : ""}. You
                have 30 days to restore it.
              </p>
            </>
          ) : (
            <>
              <label>
                Reflection
                <textarea
                  autoFocus
                  required
                  value={body}
                  onChange={(e) => write(e.target.value)}
                />
              </label>
              <label>
                Skill
                <select
                  value={id}
                  onChange={(e) => {
                    select(e.target.value);
                    choose(
                      e.target.value === entry.skill_id
                        ? (entry.topic_id ?? "")
                        : "",
                    );
                  }}
                >
                  {skills.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              {dest.roadmap && (
                <label>
                  Topic
                  <select
                    required
                    value={topicId}
                    onChange={(e) => choose(e.target.value)}
                  >
                    <option value="">Choose a topic</option>
                    {dest.roadmap.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.unit} · {t.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {moving && (
                <p>
                  This moves the reflection and its growth to {dest.name}
                  {topic ? " · " + address(topic.room) : ""}. The original date
                  stays the same.
                  {entry.milestone
                    ? " The old topic’s completion mark will be removed."
                    : ""}
                  {dest.roadmap && !dest.started
                    ? " This starts construction and locks the destination curriculum."
                    : ""}
                </p>
              )}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button
              className={remove ? "danger" : ""}
              disabled={
                !remove && (!body.trim() || (!moving && body === entry.body))
              }
            >
              {remove
                ? "Move to Trash"
                : moving
                  ? "Move reflection"
                  : "Save changes"}
            </button>
            <button type="button" onClick={close}>
              Cancel
            </button>
          </div>
        </fieldset>
      </form>
    </dialog>
  );
}

export function History({
  openNote,
  skill,
  skills,
  entries,
  save,
}: {
  skill: Destination;
  skills: Destination[];
  entries: Entry[];
  openNote: (id: string) => void;
  save: Save;
}) {
  const [trash, showTrash] = useState(false);
  const [modal, open] = useState<{ entry: Entry; remove: boolean }>();
  const [notice, announce] = useState("");
  const [now, tick] = useState(Date.now);
  const own = entries.filter((e) => e.skill_id === skill.id);
  const active = own.filter((e) => !e.deleted_at);
  const deleted = own
    .filter((e) => e.deleted_at && expiresAt(e) > now)
    .sort((a, b) => Date.parse(b.deleted_at!) - Date.parse(a.deleted_at!));
  useEffect(() => {
    if (!deleted.length) return;
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [deleted.length]);
  return (
    <div className="history">
      <h3>Journal history</h3>
      <div className="journal-tabs">
        {[false, true].map((value) => (
          <button
            key={String(value)}
            aria-pressed={trash === value}
            onClick={() => {
              tick(Date.now());
              showTrash(value);
              announce("");
            }}
          >
            {value ? "Trash" : "Reflections"} (
            {value ? deleted.length : active.length})
          </button>
        ))}
      </div>
      {!trash && (
        <Summary
          sources={active}
          skillId={skill.id}
          open={(id) => {
            const el = document.getElementById("reflection-" + id);
            el?.focus({ preventScroll: true });
            el?.scrollIntoView({ block: "center" });
          }}
        />
      )}
      <p role="status">{notice}</p>
      {trash && !deleted.length && <p>Trash is empty for this skill.</p>}
      {!trash && !active.length && (
        <p>Your saved reflections will appear here.</p>
      )}
      {(trash ? deleted : active).map((e) => {
        const topic = skill.roadmap?.find((t) => t.id === e.topic_id);
        return (
          <article key={e.id} id={"reflection-" + e.id} tabIndex={-1}>
            <small>{new Date(e.created_at).toLocaleString()}</small>
            {topic && (
              <h4>
                {topic.unit} · {topic.title}
                {e.milestone ? " ✓" : ""}
              </h4>
            )}
            <p>{e.body}</p>
            {(e.progress || e.blocker || e.intention || e.evidence) && (
              <details>
                <summary>Practice details</summary>
                {e.progress && (
                  <p>
                    <strong>Progress</strong> · {e.progress}
                  </p>
                )}
                {e.blocker && (
                  <p>
                    <strong>Blocker</strong> · {e.blocker}
                  </p>
                )}
                {e.intention && (
                  <p>
                    <strong>Next step</strong> · {e.intention}
                  </p>
                )}
                {e.evidence && <p>“{e.evidence}”</p>}
              </details>
            )}
            {e.transcript && (
              <details>
                <summary>Original transcript</summary>
                <p>{e.transcript}</p>
              </details>
            )}
            {e.note_id ? (
              <button className="plain" onClick={() => openNote(e.note_id!)}>
                Open note
              </button>
            ) : trash ? (
              <>
                <small>
                  Restore before {new Date(expiresAt(e)).toLocaleString()}
                </small>
                <button
                  className="plain"
                  onClick={async () => {
                    try {
                      await save(e, restoreReflection(e, active));
                      announce("Reflection restored to its original date.");
                    } catch (err) {
                      announce((err as Error).message);
                    }
                  }}
                >
                  Restore
                </button>
              </>
            ) : (
              <div className="actions">
                <button
                  className="plain"
                  onClick={() => open({ entry: e, remove: false })}
                >
                  Edit or move
                </button>
                <button
                  className="plain remove"
                  onClick={() => open({ entry: e, remove: true })}
                >
                  Delete
                </button>
              </div>
            )}
          </article>
        );
      })}
      {modal && (
        <Editor
          {...modal}
          skills={skills}
          close={() => open(undefined)}
          save={async (e, patch) => {
            await save(e, patch);
            announce(
              patch.deleted_at
                ? "Moved to Trash. Restore within 30 days."
                : patch.skill_id
                  ? "Moved to " +
                    skills.find((s) => s.id === patch.skill_id)?.name +
                    "."
                  : "Changes saved.",
            );
          }}
        />
      )}
    </div>
  );
}
