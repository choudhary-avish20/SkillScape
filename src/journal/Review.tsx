import { useState } from "react";
import type { Activity } from "../companion/semantic";
import type { Candidate } from "../companion/interpret";
export type Note = {
  id: string;
  body: string;
  transcript: string | null;
  scope_id: string | null;
  observations: Activity[] | null;
  revision: number;
  undone: boolean;
  deleted_at: string | null;
  created_at: string;
  rejections: number;
};
export const practice = (a: Activity) =>
  ["practised", "attempted"].includes(a.status);
export function pending(a: Activity, skills: Candidate[]) {
  const s = skills.find((s) => s.id === a.skillId);
  return (
    practice(a) &&
    (!s || (!!s.roadmap && !s.roadmap.some((t) => t.id === a.topicId)))
  );
}
export function summary(n: Note, skills: Candidate[]) {
  if (n.deleted_at) return "In trash";
  if (n.undone) return "Growth undone";
  if (!n.observations) return "Saved · Retry placement";
  const names = skills
    .filter((s) =>
      n.observations?.some(
        (a) => practice(a) && !pending(a, skills) && a.skillId === s.id,
      ),
    )
    .map((s) => s.name);
  const open = n.observations.some((a) => pending(a, skills));
  return (
    [
      names.length ? names.join(", ") + " updated" : "",
      open ? "Choose placement" : "",
      n.rejections ? "Check note" : "",
    ]
      .filter(Boolean)
      .join(" · ") || "Journal saved"
  );
}
export function Review({
  note: n,
  skills,
  patch,
  retry,
  processing,
}: {
  note: Note;
  skills: Candidate[];
  patch: (change: Partial<Note>) => void;
  retry: () => void;
  processing: boolean;
}) {
  const [manual, setManual] = useState(false);
  const [edit, setEdit] = useState(false);
  const [text, write] = useState(n.body);
  const [choice, choose] = useState<number>();
  const [building, select] = useState("");
  const [deferred, defer] = useState<number[]>([]);
  const rows: Activity[] = manual
    ? [
        ...(n.observations ?? []),
        {
          evidence: n.body,
          status: "practised",
          skillId: null,
          topicId: null,
          progress: null,
          blocker: null,
          intention: null,
        },
      ]
    : (n.observations ?? []);
  const idx = manual
    ? rows.length - 1
    : (choice ??
      rows.findIndex((a, i) => pending(a, skills) && !deferred.includes(i)));
  const current = rows[idx];
  const id = building || current?.skillId || "";
  const dest = skills.find((s) => s.id === id);
  function assign(skillId: string | null, topicId: string | null) {
    patch({
      observations: rows.map((a, i) =>
        i === idx ? { ...a, skillId, topicId } : a,
      ),
    });
  }
  return (
    <>
      <small>{new Date(n.created_at).toLocaleString()}</small>
      <p className="excerpt">{n.body}</p>
      {n.transcript && (
        <details>
          <summary>Original transcript</summary>
          <p>{n.transcript}</p>
        </details>
      )}
      {n.deleted_at ? (
        <button onClick={() => patch({ deleted_at: null })}>
          Restore note
        </button>
      ) : processing ? (
        <p role="status">Finding the right buildings…</p>
      ) : edit ? (
        <>
          <textarea
            aria-label="Edit note"
            value={text}
            maxLength={12000}
            onChange={(e) => write(e.target.value)}
          />
          <small>Saving changes replaces previous placements.</small>
          <button
            disabled={!text.trim() || text === n.body}
            onClick={() => patch({ body: text, rejections: 0 })}
          >
            Save changes
          </button>
          <button className="plain" onClick={() => setEdit(false)}>
            Cancel
          </button>
        </>
      ) : (
        <>
          <p>{summary(n, skills)}</p>
          {n.undone ? (
            <button onClick={() => patch({ undone: false })}>
              Restore growth
            </button>
          ) : !n.observations && !manual ? (
            <button onClick={retry}>Retry</button>
          ) : (
            <>
              {current && (
                <section className="placement">
                  <p>“{current.evidence}”</p>
                  {(!dest?.roadmap || choice !== undefined) && (
                    <label>
                      Which building was this for?
                      <select
                        value={id}
                        onChange={(e) => {
                          select(e.target.value);
                          if (
                            e.target.value &&
                            !skills.find((s) => s.id === e.target.value)
                              ?.roadmap
                          )
                            assign(e.target.value, null);
                        }}
                      >
                        <option value="">Choose building</option>
                        {skills
                          .filter((s) => !n.scope_id || n.scope_id === s.id)
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                      </select>
                    </label>
                  )}
                  {dest?.roadmap && (
                    <label>
                      Which {dest.name} topic did you work on?
                      <select
                        value={
                          current.skillId === id ? (current.topicId ?? "") : ""
                        }
                        onChange={(e) => {
                          if (e.target.value) assign(id, e.target.value);
                        }}
                      >
                        <option value="">Choose topic</option>
                        {dest.roadmap.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.unit} · {t.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <button
                    className="plain"
                    onClick={() => {
                      setManual(false);
                      defer([...deferred, idx]);
                      choose(undefined);
                      select("");
                    }}
                  >
                    {choice === undefined && !manual
                      ? "Leave pending"
                      : "Cancel"}
                  </button>
                  {current.skillId && choice !== undefined && (
                    <button
                      className="plain"
                      onClick={() => assign(null, null)}
                    >
                      Unassign
                    </button>
                  )}
                </section>
              )}
              {rows.map(
                (a, i) =>
                  practice(a) &&
                  i !== idx && (
                    <button
                      key={i}
                      className="plain change-placement"
                      onClick={() => {
                        choose(i);
                        select("");
                      }}
                    >
                      {skills.find((s) => s.id === a.skillId)?.name ??
                        "Choose building"}{" "}
                      {skills
                        .find((s) => s.id === a.skillId)
                        ?.roadmap?.find((t) => t.id === a.topicId)?.title &&
                        " · " +
                          skills
                            .find((s) => s.id === a.skillId)
                            ?.roadmap?.find((t) => t.id === a.topicId)
                            ?.title}{" "}
                      · {a.evidence} · Change
                    </button>
                  ),
              )}
              {rows.some((a) => practice(a) && !pending(a, skills)) && (
                <button
                  className="plain"
                  onClick={() => patch({ undone: true })}
                >
                  Undo growth
                </button>
              )}
            </>
          )}
          {!n.undone &&
            !manual &&
            (!n.observations || n.rejections > 0 || !rows.some(practice)) && (
              <button
                className="plain"
                onClick={() => {
                  select("");
                  setManual(true);
                }}
              >
                Assign practice manually
              </button>
            )}
          {!n.undone && (
            <button className="plain" onClick={() => setEdit(true)}>
              Edit note
            </button>
          )}
          <button
            className="plain"
            onClick={() => patch({ deleted_at: new Date().toISOString() })}
          >
            Move to Trash
          </button>
        </>
      )}
    </>
  );
}
