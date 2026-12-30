import { indexValue, values, selection } from "./app/rsi.mjs";
import { sense, guided } from "./rsi-lesson.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const scenarios = JSON.parse(readFileSync("/tmp/rsi-results.json"));
assert.deepEqual(
  scenarios.map((r) => r.answer.rsiSense),
  [
    "ask",
    "market",
    "market",
    "market",
    "market",
    "market",
    "health",
    "ai",
    "market",
  ],
);
const a = scenarios.map((r) => r.answer);
assert(a[0].say.endsWith("?"));
assert.match(a[2].say, /neither.*guarantees/i);
assert(
  a[3].say.endsWith("?") && a[4].say.endsWith("?") && a[3].say !== a[4].say,
);
assert.match(a[5].say, /66\.67/);
assert.match(a[6].say, /can’t tell/);
assert.match(a[7].say, /recursive self.improvement/i);
assert.match(a[8].say, /પચાસ/);
console.log("Nine-turn output checks passed");
const checks = [
  ["R.S.I.?", "ask"],
  ["What does R S I stand for?", "ask"],
  ["આર એસ આઈ શું છે?", "ask"],
  ["RSI for traders", "market"],
  ["Do RSI and price momentum agree?", "market"],
  ["Is RSI related to keyboard use?", "health"],
  ["RSI in AI", "ai"],
  ["my wrist hurts", "health", "ask"],
  ["the second one", "health", "ask"],
  ["the first one", "market", "ask"],
  ["switch to AI", "ai", "market"],
  ["RSI over 70 in the stock market", "market", "health"],
  ["Explain gravity instead", "", "market"],
  ["શું શેર બજારમાં આર એસ આઇ વપરાય છે?", "market"],
];
for (const [q, want, prior] of checks)
  assert.equal(sense(q, { rsiSense: prior }), want, q);
console.log(checks.length, "routing checks passed");
for (let g = 0; g <= 40; g++)
  for (let l = 0; l <= 40; l++) {
    const gain = g / 10,
      loss = l / 10,
      actual = indexValue(gain, loss);
    const reference =
      l === 0 ? (g === 0 ? null : 100) : 100 - 100 / (1 + g / l);
    if (reference === null) assert.equal(actual, null);
    else
      assert(
        actual >= 0 &&
          actual <= 100 &&
          Math.abs(actual - reference) <= 0.005001,
      );
    assert.deepEqual(values(selection(gain, loss)), { gain, loss });
  }
for (const bad of [-1, NaN, Infinity]) assert.throws(() => indexValue(bad, 1));
console.log(
  "1681 numerical and state round-trip checks plus 3 invalid inputs passed",
);
const known = [
  ["Average gain is three and loss is one", 75],
  ["average gain 0.5, average loss 1.5", 25],
  ["average loss of 4 and gain of 4", 50],
  ["set loss to zero", 100],
  ["gain is zero", 0],
  ["gain 0 and loss 0", null],
  ["average gain = 2, loss = 1", 66.67],
  ["સરેરાશ વધારો ૧ અને ઘટાડો ૪", 20],
];
for (const [text, want] of known) {
  const r = guided(
    "market",
    text,
    text.startsWith("સ") ? "gu-IN" : "en-IN",
    {},
    selection(2, 1),
    false,
    false,
  );
  assert.equal(indexValue(r.gain, r.loss), want, text);
  assert(r.say.includes(want == null ? "undefined" : String(want)), text);
}
console.log(known.length, "spoken numerical responses matched the chart");
import { classify } from "./turns.mjs";
assert.equal(
  classify("The stock market one.", [
    { role: "assistant", content: "Which RSI?" },
  ]),
  "done",
);
assert.equal(
  classify("The stock market one because", [
    { role: "assistant", content: "Which RSI?" },
  ]),
  "hold",
);
assert.equal(
  guided("market", "4 gain and 1 loss", "en-IN", {}, "", false, false).gain,
  4,
);
for (const [q, want] of [
  ["What if both averages are zero?", null],
  ["What does RSI 80 tell me?", 80],
  ["Can a reading below 30 guarantee a rise?", 20],
  ["Does a reading above 70 guarantee a drop?", 80],
]) {
  const prev = { rsiSense: "market" },
    meaning = sense(q, prev),
    r = guided(meaning, q, "en-IN", prev, selection(2, 1), false, false);
  assert.equal(indexValue(r.gain, r.loss), want, q);
}
console.log("Four additional follow-up cases passed");
const context = [{ role: "assistant", content: JSON.stringify(a[0]) }];
assert.equal(classify("The stock market won.", context), "done");
assert.equal(classify("The stock market won because", context), "hold");
assert.equal(classify("The stock market won."), "uncertain");
