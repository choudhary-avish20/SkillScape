# Phase 3 · Returning to SkillScape

Phase 3 starts on `phase-3` at the Phase 2 merge `59df2e1`. The owner tests and commits changes. Keep live AI requests and end-to-end tests paused until explicitly requested.

## 3.1 · Production preparation

Use Node 24 and run `npm ci`, then `npm run check:deploy`. The check reads the shell environment and optional ignored `.env.local`. It runs type checking, offline fixtures and the production build. It verifies the home page and four server routes in the build manifest, then scans public assets and rendered pages for configured provider keys. It cannot verify live credentials, microphone access or email delivery.

Run `npm start -- -H 127.0.0.1 -p 3000` and open http://localhost:3000. Restart after rebuilding. Use `npm run dev` instead for hot reload.

## First Vercel deployment after owner testing

1. Decide which Supabase project the deployment should use. A new project needs the SQL migrations in timestamp order. Reusing skillscape-dev shares its accounts, notes and city data.
2. After the owner commits and pushes, import the SkillScape GitHub repository into Vercel. Choose the repository root, Next.js and the existing `npm run build` command. Keep production on main. The independent prototyping branch is outside the application.
3. Configure only the two public Supabase variables in `.env.example` before building.
4. Allow the exact deployed HTTPS origin in Supabase Auth redirect URLs. Keep http://localhost:3000 for local development. Sign-in links use the requesting origin. Verify the production site URL before inviting users.
5. Check the signed-out landing page, then test sign-in and reopening the existing city. Record any upload or runtime limits affecting voice and PDF imports. Reserve live provider checks for explicit approval.

The current retrospective is a dated text summary in My journal and building history. Narration and synchronized building highlights belong to Replay my week. The owner confirmed production sign-in and access to the existing city.

## Bring your own key · before continuing Phase 3

City settings → AI keys accepts either provider independently. The app keeps keys in memory for the current signed-in tab until removal, refresh or sign-out. Each AI request carries only its provider's key through the application server. Never log request headers or store keys in Supabase. Existing usage records and limits still apply. Without keys, users can save notes and assign practice manually.

Remove GEMINI_API_KEY and SARVAM_API_KEY from Vercel and deploy the updated routes. Revoke the old credentials at both providers to stop usage from older deployments. Only standalone calibration scripts may need separate environment keys for explicitly authorized live tests.

The owner confirmed removal of the Vercel provider variables and redeployment of main with BYOK.

## 3.2 · Returning after a gap

On opening the city after at least 48 hours without a saved journal entry, show one dismissible reminder above the journal controls. The initial threshold is a product assumption. A new manual note counts even without a building assignment.

Quote the most recent recorded blocker that still appears verbatim in an active source. Show the skill and date and link to the original reflection. Skip completed curriculum topics, undone placements and deleted sources. A dated quote lets learners decide whether it still matters. Without a matching blocker, keep the city quiet. No provider request, progress adjustment or new database write is needed.

Dismissal saves only the latest dismissed entry ID under an account-specific local storage key on this browser. With storage unavailable it lasts for the session.

Offline coverage lives in `tests/return-visit.test.ts`. For manual verification, reopen a city with a qualifying note, compare its buildings with the prior visit, open the dated source, dismiss the reminder and refresh. Verify the city stays unchanged and the reminder stays hidden. A recent note or empty account should show no reminder.

## 3.3 · Small screens and journal access

If WebGL2 is blocked, the renderer fails, or the active context is lost, keep the journal mounted. Journal mode removes camera controls and provides full-height panels, numbered plot selection and a retry button. Switching display modes requires no provider call or database change.

Keyboard users can tab through the skills list and open a panel, use the handle with Enter or Space and close the panel with Escape. An open dialog handles Escape first. Touch users can drag the handle or tap it. On very short phones the panel uses the full display.

Offline Chrome component checks covered blocked WebGL, panel focus, keyboard expansion and touch dragging. Isolated layout fixtures checked the camera, reminder and dock at 320×568, 375×667, 390×844, 568×320, 667×375, 844×390 and 1024×768. Run the automated capability tests with `node --test tests/availability.test.ts`. Physical device checks and a signed-in walkthrough remain pending.
