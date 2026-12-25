# SkillScape

A learning journal where each skill has a building. Saving a reflection grows that building, and opening it brings back the dated notes behind the growth.

## Development

Start each phase from the latest `main` on a branch such as `codex/phase-1-journal`. Verify the phase exit test before merging into `main`. Keep the independent `prototyping` archive separate. Never merge it into the application.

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
