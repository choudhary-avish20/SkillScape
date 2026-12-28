# Phase 2 · Understand journal entries

Branch `phase2-sarvam` starts at merged Phase 1 commit `89f1b6c`. Keep the phase separate from main until explicitly asked to merge.

## Decisions · 26 December 2026

- Interpret typed reflections automatically on submission. Do not send keystrokes, require a separate AI action or process previous entries in the background.
- Accept both general and skill-specific input. Preserve the learner's words in the body or transcript. Discard audio after transcription and never put it in the journal database.
- Prioritize what the learner practised, where they struggled and which building should change. Retain uncertainty. Future intentions, negations and mere mentions do not earn construction.
- Let the learner correct an allocation before confirmation. A confirmed entry advances one building once. Topic completion remains explicit. When interpretation fails, keep the draft and allow manual saving.

## 2.1 · Server foundation

`POST /api/journal/interpret` accepts JSON and a Supabase access token in the Authorization Bearer header. Submit a fresh UUID in `requestId` and 1–12,000 characters in `text`. Include `skillId` to scope to one building and optionally `topicId` to narrow its curriculum. Omit both for general capture.

The server verifies the session and loads the owner’s skills, optionally scoped to a building and topic. The approved 0.5.1 workflow sends only numbered excerpts of the reviewed input to Sarvam. Skill names spoken or typed by the learner remain in the excerpts. The catalogue, internal identifiers and earlier entries stay local.

The response contains `requestId`, `requiresConfirmation`, resolved `allocations` and a `review` row per clause. Each allocation holds skill and topic IDs, room, evidence, progress, blocker and intention. Empty allocations can still include reviewable work. No journal writes or rewards occur in this route. Failures return an error code and `manualSave: true`. A duplicate request ID returns 409 without repeating the provider call. There is no cached draft.

Migration `20261226140049` adds optional transcript, progress, blocker, intention and evidence fields. Old notes retain their body. Editing text or changing assignment clears stale derived fields. The original transcript is insert-only. Per-account usage tracks request ID, time, model, outcome, latency and token counts without note content. The initial limits are six reservations per minute and sixty per rolling day, including failed requests. The provider timeout is 20 seconds. Usage data is operational telemetry, not a billing statement.

## Checks and next steps

- 26 December · Applied the migration to skillscape-dev. A rolled-back SQL check verified structured storage and cross-owner isolation. The production route rejected an unauthenticated request. Type checking, the production build and 19 tests passed. The compiled static assets contained no configured provider key.
- Live calibration is separate from automated tests. With approval, `node --env-file=.env.local scripts/sarvam-sample.mjs --live` sends one synthetic note directly through the provider adapter and reports model, tokens, latency and proposed assignments. Check actual credits in the provider dashboard. Never substitute personal journal history for this fixture.
- 2.2 adds microphone capture and transcript correction. 2.3 connects typed and spoken submissions to automatic interpretation and confirmation. The confirmation step advances one building.
- 2.4 imports a syllabus for review. 2.5 evaluates mixed-skill attribution on 12 labelled cases before enabling general splitting. Target at least 11 exact skill sets and zero invented achievements. 2.6 adds linked summaries and verifies manual recovery during outages.

## 26 December · First live calibration

