import { chromium } from "playwright";
import { database } from "../server/store.js";
import { serve } from "../server/main.js";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { once } from "node:events";
import { execFileSync } from "node:child_process";
mkdirSync("artifacts", { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER || "chrome",
});
const server = serve({ port: 0, store: database("artifacts/browser") });
await once(server, "listening");
const origin = "http://127.0.0.1:" + server.address().port;
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const external = [];
  await page.route("**/*", (route) => {
    if (
      route
        .request()
        .url()
        .startsWith(origin + "/")
    )
      return route.continue();
    external.push(route.request().url());
    return route.abort();
  });
  page.on("pageerror", (e) => console.error(e));
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 160));
  });
  await page.addInitScript(() => {
    localStorage.setItem("timbra.devSamples", "1");
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (out, ...args) {
      if (out instanceof AudioDestinationNode) {
        const meter = this.context.createAnalyser();
        window.meter = meter;
        connect.call(this, meter);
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
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const snapshot = () => page.evaluate(() => JSON.parse(localStorage.timbra));
  const signal = () =>
    page.waitForFunction(() => {
      if (!window.meter || sound.paused || sound.currentTime < 0.15)
        return false;
      const v = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(v);
      return Math.max(...v) > 0.01;
    });
  await page.goto(origin);
  await page.getByText("Play developer samples").waitFor();
  for (const [w, h] of [
    [390, 844],
    [820, 1024],
    [1440, 960],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await page.screenshot({ path: "docs/home-" + w + ".png" });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await page.getByLabel("Search music").fill("Amber");
  await page.getByRole("button", { name: "Afterglow", exact: true }).click();
  await click("Play release");
  await signal();
  console.log(
    "A01 decoded",
    await page.evaluate(() => [
      sound.currentTime,
      sound.duration,
      meter.context.sampleRate,
    ]),
  );
  await page.getByLabel("Seek", { exact: true }).press("End");
  await click("Play release");
  await signal();
  await page
    .getByLabel("Seek", { exact: true })
    .click({ position: { x: 90, y: 3 } });
  await page.waitForFunction(() => sound.currentTime > 4 && !sound.seeking);
  await click("Pause");
  assert(await page.evaluate(() => sound.paused));
  await click("Play");
  await signal();
  await click("Like Amber Drift");
  await page.getByLabel("Search music").fill("Tidal");
  await click("Play next Tidal Bloom");
  await click("Queue");
  await click("Save queue as playlist");
  await page.getByLabel("Playlist name").fill("Sunset");
  await click("Save playlist");
  await page.waitForURL("**/#playlist/*");
  await page.reload();
  await page.waitForFunction(
    () => !!window.sound && sound.paused && sound.currentTime > 4,
  );
  const data = await snapshot();
  assert.deepEqual(data.likes, ["demo0"]);
  assert.equal(data.lists[0].entries.length, 2);
  await click("Next");
  await signal();
  assert.equal(
    await page.evaluate(() => sound.src.endsWith("demo1.wav")),
    true,
  );
  console.log("seek, pause, save, restart, next OK");
  await click("My library");
  await click("Add my music");
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-i",
    "dist/demo2.wav",
    "-metadata",
    "title=Étoile",
    "-metadata",
    "artist=आकाश",
    "artifacts/real.mp3",
  ]);
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles("artifacts/real.mp3");
  await click("Play Étoile आकाश");
  await signal();
  assert.equal((await snapshot()).files[0].artist, "आकाश");
  assert.deepEqual(external, []);
  console.log("local import and playback, external requests blocked OK");
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
