import type { Clause } from "../companion/placement.ts";

export type ReviewState = {
  rows: Clause[];
  message: string;
  skill: string;
  topic: string;
  included: number[];
  fields: { progress: string; blocker: string; intention: string };
};

export function suggested(rows: Clause[]) {
  return [...new Set(rows.map((r) => r.skillId).filter(Boolean))];
}
export function choose(
  rows: Clause[],
  skill: string,
  included = rows
    .filter((r) => skill && r.skillId === skill)
    .map((r) => r.index),
) {
  const selected = rows.filter((r) => included.includes(r.index));
  const topics = new Set(
    selected.map((r) => (r.skillId === skill ? r.topicId : null)),
  );
  const topic = topics.size === 1 ? ([...topics][0] ?? "") : "";
  // Long groups keep every quote. Never chop an individual quote into a claim.
  const join = (key: "progress" | "blocker") => {
    const parts = selected.map((r) => r[key]).filter(Boolean);
    const text = parts.join("\n");
    return text.length <= 1200 ? text : "";
  };
  return {
    skill,
    topic,
    included,
    fields: {
      progress: join("progress"),
      blocker: join("blocker"),
      intention: "",
    },
  };
}
export function initialReview(rows: Clause[]): ReviewState {
  const ids = suggested(rows);
  const message =
    ids.length > 1
      ? "Choose one building for this reflection. The full text stays in your journal."
      : ids.length
        ? "Check the excerpts and placement before saving."
        : "No clear placement. Review the excerpts or assign practice manually.";
  return { rows, message, ...choose(rows, ids.length === 1 ? ids[0] : "") };
}
export function quotes(review: ReviewState) {
  return review.rows
    .filter((r) => review.included.includes(r.index) && r.evidence)
    .map((r) => r.evidence);
}
