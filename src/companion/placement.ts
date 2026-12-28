import type { Candidate, Note, Allocation } from "./interpret.ts";
import { states as statuses } from "./classify.ts";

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
    /\b(skipped|nahi|nahin|didn't|did not|never practised)\b|नहीं कर|नहीं किया|नहीं बजाया/.test(
      s,
    )
  )
    return "skipped";
  if (/\b(tomorrow|will|karunga|dekhunga)\b|करेंगे|देखूंगा|देखूंगी|करूंगा|करूंगी/.test(s))
    return "planned";
  if (/\b(maybe|perhaps|shayad|might)\b|शायद/.test(s)) return "uncertain";
  return state;
}
type Item = {
  status: string;
  original: string;
  evidence: string;
  progress: string;
  blocker: string;
  intention: string;
};
const aliasesV2: Record<string, string[]> = {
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
export function validate(text: string, data: { activities: unknown[] }) {
  return data.activities.map((value, i) => {
    if (
      !value ||
      typeof value !== "object" ||
      !("evidence" in value) ||
      typeof value.evidence !== "string" ||
      value.evidence.length > 1200
    )
      return { i, error: "Invalid excerpt", item: null, span: "" };
    const span = literal(text, value.evidence);
    if (
      !("status" in value) ||
      typeof value.status !== "string" ||
      value.status.length > 1200
    )
      return { i, error: "Invalid status", item: null, span };

    const error =
      Object.keys(value).length !== 2
        ? "Unexpected field"
        : !statuses.includes(value.status)
          ? "Unknown status"
          : !value.evidence.trim()
            ? "Blank excerpt"
            : !span
              ? "Evidence does not occur in reviewed text"
              : "";
    if (error) return { i, error, item: null, span };
    const status = guard(span, value.status);
    const active = ["attempted", "practised"].includes(status);
    const difficulty =
      /difficult|stuck|struggl|confusing|tough|मुश्किल|mushkil|कठिन/i.test(span);
    return {
      i,
      error: "",
      item: {
        status,
        evidence: span,
        original: value.status,
        progress: active ? span : "",
        blocker: active && difficulty ? span : "",
        intention: status === "planned" ? span : "",
      } satisfies Item,
    };
  });
}
// Concepts are inferred once from catalogue labels. All decisions use the owner's IDs.
const labels: Record<string, string[]> = {
  Code: ["code", "coding", "programming", "software development", "कोडिंग"],
  Python: ["python", "पाइथन", "पायथन"],
  Painting: ["painting", "watercolour", "watercolor", "चित्रकला", "पेंटिंग"],
  Singing: ["singing", "गायन", "vocal training"],
};
function contains(query: string, label: string) {
  const p = phrase(label);
  return p.trim().length > 0 && query.includes(p);
}
function index(skills: Candidate[]) {
  const frequency = new Map<string, number>();
  const docs = skills.map((skill) => {
    const name = phrase(skill.name);
    const concept =
      Object.keys(labels).find((k) =>
        labels[k].some((x) => phrase(x) === name),
      ) ??
      Object.keys(labels).find((k) =>
        labels[k].some(
          (x) => contains(name, x) && !(k === "Code" && x === "programming"),
        ),
      );
    const topics = (skill.roadmap ?? []).map((topic) => {
      const base = [topic.title, topic.unit];
      const title = phrase(base.join(" "));
      const oop = [...oopTerms, "inheritance", "classes and objects"].some(
        (t) => contains(title, t),
      );
      return {
        topic,
        oop,
        terms: [
          ...base,
          ...words(topic.title).filter(
            (t) => !["and", "or", "the", "of", "to", "in", "और"].includes(t),
          ),
        ],
      };
    });
    const terms = [
      skill.name,
      ...(concept ? aliasesV2[concept] : []),
      ...topics.flatMap(({ topic: t }) => [t.unit, t.title]),
    ];
    const tokens = words(terms.join(" "));
    for (const t of new Set(tokens))
      frequency.set(t, (frequency.get(t) ?? 0) + 1);
    return { skill, concept, topics, terms, tokens };
  });
  function vector(tokens: string[]) {
    const entries = new Map<string, number>();
    for (const t of tokens)
      if (frequency.has(t)) entries.set(t, (entries.get(t) ?? 0) + 1);
    let norm = 0;
    for (const [t, count] of entries) {
      const w =
        count * (1 + Math.log((1 + skills.length) / (1 + frequency.get(t)!)));
      entries.set(t, w);
      norm += w * w;
    }
    return { entries, norm: Math.sqrt(norm) };
  }
  const candidates = docs.map((d) => ({ ...d, vector: vector(d.tokens) }));
  return (item: Item, scope: Note) => {
    const query = phrase(item.evidence),
      q = vector(words(query));
    const match = (t: string) => contains(query, t);
    const java = ["java", "javascript", "जावा"].some(match);
    const ranked = candidates
      .map(({ skill, concept, topics, terms, vector: d }) => {
        let dot = 0;
        for (const [t, v] of q.entries) dot += v * (d.entries.get(t) ?? 0);
        const cosine = dot / (q.norm * d.norm || 1);
        const hits = topics.filter(
          (t) =>
            t.terms.some(match) || (t.oop && !java && oopTerms.some(match)),
        );
        const explicit = match(skill.name);
        const score =
          (explicit ? 1 : 0) +
          (hits.length ? 0.85 : terms.some(match) ? 0.55 : 0) +
          0.25 * cosine;
        return { skill, concept, explicit, score, hits };
      })
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.skill.name.localeCompare(b.skill.name) ||
          a.skill.id.localeCompare(b.skill.id),
      );
    const best = ranked[0],
      topic = best?.hits.length === 1 ? best.hits[0].topic : null;
    const reason = !["practised", "attempted"].includes(item.status)
      ? "Excluded"
      : !best || best.score < 0.45
        ? "Unassigned"
        : best.score - (ranked[1]?.score ?? 0) < 0.16
          ? "Choose building"
          : best.skill.roadmap &&
              (!topic || (scope.topicId && topic.id !== scope.topicId))
            ? "Choose topic"
            : "Suggested";
    return { reason, best, topic, ranked };
  };
}

