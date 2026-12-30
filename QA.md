# Socrates test notes

## Additional RSI testing

Socrates now asks which meaning the learner intends when a new chat begins with “What is RSI?” The choices cover the Relative Strength Index in finance, repetitive strain injury and recursive self-improvement in AI. Context can resolve a follow-up without another question.

The first run guessed a financial meaning, skipped the numeric result, restated the Gujarati question, and attributed wrist pain to a specific cause without enough evidence. The revised delivery logic handles these examples with a clarification, a calculated board and appropriately qualified health information. The test set combines authored responses and live Sarvam output. It is a regression check, not a blind test of the underlying model.

| Check | Result |
| --- | --- |
| Nine turns in English and Gujarati | Passed the intended domain, language, numerical and beginner follow-up checks. |
| Fourteen routing cases | Passed, including spoken initials, alternative meanings and a topic switch. |
| Numerical grid | 1,681 pairs from 0 through 4 in increments of 0.1 agreed with the reference formula within 0.0051 points. Three invalid inputs were rejected. |
| Eight numerical reply texts and four additional follow-ups | Matched the board, including zero loss, equal averages, reversed input order and Gujarati digits. These were text checks, not twelve microphone tests. |
| English and Gujarati browser tests | Passed at widths of 320, 375 and 1,280 pixels. Tested sliders, swapping, equalizing, reset, a flat input, reopening after reload and the evaluation export. |
| Existing browser regression and routing suite | Passed, including other subjects, chat isolation, deletion and feedback. A 720 ms pause in a comparison produced a single question. |

The financial board accepts smoothed average gains and loss magnitudes. With gains of 2 and losses of 1, RSI is 66.67. Swapping gives 33.33. Equal positive values give 50. When both are zero, the formula is undefined and the board shows a dash. Some charting platforms apply their own convention there. The board uses illustrative values, does not load real market data, and cannot predict a reversal.

### Voice replay

The browser sent synthetic microphone audio to the live speech service. The second turn followed a reload and reopening the saved chat. Both replies and the original board context stayed together. The recognizer heard “the stock market won” in place of “the stock market one.” The turn detector now handles that homophone in a clarification. The transcript retains the original recognition output.

| Fixed English sentence | First test | Final test |
| --- | ---: | ---: |
| Clarifying “What is RSI?” | 1.346 s | 0.738 s |
| Beginning the market definition after reload | 2.344 s | 0.803 s |

Final timings use prepared Sarvam audio for the clarification and first sentence of the definition. They measure the last voiced input frame to the first scheduled output sample in Chromium. They are individual observations, not estimates for arbitrary questions. Further generated explanations can take longer.

## Voice timing

Chromium replayed synthetic speech through the app’s microphone path, live Sarvam recognition, CopilotKit and the browser audio scheduler. Each result is a single observation from this workspace, measured from the last voiced 50 ms input frame to the first scheduled output sample above 1% amplitude. Device output latency and the learner’s network will affect what they hear. The build does not meet a general one-second response target.

| Case | First audio | Path |
| --- | ---: | --- |
| Gujarati introduction, original run | 4.098 s | Full generation, additional wait at speech boundary |
| Gujarati introduction, final replay | 0.856 s | Prepared first sentence, then a guided pixel exercise |
| How does gravity work? | 0.826 s | Prepared opening with live continuation |
| How does gravity change speed in free fall? | 2.520 s | Fresh response |
| Gujarati uncertainty after reopening the saved lesson | 2.877 s | Live follow-up with board-aware guidance |

A separate test inserted 720 ms of silence after an incomplete comparison. The two parts arrived as one complete question about Earth and Moon gravity. Pause behavior varies with phrasing and noise. Cues follow speech segments. The app does not perform word-level alignment.

## What the tests caught

- A neural-network request could reach a fixed English attention example. The library and recipe demo has been removed. The beginner exercise uses a 3 × 3 image and editable input values, followed by two feature scores and a prediction. It is a small classifier with hand-picked weights. Backpropagation has a separate explanation.
- One model answer changed languages, one repeated the question, and a probability example contradicted its arithmetic. The delivery layer checks for language drift and non-answers. A worked rain-forecast example derives its values from the selected prior and the same error rates as the diagram.
- The initial preview process could not write the database under its home directory. The service now uses a private SQLite directory in the project. The mobile lesson now scrolls separately from the voice controls.

## Final coverage

| Test | Observed result |
| --- | --- |
| Production build, TypeScript, routing, English and Gujarati pauses | Passed |
| 13 turns across seven scenarios | Language, board selection, structure and selected numerical checks passed. Includes model-generated and guided responses. |
| Gujarati introduction, beginner uncertainty and a changed input | Stayed in Gujarati on the pixel grid. A tap changed 1 to 0. The next exercise referred to the edited grid. |
| Bayesian updating | A 20% prior gave a 50% posterior. Changing the prior to 50% gave 80%. |
| Central bank rate rise and bonds, printing press and political power, backpropagation | Distinct interactive explanations with topic-specific steps |
| Quantum entanglement | Same-axis singlet example with two answer choices and a smaller follow-up task |
| AI transformer to electrical transformer | Changed from architecture steps to a winding simulator. Eight secondary turns gave 192 V in the idealized example. |
| Live Gujarati voice across reload | Two turns in one saved lesson. The second CopilotKit request included history, language and grid. |
| Desktop and 375 px browser | New chat, search, save, reload, restore grid and slider edits, feedback, both downloads and deletion passed. A separate browser profile could neither list nor fetch the first profile’s records. |
| Private preview | Server ready from the workspace network. An unauthenticated external request received HTTP 401. |

These checks assess behavior on the listed examples. They do not certify factual accuracy across subjects, long-term mastery tracking or reliability across accents and devices. The full Jane Street tutor text matched the upstream file byte for byte. Additional voice and board rules shape delivery. Some exercises and first sentences are authored, so their success does not measure the model alone.

## Evaluating another lesson

Open Transcript and tag a reply as Helpful, Too advanced, Wrong visual or Incorrect. Download Evaluation JSON to inspect the turns, board input, model state where present, feedback and current board selection. Keep exports private. The tags remain in the saved chat until changed or deleted. They do not trigger training.

History is scoped to the browser cookie and workspace storage. Previously unsaved sessions cannot be recovered. Only the most recent eight pairs of turns and board context are sent back for the next response. The live app uses Sarvam speech and Token Factory through its own CopilotKit runtime. No separate managed Voice Agent was provisioned.
