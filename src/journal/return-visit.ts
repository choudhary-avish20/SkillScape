import type { Entry } from "../progress/construction.ts";

type Source = {
  id: string;
  created_at: string;
  deleted_at: string | null;
  undone: boolean;
  body: string;
};
const gap = 48 * 60 * 60 * 1000;

export function returnVisit(
  entries: readonly Entry[],
  notes: readonly Source[],
  now: number,
) {
  const active = new Map<string, Source>();
  for (const note of notes) {
    if (note.deleted_at) continue;
    // Even a note without building updates counts as journaling.
    if (now - Date.parse(note.created_at) < gap) return;
    if (!note.undone) active.set(note.id, note);
  }
  const completed = new Set<string>();
  let latest: Entry | undefined;
  // History is loaded newest first. Entries from one note may share a timestamp.
  for (const e of entries) {
    if (e.deleted_at || (e.note_id && !active.has(e.note_id))) continue;
    if (now - Date.parse(e.created_at) < gap) return;
    if (e.topic_id && e.milestone) completed.add(e.skill_id + "/" + e.topic_id);
  }
  for (const e of entries) {
    if (
      e.deleted_at ||
      !e.blocker?.trim() ||
      !Number.isFinite(Date.parse(e.created_at))
    )
      continue;
    if (e.topic_id && completed.has(e.skill_id + "/" + e.topic_id)) continue;
    const source = e.note_id ? active.get(e.note_id) : e;
    if (!source?.body.includes(e.blocker)) continue;
    if (!latest || Date.parse(e.created_at) > Date.parse(latest.created_at))
      latest = e;
  }
  return latest;
}
