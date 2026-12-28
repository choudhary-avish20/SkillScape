# SkillScape 0.6 · Semantic journal

**Approved by the owner on 28 December 2026. Prototyping is closed.** Use this document as the application implementation reference. Read the [decision and worked example](PROPOSAL.md) and [all 30 live results](LIVE-REPORT.md). The prototype is an isolated simulation. Never merge `prototyping` into any branch or merge another branch into it.

## Final architecture

Gemini reads the whole reflection and proposes placements. **When the destination is unclear, ask the learner.** There is no second ambiguity detector, overlap veto, score threshold, local ranking, clause splitter or second model call. The learner can leave an activity pending and continue. Other clear activities proceed independently.

## Provider decision · 28 December 2026

Return to the pre-0.5 whole-reflection workflow. Only the classifier changes provider. Gemini 3.5 Flash-Lite receives the reviewed note and candidate catalogue, identifies activity status and proposes skill and topic IDs with literal evidence. The progress, blocker and intention fields are copied spans for attribution. Gemini does not draft summaries, parse syllabi or produce speech.

| Responsibility | Provider | Where to test |
| --- | --- | --- |
| Mixed-language audio to editable transcript | Sarvam Saaras v4 | 0.6 and 0.4 |
| Reflection to skill and topic proposals | Gemini 3.5 Flash-Lite | 0.6 |
| Editable drafts, history summaries, curriculum mapping and retrospective scripts | Sarvam 105B | Existing Sarvam workflows and 0.4 lab |
| Syllabus PDF parsing | Sarvam Document AI | 0.4 lab |
| Narrated Hinglish retrospectives | Sarvam Bulbul | 0.4 lab |
| Evidence validation, ownership, duplicate prevention and growth | SkillScape | 0.6 simulation |

## Application implementation guide

This design supersedes 0.5.1 for future implementation. The existing application still has its prior one-building confirmation flow. Implement the following on the application branch independently. No application schema or save behavior changed in this archive.

1. **Capture once.** Keep typed input or the original Saaras transcript and the reviewed text separately. Discard audio after transcription. Persist the note with a stable entry ID before inference. Close the editor on save and show processing status. A failed classification must leave the note readable.
2. **Classify the complete note.** In the authenticated, metered interpretation handler, load only the learner’s permitted skills and topics. Respect any selected building. Assign temporary IDs for this request and retain the mapping server-side. Send the reviewed reflection and catalogue to Gemini using [the request implementation](app/api/interpret/route.ts). Keep provider credentials, user identifiers, unrelated entries and audio out of the prompt.
3. **Validate each observation.** Apply [the response contract](journal.ts) independently. Verify field types, exact quote, supporting spans, candidate ownership and topic membership. Reject malformed rows without losing valid siblings. These checks cannot decide whether a plausible skill was the intended one. Keep the model’s reason for abstaining separate from invalid output and provider errors.
4. **Resolve pending work.** Show the excerpt beside a single contextual question. Offer the learner’s eligible choices and **Leave pending**. Save the answer against the observation. Do not repeat inference to obtain a choice. A later retry must preserve explicit learner choices and undo state.
5. **Apply once.** Keep all observations linked to the entry. Group resolved practice by stable building ID. Enforce uniqueness of the entry and building pair in persistent storage. Resolve rooms from the authoritative curriculum, then animate after a successful write. Never infer topic completion. Undo reverses growth while retaining the note. Reassignment must reverse the previous contribution before applying a new one.
6. **Recover.** On an invalid envelope, timeout or 503, preserve the draft and offer retry on the same entry. Log model, prompt version, duration, usage, outcome and rejection categories without journal text or secrets. Keep the lab’s raw-response panels out of the learner interface.

### Placement decisions

| Returned observation | Learner experience | Growth |
| --- | --- | --- |
| Valid practice or attempt with a freeform skill or resolved curriculum topic | Show the updated building and Undo | Once per building |
| Practice or attempt with no skill ID | “Which building was this for?” Allow deferral | Pending until selected |
| Eligible curriculum skill with no topic ID | “Which topic did you work on?” Show only that skill’s topics | Pending until selected |
| Planned, skipped, mentioned or uncertain activity | Keep in the journal. Uncertainty about whether practice happened is distinct from uncertainty about its destination. | None |
| Invalid quote, claim or ID | Preserve the note and allow correction | None for that observation |

