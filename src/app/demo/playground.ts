import { buildings, sampleHistory } from "../sample/history.ts";
import type { Note } from "../../journal/Review";
import type { Entry } from "../../progress/construction.ts";
import type { Topic } from "../../journal/plan.ts";
import type { Choice } from "../../world/design.ts";

export type Skill = Choice & {
  id: string;
  name: string;
  plot: number;
  roadmap: Topic[] | null;
  started: boolean;
};
type Draft = Pick<Note, "body" | "id" | "scope_id" | "transcript">;

// Per-mount state only. No signed-in session, shared store or browser persistence.
export class Playground {
  skills: Skill[] = buildings.map((s) => ({
    ...s,
    id: crypto.randomUUID(),
    started: true,
    roadmap: null,
  }));
  notes: Note[] = [];
  entries: Entry[] = [];
  constructor(now = Date.now()) {
    for (const row of sampleHistory(now)) {
      const skill =
        this.skills[buildings.findIndex((s) => s.id === row.skill_id)];
      const note = this.add(
        {
          id: crypto.randomUUID(),
          body: row.body,
          scope_id: null,
          transcript: null,
        },
        row.created_at,
      );
      this.patch(note, {
        observations: [
          {
            skillId: skill.id,
            topicId: null,
            evidence: note.body,
            status: "practised",
            progress: null,
            blocker: null,
            intention: null,
          },
        ],
      });
    }
  }
  add(draft: Draft, created_at = new Date().toISOString()) {
    const note: Note = {
      ...draft,
      created_at,
      revision: 0,
      deleted_at: null,
      undone: false,
      rejections: 0,
      observations: null,
    };
    this.notes = [note, ...this.notes].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    );
    return note;
  }
  saveSkill(skill: Skill) {
    if (
      this.skills.some(
        (s) =>
          s.id !== skill.id &&
          s.name.toLowerCase() === skill.name.toLowerCase(),
      )
    )
      throw Error("Choose a different skill name.");
    const old = this.skills.find((s) => s.id === skill.id);
    if (old?.started && old.roadmap !== skill.roadmap)
      throw Error("Curriculum already started.");
    this.skills = old
      ? this.skills.map((s) => (s.id === skill.id ? skill : s))
      : [...this.skills, skill];
  }
  patch(note: Note, change: Partial<Note>) {
    if (
      !this.notes.some((n) => n.id === note.id && n.revision === note.revision)
    )
      return null;
    const next = { ...note, ...change, revision: note.revision + 1 };
    if (next.body !== note.body) next.observations = null;
    const placed = new Map<string, Entry>();
    if (!next.deleted_at && !next.undone)
      for (const a of next.observations ?? []) {
        const skill = this.skills.find((s) => s.id === a.skillId);
        if (
          !skill ||
          placed.has(skill.id) ||
          !["practised", "attempted"].includes(a.status) ||
          !a.evidence ||
          !next.body.includes(a.evidence)
        )
          continue;
        const topic = skill.roadmap?.find((t) => t.id === a.topicId);
        if (skill.roadmap && !topic) continue;
        const previous = this.entries.find(
          (e) =>
            e.note_id === note.id &&
            e.skill_id === skill.id &&
            e.topic_id === (topic?.id ?? null) &&
            e.body === next.body &&
            e.evidence === a.evidence,
        );
        placed.set(
          skill.id,
          previous ?? {
            id: crypto.randomUUID(),
            note_id: note.id,
            body: next.body,
            created_at: note.created_at,
            transcript: note.transcript,
            deleted_at: null,
            skill_id: skill.id,
            room: topic?.room ?? null,
            topic_id: topic?.id ?? null,
            milestone: false,
            evidence: a.evidence,
            progress: a.progress,
            blocker: a.blocker,
            intention: a.intention,
          },
        );
      }
    this.skills = this.skills.map((s) =>
      placed.has(s.id) ? { ...s, started: true } : s,
    );
    this.entries = [
      ...this.entries.filter((e) => e.note_id !== note.id),
      ...placed.values(),
    ].sort(
      (a, b) =>
        b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id),
    );
    this.notes = this.notes.map((n) => (n.id === note.id ? next : n));
    return next;
  }
}
