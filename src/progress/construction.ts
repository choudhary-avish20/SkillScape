export type Entry = {
  id: string;
  skill_id: string;
  topic_id?: string | null;
  created_at: string;
  deleted_at: string | null;
  room: number | null;
  milestone: boolean;
  body: string;
  progress?: string | null;
  blocker?: string | null;
  intention?: string | null;
  evidence_spans?: string[] | null;
  evidence?: string | null;
  transcript?: string | null;
};
export const roomsPerFloor = 4;
export const capacity = 6 * roomsPerFloor;

// Only pass confirmed rows. A room keeps the IDs needed to open its history.
export function construction(skillId: string, history: readonly Entry[]) {
  const rooms = Array.from({ length: capacity }, (): string[] => []);
  const seen = new Set<string>();
  const milestones: string[] = [];
  const ordered = history
    .filter((e) => e.skill_id === skillId && !e.deleted_at)
    .sort(
      (a, b) =>
        a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
    );
  for (const entry of ordered) {
    if (seen.has(entry.id)) continue;
    const index = entry.room ?? seen.size % capacity;
    if (!rooms[index]) throw new RangeError("Invalid room");
    rooms[index].push(entry.id);
    seen.add(entry.id);
    if (entry.milestone) milestones.push(entry.id);
  }
  const floors = Math.ceil(
    (rooms.findLastIndex((ids) => ids.length > 0) + 1) / roomsPerFloor,
  );
  return {
    floors,
    milestones,
    count: seen.size,
    rooms: rooms.slice(0, floors * roomsPerFloor).map((ids, index) => ({
      ids,
      lights: Math.max(0, ids.length - 1),
      scaffold: !ids.length && index < (floors - 1) * roomsPerFloor,
    })),
  };
}
