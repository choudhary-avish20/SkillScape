import type { Activity } from "../companion/semantic";
import type { Candidate } from "../companion/interpret";
export const practice = (a: Activity) =>
  ["practised", "attempted"].includes(a.status);
export function pending(a: Activity, skills: Candidate[]) {
  const s = skills.find((s) => s.id === a.skillId);
  return (
    practice(a) &&
    (!s || (!!s.roadmap && !s.roadmap.some((t) => t.id === a.topicId)))
  );
}
