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
  await page.addInitScript((wav) => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext(),
        dest = ctx.createMediaStreamDestination(),
        src = ctx.createBufferSource();
      src.buffer = await ctx.decodeAudioData(
        Uint8Array.from(atob(wav), (c) => c.charCodeAt(0)).buffer,
      );
      src.connect(dest);
      src.start(ctx.currentTime + 0.25);
      window.repeatTest=()=>{const repeat=ctx.createBufferSource();repeat.buffer=src.buffer;repeat.connect(dest);repeat.start()}
return dest.stream;
    };
  }, fs.readFileSync("/tmp/question.wav").toString("base64"));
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
    await page.getByText(/Gravity ·/).waitFor({ timeout: 2000 });
    await page.screenshot({ path: "/tmp/lesson.png" });
    await page.evaluate(()=>window.repeatTest())
const restart=Date.now()
await page.getByText('Listening',{exact:true}).waitFor({timeout:4000})
console.log("interrupted",Date.now()-restart)
await page.getByText('Speaking',{exact:true}).waitFor({timeout:15000})
console.log("second speech",Date.now()-lastVoice)
await page.waitForTimeout(500)
    console.log("chunks", frames);
    await page.locator(".dock .talk").click();
  } finally {
    console.log((await page.locator("body").innerText()).slice(0, 360));
  }
} finally {
  await browser.close();
}
