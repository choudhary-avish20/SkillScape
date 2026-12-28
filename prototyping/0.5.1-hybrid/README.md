# SkillScape 0.5.1 · Hybrid journal interpretation

**Approved by the owner on 28 December 2026 as the implementation reference for Phase 2.** The application has not been changed. Reimplement this behavior on the application branch. Keep `prototyping` independent and never merge it into an application branch.

The learner supplies the words. Sarvam classifies what happened in each excerpt. SkillScape validates the excerpts, proposes placements against the learner’s own catalogue and asks the learner to confirm. **Keep one confirmed building per reflection until the separate multi-building save decision.** A suggestion, retry or failed request earns no progress. Topic completion always requires explicit learner action.

## What changed since 0.5

The old hybrid asked the model to write activities, quotes, progress, blockers and intentions. It sometimes returned broken JSON or added unsupported claims such as “100%”. In 0.5.1 the model returns only a status per preselected clause. Local code recovers the wording from the reviewed input. This removes free-form model claims from the placement path. A wrong status or split can still misrepresent what happened.

| Source | Responsibility |
| --- | --- |
| [classify.ts](classify.ts) | Clause boundaries, prompt, strict output schema and decoding |
| [engine.ts](engine.ts) | Local validation, status overrides, aliases, ranking, topic selection and context linking |
| [Lab API](app/api/run/route.ts) | Server-side speech, baseline and hybrid requests |
| [Review page](app/page.tsx) | Original and reviewed text, scope, edits, rejection and simulated grouping |
| [baseline.ts](baseline.ts) | Frozen Phase 2.3 comparison only |
| [Fixtures](fixtures.json), [tests](lab.test.mjs), [evaluation harness](evaluate.mjs) | Regression inputs, offline controls and opt-in paid comparisons |
| [Live report](LIVE-REPORT.md) | Per-case outcomes, timing, token usage and limitations |

## Worked example

A learner submits “My sister is learning Python I tried debugging”. The splitter keeps the two subjects separate. For the first note in a request, the model receives a list containing this object.

```json
[{"n0c0":"My sister is learning Python","n0c1":"I tried debugging"}]
```

The expected reply is a flat object.

```json
{"n0c0":"mentioned","n0c1":"attempted"}
```

The decoder joins each status to its original clause by key. The following is the internal input to the validator.

```json
{"activities":[
  {"evidence":"My sister is learning Python","status":"mentioned"},
  {"evidence":"I tried debugging","status":"attempted"}
]}
```

The first clause remains visible and earns nothing. The second suggests Code through the debugging alias. Its progress is exactly “I tried debugging”. It makes no claim that debugging succeeded. If the learner has no matching building, keep the attempt visible for manual assignment.

## Processing contract

1. **Capture and review.** Accept typed input or a reviewed Saaras v4 transcript in `codemix` mode with automatic language detection. Preserve the original transcript separately from corrections. Discard the recording after transcription. Use only the reviewed version as evidence. Invalidate stale suggestions when text or scope changes.
2. **Split locally.** `split` uses punctuation, Hindi sentence boundaries, conjunctions and common speech transitions. It trims empty fragments and tries to keep related concept lists together. Each clause gets a request-local key such as `n0c1`. No skill names, internal IDs or catalogue data are added to the classification prompt. A skill name spoken by the learner remains in their text.
3. **Classify once.** The interactive hybrid sends one note per call to `sarvam-105b` through `/v2/chat/completions`. Use the exact prompt in `request`. The schema requires every clause key, rejects additional properties and limits values to the six statuses below. Reasoning effort is null. The output budget is `min(2000, 120 + 18 × clause count)`. The lab allows 1–96 clauses per request and up to 12,000 characters per submitted note. The harness batches notes for evaluation only.
4. **Decode by key.** `decode` reconstructs clauses from the same input, ignoring reply order. A missing key yields an invalid status for that clause. The schema disallows extra keys, while the decoder reads only expected keys. Invalid JSON or a non-object reply fails the envelope. Keep the draft and offer manual review.
5. **Validate independently.** Require exactly two string fields per activity, each at most 1,200 characters. Reject unknown status, blank evidence or unsupported text. Allow whitespace and NFC equivalence only when the match maps back to a literal source span. Preserve the original substring. A malformed sibling must leave other valid rows available.
6. **Apply local safeguards and rank.** Keep both original and effective status for review. Match each eligible clause independently against the selected catalogue. Resolve the current topic and room locally.
7. **Review before persistence.** Display the excerpt, suggestion, uncertainty and any overrides. Allow correction, rejection and reassignment. A curriculum placement needs a resolved topic. Group repeated work for one building, retaining every supporting excerpt. The lab simulates confirmation in memory.

| Effective status | Meaning | Eligible for a suggestion |
| --- | --- | --- |
| practised | Actual study, reading or practice | Yes |
| attempted | Tried or struggled while working | Yes |
| planned | Future intention | No |
| skipped | Negated or skipped activity | No |
| mentioned | Another person’s work, reference or feeling alone | No |
| uncertain | Speculative or unclear activity | No |

The guard checks common other-person and feeling phrases, negation, future language and uncertainty in that order. These are limited English, Hindi and Roman Hindi heuristics. The full eligible span supplies progress. Difficulty cues copy that span into blocker. Plans supply intention only. Keep absent fields empty. A plan following a skipped activity does not create a placement.

## Placement rules

