import assert from "node:assert/strict";
import { route, unfinished, norm } from "./routing.mjs";
assert.equal(route("What is a transformer?"), "clarify");
assert.equal(
  route("What is a transformer?", [{ content: "Language models and tokens" }]),
  "concept",
);
assert.equal(
  route("How does a transformer work?", [], "electrical transformer"),
  "coils",
);
assert.equal(
  route("What about an electrical transformer?", [], "AI transformer"),
  "coils",
);
assert.equal(norm("Attention?"), norm("attention"));
for (const phrase of [
  "The difference between",
  "it works because",
  "uh",
  "teach me about",
])
  assert(unfinished(phrase));
for (const phrase of [
  "street",
  "What is a transformer?",
  "teach me about gravity",
])
  assert(!unfinished(phrase));
console.log("Routing and pause checks passed");
import { boardFor } from "./routing.mjs";
assert.equal(boardFor("How does gravity work?", "", "clarify"), "gravity");
assert.equal(
  boardFor("Show attention using a library", "attention", "svg"),
  "attention",
);
assert.equal(route("What is a transformer?", [], "attention tired"), "concept");
assert.equal(route("મને ન્યુરલ નેટવર્ક શીખવો."), "network");
assert.equal(route("ના, નથી ખબર.", [], "network stage=0"), "network");
assert.equal(
  route("How does backpropagation update weights in a neural network?"),
  "concept",
);
assert.equal(
  boardFor("How did the printing press change Europe?", "", "attention"),
  "concept",
);
assert.equal(
  route("How does attention work in an AI transformer?"),
  "attention",
);
import { classify } from "./turns.mjs";
for (const text of [
  "I think",
  "but what if",
  "the reason is",
  "I was thinking",
  "Because",
  "either",
])
  assert.equal(classify(text), "hold", text);
for (const text of ["Pause.", "stop", "wait", "Let me think"])
  assert.equal(classify(text), "pause", text);
for (const text of ["What is gravity?", "AI", "Why?", "street"])
  assert.equal(classify(text), "done", text);
assert.equal(classify("Maybe the one with greater mass"), "uncertain");
import { opening } from "./openings.mjs";
assert.equal(
  opening("How does gravity work?", "en-IN", "", []).visual,
  "gravity",
);
assert.equal(
  opening("How does gravity work?", "en-IN", "", [
    { role: "user", content: "gravity" },
  ]),
  null,
);
assert.equal(opening("Teach me gravity", "en-IN", "", []), null);
assert.equal(opening("What is gravity?", "hi-IN", "", []), null);
assert.equal(classify("Please pause."), "pause");
assert.equal(classify("મને ન્યુરલ નેટવર્ક શીખવો."), "done");
assert.equal(classify("જરા થોભો."), "pause");
assert.equal(classify("મને લાગે છે કારણ કે"), "hold");
