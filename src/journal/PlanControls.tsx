import { Syllabus } from "./Syllabus";
import { useRef, useState } from "react";
import { achievement, address, groupTopics, unpack, type Topic } from "./plan";
import type { Entry } from "../progress/construction";

export function Builder({
  initial = [],
  save,
  cancel,
}: {
  initial?: Topic[];
  save: (plan: Topic[], form: HTMLFormElement | null) => void;
  cancel?: () => void;
}) {
  const [units, setUnits] = useState(() =>
    initial.length ? unpack(initial) : [{ name: "", lines: "" }],
  );
  const [moves, move] = useState<Record<number, number>>(() =>
    Object.fromEntries(initial.map((t, i) => [i, t.room])),
  );
  const container = useRef<HTMLDivElement>(null);
  const [reading, setReading] = useState(false);
  const [backup, keep] = useState<{
    units: typeof units;
    moves: typeof moves;
    name: string;
    filled: string;
  }>();
  function skillName() {
    return container.current
      ?.closest("form")
      ?.elements.namedItem("name") as HTMLInputElement | null;
  }
  const [selected, select] = useState(0);
  const auto = groupTopics(units);
  const plan = auto.map((t, i) => ({ ...t, room: moves[i] ?? t.room }));
  const rooms = new Set(plan.map((t) => t.room));
  const floors = 1 + Math.floor(Math.max(0, ...rooms) / 4);
  const names = units.map((u) => u.name.trim().toLowerCase());
  const duplicates = new Set(names).size !== units.length;
  function change(next: typeof units) {
    setUnits(next);
    move({});
    select(0);
  }
  return (
    <div className="builder" ref={container}>
      <Syllabus
        busy={reading}
        onBusy={setReading}
        apply={(subject) => {
          const input = skillName();
          const name = input?.value ?? "";
          const filled = name.trim() ? name : subject.name.slice(0, 100);
          keep({ units, moves, name, filled });
          if (input) input.value = filled;
          change(subject.units);
        }}
      />
      {backup && !reading && (
        <button
          type="button"
          className="plain"
          onClick={() => {
            const input = skillName();
            if (input && input.value === backup.filled)
              input.value = backup.name;
            change(backup.units);
            move(backup.moves);
            keep(undefined);
          }}
        >
          Undo import
        </button>
      )}
      <fieldset disabled={reading}>
        <p>
          Give each unit a name and enter one topic per line. The first saved
          reflection locks the curriculum.
        </p>
        {units.map((unit, i) => (
          <div key={i} className="unit">
            <label>
              Unit {i + 1}
              <input
                required
                pattern=".*\S.*"
                placeholder="Fundamentals"
                value={unit.name}
                onChange={(e) =>
                  setUnits(
                    units.map((u, k) =>
                      k === i ? { ...u, name: e.target.value } : u,
                    ),
                  )
                }
              />
            </label>
            <label>
              Topics
              <textarea
                required
                rows={3}
                placeholder={"Variables\nTypes\nOperators"}
                value={unit.lines}
                onChange={(e) =>
                  change(
                    units.map((u, k) =>
                      k === i ? { ...u, lines: e.target.value } : u,
                    ),
                  )
                }
              />
            </label>
            {units.length > 1 && (
              <button
                type="button"
                className="plain"
                onClick={() => change(units.filter((_, k) => k !== i))}
              >
                Remove unit
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() => change([...units, { name: "", lines: "" }])}
        >
          + Add unit
        </button>
        {duplicates && <p role="alert">Use a different name for each unit.</p>}
        {plan.length > 0 && (
          <>
            <h3>Building blueprint</h3>
            <p>
              {plan.length} topics · {rooms.size} rooms · {floors} floors
            </p>
            <div className="blueprint">
              {Array.from({ length: floors }, (_, k) => floors - k - 1).map(
                (f) => (
                  <div key={f}>
                    <b>F{f + 1}</b>
                    {[0, 1, 2, 3].map((c) => {
                      const room = f * 4 + c;
                      const topics = plan.filter((t) => t.room === room);
                      return (
                        <button
                          type="button"
                          key={room}
                          aria-label={
                            address(room) + " · " + topics.length + " topics"
                          }
                          aria-pressed={plan[selected]?.room === room}
                          disabled={!topics.length}
                          onClick={() =>
                            select(plan.findIndex((t) => t.room === room))
                          }
                        >
                          {topics.length || "–"}
                        </button>
                      );
                    })}
                  </div>
                ),
              )}
            </div>
            <p>
              Each square shows the number of topics in a room. Choose a topic
              to move it. Changing the topic list resets room assignments.
            </p>
            <label>
              Topic to place
              <select
                value={selected}
                onChange={(e) => select(+e.target.value)}
              >
                {plan.map((t, i) => (
                  <option key={i} value={i}>
                    {i + 1}. {t.unit} · {t.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Room assignment
              <select
                value={plan[selected]?.room}
                onChange={(e) =>
                  move({ ...moves, [selected]: +e.target.value })
                }
              >
                {Array.from({ length: 24 }, (_, i) => (
                  <option key={i} value={i}>
                    {address(i)}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="plain" onClick={() => move({})}>
              Restore automatic grouping
            </button>
          </>
        )}
        <div className="actions">
          <button
            type="button"
            disabled={
              duplicates || units.some((u) => !u.name.trim() || !u.lines.trim())
            }
            onClick={(e) =>
              save(
                plan.map((t) => ({ ...t, id: crypto.randomUUID() })),
                e.currentTarget.form,
              )
            }
          >
            {initial.length ? "Save curriculum" : "Choose a plot"}
          </button>
          {cancel && (
            <button type="button" onClick={cancel}>
              Cancel
            </button>
          )}
        </div>
      </fieldset>
    </div>
  );
}

export function Progress({
  plan,
  entries,
  topic,
  choose,
  toggle,
}: {
  plan: Topic[];
  entries: Entry[];
  topic: Topic;
  choose: (id: string) => void;
  toggle: (entry: Entry) => void;
}) {
  const done = new Set(
    entries.filter((e) => e.milestone && e.topic_id).map((e) => e.topic_id!),
  );
  const { units, finished, complete } = achievement(plan, done);
  const notes = entries.filter((e) => e.topic_id === topic.id);
  const target = notes.find((e) => e.milestone) ?? notes[0];
  return (
    <div className="progress">
      <h3>{complete ? "Curriculum complete" : "Curriculum progress"}</h3>
      <progress
        max={plan.length}
        value={done.size}
        aria-label="Completed topics"
      />
      <p>
        {done.size} of {plan.length} topics · {finished.length} of{" "}
        {units.length} units
      </p>
      <label>
        Journal topic
        <select value={topic.id} onChange={(e) => choose(e.target.value)}>
          {units.map((u) => (
            <optgroup key={u} label={u}>
              {plan
                .filter((t) => t.unit === u)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {done.has(t.id) ? "✓ " : ""}
                    {t.title}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <small>
        {topic.unit} · {address(topic.room)} · {notes.length} reflections
      </small>
      {target ? (
        <button type="button" className="plain" onClick={() => toggle(target)}>
          {target.milestone ? "Reopen topic" : "Mark topic complete"}
        </button>
      ) : (
        <p>Save a reflection here before marking this topic complete.</p>
      )}
    </div>
  );
}
