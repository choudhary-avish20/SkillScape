# Phase 3 · Returning to SkillScape

Phase 3 starts on `phase-3` at the Phase 2 merge `59df2e1`. The owner tests and commits changes. Keep live AI requests and end-to-end tests paused until explicitly requested.

## 3.1 · Production preparation

Use Node 24 and run `npm ci`, then `npm run check:deploy`. The check reads the shell environment and optional ignored `.env.local`. It runs type checking, offline fixtures and the production build. It verifies the home, sample and demo pages plus six server routes in the build manifest, then scans public assets and rendered pages for configured provider keys. It cannot verify live credentials, microphone access or email delivery.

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

## 3.4 · Replay my week

Open My journal → Replay my week. Select up to five distinct confirmed building updates in the rolling 168 hours, taking the latest from each skill before returning to the same skill. Present them chronologically. Skip deleted entries, undone notes and pending placements. A quiet week makes no request. No new journal entries or growth are recorded.

The server reloads the signed-in learner's selected rows. Sarvam 105B paraphrases each moment in the learner’s language mix. Resolve source keys locally, restore chronological order and reject verbatim sentences or missing sources. The source links allow the learner to verify generated claims. Use [Bulbul v3](https://docs.sarvam.ai/api-reference/text-to-speech/convert) with Shubh for one WAV per segment. A fresh narrated replay uses one metered 105B request and up to five additional speech calls billed to the learner's Sarvam account. The usage table records the script request, not individual speech calls. Keep the last successful response in tab memory while the selected content and key are unchanged. Refresh clears it.

Each clip ending advances the camera and caption. Reduced motion skips the camera animation. The dated button opens the source. Missing keys or provider failures leave a timed text tour. Missing 3D leaves the player available. Pause, skip, close and Escape control playback.

Offline checks covered filtering, source validation, partial audio failure, key handling, an isolated Chrome player with a synthetic WAV and in-memory reuse. Owner testing remains for live Sarvam, mixed-script versus Roman Hinglish pronunciation, camera timing, Safari audio and perceived duration. The 30–60 second target depends on the number and length of entries.

### Recap and narration follow-up

After two missing highlights errors, Summarize now requests a short prose recap from Sarvam 105B. Source notes lists the dated inputs for the recap as a whole. The older structured format still supports individual citations. Generated interpretations can be imperfect.

Two local replay attempts returned 502 before any usable clips reached the player. The original logs did not distinguish validation from transport errors. A later live check confirmed that the first fallback read excerpts verbatim. Malformed or truncated scripts now use a clearly labeled Activity only narration based on recorded skill activity. The fallback is never cached. Partial speech failures keep captions available and are excluded from the replay cache. Retrying incomplete playback can use additional provider credits. Server warnings identify the stage without including personal text, keys or provider response bodies.


Replay uses a single Sarvam 105B request for a connected narrative with one sentence per source key. Local weekdays come from entry timestamps and the browser time zone. Only confirmed topic completions are marked as milestones. Bulbul reads each segment. When a response omits a key, keep the other valid sentences and use varied activity wording for that segment alone. The Activity only label identifies these substitutions. Live output quality remains for owner verification.

## 3.5 · Sample city

Open /sample directly, choose Explore sample city on the welcome page or use the link in City settings. The signed-in link opens a separate tab so the real journal and in-memory keys can stay open. Sample city has its own fictional history and does not require authentication, database access or provider keys. New accounts still start empty.

For the walkthrough, open Python and compare the last two entries about double-counting baskets. Open a dated source from the captioned replay. Choose Try an entry, select a building and write a practice note. The new room and note last until reload. The sample uses manual placement and text playback only.

The owner confirmed weekly replay works. Summarize remains unreliable in live use and is deferred. Production checks and the walkthrough are pending.
