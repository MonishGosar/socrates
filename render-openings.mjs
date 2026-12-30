import { rsiPhrases } from "./rsi-lesson.mjs";
import { scenes } from "./openings.mjs";
import { writeFileSync } from "node:fs";
const prompts = {
  ...scenes,
  ...Object.fromEntries(
    Object.entries(rsiPhrases).map(([id, text]) => ["rsi-" + id, [null, text]]),
  ),
};
for (const [id, [, text]] of Object.entries(prompts)) {
  if (process.argv[2] && process.argv[2] !== id) continue;
  const response = await fetch("https://api.sarvam.ai/text-to-speech/stream", {
    method: "POST",
    headers: {
      "api-subscription-key": process.env.SARVAM_API_KEY,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      text,
      model: "bulbul:v4-flash",
      language_code: id === "networkGu" ? "gu-IN" : "en-IN",
      speech_sample_rate: 24000,
      output_audio_codec: "linear16",
    }),
  });
  if (!response.ok) {
    console.log(id, response.status);
    continue;
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  let offset = 0;
  while (
    offset + 1 < buffer.length &&
    Math.abs(buffer.readInt16LE(offset)) < 240
  )
    offset += 2;
  if (offset >= buffer.length - 2) throw Error("Silence");
  writeFileSync(
    "narration/" + id + ".pcm",
    buffer.subarray(Math.max(0, offset - 960)),
  );
  console.log(id, buffer.length);
}
