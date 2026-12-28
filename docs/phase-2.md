# Phase 2 · Understand journal entries

Branch `phase2-sarvam` starts at merged Phase 1 commit `89f1b6c`. Keep the phase separate from main until explicitly asked to merge.

## Current workflow · 28 December 2026

**The learner journals. The AI understands. The city grows.** This section supersedes the earlier single-building reviews and 0.5 experiments.

1. Save typed or corrected text immediately to `journal_notes` with a stable UUID. Keep the optional original Saaras transcript separately. No audio is persisted.
2. The browser calls `POST /api/journal/interpret` with a bearer token, saved note `id` and fresh `requestId`. The server loads the owner’s note and permitted catalogue. Gemini 3.5 Flash-Lite receives the full reviewed text and temporary skill and topic IDs in a single non-stored interaction. The SDK makes one attempt. Speech remains with Saaras.
3. Validate literal quotes, supporting fields, skill and topic membership for each observation. Preserve valid siblings. No local similarity score, splitter or ambiguity veto. A confident misclassification can still happen. Open My journal to correct it.
4. The database checks ownership and maps curriculum rooms. Only attempts and practice with resolved destinations grow. The first resolved topic per building determines its room. Keep every observation on the source note. One entry per note and building prevents duplicate growth. Undo retains the note. Changing its wording clears placements and starts fresh classification.
5. Unresolved work stays pending until a learner answers. A failed or interrupted request leaves a saved note with Retry or manual placement. Processing uses the browser request and does not run a scheduled worker. Revisions prevent stale answers overwriting later decisions.

Applied migration `20261228132913` to skillscape-dev and verified an authenticated synthetic projection in a rolled-back transaction. Restored the previously applied excerpt migration to keep fresh installs aligned. Offline browser checks intercept provider and database requests. New live Gemini quality checks remain open.

## Historical decisions · 26 December 2026

- Interpret typed reflections automatically on submission. Do not send keystrokes, require a separate AI action or process previous entries in the background.
- Accept both general and skill-specific input. Preserve the learner's words in the body or transcript. Discard audio after transcription and never put it in the journal database.
- Prioritize what the learner practised, where they struggled and which building should change. Retain uncertainty. Future intentions, negations and mere mentions do not earn construction.
- Let the learner correct an allocation before confirmation. A confirmed entry advances one building once. Topic completion remains explicit. When interpretation fails, keep the draft and allow manual saving.

## 2.1 · Server foundation

`POST /api/journal/interpret` accepts JSON and a Supabase access token in the Authorization Bearer header. Submit a fresh UUID in `requestId` and 1–12,000 characters in `text`. Include `skillId` to scope to one building and optionally `topicId` to narrow its curriculum. Omit both for general capture.

The server verifies the session, scopes skill lookup to its owner, and sends the note with candidate names, units, topic labels and local codes to Sarvam. No user ID, database ID or previous reflections are included. The server maps codes back to trusted IDs and room numbers. A freeform skill has a null room. A curriculum match with no topic needs manual placement. The server checks literal supporting excerpts, but this does not prove their meaning.

The response contains `requestId`, `requiresConfirmation` and an array of proposed `allocations`. Each holds skill and topic IDs, room, evidence, progress, blocker and intention. An empty array means no clear match. No journal writes or rewards occur in this route. Failures return an error code and `manualSave: true`. A duplicate request ID returns 409 without repeating the provider call. There is no cached draft.

Migration `20261226140049` adds optional transcript, progress, blocker, intention and evidence fields. Old notes retain their body. Editing text or changing assignment clears stale derived fields. The original transcript is insert-only. Per-account usage tracks request ID, time, model, outcome, latency and token counts without note content. The initial limits are six reservations per minute and sixty per rolling day, including failed requests. The provider timeout is 20 seconds. Usage data is operational telemetry, not a billing statement.

## Checks and next steps

