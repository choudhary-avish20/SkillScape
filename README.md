# SkillScape

A learning journal where each skill has a building. Saving a reflection grows that building, and opening it brings back the dated notes behind the growth.

Open [the local sample city](http://localhost:3000/sample) to explore fictional reflections, replay a week with captions and try an entry without signing in. Refreshing resets the sample.

## Judge demo

Open [the local demo](http://localhost:3000/demo) on the `demo` branch. The playground starts with four fictional skills and 29 dated notes. Add a Gemini key for automatic placement and a Sarvam key for voice, weekly narration, summaries and PDF import, or choose **Explore without keys** for manual placement and a captioned replay. Use **City settings → AI keys** to change keys. Refresh or choose **Reset demo** to start over.

The demo uses isolated tab memory. Its provider routes receive the relevant key and request data without an account, Supabase access or the account usage ledger. Provider charges and hosting usage can apply. The regular journal at `/` still uses account authentication. The lighter `/sample` preview remains available. Summarize has a known reliability issue.

For judges, use the public deployment of this branch with `/demo` appended. Verify access while signed out of both Vercel and SkillScape. Keep provider keys out of deployment variables.

## Development

Start each phase from the latest `main` on a branch such as `phase-1-journal`. Verify the phase exit test before merging into `main`. Keep the independent `prototyping` archive separate. Never merge it into the application.

## Project layout

| Path | Responsibility |
| --- | --- |
| `src/app` | Next.js pages, layouts and API routes |
| `src/components/ui` | Shared controls and accessible UI primitives |
| `src/journal` | Skills, roadmaps, confirmed entries and history |
| `src/progress` | Pure calculation of construction from confirmed records |
| `src/world` | Seeded island, building geometry, camera and animation |
| `src/companion` | Sarvam capture, suggested drafts and recaps |
| `src/lib/supabase` | Server and browser clients |
| `src/store` | Transient selection, camera and interface state |
| `public` | Static assets |
| `supabase/migrations` | Schema and access policies |
| `tests/integration`, `tests/e2e` | Persistence, access control and learner journeys |

Keep unit tests beside the code they exercise. The journal is the source of truth. Animate only after a successful save and reconstruct the same city on reload.

## Run Phase 1

See [Phase 1 decisions and exit test](docs/phase-1.md). Use Node 24 or newer and run `npm ci`. Run `npm test` for the construction rules and an in-memory PostgreSQL policy test. The test supplies a local stand-in for Supabase Auth.

For the journal, apply all SQL files in `supabase/migrations/` in timestamp order to a fresh development Supabase project. Enable email sign-in and allow the local app origin as a redirect. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key. Keep privileged keys out of the browser.

Run `npm run dev` and visit http://localhost:3000. Without credentials the app displays setup instructions. Run `npm run typecheck` and `npm run build` before merging.

## City interface checks

With Chrome installed and `npm run dev` serving http://localhost:3000, run `npm run test:city` in another terminal. The test uses the project hostname from `.env.local` to intercept requests in a fresh browser context. It uses sample skills and reflections and sends no data to Supabase. It does not verify hosted sign-in or cross-account access.

## Phase 2 development

See [the interpretation contract and decisions](docs/phase-2.md). Open **City settings → AI keys** to supply Gemini for automatic placement or Sarvam for voice, summaries and PDF import. Keys are held in tab memory until refresh or sign-out. Manual journaling and placement work without keys. Use `npm test` for offline checks.

## Phase 3 deployment

Run `npm run check:deploy` for the offline production check. See [Phase 3 setup](docs/phase-3.md) for hosting and sign-in configuration.
