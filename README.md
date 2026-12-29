# SkillScape

**The learner journals. The AI understands. The city grows.**

[Try the judge demo](https://skill-scape-xi.vercel.app/demo) · [Open a personal journal](https://skill-scape-xi.vercel.app/) · [Browse the sample city](https://skill-scape-xi.vercel.app/sample)

Sarvam Year-End Hackathon 2026 · **Learn a New Skill**

It’s easy to remember that nested loops felt confusing and forget the day they finally clicked. SkillScape turns a learner’s own reflections into a 3D city. Each building represents a skill. Open one to read the dated practice that built it.

A learner can speak in Hindi, English or Hinglish, mention several skills in one entry, and correct the transcript before saving. Practice and genuine attempts can grow buildings. Plans and skipped activities stay in the journal. Time away never shrinks the city.

## A two-minute tour

[Start at /demo](https://skill-scape-xi.vercel.app/demo). No account is required. Choose **Explore without keys** to try the whole tour manually. The city starts with four skills and 29 fictional reflections. Refreshing clears your changes and keys.

1. **Find the turning point.** Open **Skills → Python**. Compare the two latest notes. The learner counted a basket twice, drew the baskets on paper and finally got the totals to match.
2. **Add a reflection.** Close the building, choose **Journal entry**, paste the example below and select **Save**.
3. **Watch what grows.** With Gemini, look for updates to Python and Guitar. Painting was skipped and Hindi is a plan. Without a key, open **Saved · Place practice**, choose **Assign practice manually** and select Python. Open the building to see the dated entry.
4. **Replay the week.** Choose **My journal → Replay my week**. Follow the highlighted buildings and open a dated source. Sarvam adds narration. Without a key, the tour uses captions.

> Aaj Python mein nested loops se do baskets ka total nikala. Guitar pe G se C chord change practice kiya. Painting nahi ki. Kal Hindi padhunga.

For voice input, add a Sarvam key, choose the microphone beside **Journal entry**, record a short reflection and select **Transcribe**. Check the wording before saving.

## What the AI does

| Feature | Integration | Learner control |
| --- | --- | --- |
| Mixed-language voice notes | Sarvam Saaras v4 transcribes speech in codemix mode | Correct the text before saving |
| Skill and topic placement | Gemini 3.5 Flash-Lite identifies activities and supporting excerpts | Resolve ambiguous matches, assign manually or undo growth |
| Curriculum import | Sarvam Document AI extracts PDF text. Sarvam 105B proposes units and topics | Review and edit before the first practice locks the plan |
| Weekly replay | Sarvam 105B writes short segments. Bulbul v3 reads each one | Pause, skip or open the source reflection |
| Summarize | Sarvam 105B drafts a recap of selected notes | **Experimental.** Live requests can fail. Weekly replay works independently |

**Bring your own keys.** Enter either key in the demo dialog or under **City settings → AI keys**. AI requests pass the relevant key and feature inputs through the app server to the provider. Provider charges may apply. SkillScape keeps keys in tab memory and clears them on refresh or sign-out. Manual journaling needs neither key.

## Choose a mode

| Route | Experience | What persists |
| --- | --- | --- |
| [/demo](https://skill-scape-xi.vercel.app/demo) | Judge playground with optional AI and fictional history | Changes last until refresh or reset |
| [/](https://skill-scape-xi.vercel.app/) | Personal city with email sign-in and an empty first run | Supabase stores the account’s journal and city |
| [/sample](https://skill-scape-xi.vercel.app/sample) | Lightweight preview with manual entries and text replay | Temporary sample changes only |

## Run locally

Use Node.js 24 and npm. The demo and sample work without Supabase configuration.

```sh
npm ci
npm run dev
```

Open [localhost:3000/demo](http://localhost:3000/demo). For the personal journal, apply the [Supabase migrations](supabase/migrations/) in timestamp order to a fresh development project. Enable email sign-in and allow `http://localhost:3000` as an authentication redirect. Copy [.env.example](.env.example) to `.env.local`, set the Supabase URL and publishable key, then restart the server. Keep provider keys out of the file.

Run `npm test` for offline tests, including mocked providers and in-memory database checks. With the two Supabase settings configured, `npm run check:deploy` also checks types, builds production assets and verifies the route manifest. It does not test live provider credentials.

## Technical notes

- [Architecture and AI data flow](docs/architecture.md) covers placement, construction, replay and storage boundaries.
- [Known limitations](docs/limitations.md) covers provider failures, device support, usage limits and recovery.
- [Phase 3 engineering notes](docs/phase-3.md) record deployment and testing decisions.
