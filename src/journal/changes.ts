import type { Entry } from "../progress/construction.ts";
import type { Topic } from "./plan.ts";

export type Destination = {
  id: string;
  name: string;
  started: boolean;
  roadmap: Topic[] | null;
};
export type Change = Partial<
  Pick<
    Entry,
    "body" | "skill_id" | "room" | "topic_id" | "milestone" | "deleted_at"
  >
>;

export function editReflection(
  entry: Entry,
  body: string,
  skill: Destination,
  topicId: string,
): Change {
  if (!body.trim()) throw Error("Enter a reflection before saving.");
  const topic = skill.roadmap?.find((t) => t.id === topicId);
  if (skill.roadmap && !topic)
    throw Error("Choose a topic for this reflection.");
  if (
    skill.id === entry.skill_id &&
    (topic?.id ?? null) === (entry.topic_id ?? null)
  )
    return { body };
  return {
    body,
    skill_id: skill.id,
    topic_id: topic?.id ?? null,
    room: topic?.room ?? null,
    milestone: false,
  };
}

export function restoreReflection(entry: Entry, active: Entry[]): Change {
  // Another note may have been marked complete while this one was in Trash.
  const alreadyComplete =
    entry.topic_id &&
    active.some(
      (e) =>
        e.skill_id === entry.skill_id &&
        e.topic_id === entry.topic_id &&
        e.milestone &&
        !e.deleted_at,
    );
  return entry.milestone && alreadyComplete
    ? { deleted_at: null, milestone: false }
    : { deleted_at: null };
}

export function expiresAt(entry: Entry) {
  return Date.parse(entry.deleted_at!) + 30 * 86400000;
}
