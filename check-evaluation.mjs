import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const rows = JSON.parse(readFileSync("/tmp/evaluations.json", "utf8"));
assert.equal(rows.length, 13);
for (const { user, lang, answer: a, error } of rows) {
  assert(a?.say?.trim(), error || user);
  assert(a.title?.trim(), user);
  assert.notEqual(a.say.toLowerCase(), user.toLowerCase());
  assert.doesNotMatch(
    a.say,
    /paneer|recipe|linked coins|magically|library analogy/i,
  );
  assert.equal(a.lang, lang);
  if (lang === "gu-IN") {
    assert.match(a.say, /[અ-હ]/u);
    assert.equal(a.visual, "network");
    assert.equal((a.say.match(/\?/g) || []).length, 1);
  } else assert.doesNotMatch(a.say, /[\u0900-\u0dff]/);
  if (a.visual === "concept") {
    assert(a.labels.length >= 3);
    assert(a.labels.every((v, i) => a.details[i]?.trim()));
  }
}
const list = rows.map((r) => r.answer);
assert.equal(list[3].pixels, "000000000");
assert.match(list[4].say, /50 percent/);
assert.match(list[5].say, /80 percent/);
assert.notEqual(list[7].challenge.prompt, list[8].challenge.prompt);
assert.equal(list[10].visual, "concept");
assert.equal(list[11].visual, "concept");
assert.equal(list[12].visual, "coils");
console.log("13 turns passed content structure, language and board checks");