- 26 December · Applied the migration to skillscape-dev. A rolled-back SQL check verified structured storage and cross-owner isolation. The production route rejected an unauthenticated request. Type checking, the production build and 19 tests passed. The compiled static assets contained no configured provider key.
- Live calibration is separate from automated tests. With approval, `node --env-file=.env.local scripts/gemini-sample.mjs --live` sends one synthetic note directly through the provider adapter and reports model, tokens, latency and proposed assignments. Check actual credits in the provider dashboard. Never substitute personal journal history for this fixture.
- 2.2 adds microphone capture and transcript correction. 2.3 connects typed and spoken submissions to automatic interpretation and confirmation. The confirmation step advances one building.
- 2.4 imports a syllabus for review. 2.5 evaluates mixed-skill attribution on 12 labelled cases. The approved 0.6 design already enables grouped updates. Target at least 11 exact skill sets and zero invented achievements. 2.6 adds linked summaries and verifies manual recovery during outages.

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

For an explicitly approved paid retest, run `node --env-file=.env.local scripts/gemini-mixed.mjs --live topic` or substitute `general` to omit OOP. Each command makes one call. The offline test covers validation only.

## Phase 2.4 · Syllabus import · 28 December

Choose **Add a skill → Follow a curriculum → Import syllabus PDF** or edit an unlocked curriculum. A single subject opens directly in the blueprint. Choose one subject if several are detected. Check the order, headings, table contents and room assignments. Editing or undoing the draft does not affect progress. Saving uses the existing curriculum rules and the first construction update locks the plan.

The authenticated `POST /api/curriculum/import` route accepts a PDF up to 15 MiB. One shared usage reservation covers the import. Sarvam Document AI reads English or Indic text and returns page blocks. SkillScape orders them by reading order and sends up to 60,000 extracted characters to Sarvam 105B for structured mapping. Partial results show a warning. The app retains no PDF. Only the confirmed curriculum goes into the skill. Gemini is never called for import.

Offline tests cover the provider contract, later-unit placement, rejection of invalid mappings, throttling and duplicate requests. Live PDF fidelity and browser testing remain open.

## Phase 2.5 · Attribution evaluation · 28 December

Run `node --test tests/attribution.test.ts` offline. The 12 synthetic replies cover four English, four Hindi and four mixed-language reflections. They pass through the application validator, journal placement checks and the real SQL migrations in an isolated in-memory database. Labels specify expected building and room, pending questions and rejection reasons independently. Each update runs twice.

| Check | Result |
| --- | --- |
| Exact building sets and rooms | 12/12 |
| Pending choices | Two building questions and one topic question, all expected |
| Duplicate growth or inferred milestones | None |
| Malformed siblings | Invalid Java topic and fabricated Python claim rejected, Guitar retained |

These checks establish how the app handles supplied observations. They cannot establish how often Gemini produces those observations. The 11/12 accuracy target and zero invented achievements remain unverified for fresh model outputs.

The archived 0.6 LIVE-REPORT at commit `663c613` recorded 23/30 exact sets including failures. Four requests returned 503. Of 26 successful replies, three gave Python credit for ambiguous inheritance work. No local veto is added. One voice interpretation failed with 503. Keep live model and end-to-end checks on hold until explicitly requested.

## Phase 2.6 · Selected history summaries

In My journal or a building’s reflection history, **Summarize** uses the latest seven active notes by default. **Choose notes** selects up to 20, with a combined limit of 24,000 characters and 500 passages. Building summaries use the full text of selected entries, which can mention other skills. Dated references open the original note or focus the building’s history entry.

The authenticated summary endpoint loads the selected IDs with owner, deletion and optional building filters. It sends dated passages and temporary keys to Sarvam 105B. The model selects up to six passages grouped by practice, difficulties and plans. SkillScape displays the original sentences and attaches source links locally. This prevents added wording. Incorrect categorization and missing context remain possible.

Summaries are temporary. A request uses the shared usage allowance and never changes progress. Retry is explicit. Offline tests cover selection, access filters, citation validation, invalid output, throttling and timeout recovery. No live model or browser pipeline was run.
