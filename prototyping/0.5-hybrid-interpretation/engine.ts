import type { Candidate } from "./baseline";
export const statuses = [
  "practised",
  "attempted",
  "planned",
  "skipped",
  "mentioned",
  "uncertain",
];
export const keys = [
  "action",
  "evidence",
  "status",
  "progress",
  "blocker",
  "intention",
];
export type Item = Record<string, string>;
export const aliasesV1: Record<string, string[]> = {
  Code: [
    "coding",
    "programming",
    "debugging",
    "कोडिंग",
    "classes",
    "inheritance",
  ],
  Python: ["पाइथन", "पायथन"],
  Painting: [
    "paint",
    "chitrakala",
    "चित्रकला",
    "पेंटिंग",
    "brush strokes",
    "blending",
  ],
  Singing: ["gaana", "गायन", "गाना", "sing", "vocal scales", "riyaaz", "रियाज़"],
};
export function catalog(mode: string): Candidate[] {
  const oop = {
    id: "oop",
    unit: "Object orientation",
    title: "Classes and inheritance",
    room: 2,
  };
  return Object.keys(aliasesV1).map((name) => ({
    id: name,
    name,
    roadmap:
      name === "Python"
        ? [
            { id: "loops", unit: "Control flow", title: "Loops", room: 1 },
            ...(mode === "No OOP" ? [] : [oop]),
          ]
        : name === "Code" && mode === "Overlap"
          ? [oop]
          : null,
  }));
}
const words = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .match(/[\p{L}\p{M}\p{N}+#]+/gu) ?? [];
const phrase = (s: string) => " " + words(s).join(" ") + " ";
function literal(text: string, e: string) {
  const clean = (s: string) => s.normalize("NFC").replace(/\s+/gu, " ");
  const target = clean(e.trim());
  if (!target) return "";
  const exact = text.indexOf(e.trim());
  if (exact >= 0) return text.slice(exact, exact + e.trim().length);
  const spans = Array.from(new Intl.Segmenter().segment(text));
  let norm = "",
    offset: number[] = [];
  for (const { segment, index } of spans) {
    const part = clean(segment);
    if (part === " " && norm.endsWith(" ")) continue;
    norm += part;
    for (let i = 0; i < part.length; i++) offset.push(index);
  }
  const start = norm.indexOf(target);
  if (start < 0) return "";
  const span = text.slice(
    offset[start],
    offset[start + target.length] ?? text.length,
  );
  return clean(span) === target ? span : "";
}
export function validate(text: string, raw: string) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw Error(
      "Unreadable JSON. Review the draft or edit the response manually.",
    );
  }
  if (!Array.isArray(data?.activities) || Object.keys(data).length !== 1)
    throw Error("Expected an envelope containing only activities[].");
  return data.activities.map((v: Item, i: number) => {
    const invalid = keys.find(
      (k) => typeof v?.[k] !== "string" || v[k].length > 1200,
    );
    const span = invalid ? "" : literal(text, v.evidence);
    const error = invalid
      ? "Invalid field: " + invalid
      : Object.keys(v).length !== keys.length
        ? "Unexpected field"
        : !statuses.includes(v.status)
          ? "Unknown status"
          : !v.action.trim()
            ? "Blank action"
            : !span
              ? "Evidence does not occur in reviewed text"
              : "";
    return {
      i,
      error,
      item: error ? null : ({ ...v, evidence: span } as Item),
    };
  }) as { i: number; error: string; item: Item | null }[];
}
export function rank(item: Item, skills: Candidate[], tf = true) {
  const query = item.evidence + " " + item.action;
  const docs = skills.map((s) => [
    s.name,
    ...(aliasesV1[s.name] ?? []),
    ...(s.roadmap?.flatMap((t) => [t.unit, t.title]) ?? []),
  ]);
  const tokens: string[][] = docs.map((d) => words(d.join(" ")));
  const vocab = [...new Set(tokens.flat())].sort();
  function vector(a: string[]) {
    return vocab.map(
      (t) =>
        a.filter((x) => x === t).length *
        (1 +
          Math.log(
            (1 + skills.length) /
              (1 + tokens.filter((d) => d.includes(t)).length),
          )),
    );
  }
  const q = vector(words(query));
  const match = (t: string) => phrase(query).includes(phrase(t));
  const rows = skills
    .map((s, i) => {
      const d = vector(tokens[i]);
      const cosine =
        d.reduce((sum, n, j) => sum + n * q[j], 0) /
        (Math.hypot(...q) * Math.hypot(...d) || 1);
      const terms = docs[i].filter(match);
      const topics =
        s.roadmap?.filter((t) =>
          [
            t.title,
            t.unit,
            ...words(t.title).filter((x) => !["and", "or"].includes(x)),
          ].some(match),
        ) ?? [];
      const explicit = match(s.name);
      const score =
        (explicit ? 1 : 0) +
        (topics.length ? 0.85 : terms.length ? 0.55 : 0) +
        (tf ? 0.25 * cosine : 0);
      return { skill: s, terms, cosine, topics, score };
    })
    .sort(
      (a, b) => b.score - a.score || a.skill.name.localeCompare(b.skill.name),
    );
  const best = rows[0],
    gap = best.score - (rows[1]?.score ?? 0);
  const eligible = ["practised", "attempted"].includes(item.status);
  const reason = !eligible
    ? "Excluded"
    : best.score < 0.45
      ? "Unassigned"
      : gap < 0.16
        ? "Choose building"
        : best.skill.roadmap && best.topics.length !== 1
          ? "Choose topic"
          : "Suggested";
  return {
    rows,
    gap,
    reason,
    id: ["Suggested", "Choose topic"].includes(reason) ? best.skill.id : "",
    topic: reason === "Suggested" ? (best.topics[0]?.id ?? "") : "",
  };
}