**Known trade-off.** Gemini must signal ambiguity by leaving IDs null. A confident wrong ID can pass validation and bypass the question. This happened on cases 2, 15 and 22. Keep Undo and correction reachable. Do not introduce a local ambiguity rule to compensate. The lab implements pending selection and entry-level undo. Durable background processing, per-observation reassignment and server-side persistence remain application work.

## Final readings

The single live run produced 23/30 exact building sets, or 23/26 among successful text requests. Four text requests and the separate voice classification returned HTTP 503. Saaras transcribed the recording in 1.137 seconds. Median successful text latency was 1.888 seconds. Three extra Python placements accounted for every incorrect returned building set. No invented completion or future-plan growth was observed. The earlier 0.5.1 figure of 23/24 used known batched notes and different scoring.

## Start

Use Node 24+ in this directory. Run `npm ci`, `npm test`, then `npm run dev`. Open [the lab](http://127.0.0.1:3047). Add your key to ignored `.env.local` on the server, then refresh the page. Restart the development server if the model badge does not update.

```dotenv
GEMINI_API_KEY=replace_with_your_gemini_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

The badge checks configuration only. Never paste keys into the reflection. Use synthetic notes. Save and retry send reviewed text and the temporary catalogue to Gemini and may incur charges. Record or upload sends audio to Saaras v4 codemix using SARVAM_API_KEY from the environment or the sibling 0.4 lab. Recordings stop after 29 seconds. Correct the transcript before saving. The lab retains text, transcript and responses in this browser until cleared. No Supabase or city writes.

## First comparison

1. Use **Replay proposal example** to exercise the fixed sample without external calls. Expect Python room 2 and Painting to grow once each. Guitar is planned.
2. Undo and verify that the note remains after reload. Replay with Java enabled. Painting still grows and inheritance waits for a building and room. A manual choice updates the preview.
3. Use **Use this note with Gemini** and **Save & interpret** for a separate live entry. Compare the three panels to identify omissions, rejected evidence and grouped updates. The free replay always uses the proposal example.
4. Test a failed request. Retry reuses the saved entry ID. Reload after a failure to check recovery. A browser refresh can interrupt an in-flight request. There is no persistent background worker.

## Interpretation contract

The server uses the official Google SDK and [Gemini 3.5 Flash-Lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite) with the Interactions API, store disabled and structured JSON output. Model identifier is configurable. Sampling settings use provider defaults. See [route](app/api/interpret/route.ts) and [semantic-1 prompt, schema and validator](journal.ts). No clause splitter, keyword classifier or fuzzy matching is used.

The model receives one whole reflection and skill descriptions with temporary IDs. It proposes a quote, status, skill, topic, progress, blocker and intention. Claims must be literal parts of the quoted evidence. Only practice and attempts can grow buildings. Bad rows are isolated. Missing skills and unresolved curriculum rooms remain pending. Grouping uses entry and building IDs. Growth is derived from saved entries, so undo excludes the entry without deleting its evidence. The miniatures show up to five storeys, with counters for subsequent updates. A matching quote does not prove learner attribution.

## Benchmark

[30 synthetic labels](cases.json) plus an unscored example were prepared before live testing. The speech-style notes are written simulations. Test actual recordings separately. Select each case and save individually. The benchmark uses the latest live result for each unchanged text and catalogue, before manual assignments. It counts invalid results as failures and lists missing buildings, extra buildings, wrong rooms, pending choices and latency. Failed requests remain visible on their entries. Review invented claims, negations and whether abstentions were justified manually. The displayed total tokens do not establish billed cost. Use provider billing for actual spend.

The original proposal targeted at least 27/30 exact growth sets, zero invented achievements or plan rewards, at most three corrections or choices and median latency below three seconds. The owner approved the architecture despite the missed accuracy and review targets. The [live report](LIVE-REPORT.md) preserves the measurements. Count justified choices separately from mistakes in future evaluations.
