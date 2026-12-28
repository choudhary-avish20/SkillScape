# 0.5 · Hybrid journal interpretation

**Implemented for joint testing. Verdict pending.** Run `npm ci`, `npm test` and `npm run dev` here with Node 24+. Open http://127.0.0.1:3045. The first example is a synthetic development replay. The 12 labelled cases remain unscored. No acceptance threshold has been chosen.

Try Overlap, No OOP, reversing the catalogue and breaking the final excerpt. Replay restores the labelled activities. Live buttons each send one request using the server-only key from `../0.4-sarvam/.env.local`. Upload a short audio clip for transcription. Review the text before running either pipeline. Compare repeated outputs before editing the reflection, which clears run history. Prices use an optional user-supplied blended rate. Speech is timed separately.

Baseline prompt and validator frozen from Phase 2.3 at `482510a` with a local topic type. Hybrid prompt, matcher, aliases and fixtures are v1. The 0.45 support and 0.16 gap settings are experimental ranking parameters. Manual evaluation of errors, review burden, cost and latency is pending.

## Original proposal

 Keep Phase 2.3 unchanged. Application work can start only after the owner sets the acceptance thresholds, reviews the results and approves integration. Never merge the prototype archive into main.

## What we want to learn

Can we recover every practised activity in a mixed-language reflection, assign the right building when there is enough evidence, and explain uncertainty when there isn't?

The current Sarvam 105B call extracts activities, chooses skills and topics, copies evidence and summarizes progress together. In one live test the app received no matches. Another response failed validation, and the logs couldn't identify the failing field. Both outcomes left the learner without useful suggestions. Separating these decisions lets us test where errors occur and keep valid activities when another one fails.

**Recommendation:** Start with one language-model call for activity extraction followed by a local, deterministic matcher. Compare it with the current pipeline on identical inputs. Add another model only if measured failures justify its cost.

## Suggested components

| Component | First prototype | Reason |
| --- | --- | --- |
| Lab | Standalone TypeScript and Next.js page following 0.4 Sarvam | Compare two pipelines side by side without touching the city |
| Input | Typed text or Saaras v4 in codemix mode, followed by transcript correction | Both pipelines receive exactly the same reviewed text |
| Activity extraction | Sarvam 105B with structured JSON and no skill catalogue | Preserve activities even when the learner has no corresponding building |
| Validation | TypeScript runtime checks per activity, with a separate check for the response envelope | Isolate malformed items and identify the failing rule |
| Matching | Unicode normalization, curated aliases, phrase matching and TF-IDF cosine similarity over skill and topic descriptions | Reproducible ranking with visible reasons and no labelled training set |
| Test harness | JSON fixtures, Node test runner, mock responses and opt-in live calls | Replay boundary cases cheaply and measure actual model variation separately |
| State | In-memory mock skills, curricula and proposed placements | No Supabase writes, construction changes or production credentials |

Use a server-only lab API key for approved live runs. Discard audio after transcription. Keep personal reflections out of fixtures and logs. Use synthetic data for saved examples.

## Proposed flow

1. **Capture once.** Preserve the original transcript and the learner's corrected text separately. The corrected text is the source of evidence. Record whether the learner selected all skills or a specific building.
2. **Extract independent activities.** Ask Sarvam to identify each action, its status, a short literal excerpt, progress, difficulty and any stated next step. Separate clauses even when speech lacks punctuation. Keep plans, skipped activities, mentions and uncertain statements distinguishable. Do not ask the model for building IDs, rooms or scores.
3. **Validate each activity.** Verify field types, status and supporting text. Allow whitespace and Unicode normalization only when the excerpt maps back to a literal source span. Keep the original span. Flag unsupported items separately. If the entire JSON envelope is unreadable, preserve the draft and offer manual review. Distinguish an empty result from a parsing failure.
4. **Filter for practice.** Count studying, attempts and difficulty during actual work. Exclude negations, plans, mentions and general feelings without an attempt. Keep excluded activities visible in the lab so false positives are easy to spot.
5. **Rank candidates locally.** Index each skill with its name, aliases, units and topic titles. Match each eligible activity independently using its excerpt and extracted action. Keep Hindi, Roman Hindi and English variants in a small, versioned alias list. Start with exact phrases, then compare TF-IDF ranking. Preserve negation words. Avoid fuzzy matching short programming names such as C and R.
6. **Resolve uncertainty.** Show the top candidates, matched terms, scores and gap between first and second. A score is a ranking signal, not a probability. Tune minimum support and the required gap on development examples. Weak support means unassigned. Close matches require user choice. A clear skill with an uncertain topic still needs topic selection. Never default to the first room.
7. **Preview the result.** Show accepted, disputed, excluded and unmatched activities with reasons. Allow corrections and rejection. Group activities assigned to the same building to avoid duplicate growth. Resolve topic IDs and rooms from the mock catalogue. Simulate confirmation only. Topic completion remains explicit.

