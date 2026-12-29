"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { BookOpen, Feather, Landmark, Play } from "lucide-react";
import { CityBoundary } from "../CityBoundary";
import { Modal, Sheet } from "../overlays";
import { Replay, useReplay } from "../../journal/Replay";
import { construction, type Entry } from "../../progress/construction";
import { buildings, sampleHistory } from "./history";

const City = dynamic(() => import("../../world/City"), { ssr: false });

export default function Sample() {
  const [entries, setEntries] = useState(() => sampleHistory(Date.now()));
  const [selected, select] = useState("");
  const [view, show] = useState<"list" | "entry" | "write">();
  const [source, read] = useState<Entry>();
  const [flat, setFlat] = useState(false);
  const [fresh, setFresh] = useState<string[]>();
  const skill = buildings.find((s) => s.id === selected);
  const player = useReplay(entries, [], buildings, "");
  function open(entry: Entry) {
    read(entry);
    show("entry");
  }
  function inspect(id: string) {
    select(id);
    show(undefined);
  }
  const date = (entry: Entry) =>
    new Date(entry.created_at).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  return (
    <main className="city-app">
      <div
        className={
          "city-shell demo" +
          (skill ? " has-panel" : "") +
          (flat ? " journal-only" : "") +
          (player.tour ? " replaying" : "")
        }
        onKeyDown={(e) => {
          if (e.key === "Escape" && !view && !player.tour) select("");
        }}
      >
        {flat ? (
          !skill && (
            <div className="journal-fallback card">
              <h2>Sample journal</h2>
              <p>Open Skills to explore the practice history.</p>
            </div>
          )
        ) : (
          <CityBoundary unavailable={() => setFlat(true)}>
            <City
              seed="sample-grove"
              version={1}
              skills={buildings}
              entries={entries}
              active={player.skill?.id ?? selected}
              focus={player.skill?.plot ?? skill?.plot}
              fresh={fresh}
              replay={!!player.tour}
              unavailable={() => setFlat(true)}
              pick={inspect}
              reset={() => select("")}
            />
          </CityBoundary>
        )}
        <a href="/" className="identity card" aria-label="Exit sample city">
          <span>
            <Landmark />
          </span>
          <div>
            <small>Sample city</small>
            <b>Exit sample</b>
          </div>
        </a>
        {!skill && (
          <>
            <button className="card skill-toggle" onClick={() => show("list")}>
              <BookOpen /> Skills <span>{buildings.length}</span>
            </button>
            <div className="dock">
              <button className="primary" onClick={() => show("write")}>
                <Feather />
                Try an entry
              </button>
              <button
                className="card icon"
                aria-label="Replay sample week with captions"
                title="Replay sample week with captions"
                onClick={() => void player.start()}
              >
                <Play />
              </button>
            </div>
          </>
        )}
        {skill && (
          <Sheet title={skill.name} close={() => select("")} busy={false}>
            <small>
              Sample history · {construction(skill.id, entries).floors} floors
            </small>
            <button className="write" onClick={() => show("write")}>
              <Feather />
              Try an entry
            </button>
            {entries
              .filter((e) => e.skill_id === selected)
              .map((e) => (
                <button
                  key={e.id}
                  className="plain note-row"
                  onClick={() => open(e)}
                >
                  <small>{date(e)}</small>
                  <span>{e.body}</span>
                </button>
              ))}
          </Sheet>
        )}
        {view && (
          <Modal
            title={
              view === "list"
                ? "Sample skills"
                : view === "write"
                  ? "Try a sample entry"
                  : "Sample reflection"
            }
            close={() => show(undefined)}
            busy={false}
          >
            {view === "list" ? (
              <>
                <p>
                  Explore a fictional learner’s city. Your changes disappear on
                  refresh.
                </p>
                {buildings.map((s) => (
                  <button
                    key={s.id}
                    className="plain note-row"
                    onClick={() => inspect(s.id)}
                  >
                    {s.name} · {construction(s.id, entries).count} reflections
                  </button>
                ))}
                <button
                  className="write"
                  onClick={() => {
                    show(undefined);
                    void player.start();
                  }}
                >
                  Replay my week · Text only
                </button>
              </>
            ) : view === "entry" && source ? (
              <>
                <small>
                  {buildings.find((s) => s.id === source.skill_id)?.name} ·{" "}
                  {date(source)}
                </small>
                <p className="excerpt">{source.body}</p>
                <button onClick={() => inspect(source.skill_id)}>
                  View building history
                </button>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  const body = String(data.get("body")).trim();
                  if (!body) return;
                  const entry = {
                    id: crypto.randomUUID(),
                    skill_id: String(data.get("skill")),
                    body,
                    created_at: new Date().toISOString(),
                    room: null,
                    deleted_at: null,
                    milestone: false,
                  };
                  setEntries([entry, ...entries]);
                  setFresh(
                    window.matchMedia("(prefers-reduced-motion: reduce)")
                      .matches
                      ? undefined
                      : [entry.id],
                  );
                  inspect(entry.skill_id);
                }}
              >
                <p>
                  This practice stays in the sample city until you refresh or
                  leave.
                </p>
                <label>
                  Skill
                  <select
                    name="skill"
                    defaultValue={selected || buildings[0].id}
                  >
                    {buildings.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  What did you practise?
                  <textarea
                    name="body"
                    required
                    maxLength={2000}
                    onChange={(e) =>
                      e.target.setCustomValidity(
                        e.target.value.trim() ? "" : "Write a few words first.",
                      )
                    }
                  />
                </label>
                <button>Add to sample city</button>
              </form>
            )}
          </Modal>
        )}
        {player.tour && <Replay player={player} open={open} />}
      </div>
    </main>
  );
}
