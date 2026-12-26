# Phase 2 · Understand journal entries

Branch `phase2-sarvam` starts at merged Phase 1 commit `89f1b6c`. Keep the phase separate from main until explicitly asked to merge.

## Decisions · 26 December 2026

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
- Live calibration is separate from automated tests. With approval, `node --env-file=.env.local scripts/sarvam-sample.mjs --live` sends one synthetic note directly through the provider adapter and reports model, tokens, latency and proposed assignments. Check actual credits in the provider dashboard. Never substitute personal journal history for this fixture.
- 2.2 adds microphone capture and transcript correction. 2.3 connects typed and spoken submissions to automatic interpretation and confirmation. Until then the existing composer saves manually.
- 2.4 imports a syllabus for review. 2.5 evaluates mixed-skill attribution on 12 labelled cases before enabling general splitting. Target at least 11 exact skill sets and zero invented achievements. 2.6 adds linked summaries and verifies manual recovery during outages.
