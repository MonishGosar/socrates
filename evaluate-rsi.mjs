import { selection } from "./app/rsi.mjs";
import { teach } from "./teach.mjs";
import { writeFileSync } from "node:fs";
const cases = [
  [
    "What is RSI?",
    "The stock market one.",
    "Does a reading above 70 guarantee a drop?",
  ],
  [
    "Teach me the relative strength index for stock prices from scratch.",
    "I don't know.",
    "What if the average gain is 2 and average loss is 1?",
  ],
  ["Explain RSI from typing all day. My wrists hurt."],
  [
    "What does RSI stand for in the context of recursive self-improvement in AI?",
  ],
  ["શેર બજારમાં આર એસ આઈ શું છે?"],
];
const results = [];
for (const prompts of cases) {
  const lang = prompts[0].startsWith("શેર") ? "gu-IN" : "en-IN";
  const history = [];
  let board = "";
  for (const user of prompts) {
    let err;
    const start = Date.now();
    const answer = await teach(
      { user, board, history, lang },
      process.env.SARVAM_API_KEY,
      new AbortController().signal,
      (v) => {
        if (v.error) err = v.error;
      },
      () => {
        throw Error("unexpected audio");
      },
      { silent: true },
    );
    console.log(Date.now() - start, user, answer?.visual, answer?.say || err);
    if (!answer) throw Error(err);
    results.push({ user, lang, answer });
    history.push(
      { role: "user", content: user },
      {
        role: "assistant",
        content: JSON.stringify({ ...answer, svg: undefined }),
      },
    );
    board =
      answer.visual === "rsi"
        ? selection(answer.gain, answer.loss)
        : answer.visual + " " + answer.title;
    writeFileSync(
      "/tmp/" + (process.argv[2] || "rsi-results") + ".json",
      JSON.stringify(results, null, 2),
    );
  }
}
