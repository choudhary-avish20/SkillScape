import type { Candidate } from "./baseline";
export const statuses = [
  "practised",
  "attempted",
  "planned",
  "skipped",
  "mentioned",
  "uncertain",
];
export const keys = ["evidence", "status"];
const oopTerms = [
  "oop",
  "oops",
  "object oriented programming",
  "object oriented",
  "object orientation",
  "constructor",
  "constructors",
  "ऑब्जेक्ट ओरिएंटेड",
];
function guard(span: string, state: string) {
  const s = span.toLowerCase();
  if (
    /\b(my (sister|brother|friend)|she|he|they)\b|मेरी बहन|मेरे दोस्त|i feel (bad|good) about/.test(
      s,
    )
  )
    return "mentioned";
  if (
    /\b(skipped|nahi|nahin|didn't|did not|never practised)\b|नहीं कर|नहीं किया/.test(
      s,
    )
  )
    return "skipped";
  if (/\b(tomorrow|will|karunga|dekhunga)\b|करेंगे|देखूंगा/.test(s)) return "planned";
  if (/\b(maybe|perhaps|shayad|might)\b|शायद/.test(s)) return "uncertain";
  return state;
}
export type Item = Record<string, string>;
export const aliasesV2: Record<string, string[]> = {
  Code: [
    "java",
    "javascript",
    "java syntax",
    "जावा",
    "coding",
    "programming",
    "debugging",
    "कोडिंग",
    "classes",
    "inheritance",
    "oop",
    "object oriented programming",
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
  return Object.keys(aliasesV2).map((name) => ({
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
          : !span.trim() && !v.evidence.trim()
            ? "Blank excerpt"
            : !span
              ? "Evidence does not occur in reviewed text"
              : "";
    if (error) return { i, error, item: null };
    const status = guard(span, v.status);
    const active = ["attempted", "practised"].includes(status);
    const difficulty = /difficult|stuck|struggl|मुश्किल|mushkil|कठिन/i.test(span);
    return {
      i,
      error: "",
      item: {
        status,
        evidence: span,
        action: span,
        original: v.status,
        progress: active ? span : "",
        blocker: active && difficulty ? span : "",
        intention: status === "planned" ? span : "",
      } as Item,
    };
  }) as { i: number; error: string; item: Item | null }[];
}
export function rank(item: Item, skills: Candidate[], tf = true) {
  const query = item.evidence;
  const docs = skills.map((s) => [
    s.name,
    ...(aliasesV2[s.name] ?? []),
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
            ...(t.id === "oop" && !/\bjava(script)?\b/i.test(query)
              ? oopTerms
              : []),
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

// Only carry an adjacent, supported technical context across an explicit continuation.
export function placements(
  text: string,
  raw: string,
  skills: Candidate[],
  tf = true,
) {
  const rows = validate(text, raw);
  return rows.map((row, i) => {
    const item = row.item;
    if (!item) return { ...row, match: null };
    let match = rank(item, skills, tf);
    const prev = rows[i - 1]?.item;
    const span = item.evidence;
    if (
      prev &&
      ["attempted", "practised"].includes(item.status) &&
      ["attempted", "practised"].includes(prev.status) &&
      /^(और|साथ|and|also|then) /i.test(span) &&
      /\b(constructors?|comments?|syntax)\b/i.test(span) &&
      !/(java|python|javascript|ruby|rust|guitar|painting|singing)/i.test(span)
    ) {
      const prior = rank(prev, skills, tf);
      if (
        prior.reason === "Suggested" &&
        ["Python", "Code"].includes(prior.id) &&
        (!match.id || match.id === prior.id)
      ) {
        match = {
          ...match,
          id: prior.id,
          topic: prior.topic,
          reason: "Linked to preceding activity",
        };
      }
    }
    return { ...row, match };
  });
}
