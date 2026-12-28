import type { Allocation, Candidate } from "../companion/interpret";
import { client } from "../lib/supabase/client";

type Fields = Pick<
  Allocation,
  "progress" | "blocker" | "intention" | "evidence"
>;
export type ReviewState = {
  options: Allocation[];
  message: string;
  skill: string;
  topic: string;
  fields: Fields;
};
const empty = { progress: "", blocker: "", intention: "", evidence: "" };
function placement(options: Allocation[], skill: string, topic?: string) {
  const match = options.find((a) => a.skillId === skill);
  const { progress, blocker, intention, evidence } = match ?? empty;
  return {
    skill,
    topic: topic ?? match?.topicId ?? "",
    fields: { progress, blocker, intention, evidence },
  };
}
export async function interpret(
  text: string,
  skill: string,
  topic: string,
): Promise<ReviewState> {
  const fallback = (message: string) => ({
    message,
    options: [],
    ...placement([], skill, topic),
  });
  if (text.length > 12000)
    return fallback(
      "This reflection is too long to interpret. Assign it manually.",
    );
  try {
    const token = (await client!.auth.getSession()).data.session?.access_token;
    if (!token) throw Error();
    const requestId = crypto.randomUUID();
    const response = await fetch("/api/journal/interpret", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify({
        requestId,
        text,
        skillId: skill || undefined,
        topicId: topic || undefined,
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (response.status === 429)
      return fallback(
        "Request limit reached. You can assign this reflection manually.",
      );
    if (!response.ok) throw Error();
    const data = await response.json();
    if (data.requestId !== requestId || !Array.isArray(data.allocations))
      throw Error();
    const options: Allocation[] = data.allocations;
    if (!options.length)
      return {
        options,
        message:
          "No skill matched this review. Check the skill filter or choose a building manually.",
        ...placement([], ""),
      };
    if (options.length > 1)
      return {
        options,
        message:
          "Several skills matched. Choose one building to advance. The full reflection will be kept.",
        ...placement(options, ""),
      };
    return {
      options,
      message:
        "Check the suggested placement and correct any details before saving.",
      ...placement(options, options[0].skillId, options[0].topicId ?? topic),
    };
  } catch {
    return fallback(
      "Interpretation unavailable. You can assign this reflection manually.",
    );
  }
}

export function Review({
  value,
  skills,
  change,
}: {
  value: ReviewState;
  skills: Candidate[];
  change: (v: ReviewState) => void;
}) {
  const { options, fields, skill, topic } = value;
  const selected = skills.find((s) => s.id === skill);
  return (
    <>
      <p role="status">{value.message}</p>
      {options.length > 1 &&
        options.map((a) => (
          <button
            type="button"
            className="plain match-choice"
            key={a.skillId}
            aria-pressed={skill === a.skillId}
            disabled={skill === a.skillId}
            onClick={() =>
              change({ ...value, ...placement(options, a.skillId) })
            }
          >
            <strong>{skills.find((s) => s.id === a.skillId)?.name}</strong> ·{" "}
            {a.evidence}
          </button>
        ))}
      <label>
        Building
        <select
          required
          value={skill}
          onChange={(e) =>
            change({ ...value, ...placement(options, e.target.value) })
          }
        >
          <option value="">Choose a skill</option>
          {skills.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      {selected?.roadmap && (
        <label>
          Topic
          <select
            required
            value={topic}
            onChange={(e) => change({ ...value, topic: e.target.value })}
          >
            <option value="">Choose a topic</option>
            {selected.roadmap.map((t) => (
              <option key={t.id} value={t.id}>
                {t.unit} · {t.title}
              </option>
            ))}
          </select>
        </label>
      )}
      {skill && (
        <>
          {fields.evidence && <p className="excerpt">“{fields.evidence}”</p>}
          {(["progress", "blocker", "intention"] as const).map((key) => (
            <label key={key}>
              {
                {
                  progress: "Practice or progress",
                  blocker: "Blocker",
                  intention: "Next step",
                }[key]
              }
              <input
                value={fields[key]}
                maxLength={1200}
                onChange={(e) =>
                  change({
                    ...value,
                    fields: { ...fields, [key]: e.target.value },
                  })
                }
              />
            </label>
          ))}
          <small>
            Saving adds one reflection to {selected?.name}. Topic completion
            stays manual.
          </small>
        </>
      )}
    </>
  );
}
