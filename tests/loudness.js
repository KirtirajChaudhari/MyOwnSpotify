// B17: fixtures at different loudness levels with ReplayGain tags. With
// normalisation on, the output must land within ±1 LU of the target.
// Loudness is measured with FFmpeg's EBU R128 filter; the output level is
// measured on the real Web Audio graph. node tests/loudness.js
import { chromium } from "playwright";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import assert from "node:assert/strict";
import { database } from "../server/store.js";
import { serve } from "../server/main.js";

const target = -18; // LUFS, the ReplayGain 2.0 reference level
const dir = mkdtempSync(join(tmpdir(), "timbra-loud-"));
// FFmpeg prints the summary on stderr; spawnSync collects it.
const measure = (file) => {
  const r = spawnSync(
    "ffmpeg",
    [
      "-hide_banner",
      "-nostats",
      "-i",
      file,
      "-af",
      "ebur128",
      "-f",
      "null",
      "-",
    ],
    {
      encoding: "utf8",
    },
  );
  return Number(
    /I:\s+(-?[\d.]+) LUFS/.exec(r.stderr.split("Summary:").at(-1))[1],
  );
};

const fixtures = [];
for (const [name, amp] of [
  ["Loud fixture", 0.7],
  ["Quiet fixture", 0.05],
]) {
  const raw = join(dir, name + ".raw.flac");
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-f",
    "lavfi",
    "-i",
    `aevalsrc=${amp}*sin(2*PI*997*t):s=48000:d=12`,
    raw,
  ]);
  const loudness = measure(raw);
  const gain = target - loudness;
  const file = join(dir, name + ".flac");
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-i",
    raw,
    "-metadata",
    `title=${name}`,
    "-metadata",
    `REPLAYGAIN_TRACK_GAIN=${gain.toFixed(2)} dB`,
    "-metadata",
    `REPLAYGAIN_TRACK_PEAK=${amp.toFixed(6)}`,
    file,
  ]);
  fixtures.push({ name, file, loudness, gain });
}

const server = serve({ port: 0, store: database(join(dir, "data")) });
await once(server, "listening");
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  channel: process.env.BROWSER || "chrome",
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.addInitScript(() => {
    localStorage.setItem("timbra.devSamples", "1");
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (out, ...args) {
      if (out instanceof AudioDestinationNode) {
        window.meter = this.context.createAnalyser();
        window.meter.fftSize = 32768;
        connect.call(this, window.meter);
      }
      return connect.call(this, out, ...args);
    };
    const Media = window.Audio;
    window.Audio = class extends Media {
      constructor() {
        super();
        window.sound = this;
      }
    };
  });
  await page.goto(origin + "/#add");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles(fixtures.map((f) => f.file));
  await page.getByText(/^2 added/).waitFor();
  // Full volume so the measured level is the normalised level itself.
  await page.getByLabel("Volume", { exact: true }).fill("1");
  const level = async (title) => {
    await page.goto(origin + "/#library");
    await page
      .getByRole("button", { name: new RegExp("^Play " + title) })
      .first()
      .click();
    await page.waitForFunction(
      () => window.meter && !sound.paused && sound.currentTime > 2,
    );
    await page.waitForTimeout(1000);
    return page.evaluate(() => {
      const v = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(v);
      const rms = Math.sqrt(v.reduce((n, x) => n + x * x, 0) / v.length);
      // BS.1770 calibration: a 997 Hz sine of peak amplitude A measures
      // 20·log10(A) − 3.01 LUFS, and A = rms·√2.
      return 20 * Math.log10(rms * Math.SQRT2) - 3.01;
    });
  };
  const results = {};
  for (const f of fixtures)
    results[f.name] = {
      sourceLufs: f.loudness,
      gainDb: f.gain,
      outputLufs: await level(f.name),
    };
  console.log(JSON.stringify(results));
  for (const r of Object.values(results))
    assert(
      Math.abs(r.outputLufs - target) <= 1,
      `output ${r.outputLufs.toFixed(2)} LUFS within ±1 LU of ${target}`,
    );
  mkdirSync("docs/phase2/evidence/m5", { recursive: true });
  writeFileSync(
    "docs/phase2/evidence/m5/loudness.json",
    JSON.stringify({ target, browser: browser.version(), results }, null, 2),
  );
  console.log("B17 normalised output within ±1 LU of", target, "LUFS");
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
