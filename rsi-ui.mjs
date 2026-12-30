import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { selection } from "./app/rsi.mjs";
const list = JSON.parse(readFileSync("/tmp/rsi-results.json"));
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await b.newPage();
const issues = [];
p.on("pageerror", (e) => issues.push(e.message));
p.setDefaultTimeout(6000);
const click = (name) => p.getByRole("button", { name, exact: true }).click();
const ids = [];
const score = () => p.locator(".rsi-score output").innerText();
const open = async (title) => {
  await click("History");
  await p.getByLabel("Search chats").fill(title);
  await p.locator(".chatname").first().click();
  await p.locator(".rsi-score").waitFor();
  await p.waitForTimeout(450);
};
try {
  await p.goto("http://127.0.0.1:3000");
  await p.waitForTimeout(1000);
  for (const i of [1, 8]) {
    const { user, answer: a } = list[i],
      title = a.title,
      id = crypto.randomUUID();
    ids.push(id);
    const body = {
      title,
      snapshot: {
        turns: [{ user, answer: a, say: a.say, created: Date.now() }],
        scene: a,
        lang: i === 8 ? 9 : 1,
        selection: selection(a.gain, a.loss),
        title,
        example: -1,
        n: 5,
        board: "",
        settings: null,
      },
    };
    const result = await p.evaluate(
      async ({ id, body }) =>
        (
          await fetch("/lessons/" + id, {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
          })
        ).status,
      { id, body },
    );
    assert.equal(result, 200);
  }
  for (const i of [1, 8]) {
    const title = list[i].answer.title;
    await open(title);
    assert.equal(await score(), "66.67");
    for (const width of [1280, 375, 320]) {
      await p.setViewportSize({ width, height: width === 1280 ? 840 : 780 });
      const bounds = await p
        .locator(".rsi-lab")
        .evaluate((el) => ({
          w: el.scrollWidth,
          box: el.clientWidth,
          main: el.closest("main").scrollWidth,
          win: innerWidth,
          label: el.querySelector(".rsi-scale span:last-child").offsetHeight,
        }));
      assert(bounds.label < 26, JSON.stringify(bounds));
      assert(
        bounds.main <= bounds.win + 1 && bounds.w <= bounds.box + 1,
        JSON.stringify(bounds),
      );
      if (width === 375) await p.screenshot({ path: "/tmp/RSI-" + i + ".png" });
    }
    const buttons = p.locator(".rsi-actions button");
    await buttons.nth(1).click();
    assert.equal(await score(), "33.33");
    await buttons.nth(0).click();
    assert.equal(await score(), "50");
    await buttons.nth(2).click();
    assert.equal(await score(), "66.67");
    const ranges = p.locator(".rsi-controls input");
    await ranges.first().fill("0");
    assert.equal(await score(), "0");
    await ranges.last().fill("0");
    assert.equal(await score(), "—");
    await ranges.first().fill("3");
    assert.equal(await score(), "100");
    await ranges.last().fill("1");
    assert.equal(await score(), "75");
    await p.waitForTimeout(600);
    await p.reload();
    await p.waitForTimeout(1000);
    await open(title);
    assert.equal(await score(), "75");
    await click("Transcript");
    const download = p.waitForEvent("download");
    await click("Evaluation JSON");
    const data = JSON.parse(
      readFileSync(await (await download).path(), "utf8"),
    );
    assert.equal(data.currentBoard, selection(3, 1));
    await click("Close");
    console.log(
      "Passed",
      title,
      "three viewport widths, sliders, swap, equalize, reset, flat state, history and export",
    );
  }
  assert.deepEqual(issues, []);
} finally {
  for (const id of ids)
    await p.evaluate(
      (id) =>
        fetch("/lessons/" + id, { method: "DELETE" }).then((r) => r.status),
      id,
    );
  await b.close();
}
