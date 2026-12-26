# Phase 1 · Connect the city to the journal

Branch `phase-1-journal` starts from main. Merge after the exit test passes.

## Decisions · 25 December 2026

- A confirmed freeform entry adds a room. Four rooms make a floor. Animate construction stages within one save so the first reflection has a visible result.
- In a curriculum, each topic has a fixed room. Group related topics for longer plans. Later units can be built first, with scaffolding under unfinished floors. Repeat practice lights windows.
- Text edits preserve growth. Moving an entry transfers its contribution. Deleting reverses it, with 30 days to restore. Compact freeform rooms and preserve curriculum positions. Retry with the same entry ID.
- Test six floors (24 rooms) as the initial cap. Continue with lighting, facade detail and milestone features like terraces or rooftop gardens. Preserve every reflection. No decay for inactivity.
- Size reflects practice, detail reflects continued engagement and special features mark milestones. None certify mastery.

## Build order

1. Set up Next.js, Supabase Auth, owner policies and the journal schema. Test isolation and retry behaviour locally.
2. Derive rooms from saved records. Verify edits, transfers, trash, scaffolding, repeat practice and post-cap growth.
3. Render the seeded island and saved designs. Compare 1, 4, 12, 24 and 25 entries on phone and desktop before finalizing height.
4. Connect typed reflections, dated history, trash and city controls. Animate only a newly confirmed save.
5. Verify with two accounts against Supabase. Create two skills, save twice with one ID, rename and reload. Only the target grows once. Force a failed write and verify no change. Ensure the second account cannot read or change the first account's records.

Voice capture and narrated replay belong to later phases.

## First implementation checkpoint · 25 December

The first screen supports email links, freeform skill creation, typed entries and dated history. Room and floor counts stand in for the city. The migration stores a roadmap as ordered room labels, with zero-based room indices on entries. Lighting cycles through freeform rooms after the cap.

Local tests cover the construction rules and PostgreSQL policies. The 30-day policy hides expired rows and blocks restoration. Physical cleanup is still pending. End-to-end email sign-in, roadmap creation, edit and trash controls, the 3D renderer and device validation remain open.

## Hosted development · 25 December

Applied migration 20261225091259 to skillscape-dev (Singapore). A rolled-back transaction with two simulated identities verified retry, rename and owner isolation. The security advisor returned no findings. The app key reached Auth settings and email sign-in is enabled. Skill renaming now updates the name in place. The learner confirmed that a new skill and reflection both persisted after a browser refresh.

## First island · 25 December

The signed-in journal loads all active entries and uses saved plot numbers for building positions. The world seed controls trees and rocks. Select a building or use the skill list. Drag to pan and use the buttons to zoom and rotate. Drafts lock skill selection until saved or cleared.

Chrome rendered sample buildings with 1 and 25 entries at 800 and 390 CSS pixels. Physical touch, hosted city refresh, multiple designs, growth animation and the final height decision remain open.

## Architecture and construction · 25 December

Choose a brick studio, glass tower or timber hall when adding a skill. Sunrise, Coast and Forest vary the colour, proportions and facade details. Preview changes on the selected building before saving or cancelling. The saved skill ID determines a small width variation, so renames preserve the silhouette.

An inserted entry drops its room onto the plot. When all rooms through the top floor are filled, a roof settles into place until another floor begins. Repeat practice pulses the windows. Reduced motion skips the animation. A duplicate insert reloads history without playing the effect.

Chrome sample checks at 800 and 390 CSS pixels showed all three designs and a fourth brick room landing before the roof. The database test checks a design change followed by a rename. A live account design change and physical touch checks remain open.

## Curriculum skills · 26 December

Choose Follow a curriculum when adding a skill. Enter named units with one topic per line. The blueprint shows how many topics share each room. Move topics individually before saving. Editing topic lists resets the grouping.

