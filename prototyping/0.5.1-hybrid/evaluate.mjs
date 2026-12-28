import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { request, decode } from "./classify.ts";
import { catalog, placements } from "./engine.ts";
import fixtures from "./fixtures.json" with { type: "json" };
if (process.argv[2] !== "--live")
  throw Error("Explicit --live required. Uses up to three paid requests.");
const key = parseEnv(
  readFileSync("../0.4-sarvam/.env.local", "utf8"),
).SARVAM_API_KEY;
if (!key || key.startsWith("replace_")) throw Error("Configure 0.4 key");
let calls = 0;
async function send(path, body) {
  if (++calls > 3) throw Error("Request budget reached");
  const headers = { "api-subscription-key": key };
  if (typeof body === "string") headers["Content-Type"] = "application/json";
  const start = Date.now();
  const res = await fetch("https://api.sarvam.ai/" + path, {
    method: "POST",
    headers,
    body,
    redirect: "error",
    signal: AbortSignal.timeout(90000),
  });
  if (!res.ok) throw Error("HTTP " + res.status);
  const d = await res.json();
  console.log(
    "call",
    calls,
    Date.now() - start,
    "ms",
    d.choices?.[0]?.finish_reason ?? "",
    d.usage?.prompt_tokens,
    d.usage?.completion_tokens,
    d.usage?.total_tokens,
  );
  return d;
}
const form = new FormData();
form.set(
  "file",
  new File(
    [readFileSync("../0.5-hybrid-interpretation/test.m4a")],
    "test.m4a",
    { type: "audio/mp4" },
  ),
);
form.set("model", "saaras:v4");
form.set("mode", "codemix");
form.set("language_code", "unknown");
const { transcript } = await send("speech-to-text", form);
if (!transcript) throw Error("No transcript");
const notes = [
  ...fixtures.map((x) => x.clauses.map((c) => c[0]).join(" ")),
  transcript,
];
for (let run = 1; run <= 2; run++) {
  const d = await send("v2/chat/completions", JSON.stringify(request(notes)));
  let outputs;
  try {
    outputs = decode(notes, d.choices[0].message.content);
  } catch {
    console.log("Invalid envelope");
    continue;
  }
  let exact = 0,
    valid = 0,
    correct = 0,
    total = 0;
  for (const [i, out] of outputs.entries()) {
    const f = fixtures[i];
    const inspect = (mode, reverse = false, tf = true) => {
      const skills = catalog(mode);
      return placements(
        notes[i],
        JSON.stringify(out),
        reverse ? skills.reverse() : skills,
        tf,
      );
    };
    const mode = f?.overlap ? "Overlap" : "Standard";
    const rows = inspect(mode);
    const show = (rs) =>
      rs
        .map(
          (r) =>
            r.error ||
            [
              r.item.original === r.item.status
                ? r.item.status
                : r.item.original + "→" + r.item.status,
              r.match.id,
              r.match.topic,
              r.match.reason,
            ]
              .filter(Boolean)
              .join("/"),
        )
        .join(" | ");
    console.log(i, show(rows));
    if (!i) {
      console.log(
        "overlap",
        show(inspect("Overlap")),
        "no OOP",
        show(inspect("No OOP")),
      );
      const broken = structuredClone(out);
      broken.activities.at(-1).evidence = "[invalid span]";
      console.log(
        "retained",
        placements(notes[i], JSON.stringify(broken), catalog(mode)).filter(
          (r) => !r.error,
        ).length,
      );
    }
    if (
      show(rows) !== show(inspect(mode, true)) ||
      show(rows) !== show(inspect(mode, false, false))
    )
      console.log("control differed", i);
    if (!f || !i) continue;
    const ids = (a) => JSON.stringify([...new Set(a.filter(Boolean))].sort());
    const ok = rows.every((r) => !r.error);
    valid += +ok;
    exact += +(
      ok &&
      ids(rows.map((r) => r.match.id)) ===
        ids(
          f.clauses
            .map((c) => c[2].split("/")[0])
            .filter((s) => !["choice", "unassigned"].includes(s)),
        )
    );
    for (const [j, c] of f.clauses.entries()) {
      total++;
      correct += +(rows[j]?.item?.status === c[1]);
    }
  }
  console.log({ exact, valid, correct, total });
}
