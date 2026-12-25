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

Local tests cover the construction rules and PostgreSQL policies. The 30-day policy hides expired rows and blocks restoration. Physical cleanup is still pending. Hosted authentication, roadmap creation, edit and trash controls, the 3D renderer and device validation remain open.
