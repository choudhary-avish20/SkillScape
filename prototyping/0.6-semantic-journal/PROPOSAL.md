# Prototype 0.6 — Semantic journal classification

**Approved architecture · 28 December 2026.** Use [the implementation guide](README.md) for the final contract and [the live report](LIVE-REPORT.md) for evidence. Gemini 3.5 Flash-Lite replaces only the classifier. Keep all other Sarvam responsibilities unchanged.

Can a learner speak or type a reflection, press **Save** once, and see the right buildings grow without sorting excerpts by hand?

## What we learned

[0.5](../0.5-hybrid-interpretation/LIVE-REPORT.md) matched the expected building set in 13 of 24 hybrid trials. [0.5.1](../0.5.1-hybrid/LIVE-REPORT.md) reached 23 of 24 across two batches of the same 12 known notes. Those scores allowed unresolved topics. They tell us little about new notes arriving one at a time.

In the Phase 2 trial, the learner reported no automatic assignments and too many review controls. The model labelled each clause by activity status while local rules chose the building. Prototype 0.6 gave Gemini the entire note and catalogue. Separate panels exposed model proposals, validation decisions and simulated growth.

## The learner experience

1. Type a note or record it with Saaras. Let the learner correct the transcript inline.
2. Save the original text immediately and close the journal. Process the saved entry in the background.
3. Animate each supported building update once. Show **Journal saved · Python and Painting updated · Undo**. Undo reverses growth and keeps the note.
4. Leave ambiguous activities in the journal with an optional **Choose building** action. Apply clear matches independently. If inference fails, keep the note and retry without duplicating growth.

### Example

> Aaj maine inheritance aur polymorphism padha, lekin multiple inheritance abhi bhi confusing hai. Shaam ko thodi watercolour blending practice kari. Guitar kal karunga.

With Python as the only building covering inheritance, the expected result is one journal entry with three linked observations.

| Building | Observation | Growth |
| --- | --- | --- |
| Python | Studied inheritance and polymorphism. Multiple inheritance remains confusing. | Yes |
| Painting | Practised watercolour blending. | Yes |
| Guitar | Plans to practise tomorrow. | No |

Repeat with Java also covering inheritance. The programming activity should stay unassigned unless the note identifies the language. Painting should still grow.

When the model returns no building for the inheritance attempt, ask “Was this Python or Java?” and offer **Leave pending**. If the model supplies a valid but incorrect ID, rely on learner correction or Undo. The proposed extra local ambiguity safeguard was explicitly declined.

## Experiment

Use a single Gemini classifier and compare its raw proposals, local validation and simulated growth. This supersedes the original three-provider comparison. Record exact model versions and settings before testing. Use synthetic notes and simulated buildings. Keep credentials server-side and exclude real journals from provider comparisons.

- **Input.** Give Gemini the unsplit note, skill descriptions, curriculum topics and temporary candidate IDs. Use the reviewed transcript for voice entries.
- **Output.** For each activity, return an exact supporting quote, status, candidate skill and topic IDs, progress, blocker and stated intention. Allow nulls. Distinguish practice, attempts, plans, skipped work, mentions and uncertainty.
- **Validation.** Check the response structure, quote presence, skill ownership and topic membership. Record model proposals, rejection reasons and final simulated updates separately. Keep fuzzy matching and keyword thresholds out of placement decisions.
- **Growth.** Count practice and genuine attempts, including unsuccessful ones. Never infer topic completion. Leave unresolved curriculum rooms pending. Group evidence by building and prevent duplicate updates on retry using the entry and building IDs.

## Original evaluation criteria

Label 30 unseen English, Hindi and Hinglish notes before testing. Include speech transcripts, overlapping curricula, indirect references, multiple activities, negation, other people's work, missing skills and future plans. Send each note individually to each provider. Freeze prompts for the run and count invalid responses as failures.

| Measure | Proposed target per model |
| --- | --- |
| Exact set of buildings eligible for growth, including empty sets | At least 27 of 30 |
| Invented achievements or growth for future plans | Zero |
| Notes needing a correction or placement choice | At most 3 of 30 |
| Median time from inference request to validated result | Under 3 seconds |

Also report wrong rooms, missed and extra buildings, justified abstentions, cost per note and slowest responses. Manually compare extracted claims with the note. An exact quote alone cannot establish that the learner did the work.

## Final decision

The owner approved 0.6 as the reference for future implementation after reviewing 23/30 exact sets, four unavailable text responses and three unsupported Python assignments. The 27/30 target was missed. Eight labelled cases legitimately required a choice, making a combined three-review ceiling unsuitable. Separate necessary clarification from avoidable correction.

Keep the single-save experience, learner resolution of unassigned work and independent updates for clear matches. No independent classifier or ambiguity check should second-guess Gemini. Preserve structural and evidence validation, ownership, undo and retry safety. Check data handling and event eligibility before deployment. The archive remains separate from every other branch.