One synthetic Hinglish note went directly to Sarvam 105B. No personal entries or journal writes were involved. The call took 537 ms and reported 224 input and 126 output tokens. At the [published uncached rates](https://docs.sarvam.ai/api/getting-started/pricing), the estimate is ₹0.00539. The actual account debit was not measured.

The model found Python loops and the unresolved nested-loop blocker. It also allocated a negated guitar activity and a future Rust plan, putting the literal string "None" in their progress and blocker fields. The initial result therefore had one correct skill, two false positives and no missed skills. Python progress contained only "confusing".

Added a contrasting example to the prompt and normalized missing-value markers. Replaying the original response offline now retains only Python and the blocker. The validator leaves the defective progress description blank. The live sample now also checks room placement, progress, blocker specificity and empty intention.

## 26 December · Revised prompt and Phase 2.2

The four live synthetic text checks returned the expected skills before and after validation.

| Input | Result | Latency | Input / output tokens |
| --- | --- | ---: | ---: |
| Original Hinglish retry | Python loops, room index 4, nested-loop blocker | 420 ms | 352 / 57 |
| English practice with skipped and planned skills | Guitar only | 495 ms | 343 / 39 |
| Hinglish practice in two skills | Rust ownership and Python loops | 330 ms | 347 / 73 |
| Hindi skips and plans | No allocations | 122 ms | 347 / 6 |

The recorder stops at 29 seconds. Only Transcribe sends the clip to Saaras v4 in codemix mode. SkillScape keeps audio in memory during processing and stores no audio. The original transcript accompanies the corrected reflection unless removed. General recordings require a skill choice. Building recordings preselect that skill for a new draft. Speech and interpretation share the same usage limits.

Desktop and mobile Chrome tests used a fake microphone and intercepted transcription. They verified cancellation, skill selection, correction and original transcript retention. The development database accepted an authenticated speech usage record in a rolled-back test. The learner subsequently confirmed live mixed-language transcription on 27 December. The 12-case allocation benchmark remains open.

## 27 December · Phase 2.3

City journal and voice entries search all skills by default. A building scopes a new draft to that skill. Learners can adjust the scope before submitting. **Review reflection** sends the current text once, including any transcript corrections. Closing and resuming a review preserves it in memory. Editing the reflection requires a fresh review.

A single suggestion preselects a building and any matched topic. Multiple matches show supporting excerpts and require one choice. A missing curriculum topic requires placement. No clear practice leaves the building blank. Timeouts, rate limits and other interpretation failures allow manual placement without another provider call.

**Save reflection** stores the full text, retained transcript, supporting excerpt and corrected practice, blocker and next step. History shows these under Practice details. An unchanged save retry reuses the entry ID. Topic completion remains explicit.

Browser checks use intercepted responses for scoped text, corrected speech, multi-skill choice, missing matches, manual recovery, curriculum placement and failed-save retry. For live verification, submit one mixed-language note, check the excerpt and placement, correct a detail, confirm and reload history. Verify that only the selected building advanced once.

## 27 December · Mixed-language false negative

A synthetic Hindi-English note combined study, a future plan, an activity absent from the catalog and painting practice. With four candidates the previous prompt returned an empty array directly from Sarvam (352 ms). The revised prompt evaluates each activity independently and uses a mixed-script example with two qualifying skills. It prefers a matching curriculum topic over a broad skill for the same activity.

With an OOP topic the revised prompt returned Python and Painting (413 ms). Without it the result was Code and Painting (461 ms). Both retained the painting blocker. The longer prompt increased input tokens from 396 to 615 in the paired test. These are individual synthetic checks. The original user recording and real curriculum were not replayed.

For an explicitly approved paid retest, run `node --env-file=.env.local scripts/sarvam-mixed.mjs --live topic` or substitute `general` to omit OOP. Each command makes one call. The offline test covers validation only.

## 28 December · Hybrid classification and local placement

Approved reference on the independent prototype branch at `f35d1c1`. This replaces direct assignment for typed notes and corrected transcripts.

- Split one note into 1–96 clauses. Additional Hindi verb boundaries handle the longer synthetic mixed-language regression. Sarvam 105B returns one of six statuses for each key. Never accept provider-generated evidence, progress or identifiers.
- Decode by key. Preserve valid siblings when a status is missing or invalid. Apply local safeguards for skipped work, other people, plans and uncertainty. Keep diagnostics limited to version, outcome, reasons, counts, timing and tokens.
- Rank eligible excerpts with names, aliases, topic phrases and TF-IDF cosine similarity. Ask for placement below 0.45 support or 0.16 separation. Ambiguous or mismatched curriculum topics need an explicit choice. Only a supported adjacent technical continuation can inherit context.
- Check or remove excerpts, choose a building and topic, and correct the details. Use Edit reflection to adjust sentence boundaries before requesting a fresh review. The full reviewed text remains in the entry. One confirmation writes one entry. Topic completion is separate.
- Migration `20261228084745` adds optional ordered `evidence_spans` for multiple quotes. The original evidence field retains the first quote. Database checks reject fabricated, overlapping or out-of-order spans and clear stale spans after edits or reassignment. Applied to skillscape-dev and verified with a synthetic authenticated insert inside a rolled-back transaction.

Offline verification passed 45 tests including labelled clause replays, partial replies, topic conflicts, grouping, ownership and retries. Browser tests at 1280 and 390 pixels simulated speech, classification and persistence. Type checking and the production build passed. No paid calls were made. The prototype’s 23/24 result used known batched examples. Individual live notes, new speakers, latency, cost and manual corrections still need evaluation in the app.