export type Clause = {
  index: number;
  evidence: string;
  original: string;
  status: string;
  reason: string;
  skillId: string;
  topicId: string | null;
  progress: string;
  blocker: string;
  intention: string;
  alternatives: { skillId: string; topicIds: string[]; score: number }[];
};
export function place(note: Note, skills: Candidate[], activities: unknown[]) {
  const rank = index(
    skills.filter((s) => !note.skillId || s.id === note.skillId),
  );
  const rows = validate(note.text, { activities });
  const decisions = rows.map((r) => (r.item ? rank(r.item, note) : null));
  const allocations: Allocation[] = [];
  const review = rows.map(({ i, item, error, span }, iRow): Clause => {
    const current = decisions[iRow];
    if (!item || !current)
      return {
        index: i,
        evidence: span ?? "",
        status: "invalid",
        original: "",
        reason: error,
        skillId: "",
        topicId: null,
        progress: "",
        blocker: "",
        intention: "",
        alternatives: [],
      };
    const prev = decisions[iRow - 1];
    let { reason, best, topic } = current;
    if (
      prev?.reason === "Suggested" &&
      ["Code", "Python"].includes(prev.best.concept ?? "") &&
      (reason === "Unassigned" ||
        (reason === "Suggested" &&
          best.skill.id === prev.best.skill.id &&
          topic?.id === prev.topic?.id)) &&
      /^(और|साथ|and|also|then) /i.test(item.evidence) &&
      /\b(constructors?|comments?|syntax)\b/i.test(item.evidence) &&
      !/(java|python|ruby|rust|guitar|painting|singing|जावा)/i.test(
        item.evidence,
      ) &&
      !current.ranked.some(
        (r) => r.explicit && r.skill.id !== prev.best.skill.id,
      )
    ) {
      best = prev.best;
      topic = prev.topic;
      reason = "Linked to preceding activity";
    }
    const resolved =
      reason === "Suggested" || reason === "Linked to preceding activity";
    const { evidence, status, original, progress, blocker, intention } = item;
    const skillId = resolved || reason === "Choose topic" ? best.skill.id : "";
    const topicId = resolved ? (topic?.id ?? null) : null;
    if (resolved)
      allocations.push({
        skillId,
        topicId,
        room: topic?.room ?? null,
        evidence,
        progress,
        blocker,
        intention,
      });
    return {
      index: i,
      evidence,
      status,
      original,
      progress,
      blocker,
      intention,
      reason,
      skillId,
      topicId,
      alternatives:
        reason === "Excluded"
          ? []
          : current.ranked
              .filter((r) => r.score >= 0.45)
              .slice(0, 4)
              .map((r) => ({
                skillId: r.skill.id,
                score: r.score,
                topicIds: r.hits.map((h) => h.topic.id),
              })),
    };
  });
  return { review, allocations };
}
