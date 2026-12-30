import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  const fs = await import("node:fs");
  await page.addInitScript(
    (wav) => {
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer?.sampleRate === 24000 && !window.firstPCM) {
          const offset = this.buffer
            .getChannelData(0)
            .findIndex((v) => Math.abs(v) > 0.01);
          if (offset >= 0)
            window.firstPCM =
              Date.now() +
              1000 *
                (Math.max(0, args[0] - this.context.currentTime) +
                  offset / 24000);
        }
        return start.apply(this, args);
      };
      navigator.mediaDevices.getUserMedia = async () => {
        const ctx = new AudioContext(),
          dest = ctx.createMediaStreamDestination(),
          src = ctx.createBufferSource();
        src.buffer = await ctx.decodeAudioData(
          Uint8Array.from(atob(sessionStorage.testSpeech || wav), (c) =>
            c.charCodeAt(0),
          ).buffer,
        );
        src.connect(dest);
        src.start(ctx.currentTime + 0.25);
        return dest.stream;
      };
    },
    fs
      .readFileSync("/tmp/" + (process.argv[2] || "question") + ".wav")
      .toString("base64"),
  );
  let lastVoice = 0,
    frames = 0,
    first = 0,
    final = 0;
  page.on("websocket", (ws) => {
    ws.on("framesent", ({ payload }) => {
      if (typeof payload !== "string" && payload.length === 1600) {
        const samples = new Int16Array(
          payload.buffer,
          payload.byteOffset,
          payload.length / 2,
        );
        if (samples.some((v) => v > 450 || v < -450)) lastVoice = Date.now();
      }
    });
    ws.on("framereceived", ({ payload }) => {
      if (typeof payload === "string") {
        const msg = JSON.parse(payload);
        if (msg.event === "transcript.final") final = Date.now();
      } else {
        frames++;
        first ||= Date.now();
      }
    });
  });
  page.on("request", (r) => {
    if (!r.url().includes("_next"))
      console.log(r.method(), r.url().split("?")[0].slice(0, 75));
  });
  page.on("websocket", (ws) =>
    ws.on("framereceived", (f) => {
      if (typeof f.payload === "string")
        console.log(JSON.parse(f.payload).event);
    }),
  );
  page.on("response", (r) => {
    if (r.status() >= 400)
      console.log(r.status(), r.url().split("?")[0].slice(0, 80));
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 130));
  });
  page.setDefaultTimeout(12000);
  await page.goto("http://127.0.0.1:3000");
  await page.waitForTimeout(800);
  await page.screenshot({ path: "/tmp/White.png" });
  const rsi = process.argv[2] === "rsi";
  if (rsi || process.argv[2] === "gu") {
    await page.getByTitle("Language").click();
    await page
      .getByText(rsi ? "English" : "Gujarati", { exact: true })
      .first()
      .click();
  }
  let start = Date.now();
  page.on("request", (r) => {
    if (r.method() === "POST") start = Date.now();
  });
  await page.getByText("Talk", { exact: true }).click();
  try {
    await page.locator(".preview").waitFor({ timeout: 15000 });
    console.log(
      "preview",
      Date.now() - start,
      await page.locator(".preview").textContent(),
    );
    await page
      .getByText("Speaking", { exact: true })
      .waitFor({ timeout: 20000 });
    console.log(
      "speech",
      Date.now() - start,
      "end-to-playback",
      Date.now() - lastVoice,
      "final-to-audio",
      first - final,
      "frames",
      frames,
    );
    await page.waitForFunction(() => window.firstPCM);
    console.log(
      "voiced PCM",
      Math.round((await page.evaluate(() => window.firstPCM)) - lastVoice),
    );
    const name = process.argv[2] || "question";
    const target = {
      amb: "AI transformer",
      ai: "Tired",
      power: "Secondary turns",
      gu: "ચિત્ર બદલો",
      rsi: "Which RSI?",
      question: "Gravity ·",
      newgravity: "Gravity ·",
      novel: "Gravity ·",
    }[name];
    await page
      .getByText(target, { exact: false })
      .first()
      .waitFor({ timeout: 5000 });
    if (name === "ai") {
      await page.getByText("Wide", { exact: true }).click();
      assert(
        (await page.getByText(/too wide/i).count()) ||
          (await page.locator("h3 em").innerText()) === "wide",
      );
    }
    if (name === "power") await page.locator("input[type=range]").fill("8");

    await page.screenshot({ path: "/tmp/" + name + ".png" });
    if (name === "question") {
      await page.locator("p[data-beat='1']").waitFor({ timeout: 16000 });
      console.log("second cue", await page.locator("p[data-beat]").innerText());
      await page.screenshot({ path: "/tmp/lab-live.png" });
    } else if (name === "ai")
      await page.locator("p[data-beat='1']").waitFor({ timeout: 16000 });
    else await page.waitForTimeout(1000);
    if (name === "ai")
      assert.equal(await page.locator("h3 em").innerText(), "wide");
    if (name === "question")
      assert(
        !(await page.locator("p[data-beat]").innerText()).includes(
          "Watch both balls leave the same height together.",
        ),
      );
    const waitForSaved = async (n) => {
      for (let t = 0; t < 100; t++) {
        const rows = await page.evaluate(
          async () => (await (await fetch("/lessons")).json()).lessons,
        );
        if (rows?.[0]?.count === n) return rows;
        await page.waitForTimeout(250);
      }
      throw Error("Timed out waiting for " + n + " saved turns");
    };
    const rows = await waitForSaved(1);
    console.log("saved", rows.length, rows[0].count, "turn");
    if (name === "gu")
      await page.locator("p[data-beat='1']").waitFor({ timeout: 14000 });
    console.log("chunks", frames);
    await page.locator(".dock .talk").click();
    await page.waitForTimeout(260);
    await page.screenshot({ path: "/tmp/saved-" + name + ".png" });
    if ((rsi || name === "gu") && process.argv.includes("--resume")) {
      await page.evaluate(
        (v) => (sessionStorage.testSpeech = v),
        fs
          .readFileSync(rsi ? "/tmp/market.wav" : "/tmp/later.wav")
          .toString("base64"),
      );
      await page.reload();
      await page.waitForTimeout(800);
      await page.getByRole("button", { name: "History" }).click();
      await page.locator(".chatname").first().click();
      await page.locator(rsi ? ".sc-guide" : ".sc-network").waitFor();
      const request = page.waitForRequest(
        (r) => r.method() === "POST" && r.url().includes("/agent/"),
      );
      await page.getByText("Talk", { exact: true }).click();
      const body = (await request).postDataJSON();
      if (rsi) console.log("Replay transcript", body.forwardedProps.user);
      assert.equal(body.forwardedProps.history.length, 2);
      assert.match(body.forwardedProps.board, rsi ? /Which RSI/ : /network/);
      assert.equal(body.forwardedProps.lang, rsi ? "en-IN" : "gu-IN");
      assert.equal((await waitForSaved(2))[0].id, rows[0].id);
      await page.getByText("Speaking", { exact: true }).waitFor();
      await page.waitForFunction(() => window.firstPCM);
      console.log(
        "resumed voiced PCM",
        Math.round((await page.evaluate(() => window.firstPCM)) - lastVoice),
      );
      await page.locator(".dock .talk").click();
      await page.waitForTimeout(650);
      if (rsi) await page.locator(".rsi-score").getByText("66.67").waitFor();
      await page.screenshot({
        path: rsi ? "/tmp/rsi-voice.png" : "/tmp/resumed-voice.png",
      });
      console.log(
        "Two saved turns in the same lesson with language, history and board context",
      );
    }
    for (const row of rows)
      await page.evaluate(
        (i) => fetch("/lessons/" + i, { method: "DELETE" }),
        row.id,
      );
  } finally {
    console.log((await page.locator("body").innerText()).slice(0, 360));
  }
} finally {
  await browser.close();
}
