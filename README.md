# SkillScape

*Your city tells your story.*

SkillScape is a learning journal that grows into a miniature 3D city. Each skill gets a building on a floating island. As you record what you practised, the building grows. The idea is to let you pick a building months later and read the notes behind each floor.

A taller building reflects time spent practising and reflecting. It doesn't certify mastery. A difficult session counts, and taking a break leaves your city intact.

## Prototype archive

Prototypes 0.1–0.4 and 0.5.1 passed user review. The 0.5 experiment remains available for comparison. This branch is a standalone archive. **Never merge `prototyping` into `main`.**

| Prototype | What to try |
| --- | --- |
| [0.1 World](prototyping/0.1-world/) | Change the seed, rotate the island and select a plot. |
| [0.2 Architecture](prototyping/0.2-architecture/) | Compare three styles and their variants on one plot. |
| [0.3 Construction](prototyping/0.3-construction/) | Simulate entries and try a later unit first. |
| [0.4 Sarvam](prototyping/0.4-sarvam/) | Transcribe mixed speech, extract skills, parse a syllabus and listen to a Hinglish recap. |
| [0.5 Hybrid experiment](prototyping/0.5-hybrid-interpretation/README.md) | Compare direct assignment with activity extraction and local ranking. |
| [0.5.1 Approved implementation guide](prototyping/0.5.1-hybrid/README.md) | Port clause classification, evidence checks, local placement and learner review into Phase 2. |

## Try the construction prototype

The [construction demo](prototyping/0.3-construction/) uses simulated journal entries to explore how buildings grow. Earlier prototypes focus on [the island and camera controls](prototyping/0.1-world/) and [building designs](prototyping/0.2-architecture/).

With Node.js and npm installed, run these commands from the project root.

```sh
cd prototyping/0.3-construction
npm ci
npm run dev
```

Open the local URL printed by Next.js. Use the entry controls to compare freeform practice with progress through a curriculum. Run `npm test` in the same directory to check the prototype logic.

## Try the Sarvam lab

In `prototyping/0.4-sarvam`, run `npm ci` and `npm test` for mock checks without credits. For live testing, create a local `.env.local` file containing `SARVAM_API_KEY=your_key_here`. Replace the placeholder with your key, then run `npm run dev` and open [the lab](http://127.0.0.1:3044). Live requests send the selected input to Sarvam and can use credits.

## From practice to a city

The planned journal experience starts with a skill, a plot and a building design. You can bring a syllabus or start with a single note.

Imagine you're learning Rust and record “Aaj ownership samajh aa gaya, but mutable references mein abhi bhi confusion hai.” SkillScape would keep your original words and suggest a summary you can edit. Ownership clicked today. Mutable references are still confusing. Confirming the entry would grow your building, even with that question open.

## What's next

1. **Save the journal.** Each confirmed entry should update its building once and survive a refresh.
2. **Add voice and text capture.** Use Sarvam to organize multilingual notes and turn a syllabus into a plan you can review. You choose what to learn next.
3. **Make it easy to look back.** Open dated entries from a building or replay a narrated week with links to the original notes.