### Example extraction

Synthetic input — “आज painting में brush strokes सीखे, blending मुश्किल थी। कल Java देखूंगा।”

```json
{
  "activities": [
    {
      "action": "Learned brush strokes",
      "status": "practised",
      "evidence": "आज painting में brush strokes सीखे, blending मुश्किल थी",
      "progress": "Practised brush strokes",
      "blocker": "Blending was difficult",
      "intention": ""
    },
    {
      "action": "Explore Java",
      "status": "planned",
      "evidence": "कल Java देखूंगा",
      "progress": "",
      "blocker": "",
      "intention": "Explore Java tomorrow"
    }
  ]
}
```

The matcher should suggest Painting for the first activity. The second stays visible as a plan and earns no construction.

### Regression case from Phase 2.3

Use synthetic variants of a long mixed-language note with four available skills — Code, Python, Painting and Singing.

| Activity | Expected handling |
| --- | --- |
| Studied classes and inheritance | Surface a matching Python OOP topic when present. If Code is equally plausible, ask. With no matching Python topic, consider Code. Never credit both for the same work. |
| Might explore Java later | Future intention, no growth |
| Played guitar for an hour | Actual practice, unassigned. Never substitute Singing. |
| Learnt painting strokes while finding painting difficult | Suggest Painting and preserve the blocker |

Repeat with the curriculum changed, the candidate order shuffled and one activity malformed. An invalid painting excerpt should leave the programming activity available.

## Experiments in order

1. **Baseline.** Freeze the existing Phase 2.3 prompt and validator version. Record the output before confirmation. Compare proposed matches independently of the application's one-building save limit.
2. **Extraction alone.** Compare extracted activities and statuses against human labels. A matcher cannot recover an activity the extractor missed.
3. **Matching alone.** Feed human-labelled activities to the matcher. Compare exact phrases and aliases against the same matcher with TF-IDF. Short or overlapping catalogues may give weak scores.
4. **Combined pipeline.** Run the same corrected texts through both systems. Report errors by stage. Test voice separately to distinguish transcription mistakes from interpretation mistakes.
5. **Optional experiments.** If paraphrases remain a major source of misses, test multilingual embeddings with cosine similarity. If close matches persist, compare user choice with a second Sarvam call restricted to the excerpt and shortlisted candidates, including an abstain option. Evaluate each addition separately. Defer supervised classifiers and personal correction history until enough labelled examples exist.

## Acceptance plan

Start with the planned 12 labelled English, Hindi and Hinglish cases. Include mixed scripts, future plans, negation, self-corrections, missing skills, repeated activities, overlapping curricula and out-of-order topics. Label expected activities, exclusions, acceptable placements and cases requiring clarification before running either system. Keep tuning examples separate from the scored set. Repeat live cases to expose variability and report individual failures alongside totals.

| Measure | How to report it |
| --- | --- |
| Exact skill sets | Reflections with the complete expected set and no extra skills / scored reflections |
| Attribution errors | Missed practice, wrong buildings, invented achievements and incorrect topic placements counted separately |
| Uncertainty | Correct abstentions, unnecessary manual choices and confident wrong suggestions |
| Resilience | Valid activities retained after injecting a malformed sibling, plus whole-response failures |
| Consistency | How often repeated runs agree on activities and assignments |
| Cost and speed | Calls, tokens, estimated cost and elapsed time per reflection, with speech measured separately |

The Phase 2 roadmap proposed 11 of 12 exact skill sets and zero invented achievements. Those figures are reference points only. **The owner's thresholds for 0.5 are pending.** Agree on quality, acceptable review burden, latency and cost before scoring. A better average than the baseline alone cannot authorize integration.

**Decision record for later:** record the fixture version, prompt and matcher versions, thresholds, measured results, failed examples and owner verdict. If any required threshold is missed, iterate in the lab. If all pass, obtain explicit approval before planning application changes.
