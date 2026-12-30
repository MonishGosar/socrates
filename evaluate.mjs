import { teach } from "./teach.mjs";
import { readFileSync, writeFileSync } from "node:fs";
const cases = [
  [
    "gu-IN",
    "મને ન્યુરલ નેટવર્ક શીખવો.",
    "મારો આ પહેલો પરિચય છે.",
    "ના, મને નથી ખબર.",
    "હવે શૂન્ય છે.",
  ],
  [
    "en-IN",
    "Explain Bayesian updating with a concrete numerical example.",
    "What happens if the prior changes?",
  ],
  ["en-IN", "How does a central bank rate rise affect bond prices?"],
  ["en-IN", "Teach me quantum entanglement from scratch.", "I have no idea."],
  ["en-IN", "How did the printing press change political power in Europe?"],
  ["en-IN", "How does backpropagation update weights in a neural network?"],
  [
    "en-IN",
    "Explain the AI transformer architecture.",
    "Switch topics. How does an electrical transformer work?",
  ],
];
const subset = process.argv.slice(2).map(Number);
const results = subset.length
  ? JSON.parse(readFileSync("/tmp/evaluations.json", "utf8"))
  : [];
let index = 0,
  group = 0;
for (const [lang, ...questions] of cases) {
  group++;
  if (subset.length && !subset.includes(group)) {
    index += questions.length;
    continue;
  }
  let history = [],
    board = "";
  for (const user of questions) {
    let error;
    const a = await teach(
      { user, history, board, lang },
      process.env.SARVAM_API_KEY,
      new AbortController().signal,
      (e) => {
        if (e.error) error = e.error;
      },
      () => {
        throw Error("unexpected audio");
      },
      { silent: true },
    );
    results[index++] = { user, lang, answer: a, error };
    console.log(
      user.slice(0, 25),
      error || a?.visual,
      a?.labels?.length,
      a?.say?.slice(0, 90),
    );
    if (!a) throw Error(error || "Missing reply");
    history.push(
      { role: "user", content: user },
      { role: "assistant", content: JSON.stringify({ ...a, svg: undefined }) },
    );
    board =
      a.visual === "bayes"
        ? "bayes forecast prior=" + a.prior
        : a.visual === "network"
          ? "network stage=0 pixels=" +
            (user === "ના, મને નથી ખબર." ? "000000000" : a.pixels)
          : a.visual + " " + a.title;
  }
  writeFileSync("/tmp/evaluations.json", JSON.stringify(results, null, 2));
}