- Up to six units get a floor each, with spare floors assigned to dense units. Longer plans group consecutive topics across 24 rooms. Manual placement can span any of the six floors.
- The first confirmed reflection locks the plan permanently, even after trash or a retry. Renaming and updating the design remain available.
- A reflection builds its assigned room. Completion is a separate, reversible action attached to a reflection on that topic. Shared rooms preserve each topic's status. Completed units receive gold trim and a completed course gets a rooftop pennant.
- Supabase migration 20261226073849 passed a rolled-back hosted check for placement, completion and lock enforcement. A 390px Chrome test with mocked API responses covered creation, placement, pre-build editing, journaling, completion, reload and reopening. The learner confirmed the earlier design persisted after refresh. AI syllabus import remains in Phase 2.

## Journal history · 26 December

Use Edit or move on a saved reflection. Text edits keep its date, placement and completion. A move transfers growth using the original date, clears the old topic mark and locks the destination curriculum if construction begins. The learner chooses completion separately at the destination.

Delete asks for confirmation. Each skill has its own Trash. Restore returns the reflection to its original date and placement, preserving its completion mark unless another reflection already marks that topic complete. Freeform rooms compact and curriculum slots stay fixed. The existing Supabase policy prevents access and restoration after 30 days. Physical cleanup remains pending.

A mobile Chrome check with mocked API responses covered failed edits, retry, transfer, cancellation, trash, reload and restoration. A rolled-back transaction on skillscape-dev verified the edited text, destination room and completion mark after restoration. All 12 tests, type checking and production build passed.

## Integrated city · 26 December

The city becomes the home screen. A decorative town hall anchors the island without adding a skill or changing learning progress. Keep saved skill plots in place. Use a collapsible skill list, warm ivory surfaces, forest-green controls and golden highlights for a cozy, playful feel.

Select a skill or building to focus the camera and open its journal, curriculum or design. Use a side panel on desktop and a bottom sheet on phones. Add skills through a guided plan, plot and design flow. Keep typed journaling accessible when 3D is unavailable. Voice and narrated replay remain later phases.

Run the Phase 1 exit test before considering a merge. Merge only when the user explicitly requests it, even if all checks pass.

The clock tower uses an unoccupied plot. Select a skill or building to open the panel. On phones, drag the handle or tap it to expand. Select the city name for settings and sign-out. The name is local to this device and account. The composer keeps a closed draft in memory until the page reloads. Choosing a plot shows a one-floor preview before the saved foundation replaces it.

Run `npm run test:city` with the dev server running for the simulated desktop and mobile journeys. Before phase closure, check real hosted sessions with two accounts, a physical touch device, and whether six-floor buildings obscure their neighbours.

Verified on 26 December with 13 automated tests, TypeScript, a production build and isolated Chrome at 1280 and 390 CSS pixels. The browser checks exercised building selection, draft recovery, a failed save and retry, plot selection, preview, rename, reload, trash and restoration, and curriculum creation on an empty island. These checks use simulated API responses.

## Live exit test · 26 December 2026 · Passed

Ran the local Next.js app in Chrome against hosted skillscape-dev using two disposable Supabase Auth accounts. Signed in with the SDK and supplied real sessions to isolated browser contexts. No mocked responses. This run excluded email delivery and physical touch hardware.

- Created a freeform skill and a two-unit curriculum in the browser. Reissued the first save via the SDK with the same entry ID. After renaming and reloading, only the intended skill had one room.
- Sent a deliberately mismatched room to the hosted database. The database rejected the save, the draft remained available and the curriculum stayed editable. A valid retry built the later unit first and locked the plan.
- Marked a topic complete, edited the reflection, trashed and restored it. The edit, placement and completion survived reload at 1280 and 390 CSS pixels. A freeform entry moved into the curriculum and back.
- The second signed-in account opened an empty island. Its queries returned no rows for the first account's worlds, skills or reflections. Its update affected zero rows. The owner’s original text remained intact.
- Added extra practice through the SDK. Checked 1, 4, 12, 24 and 25 entries at both widths. Fixed roof clipping in the focused camera and rechecked 24 and 25. Entry 25 illuminated a window, keeping 24 rooms and six floors. In this arrangement the adjacent skill remained visible, but the tower partly obscured the town hall.
- Signed out and removed both temporary accounts. Verified zero remaining fixture users, worlds, skills or entries. All 14 automated tests, type checking and the production build passed.

The phase branch remains separate from main. A merge still requires an explicit user instruction.
