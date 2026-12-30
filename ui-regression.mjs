import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const base = "http://127.0.0.1:3000";
const p = await b.newPage({ viewport: { width: 1320, height: 960 } });
p.setDefaultTimeout(4800);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const button = (name) => p.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const ids = [];
const json = JSON.parse(readFileSync("/tmp/evaluations.json", "utf8"));
const load = async (name) => {
  await click("History");
  await p.getByLabel("Search chats").fill(name);
  await p.locator(".chatname").first().click();
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  await p.waitForTimeout(410);
};
const read = async (id) =>
  p.evaluate(
    async (i) => (await (await fetch("/lessons/" + i)).json()).snapshot,
    id,
  );
try {
  await p.goto(base);
  await p.waitForTimeout(1100);
  for (const index of [2, 4, 6, 7, 9, 10, 11, 12]) {
    const { answer: a, user } = json[index];
    const id = crypto.randomUUID();
    const title = a.title;
    const body = {
      title,
      snapshot: {
        turns: json
          .slice(index === 2 ? 0 : index, index + 1)
          .map(({ answer, user }) => ({
            answer,
            user,
            say: answer.say,
            created: Date.now(),
          })),
        lang: index === 2 ? 9 : 1,
        scene: a,
        selection: index === 2 ? "network stage=0 pixels=000010000" : a.visual,
        example: -1,
        n: 5,
        settings: null,
        board: "",
        title,
      },
    };
    const res = await p.evaluate(
      async ({ id, body }) =>
        (
          await fetch("/lessons/" + id, {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
          })
        ).json(),
      { id, body },
    );
    assert(res.ok, JSON.stringify(res));
    ids.push(id);
  }
  const other = await b.newPage();
  assert.equal(
    (await other.request.get(base + "/lessons/" + ids[0])).status(),
    404,
  );
  assert.equal(
    (await other.request.get(base + "/lessons").then((r) => r.json())).lessons
      .length,
    0,
  );
  console.log("Independent browser cannot read test lessons");
  await load(json[2].answer.title);
  assert.equal(await p.locator(".sc-input button").count(), 9);
  assert.doesNotMatch(
    await p.locator("body").innerText(),
    /library|paneer|animal|tired/i,
  );
  await p.screenshot({ path: "/tmp/Gujarati.png", fullPage: true });
  await p.locator(".sc-input button").nth(4).click();
  assert.equal(await p.locator(".sc-bits span").nth(4).innerText(), "0");
  await p.locator(".sc-tabs button").nth(1).click();
  await p.locator(".sc-features button").last().click();
  await click("Transcript");
  await p.locator(".ratings").last().getByText("Helpful").click();
  for (const type of ["Evaluation JSON", "Text"]) {
    const d = p.waitForEvent("download");
    await click(type);
    const data = readFileSync(await (await d).path(), "utf8");
    assert.match(data, /Helpful/);
    if (type === "Evaluation JSON")
      assert.equal(JSON.parse(data).turns.length, 3);
  }
  await click("Close");
  await p.waitForTimeout(550);
  const saved = await read(ids[0]);
  assert.match(saved.selection, /stage=1 pixels=000000000 mask=horizontal/);
  assert.equal(saved.turns.at(-1).feedback, "Helpful");
  await click("New chat");
  assert.equal(await p.locator(".sc-network").count(), 0);
  await p.reload();
  await p.waitForTimeout(900);
  await load(json[0].answer.title);
  assert.equal(
    await p.locator(".sc-features button").last().getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(
    await p.locator(".sc-input button").nth(4).getAttribute("aria-pressed"),
    "false",
  );
  await p.setViewportSize({ width: 375, height: 812 });
  await p.screenshot({ path: "/tmp/Resume.png", fullPage: true });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  console.log(
    "Saved edits, feedback, downloads, reset, search, refresh and mobile resume passed",
  );
  await load(json[4].answer.title);
  await p.locator(".prob input").fill("50");
  await p.getByText("80.0%").waitFor();
  await p.waitForTimeout(400);
  await load(json[4].answer.title);
  await p.getByText("80.0%").waitFor();
  await p.screenshot({ path: "/tmp/bayes.png", fullPage: true });
  for (const i of [6, 7, 9, 10, 11]) {
    const a = json[i].answer;
    await load(a.title);
    if (i === 7) {
      await p.locator(".challenge button").last().click();
      await p.getByRole("status").first().waitFor();
      assert.match(await p.locator(".challenge").innerText(), /opposite/);
    }
    await p.locator(".sc-track button").last().click();
    assert.equal(await p.locator(".sc-detail b").innerText(), a.labels.at(-1));
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (i === 10) await p.screenshot({ path: "/tmp/Grad.png", fullPage: true });
  }
  await load(json[12].answer.title);
  await p.getByLabel(/Secondary turns/).fill("8");
  await p.getByText("192 V", { exact: true }).waitFor();
  await p.waitForTimeout(350);
  await load(json[12].answer.title);
  await p.getByText("192 V", { exact: true }).waitFor();
  console.log(
    "Calculated forecast, five topic boards, electrical transformer passed",
  );
  await click("History");
  await p.locator(".chatrow").first().getByTitle("Delete chat").click();
  await click("Delete");
  await p.waitForTimeout(450);
  assert.equal(
    (await (await p.request.get(base + "/lessons")).json()).lessons.length,
    7,
  );
  assert.deepEqual(errors, []);
  console.log("Delete and browser error checks passed");
} finally {
  if (errors.length) console.log(errors);
  for (const id of ids)
    await p.evaluate(
      (i) => fetch("/lessons/" + i, { method: "DELETE" }).then((r) => r.status),
      id,
    );
  await b.close();
}
