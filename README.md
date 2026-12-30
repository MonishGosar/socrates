# Socrates

Use Node 24. Run npm ci --legacy-peer-deps, then npm run build and npm start. Open http://localhost:3000 and allow microphone access. The complete app requires server.mjs, not the standalone Next.js development server. Set SARVAM_API_KEY in .env.local, or use Settings to supply a temporary key. Never expose a funded key to anonymous visitors. For a hosted demo require authenticated HTTPS, WebSocket upgrades on /voice, unbuffered SSE on /copilot and a single server instance. Preserve the public host when proxying requests. If your proxy rewrites it, set SOCRATES_PREVIEW_ORIGIN in .env.local to the trusted HTTPS origin without a trailing slash. The preview script is specific to the cloud workspace.

## Flow

An AudioWorklet sends 50 ms mono frames to the Node server over a same-origin WebSocket. The server connects to Saaras v4 realtime. Speech detection stops queued playback. Each finalized transcript starts a CopilotKit React useAgent run over AG-UI. The CopilotKit Node runtime hosts the custom Socrates agent. Sarvam 105B or 105B Conversations streams structured replies. Direct English replies can begin synthesis when the spoken field is available. Guided and localized responses use additional checks before Bulbul v4 Flash streams 24 kHz PCM over the session socket. CopilotKit custom lesson events update the transcript and visual board. Interactive boards include a Gujarati and English pixel classifier, gravity, waves, interest, word attention, ideal transformer coils, and an English Bayes example. Other replies can generate guided steps, choices with feedback and SVG. The renderer uses OpenIntelligentUI design guidance and does not execute generated scripts.

Audio, recent turns and board context are processed by Sarvam. Runtime threads are in server memory. The supplied Jane Street and CopilotKit skill texts have accompanying license files. The pulse component adapts Prompt Kit's PulseDotLoader.

## Tests

With the production app on port 3000 and Chromium at /usr/bin/chromium, npm test checks UI and runtime readiness. For optional paid API tests put an English WAV asking how gravity works at /tmp/question.wav and configure the server key. Run node check-live.mjs or node interrupt.mjs to replay it during speech. Tests use synthetic microphone input and measure browser frames and playback scheduling, not physical speaker latency.

## Adaptive turns and lesson boards

The exact Jane Street skill in tutor.md is loaded as system context for Sarvam Token Factory, with a separate JSON delivery contract. The verified SHA-256 of https://raw.githubusercontent.com/janestreet/agent_skills/master/socratic-tutor/SKILL.md is 9190b68440ad99be4d865c63b87939f23a362efac0776c5a67c93d1498bb5e37. Model behavior can vary. Reports are included with saved turns when the model returns them. The delivery layer can adapt the wording or provide a checked exercise. Transformer clarification and the numerical Bayes demonstration have direct code paths.

The server starts up to two speculative model requests per utterance. It discards drafts when the transcript, language or board changes. This can consume extra credits. The microphone keeps streaming while the tutor speaks. The client temporarily lowers playback on sustained sound. Server VAD confirms interruption. The classifier delays its response to incomplete phrases. Use node route.test.mjs for the deterministic checks. To run optional paid browser tests, supply recordings at /tmp/ai.wav, /tmp/amb.wav, /tmp/power.wav or /tmp/gu.wav and run node check-live.mjs followed by the corresponding name without its extension.

## Speech and diagrams

The client schedules a cue for each spoken segment against Web Audio playback time. Gravity, electrical coils, attention, pixel and step diagrams use the active sentence to guide emphasis. Other SVGs progressively render as markup arrives. The cues are segment-level, not forced alignment. The visualized gravity lab models ideal constant near-surface acceleration with zero launch speed and no drag. It compares a user-selected field against lunar gravity. Time, gravity, height, mass and slow motion are interactive.

Saaras reports acoustic speech boundaries. The turn classifier uses context and phrase structure for confident cases, and asks Sarvam Token Factory for DONE, HOLD or PAUSE on ambiguous cases. An incomplete thought has a 1450 ms grace period after the final transcript. More complex speech can still trigger a false boundary. Pausing playback leaves the mic active. Tap the voice button to close the session.

