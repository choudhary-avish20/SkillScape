# Phase 3 · Returning to SkillScape

Phase 3 starts on `phase-3` at the Phase 2 merge `59df2e1`. The owner tests and commits changes. Keep live AI requests and end-to-end tests paused until explicitly requested.

## 3.1 · Production preparation

Use Node 24 and run `npm ci`, then `npm run check:deploy`. The check reads the shell environment and optional ignored `.env.local`. It runs type checking, offline fixtures and the production build. It verifies the home page and four server routes in the build manifest, then scans public assets and rendered pages for configured provider keys. It cannot verify live credentials, microphone access or email delivery.

Run `npm start -- -H 127.0.0.1 -p 3000` and open http://localhost:3000. Restart after rebuilding. Use `npm run dev` instead for hot reload.

## First Vercel deployment after owner testing

1. Decide which Supabase project the deployment should use. A new project needs the SQL migrations in timestamp order. Reusing skillscape-dev shares its accounts, notes and city data.
2. After the owner commits and pushes, import the SkillScape GitHub repository into Vercel. Choose the repository root, Next.js and the existing `npm run build` command. Keep production on main. The independent prototyping branch is outside the application.
3. Configure the four variables in `.env.example` before building. The Supabase URL and publishable key are browser settings. Keep SARVAM_API_KEY and GEMINI_API_KEY server-only. Only configure secrets in trusted deployment environments. Public settings are embedded at build time.
4. Allow the exact deployed HTTPS origin in Supabase Auth redirect URLs. Keep http://localhost:3000 for local development. Sign-in links use the requesting origin. Verify the production site URL before inviting users.
5. Check the signed-out landing page, then test sign-in and reopening the existing city. Record any upload or runtime limits affecting voice and PDF imports. Reserve live provider checks for explicit approval.

The current retrospective is a dated text summary in My journal and building history. Narration and synchronized building highlights belong to Replay my week. Deployment and hosted verification remain open.
