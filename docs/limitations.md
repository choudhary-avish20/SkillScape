# Known limitations and recovery

## What to expect during a demo

| Condition | Behavior and recovery |
| --- | --- |
| No provider keys | Type a note and assign its practice manually. Weekly replay uses captions. Add keys through **City settings → AI keys**. |
| Summarize is unavailable | Live requests have failed even with a working Sarvam key. This issue is deferred. Open the dated notes directly or use **Replay my week** for recent confirmed activity. |
| Placement is missing or wrong | The original note remains available. Review the supporting text, change the placement, undo growth or retry. Plans and skipped activities should not add rooms. |
| Narration is incomplete | A missing script segment may use a short activity description labeled **Activity only**. If speech fails, captions and source links remain available. Pronunciation can vary with language mixing. |
| No recent entries | Replay needs active building updates from the last seven days. A saved but unassigned note does not qualify. The fictional demo includes recent activity. |
| Microphone or 3D unavailable | Allow microphone access on HTTPS or localhost, or type instead. Journal mode keeps skill management and history usable when WebGL2 is unavailable. |
| Refreshing the demo | The demo resets to fictional history and clears its keys. Use the signed-in journal to keep personal progress. |

## Practical limits

- The recorder stops after 29 seconds. The transcription route accepts up to 4 MiB of audio. Reflections and transcripts are limited to 12,000 characters each.
- PDF import checks for a PDF up to 15 MiB. Hosting limits can reject smaller uploads. Try a shorter document or enter the curriculum manually. Review extracted topics before recording the first practice, which locks the plan.
- Summarize defaults to seven recent notes and accepts up to 20 selected notes totaling 24,000 characters. Weekly replay instead selects up to five moments by time and skill.
- Signed-in usage reservations are limited to six per minute and 60 per rolling 24 hours. Failed requests can consume a reservation. One narrated replay may make one script request and up to five speech requests. Provider billing and quotas are separate. Demo calls use the visitor’s keys without the account usage ledger.
- An account’s deleted notes are available for restoration for 30 days. The access window does not guarantee immediate physical deletion afterward.
- A six-floor skyline is a visual cap. Further practice still contributes to the journal and room details. The return reminder can surface an older difficulty the learner has already resolved.

## Data and verification boundaries

Use fictional examples in the public demo. AI features transmit relevant content through SkillScape’s server to the selected provider. In-memory keys and temporary demo data do not imply that providers discard their own request records. Never paste a provider key into a journal entry.

Offline tests use synthetic input, mocked provider responses and an in-memory database. They cannot establish live quotas, model accuracy, delivery of sign-in emails or compatibility with every microphone and graphics device. Confirm important claims against the original dated notes.
