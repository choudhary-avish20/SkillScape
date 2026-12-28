import { useState } from "react";
import { Modal } from "../app/overlays";
import type { Entry } from "../progress/construction";
import type { Note } from "./Review";
import { returnVisit } from "./return-visit";

export function ReturnVisit({
  user,
  entries,
  notes,
  skills,
  open,
  hidden,
}: {
  user: string;
  entries: Entry[];
  notes: Note[];
  skills: { id: string; name: string }[];
  open: (id: string) => void;
  hidden: boolean;
}) {
  const [now] = useState(() => Date.now());
  const key = "skillscape:revisited:" + user;
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  });
  const [legacy, showLegacy] = useState(false);
  if (hidden) return null;
  const entry = returnVisit(entries, notes, now);
  const skill = skills.find((s) => s.id === entry?.skill_id);
  if (!entry || !skill || dismissed === entry.id) return null;
  const date = new Date(entry.created_at).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  function dismiss(id: string) {
    setDismissed(id);
    try {
      localStorage.setItem(key, id);
    } catch {
      /* Keep dismissal in memory when storage is unavailable. */
    }
  }
  return (
    <>
      <div className="card saved-note revisit">
        <button
          className="plain"
          onClick={() =>
            entry.note_id ? open(entry.note_id) : showLegacy(true)
          }
        >
          <small>
            {skill.name} · {date}
          </small>
          <span>“{entry.blocker}”</span>
          <small>Open reflection →</small>
        </button>
        <button
          className="plain"
          aria-label="Dismiss reflection reminder"
          onClick={() => dismiss(entry.id)}
        >
          ×
        </button>
      </div>
      {legacy && (
        <Modal title="Reflection" busy={false} close={() => showLegacy(false)}>
          <strong>
            {skill.name} · {date}
          </strong>
          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {entry.body}
          </p>
        </Modal>
      )}
    </>
  );
}
