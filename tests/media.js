import { chromium } from "playwright";
import { database } from "../server/store.js";
import { serve } from "../server/main.js";
import { once } from "node:events";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
mkdirSync("artifacts", { recursive: true });
const server = serve({ port: 0, store: database("artifacts/media") });
await once(server, "listening");
const browser = await chromium.launch({
  channel: process.env.BROWSER || "chrome",
});
const context = await browser.newContext();
const origin = "http://127.0.0.1:" + server.address().port + "/";
await context.addInitScript(() => {
  localStorage.setItem("timbra.devSamples", "1");
  const C = Audio;
  window.Audio = class extends C {
    constructor() {
      super();
      window.a = this;
    }
  };
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (n, ...args) {
    if (n instanceof AudioDestinationNode) {
      window.m = this.context.createAnalyser();
      connect.call(this, m);
    }
    return connect.call(this, n, ...args);
  };
});
context.setDefaultTimeout(6500);
let page = await context.newPage();
const click = (name) =>
  page
    .getByRole("button", { name, exact: true })
    .first()
    .click({ timeout: 4500 });
const signal = () =>
  page.waitForFunction(
    () => {
      if (!window.m || a.paused) return false;
      const v = new Float32Array(m.fftSize);
      m.getFloatTimeDomainData(v);
      return Math.max(...v) > 0.015;
    },
    null,
    { timeout: 4000 },
  );
try {
  await page.goto(origin);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await click("Play developer samples");
  await signal();
  await click("Next");
  await click("Next");
  await signal();
  assert(await page.evaluate(() => a.src.endsWith("/demo2.wav")));
  await click("Equalizer");
  await click("Bass");
  await signal();
  await page.screenshot({ path: "artifacts/eq.png" });
  await click("Bypass");
  await signal();
  console.log("A03 rapid switch, EQ live output");
  await click("Settings");
  await page.getByLabel("Unmetered", { exact: true }).selectOption("compact");
  await click("Next");
  await signal();
  assert(await page.evaluate(() => a.src.endsWith("/demo3-compact.wav")));
  await click("This device");
  await page.getByLabel("Import lyrics").setInputFiles({
    name: "timed.lrc",
    mimeType: "text/plain",
    buffer: Buffer.from("[00:00.00]Wind\n[00:08.00]Leaves"),
  });
  await click("Leaves");
  await page.waitForFunction(
    () =>
      a.currentTime > 7.95 &&
      document.querySelector(".verse.active")?.textContent === "Leaves",
  );
  console.log("compact variant, timed lyrics and lyric seek");
  await page.goto(origin + "#release/demo0");
  await click("Options Amber Drift");
  await click("Download");
  await page.waitForFunction(
    () => JSON.parse(localStorage.timbra).downloads.includes("demo0"),
    null,
    { timeout: 5000 },
  );
  await page.close();
  await context.setOffline(true);
  page = await context.newPage();
  await page.goto(origin + "#downloads");
  await click("Play Amber Drift Mira Vale");
  await signal();
  assert(await page.evaluate(() => a.src.startsWith("blob:")));
  await page.getByLabel("Seek", { exact: true }).press("ArrowRight");
  await page.screenshot({ path: "artifacts/disconnected.png" });
  console.log("A08 new offline tab · verified local blob signal");
  await context.setOffline(false);
  const matrix = {};
  for (const ext of ["mp3", "flac", "wav", "m4a", "ogg", "opus"]) {
    const path = "artifacts/test." + ext;
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-y",
      "-i",
      "dist/demo1.wav",
      "-t",
      "4",
      "-metadata",
      "title=Format " + ext,
      path,
    ]);
    await page.goto(origin + "#add");
    await page.locator("input[type=file]").first().setInputFiles(path);
    try {
      await click("Play Format " + ext + " Unknown artist");
      await signal();
      matrix[ext] = await page.evaluate(() => a.duration);
    } catch (e) {
      matrix[ext] =
        "Failed · " + (await page.innerText("body")).split("\n").at(-1);
    }
    console.log(ext, matrix[ext]);
  }
  writeFileSync(
    "artifacts/codecs.json",
    JSON.stringify({ browser: browser.version(), matrix }, null, 2),
  );
  assert(Object.values(matrix).every((n) => n > 3));
  // Two equal tones through the real player graph. Compare levels per EQ state.
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-f",
    "lavfi",
    "-i",
    "aevalsrc=0.3*sin(2*PI*60*t)+0.3*sin(2*PI*1400*t):s=48000:d=30",
    "-metadata",
    "title=EQ probe",
    "artifacts/eq-probe.wav",
  ]);
  await page.goto(origin + "#add");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles("artifacts/eq-probe.wav");
  await click("Play EQ probe Unknown artist");
  await signal();
  await click("Equalizer");
  const measure = async (preset) => {
    await click(preset);
    await page.evaluate(() => {
      m.fftSize = 16384;
      m.smoothingTimeConstant = 0;
    });
    await page.waitForTimeout(900);
    return page.evaluate(() => {
      const f = new Float32Array(m.frequencyBinCount),
        v = new Float32Array(m.fftSize);
      m.getFloatFrequencyData(f);
      m.getFloatTimeDomainData(v);
      const bin = (hz) => {
        const i = Math.round((hz * m.fftSize) / m.context.sampleRate);
        return Math.max(...f.slice(i - 3, i + 4));
      };
      return {
        low: bin(60),
        mid: bin(1400),
        peak: Math.max(...v.map(Math.abs)),
      };
    });
  };
  const eq = {};
  for (const preset of ["Bypass", "Flat", "Bass"])
    eq[preset] = await measure(preset);
  const tilt = (x) => x.low - x.mid;
  console.log("EQ", JSON.stringify(eq));
  assert(
    Math.abs(tilt(eq.Bypass)) < 1 && Math.abs(tilt(eq.Flat)) < 1,
    "neutral states keep tones level",
  );
  assert(
    tilt(eq.Bass) > 3.5 && tilt(eq.Bass) < 7,
    "bass preset lifts 60 Hz relative to 1.4 kHz",
  );
  assert(
    eq.Bass.peak <= eq.Flat.peak * 1.02,
    "automatic headroom prevents louder peaks",
  );
  assert(eq.Bass.mid < eq.Flat.mid, "preamp lowers midrange under boost");
  writeFileSync(
    "artifacts/eq-response.json",
    JSON.stringify(
      { browser: browser.version(), tones: [60, 1400], eq },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
