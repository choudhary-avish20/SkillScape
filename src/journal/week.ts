import type { Entry } from "../progress/construction.ts";
export const weekMs = 7 * 24 * 60 * 60 * 1000;
export function excerpt(e: Pick<Entry, "body" | "evidence">) {
  const text = (
    e.evidence && e.body.includes(e.evidence) ? e.evidence : e.body
  ).trim();
  return text.length <= 144
    ? text
    : text.slice(0, 143).replace(/\s+\S*$/u, "") + "…";
}
export function week(
  entries: Entry[],
  notes: { id: string; undone: boolean; deleted_at: string | null }[],
  now: number,
) {
  const active = new Set(
    notes.filter((n) => !n.undone && !n.deleted_at).map((n) => n.id),
  );
  const groups = new Map<string, Entry[]>();
  const order = (a: Entry, b: Entry) =>
    Date.parse(a.created_at) - Date.parse(b.created_at) ||
    a.id.localeCompare(b.id);
  for (const e of [...entries].sort((a, b) => order(b, a))) {
    const age = now - Date.parse(e.created_at);
    if (
      !(age >= 0 && age < weekMs) ||
      e.deleted_at ||
      (e.note_id && !active.has(e.note_id)) ||
      !e.body.trim()
    )
      continue;
    const group = groups.get(e.skill_id) ?? [];
    if (group.length < 5 && !group.some((x) => excerpt(x) === excerpt(e)))
      group.push(e);
    groups.set(e.skill_id, group);
  }
  const selected: Entry[] = [];
  for (let i = 0; i < 5; i++)
    for (const group of groups.values()) {
      if (group[i]) selected.push(group[i]);
      if (selected.length === 5) return selected.sort(order);
    }
  return selected.sort(order);
}
export type Clip = {
  id: string;
  text: string;
  audio?: string;
  fallback?: boolean;
};