For selected first-time English demonstrations and Gujarati neural network introductions, narration/ contains Sarvam-generated first observations in 24 kHz mono signed PCM. These are shipped with the server. See openings.mjs for the exact conditions. The spoken examples are not stored user recordings. The rest of each explanation uses the live tutor and TTS, except the standalone two-way clarification which waits for a choice. Rebuilding via node --use-env-proxy --env-file=.env.local render-openings.mjs uses credits. The optional pause-test.mjs requires prefix.raw and suffix.raw under /tmp (16 kHz mono signed PCM for “Can you explain the difference between” and “Earth gravity and Moon gravity?”). The test inserts 720 ms silence and expects a single transcript.

## Optional managed voice agent

Sarvam-agent-instructions.md is a draft for the instruction field of a separate Sarvam Voice Agent. It includes the Jane Street skill unchanged after the voice guidance. It does not create an agent. To use a managed agent with the board you would also need an authenticated tool endpoint and per-session event delivery to the correct browser. The private preview is not such an endpoint. See https://docs.sarvam.ai/voice-agents/build/system-prompt and https://docs.sarvam.ai/voice-agents/build/tools/https-tool.

For the browser benchmark, “voiced PCM” estimates the time between the last non-silent 50 ms input frame and the first scheduled output sample over 1% amplitude, using the Web Audio clock. It excludes device output delays. The separate Speaking UI timing includes Playwright polling. Use node check-live.mjs newgravity with a recording of “Can you show how gravity changes speed during free fall?” for a fresh request outside the prepared opening set. verify-lesson.mjs exercises live teaching mode and a separate one-off question and uses credits.

## History and privacy

Start a new lesson with New chat. History searches the title of the first turn. Open a saved lesson and press Talk to continue. Transcript offers text and evaluation JSON downloads, with one optional feedback tag per reply. Feedback is recorded for review and does not train or fine-tune the model.

SQLite stores transcripts, report data, feedback and board context under .socrates-data/lessons.sqlite. Override SOCRATES_DATA_DIR for a persistent volume. Keep this directory private. The server stores neither the microphone audio nor the key in lesson records. A browser cookie isolates history. Clearing it, using another profile or changing the embedding site can separate you from your chats. This preview has no account sync or recovery. Export important chats before leaving the workspace. Each model call receives up to eight previous turn pairs plus the current board. Saved records may contain more turns. For an independent deployment, configure the origin as described above and require authentication.

## Regression suite

- Run node route.test.mjs for routing and pause cases. No provider calls.
- Run npm test with the production server on port 3000.
- The optional node --use-env-proxy --env-file=.env.local evaluate.mjs uses paid text requests. It writes a set of generated test lessons to /tmp/evaluations.json. Run node ui-regression.mjs afterward to exercise those fixtures with an isolated Chromium profile. The UI test deletes its test chats.
- The optional node check-live.mjs gu --resume uses a recording of a Gujarati request to learn neural networks at /tmp/gu.wav and a short Gujarati follow-up at /tmp/later.wav. Both clips must be local WAV files. It tests a saved lesson after a reload, the CopilotKit request context, and the second reply. Voice tests consume credits. The archive excludes test recordings, the database and keys.

Run node check-evaluation.mjs on the generated fixtures to check the 13-turn regression set. See QA.md for the measured cases.

## RSI regression tests

Run the following from the app root using Node 24. The text evaluation makes paid Sarvam calls and writes temporary JSON fixtures outside the project. The browser suite requires a running production server on port 3000 and Chromium at /usr/bin/chromium. Run the commands in order.

```sh
node --use-env-proxy --env-file=.env.local evaluate-rsi.mjs
node rsi.test.mjs
node rsi-ui.mjs
```

The optional paid voice test uses synthetic WAV files at /tmp/rsi.wav and /tmp/market.wav. Record the questions “What is R S I?” and “The stock market one.” respectively, then run `node check-live.mjs rsi --resume`. It reloads the app between questions, verifies the previous CopilotKit context, checks the second board, and removes the test chat. The source archive excludes the two microphone fixtures.

The market board takes smoothed average gain and loss magnitudes. It does not fetch prices or infer them from market tickers. The fixed English clarification and definition have prepared Sarvam audio. Numerical replies are calculated from the board. More open-ended questions use the model, which can make errors. See QA.md for observations.
