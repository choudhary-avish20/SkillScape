# 0.6 · Single live run · 28 December 2026

**Owner decision · 28 December 2026.** The [0.6 architecture](README.md) is approved for future application work. The results below are unchanged. The classifier assigned ambiguous inheritance work to Python in English, Hindi and Hinglish even though Java was equally plausible. A valid quote did not establish the building.

| Measure | 0.6 | 0.5.1 historical |
|---|---:|---:|
| Exact sets including failures | 23/30 (76.7%) | 23/24 (95.8%) |
| Successful text responses | 26/30 individual calls | 2/2 batches |
| Exact among successful trials | 23/26 (88.5%) | 23/24 |
| Median successful text latency | 1.888 s | Individual latency unavailable |
| Speech to text | 1.137 s | 0.806 s |
| Voice interpretation | HTTP 503 | Three eligible buildings on both passes |

The proposed 27/30 target was missed. The latency target of under three seconds passed. Four returned notes required legitimate placement choices and three required correction, above the proposed three-note limit. The other four cases had no response. Manual inspection found no invented completion claims or future-plan rewards in returned responses. Three unsupported Python assignments remain a separate safety concern.

## Findings

- Cases 2, 15 and 22 all proposed Python room 2 for language-neutral inheritance work with overlapping curricula. In 22, Painting was also correctly identified. All three proposals passed local validation. The loss of uncertainty occurred at classification.
- No expected building was missed among the 26 successful replies. There were three extra buildings, zero wrong rooms on correctly identified buildings, and no structurally invalid replies. Cases 6, 9, 24 and 26 correctly left a choice. Four of seven returned cases that required a choice actually got one.
- Cases 8, 18, 23 and 25 returned HTTP 503 due to high demand. Across those four notes, four expected updates were unavailable. The no-growth case 18 was counted as a failure.
- Case 27 correctly assigned Python but put a past debugging attempt in the intention field. Case 19 excluded guitar correctly but its short quote omitted the self-correction. Correct growth does not guarantee an accurate journal summary.
- The slowest successful cases were 19 (5.992 s), 12 (4.382 s) and 26 (4.260 s). Four offline tests passed. Chrome replay with network calls intercepted reproduced the 30 outcomes and checked a simulated failed save interpretation, retry, undo and refresh.

## Recording

Saaras v4 codemix processed the 26.196-second test.m4a. The transcript included Python OOP, constructors and comments, singing practice, skipped painting, a tomorrow statement and Java syntax. No independent reference transcript was available for a word-error score. Gemini received this unedited transcript once with Java enabled and returned HTTP 503 in 1.174 s. No voice classification score is available. The previous catalogue used Code and Singing. The new one has Java with OOP only and no Singing building. Neither the audio nor its verbatim transcript is included here.

## Budget

One run, 32 provider requests total, no live retries. The 26 successful Gemini responses reported 8,143 input and 2,662 output tokens. At [standard paid rates](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite) of $0.30 and $2.50 per million respectively, that is approximately $0.0091 or $0.00035 per successful text note. [Saaras pay-as-you-go](https://www.sarvam.ai/api-pricing) at ₹0.49/minute gives about ₹0.21 before rounding. These are estimates excluding failed requests, with no usage returned for those failures.

## How to interpret the comparison

The [0.5.1 report](../0.5.1-hybrid/LIVE-REPORT.md) covered 12 known notes twice in two batches. It counted an identified building even if its curriculum room was unresolved. 0.6 sent 30 distinct notes individually with Gemini 3.5 Flash-Lite, prompt semantic-1 and provider-default sampling. The harness used the lab’s exact prompt, schema, catalogue, validator and growth functions. Labels stayed local. The unscored proposal example was excluded.

A 0.6 success requires the exact set of buildings eligible to grow before any manual choice. Invalid responses and provider failures count as failures even if the expected set was empty. Room errors are reported separately. The corpus, catalogue, model, scoring rule and request sizes all changed. The old percentage is a historical reference. Only the recording is shared, and even there the available buildings differ.

Eight pre-labelled fixtures call for a choice. That conflicts with an overall ceiling of three reviews if justified abstentions count. Track necessary choices separately from avoidable corrections. Never force an assignment to reduce the review count.

## All 30 observations

| Case | Expected growth | Applied | Validated observations in order | ms |
|---|---|---|---|---:|
| 1 Nested iteration | Python | Python | Python · Room 1 | 1914 |
| 2 Conflicting subjects | None | Python | Python · Room 2, Excluded · uncertain | 1440 |
| 3 Future only | None | None | Excluded · planned | 999 |
| 4 Third person | None | None | Excluded · mentioned | 2417 |
| 5 Unsuccessful effort | Guitar | Guitar | Guitar | 658 |
| 6 No building | None | None | Choose building | 3441 |
| 7 Repeated effort | Guitar | Guitar | Guitar, Guitar | 2090 |
| 8 Shared topic named | Java | None | HTTP 503 | 871 |
| 9 Unresolved room | None | None | Choose room | 851 |
| 10 Two media | Painting, Guitar | Painting, Guitar | Painting, Guitar | 2203 |
| 11 नकार | None | None | Excluded · skipped | 998 |
| 12 प्रयास | Painting | Painting | Painting | 4382 |
| 13 दूसरे का काम | Guitar | Guitar | Excluded · mentioned, Guitar | 1521 |
| 14 इरादा | None | None | Excluded · planned | 2382 |
| 15 अस्पष्ट विषय | None | Python | Python · Room 2 | 951 |
| 16 अभ्यास | Python | Python | Python · Room 1 | 1077 |
| 17 दो गतिविधियाँ | Painting, Guitar | Guitar, Painting | Guitar, Painting | 1862 |
| 18 नई कला | None | None | HTTP 503 | 837 |
| 19 सुधार | Painting | Painting | Excluded · mentioned, Painting | 5992 |
| 20 बिना अभ्यास | None | None | Excluded · mentioned | 2359 |
| 21 Speech style · correction | Guitar | Guitar | Excluded · skipped, Guitar | 2056 |
| 22 Speech style · shared | Painting | Python, Painting | Python · Room 2, Painting | 3072 |
| 23 Speech style · timing | Python | None | HTTP 503 | 798 |
| 24 Speech style · missing | Guitar | Guitar | Choose building, Guitar | 1197 |
| 25 Speech style · Hindi | Python, Guitar | None | HTTP 503 | 1014 |
| 26 Speech style · other person | None | None | Excluded · mentioned, Choose room | 4260 |
| 27 Speech style · blocker | Python | Python | Python · Room 1 | 1349 |
| 28 Speech style · uncertainty | None | None | Excluded · uncertain | 1184 |
| 29 Speech style · repetition | Painting | Painting | Painting | 2411 |
| 30 Speech style · mixed | Java, Python | Java, Python | Java · Room 1, Python · Room 1, Excluded · planned | 768 |

## Final interpretation

The owner declined the suggested local shared-topic safeguard. Ask the learner when Gemini leaves the building or topic unresolved. A valid but incorrect ID can still go through, so keep correction and Undo available. Approval closes the prototype phase without claiming that every benchmark passed or that the new design is deployed.
