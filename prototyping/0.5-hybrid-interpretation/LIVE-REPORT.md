# SkillScape 0.5 · Live evaluation

28 December 2026 · Owner verdict pending

**Recommendation — iterate before integration.** The local matcher handled the labelled examples, but neither live pipeline reliably separated activities, practice and uncertainty. Keep confirmation manual.

## Paired trials

Each trial ran 12 synthetic notes once through each pipeline with the same reviewed text. Case 7 used overlapping curricula. Exact means the proposed building set matched the labels before confirmation. A building with an unresolved topic counts as a proposal. Ambiguous cases require no automatic assignment. An invalid response always fails. A correct set can still hide a wrong status, missing activity or unsupported progress claim.

| Run | Pipeline | Exact sets | Invalid replies | Median | Mean | Total tokens |
|---|---|---:|---:|---:|---:|---:|
| 1 | baseline | 5 / 12 | 0 | 264.5 ms | 289 ms | 7337 |
| 1 | hybrid | 4 / 12 | 6 | 3501.0 ms | 4768 ms | 20064 |
| 2 | baseline | 6 / 12 | 0 | 284.5 ms | 281 ms | 7380 |
| 2 | hybrid | 9 / 12 | 1 | 562.5 ms | 1021 ms | 5621 |

## Individual proposals

A dash indicates no assignment. A question mark indicates a missing topic. The expected column includes activities that require abstention.

| Case | Expected | Baseline 1 | Hybrid 1 | Baseline 2 | Hybrid 2 |
|---|---|---|---|---|---|
| 01 · Mixed scripts | Painting | Painting | Painting, Unassigned | — | Painting |
| 02 · No practice | Exclude | — | Invalid JSON | — | — |
| 03 · Missing building | unassigned | Painting | Invalid JSON | Painting | Unassigned |
| 04 · Repeat | Singing | Singing | Invalid JSON | Singing | Singing |
| 05 · Correction | Singing | — | Singing | Singing | Singing |
| 06 · Later unit | Python/oop | Python/oop | Python/oop | Python/oop | Python/oop |
| 07 · Shared topic | choice | Python/oop | Invalid JSON | Python/oop | Invalid JSON |
| 08 · Mention | Code | Python/loops | Python/?, Code | Python/loops | Python/?, Code |
| 09 · Hindi | Painting, Singing | Painting, Singing | Choose building | — | Choose building |
| 10 · Uncertain topic | Python/? | — | Invalid JSON | Python/loops | Python/? |
| 11 · Difficulty | Python/loops, Painting | — | Invalid JSON | Python/loops, Painting | Python/loops, Painting |
| 12 · Unclear | Exclude | Code | Unassigned | Singing | — |

Baseline returned identical proposed building sets in 6 of 12 pairs with failures counted as non-agreement.

Hybrid returned identical proposed building sets in 6 of 12 pairs with failures counted as non-agreement.

## Usage

63 live requests included 48 paired fixture calls, 10 development comparisons, two diagnostic repeats, one transcription and two transcript interpretations. Chat used 52,383 reported tokens. At [Sarvam pay-as-you-go rates](https://www.sarvam.ai/api-pricing), pricing all tokens at the higher ₹25 per million output rate plus 26.196 seconds at ₹0.49/minute gives roughly ₹1.52 before taxes or rounding. This is a conservative estimate. The lab reports aggregate tokens only. Times measure provider calls, excluding UI and local matching.

## Where the failures occurred

Across the two runs, baseline proposed the exact set 11/24 times and hybrid 13/24. Hybrid matched 13 of its 17 readable replies. Seven failures each consumed 3,129–3,134 total tokens, consistent with reaching the 3,000 output token limit plus input. The lab does not expose finish reasons, so truncation is suspected. No automatic retries were used. An extra diagnostic repeat of case 2 returned both statuses correctly.

- **Unsupported claims.** Hybrid called practice “completed” in case 6 and “100%” in case 10 on run 2. In case 8 it attributed the sister’s Python study to the learner in both runs. Baseline assigned debugging to Python loops and treated uncertain or emotional statements as practice in case 12. Literal excerpt validation alone cannot establish who did the work or how much they accomplished.
- **Misses.** Baseline missed both real skills in case 11 on run 1 and case 9 on run 2. In case 9, hybrid used evidence covering both activities, making the placement ambiguous even when separate actions came back.
- **Wrong placements.** Baseline credited Painting for guitar twice and selected Python OOP in both shared-topic trials. It guessed Loops from generic Python practice on run 2. Hybrid left that topic open but mislabeled tomorrow’s Java plan as an attempt in case 1 on run 1.
- **Review burden.** Of 17 readable hybrid trials, cases 1, 8, 9 and 12 on run 1 and 3, 8, 9 and 10 on run 2 had at least one unresolved activity. Some abstentions were appropriate. The seven unreadable replies required full manual review or another call.

## Four-activity development example

| Configuration | Baseline | Hybrid |
|---|---|---|
| Standard | Empty | Unreadable JSON |
| Same input again | Python OOP, Code for guitar, Painting | A single programming action assigned to Painting because its evidence spanned the whole note |
| Reverse order | Empty | Empty |
| Overlapping OOP | Picked Code and Painting without asking | Unreadable JSON |
| No Python OOP | Code and Painting, with guitar inside the painting excerpt | Empty |

An additional hybrid diagnostic produced six activities for the four clauses. Model variation prevents attributing differences to catalogue order alone. The hybrid extractor never receives that catalogue.

**Local controls.** With labelled actions, the matcher produced the expected decisions on all 12 cases. Reversing the catalogue or disabling TF-IDF changed no decisions. Standard placed the programming clause in Python OOP, overlap asked for a building, and removing OOP yielded Code. Breaking the painting excerpt retained all three valid siblings. These fixtures reuse the literal clause as the action, an easier task than live interpretation. All three Node tests passed.

## Voice trial

Saaras v4 codemix transcribed the 26.196-second test.m4a in 749 ms. The same unedited text went to both systems. It contained Python OOP, constructors and comments, singing practice, skipped painting, a tomorrow statement and Java syntax. There was no reference transcript for a word-error score. No audio or verbatim personal transcript is included in this report.

| Pipeline | Interpretation time | Tokens | Result |
|---|---:|---:|---|
| Baseline | 743 ms | 767 | Python OOP and Singing. Missed Java. |
| Hybrid | 1,032 ms | 474 | Singing and Code ready. Python needed a topic. Constructors/comments and Java syntax remained unassigned. |

Both avoided crediting Painting. Hybrid omitted the tomorrow statement. Its ready-to-confirm preview would omit Python pending review. The distinction between “object oriented programming” and the catalogue’s “Object orientation” merits a focused alias test.

## Next experiment

1. Capture finish reason and input/output token counts. Test shorter bounded activity objects and distinguish malformed replies from empty results.
2. Require learner attribution, clause-sized evidence and direct support for progress. Leave uncertain progress blank. Show uncertain cases for review.
3. Compare OOP aliases and same-skill clause linking against the unchanged matcher. Retain the current cases as regression checks and add fresh held-out notes before deciding on integration.

No automatic pass or rejection. No application changes or journal writes.
