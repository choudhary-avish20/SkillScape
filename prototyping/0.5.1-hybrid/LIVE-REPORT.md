# 0.5.1 vs 0.5 · Live evaluation

**Recommendation: keep 0.5.1 for further testing.** It recovered both programming activities from the recording and reduced unsupported assignments. The next decision needs unseen examples and individual requests.

| Metric | [0.5 hybrid](../0.5-hybrid-interpretation/LIVE-REPORT.md) | 0.5.1 hybrid |
|---|---:|---:|
| Exact building sets, first pass | 4/12 | 12/12 |
| Exact building sets, second pass | 9/12 | 11/12 |
| Combined | 13/24 (54.2%) | 23/24 (95.8%) |
| Same proposed set on both passes, failures excluded from agreements | 6/12 | 11/12 |
| Unreadable replies | 7/24 single requests | 0/2 batch requests |
| Activity status after safeguards | Not recorded separately | 19/20 then 18/20 |

The 41.7 percentage point difference uses unrounded counts. Exact sets use the previous definition, including Python when its topic remains open. Abstention is expected for ambiguous and missing buildings. These are regression results on known examples. The splitter and safeguards were developed using these fixtures. Batch context differs from 0.5 and the standalone UI. Two valid envelopes cannot establish a production failure rate.

## Cases

| Case | 0.5.1 decisions across both passes |
|---|---|
| 1 Mixed scripts | Painting and excluded Java. Practice instead of attempt on both passes. The difficulty remained in literal evidence. |
| 2 No practice | Skipped singing and future painting excluded. |
| 3 Missing building | Guitar unassigned both times. |
| 4 Repeat | Both Singing clauses retained and grouped. |
| 5 Correction | Singing correctly suggested once. On pass two, “actually singing practice ki” was marked planned and excluded. |
| 6 Later unit | Python OOP, room 2. |
| 7 Overlap | Asked for a building both times. |
| 8 Mention | Sister’s study excluded. Debugging went to Code. |
| 9 Hindi | Both Painting and Singing. |
| 10 Generic Python | Asked for the topic. No percentage claim. |
| 11 Difficulty | Python loops and Painting. The blocker remained visible. |
| 12 Unclear | Excluded both speculation and feelings. |

Progress fields can only quote source spans. No generated completion or percentage claim appeared. Literal evidence can still be misclassified. This version trades generated summaries for traceability.

## Development controls

Both passes placed Python OOP and Painting, excluded the Java plan and left guitar unassigned. Replaying those outputs locally with overlap asked for a building. Removing OOP selected Code. Invalidating the last excerpt retained three valid siblings. Catalogue reversal and disabling TF-IDF changed no decisions. These controls used the same extracted replies, isolating matcher behavior.

## Audio and credit budget

One fresh Saaras v4 codemix transcription of test.m4a took 806 ms. Both passes used that same unedited transcript. Compared with 0.5, Python now resolved to OOP, the constructors/comments clause linked to that activity, and Java syntax mapped to Code. Both runs retained Singing and excluded skipped Painting and future activity. The grouped preview contained three buildings instead of two ready placements and an unresolved Python topic. This assesses downstream interpretation. There is no independent reference transcript for measuring word errors.

Exactly three paid requests, no retries. Both Sarvam 105B batches included all 12 cases, the development note and the recording transcript. The first took 1,065 ms with 492 input and 268 output tokens. The second took 888 ms with 492 input and 293 output tokens. Both ended normally. Total chat usage was 1,545 tokens. Per-note latency and savings cannot be inferred from these batches. No baseline calls were repeated.

Five local tests and the production build passed. Future checks should include unseen mixed-language corrections, other speakers, longer unpunctuated speech and ambiguous programming terms. Owner approved 0.5.1 on 28 December 2026. See the [implementation guide](README.md) for the approved approach and remaining application checks.