Use the reviewed excerpt as the query. Normalize matching text with NFKC and lowercase Unicode tokens. Match whole phrases and retain negation. Index each candidate’s name, curated aliases, curriculum units and topic titles. The prototype uses four mock buildings and literal topic IDs. Its thresholds are versioned reference settings, not probabilities.

| Signal | Score contribution |
| --- | ---: |
| Explicit skill name | +1.00 |
| One or more matching topics | +0.85 |
| Matching indexed phrase when no topic matches | +0.55 |
| Optional TF-IDF cosine similarity | +0.25 × cosine |

The name bonus is additive. Term frequency uses raw counts. IDF is `1 + ln((1 + candidate count) / (1 + documents containing the term))`. Sort vocabulary for reproducibility and break score ties by name. A missing runner-up scores zero. Apply decisions in order.

| Condition | Review behavior |
| --- | --- |
| Ineligible status | Excluded, no construction |
| Best score below 0.45 | Unassigned, preserve the attempt |
| Lead below 0.16 | Ask which building |
| Winning curriculum has zero or multiple topic matches | Ask which topic, never assume room 1 |
| Otherwise | Suggest the freeform building or unique topic and its mapped room |

Topic matching considers unit, title, meaningful title tokens and curated OOP variants. Java and JavaScript suppress the extra Python OOP aliases. The engine also recognizes Java syntax, constructors and mixed-script variants. An explicit continuation about constructors, comments or syntax can inherit the immediately preceding suggested Python or Code placement when both clauses are eligible, the current clause has no conflicting assignment and no recognized new subject appears. The engine re-ranks the preceding clause directly, so a link cannot propagate indefinitely. Show the link reason. Do not carry context across notes.

**Control example.** “Studied classes and inheritance” suggests Python OOP in room 2 with the standard mock curriculum. Overlapping OOP curricula require a building choice. Removing Python OOP allows the broader Code match. Guitar remains unassigned when the only music building is Singing.

## Porting into the application

These are implementation steps for the application team. The paths below refer to the Phase 2.3 application branch.

1. Keep `src/app/api/journal/interpret/route.ts` and the authenticated `interpretRequest` boundary in `src/companion/handler.ts`. Retain request validation, owner-scoped catalogue loading, selected skill/topic checks, request IDs, usage reservation, metering and error recovery. Use the application’s server-side secret configuration. Never import the lab’s sibling key reader or expose the key to the client.
2. Replace the direct assignment call inside the existing metered operation with a classification adapter and the pure local engine. Preserve the existing provider usage accounting. Distinguish timeout, throttling, truncated output, invalid envelope, invalid item and valid empty results. Never silently charge for retries. Log counts, rule names, versions, finish reason, latency and usage without reflection text, audio or keys.
3. Replace the mock catalogue with the learner’s real skills and roadmap. Separate alias matching from display names and resolve aliases to stable IDs. Replace literal checks for Python, Code and `oop` with catalogue-backed concepts. Handle an empty catalogue before calling `rank`, which assumes a candidate exists. For a selected topic, constrain resolution to that topic and request review on a mismatch. Never let a narrower scope force an unsupported match.
4. Keep `requestId`, `allocations` and `requiresConfirmation: true` compatible with the current client. Map resolved proposals to `skillId`, `topicId`, `room`, `evidence`, `progress`, `blocker` and `intention`. Add a separate review collection for invalid, excluded, ambiguous and unassigned clauses. Include clause index, literal evidence where valid, original/effective status, decision reason and ranked alternatives. Do not turn unresolved rows into saveable allocations.
5. Preserve all evidence when grouping by stable skill ID. The demo groups by display name, which can collide. If several topics or buildings are plausible, require learner selection before the existing one-building save. Revalidate ownership and topic-to-room mapping at confirmation. Persist idempotently before animating. A failed save, replay or repeated confirmation must never award growth twice.
6. Keep manual entry available on outages. Let learners repair a bad split or mistaken exclusion. The lab exposes raw JSON for debugging. The app needs ordinary controls for editing excerpts and choosing placements.

## Evidence and remaining checks

The [evaluation](LIVE-REPORT.md) recorded 23/24 exact building sets across two passes versus 13/24 for 0.5. Both audio interpretations resolved Python OOP, Singing and Code and excluded skipped Painting. One pass misread a Hinglish correction as a plan. Both classified one difficult painting attempt as practice. Exact building sets alone hide these status errors.

The splitter was developed with the known fixtures. Both paid classification requests were batches. Before rollout, test unseen individual notes, new speakers, code-switching without punctuation, corrections, conflicting topics and similarly named buildings. Check unsupported claims, misses, review burden, latency and cost separately. Exercise empty and oversized input, stale replies, malformed siblings, outages, duplicate confirmations and cross-account isolation. No physical device, database or production rollout is certified by this prototype.

## Reproduce safely

Use Node 24+ from this directory. Run `npm ci`, `npm test`, `npm run build` and `npm run dev`. Open [the local lab](http://127.0.0.1:3046). Replays use synthetic labels. The left panel is the frozen Phase 2.3 comparison. The right panel runs 0.5.1. The previous [0.5 lab](../0.5-hybrid-interpretation/README.md) remains separate.

Live buttons use the server-only key in `../0.4-sarvam/.env.local`. The optional `node evaluate.mjs --live` sends `../0.5-hybrid-interpretation/test.m4a` to Saaras, then runs two paid classifications containing the transcript, development example and 12 fixtures. It prints decisions and usage. Keep the recording and key local. Obtain a fresh credit budget before rerunning.
