import type { Candidate } from "../companion/interpret";
import { client } from "../lib/supabase/client";
import {
  choose,
  initialReview,
  suggested,
  type ReviewState,
} from "./proposals";
export type { ReviewState } from "./proposals";
export async function interpret(
  text: string,
  skill: string,
  topic: string,
): Promise<ReviewState> {
  const fallback = (message: string) => ({
    message,
    rows: [],
    ...choose([], skill),
    topic,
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
    const data = await response.json();
    if (!response.ok) {
      const errors: Record<string, string> = {
        truncated: "The classification was cut short.",
        invalid_envelope: "The classification could not be read.",
        clause_limit: "Use between 1 and 96 excerpts.",
        timeout: "Classification timed out.",
        narrow_selection: "Choose a smaller skill scope.",
      };
      return fallback(
        (errors[data.error] ?? "Interpretation unavailable.") +
          " You can assign practice manually.",
      );
    }
    if (data.requestId !== requestId || !Array.isArray(data.review))
      throw Error();
    return initialReview(data.review);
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
  const { rows, fields, skill, topic } = value;
  const ids = suggested(rows);
  const selected = skills.find((s) => s.id === skill);
  function name(id: string) {
    const s = skills.find((s) => s.id === id);
    if (!s) return "";
    return skills.filter((other) => other.name === s.name).length > 1
      ? s.name + " · " + (skills.indexOf(s) + 1)
      : s.name;
  }
  function assign(id: string) {
    if (id !== skill) change({ ...value, ...choose(rows, id) });
  }
  return (
    <>
      <p role="status">{value.message}</p>
      {ids.length > 1 &&
        ids.map((id) => (
          <button
            type="button"
            key={id}
            className="plain match-choice"
            aria-pressed={skill === id}
            onClick={() => assign(id)}
          >
            {name(id)}
          </button>
        ))}
      {rows.length > 0 && (
        <small>
          Only checked excerpts count toward this save. To change where a
          sentence splits, edit the reflection and add punctuation.
        </small>
      )}
      <div className="clause-list">
        {rows.map((r) => {
          const included = value.included.includes(r.index);
          const alternatives = r.alternatives
            .map((a) => name(a.skillId))
            .filter(Boolean);
          const candidate = skills.find((s) => s.id === r.skillId);
          const proposed = candidate?.roadmap?.find((t) => t.id === r.topicId);
          return (
            <section className="clause" key={r.index}>
              <small>
                {r.original && r.original !== r.status
                  ? r.original + " → "
                  : ""}
                {r.status} · {r.reason}
              </small>
              <p>
                {r.evidence || "Check this excerpt in the full reflection."}
              </p>
              {candidate ? (
                <strong>
                  {name(candidate.id)}
                  {proposed && " · " + proposed.title}
                </strong>
              ) : (
                alternatives.length > 0 && (
                  <small>{alternatives.join(" or ")}</small>
                )
              )}
              {skill && r.status === "planned" && r.intention && (
                <button
                  type="button"
                  className="plain"
                  onClick={() =>
                    change({
                      ...value,
                      fields: { ...fields, intention: r.intention },
                    })
                  }
                >
                  Use as next step
                </button>
              )}
              {skill && r.evidence && (
                <label>
                  <input
                    type="checkbox"
                    checked={included}
                    onChange={() => {
                      const next = choose(
                        rows,
                        skill,
                        included
                          ? value.included.filter((i) => i !== r.index)
                          : [...value.included, r.index],
                      );
                      change({
                        ...value,
                        ...next,
                        topic:
                          next.included.length > value.included.length &&
                          r.topicId &&
                          value.topic &&
                          r.topicId !== value.topic
                            ? ""
                            : value.topic || next.topic,
                        fields: { ...next.fields, intention: fields.intention },
                      });
                    }}
                  />
                  {included ? "Include in " : "Count as practice in "}
                  {name(skill)}
                </label>
              )}
            </section>
          );
        })}
      </div>
      <label>
        Building
        <select required value={skill} onChange={(e) => assign(e.target.value)}>
          <option value="">Choose a skill</option>
          {skills.map((s) => (
            <option key={s.id} value={s.id}>
              {name(s.id)}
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
      {skill && rows.some((r) => r.evidence) && !value.included.length && (
        <p role="status">
          Select an excerpt above to confirm practice for this building.
        </p>
      )}
      {skill && (
        <>
          {(["progress", "blocker", "intention"] as const).map((key) => (
            <label key={key}>
              {
                {
                  progress: "Practice or progress",
                  blocker: "Blocker",
                  intention: "Next step",
                }[key]
              }
              <textarea
                rows={2}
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
