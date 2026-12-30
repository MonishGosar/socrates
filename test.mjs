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
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      const dest = ctx.createMediaStreamDestination();
      const tone = ctx.createOscillator();
      tone.connect(dest);
      tone.start();
      tone.stop(ctx.currentTime + 0.8);
      return dest.stream;
    };
  });
  await page.goto("http://127.0.0.1:3000");
  await page.waitForTimeout(1400);
  await page.screenshot({ path: "/tmp/home.png" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: "/tmp/mobile.png" });
  await page.getByText("Gravity", { exact: true }).click();
  await page.getByLabel(/Gravity ·/).fill("8");
  await page.getByText(/At 8 m/).waitFor();
  await page.getByLabel(/Mass ·/).fill("2");
  await page.getByText("Weight at rest · N").waitFor();
  await page.getByText(/Your world · 16 N/).waitFor();
  await page.getByLabel(/Height ·/).fill("24");
  await page.getByLabel("Experiment time").fill("1");
  await page.getByText("4 m", { exact: true }).waitFor();
  await page.screenshot({ path: "/tmp/lab-mobile.png" });
  await page.getByTitle("New lesson").click();
  await page.locator("button.talk:enabled").waitFor();
  await page.getByRole("button", { name: "Transcript" }).click();
  await page.getByRole("dialog").waitFor();
  assert.equal(
    await page
      .locator("body")
      .evaluate((e) => getComputedStyle(e).backgroundColor),
    "rgb(255, 255, 255)",
  );
  console.log("Desktop, mobile, slider, transcript and runtime checks passed");
} finally {
  await browser.close();
}
