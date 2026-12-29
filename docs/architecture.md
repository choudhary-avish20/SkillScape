# How SkillScape turns practice into a city

SkillScape uses the Next.js App Router, React, TypeScript and Three.js through React Three Fiber and Drei. Vercel hosts the web app and Node.js route handlers. The city is a view of journal data. The renderer never awards progress.

## The same journal, two storage paths

```mermaid
flowchart TD
  A["Personal city /"] --> J["Shared journal UI"]
  D["Judge demo /demo"] --> J
  J -->|Signed in| S["Supabase Auth and Postgres"]
  J -->|Guest| T["Tab-local playground"]
  S --> E["Active practice entries"]
  T --> E
  E --> C["Construction rules"]
  C --> V["3D city or journal mode"]
  J -->|Optional user keys| R["Next.js provider routes"]
  R --> G["Gemini placement"]
  R --> P["Sarvam speech, PDFs and recaps"]
```

[Journal](../src/app/Journal.tsx) owns selection, drafts, skill creation, history and reviews. The authenticated [home page](../src/app/page.tsx) injects a Supabase client. The [demo](../src/app/demo/page.tsx) creates a fresh [playground](../src/app/demo/playground.ts) from fictional notes. The separate [sample page](../src/app/sample/page.tsx) offers a smaller manual preview.

| Data | Personal city | Judge demo |
| --- | --- | --- |
| Identity | Email sign-in and a Supabase session | No account or shared guest identity |
| Buildings | Skills, plot positions, design, palette, curriculum and a world seed | A seeded city with independent in-memory records |
| Reflections | Original note, optional transcript, observations and linked entries | Equivalent working state for the current page |
| Provider requests | Account routes verify the bearer token and load owner-scoped records | Guest routes receive the required inputs directly and have no account database client |

## From one note to several buildings

1. **Capture.** A [typed or spoken draft](../src/journal/Recorder.tsx) stays editable. Transcribing sends the clip to [Saaras v4](../src/companion/speech.ts) with automatic language detection and codemix enabled. The app retains the original transcript alongside corrected text when saved. It does not write audio into the journal database.
2. **Save.** The personal journal writes a note under a stable ID before requesting placement. A failed provider call leaves the note available for retry or manual assignment. The demo performs the equivalent operation in memory.
3. **Interpret.** [Gemini 3.5 Flash-Lite](../src/companion/interpret.ts) receives the reflection and a catalogue of candidate skills and topics with short local codes. A building-specific note narrows the catalogue. The [response contract](../src/companion/semantic.ts) distinguishes practice, attempts, plans, skipped activities, mentions and uncertainty.
4. **Validate.** The adapter checks the response shape, candidate codes and exact evidence in the reflection. Progress, blockers and intentions must be supported by the quoted text. Unknown placements remain available for [review](../src/journal/Review.tsx). Matching a quote cannot guarantee the model understood it correctly.
5. **Project.** The [Postgres trigger](../supabase/migrations/20261228132913_semantic_journal.sql) derives at most one entry per note and skill. Practice and attempts qualify. A curriculum requires a valid topic. Editing the text clears stale interpretation. Revision checks prevent a late result from replacing a newer edit. Undo and deletion remove linked growth while retaining the note for recovery.

## Construction and return visits

[Construction](../src/progress/construction.ts) sorts active entries by date and ID. Freeform practice fills four rooms per floor across six floors. Further practice adds lights to existing rooms. Curriculum topics have assigned rooms, so learning out of order can leave scaffolding. Repeating a room adds detail. Learners explicitly mark topic completion.

The [layout](../src/world/layout.ts) reserves a town hall site and keeps existing plots in place. [Buildings](../src/world/Building.tsx) combine this layout with the selected architecture, palette and calculated progress. If the 3D renderer fails, [journal mode](../src/app/CityBoundary.tsx) keeps the journal controls available.

After a 48-hour gap, [return visit logic](../src/journal/return-visit.ts) can surface a dated difficulty that still appears in an active source. It skips completed curriculum topics. The reminder makes no judgment about whether the difficulty is resolved. No inactivity timer changes construction.

## Provider boundaries

[Key management](../src/app/Keys.tsx) holds the two optional provider keys in React state. Each request sends only the relevant provider key in a header. The [account handler](../src/companion/handler.ts) uses a separate Supabase authorization header and records operational usage metadata. The [demo handler](../src/companion/demo.ts) accepts a fixed set of actions under `/api/demo/[action]` and does not use the account ledger. Provider requests are initiated by feature use, including automatic placement after saving when Gemini is enabled.

| Account endpoint | Processing and output |
| --- | --- |
| `/api/journal/transcribe` | Saaras v4 receives audio and returns editable text. |
| `/api/journal/interpret` | Gemini receives note text and candidate labels. Valid observations are mapped back to local IDs. |
| `/api/curriculum/import` | [Document AI](../src/companion/syllabus.ts) parses a PDF. Text in reading order goes to Sarvam 105B for a proposed subject, unit and topic hierarchy. |
| `/api/journal/summary` | [Sarvam 105B](../src/companion/summary.ts) receives selected passages and optional skill context. The UI links the recap to its source notes. This feature is experimental. |
| `/api/journal/replay` | [Sarvam 105B](../src/companion/replay.ts) receives skill names, weekdays, milestone flags and evidence. Bulbul v3 uses the Shubh voice to synthesize each segment. |

[Weekly selection](../src/journal/week.ts) covers the previous 168 hours. It takes recent, distinct moments across skills before revisiting a skill, caps the tour at five and restores chronological order. [Playback](../src/journal/Replay.tsx) advances captions and building focus as each clip ends. Missing speech uses a timer. The last fully narrated replay can be reused in memory while its inputs and key are unchanged.

See [known limitations](limitations.md) for recovery behavior and the differences between local checks and live services.
