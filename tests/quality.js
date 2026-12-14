import { search } from "../shared/find.js";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { serve } from "../server/main.js";
import { database } from "../server/store.js";
import { once } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync("artifacts", { recursive: true });
const report = {};
function measure(key, samples, budget) {
  samples.sort((a, b) => a - b);
  const p95 = samples[Math.ceil(0.95 * samples.length) - 1];
  report[key] = {
    trials: samples.length,
    median: samples[Math.floor(samples.length / 2)],
    p95,
    budget,
  };
  console.log(key, report[key]);
}
const library = Array.from({ length: 10000 }, (_, i) => ({
  title: "Title " + i,
  artist: "Artist " + (i % 100),
  album: "Release " + Math.floor(i / 12),
}));
const samples = [];
for (let n = 0; n < 25; n++) {
  const start = performance.now();
  search(library, "Title " + n * 13);
  samples.push(performance.now() - start);
}
measure("search", samples, 250);
const server = serve({ port: 0, store: database("artifacts/quality") });
await once(server, "listening");
const browser = await chromium.launch({
  channel: process.env.BROWSER || "chrome",
});
try {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const origin = "http://127.0.0.1:" + server.address().port + "/";
  await page.addInitScript(() => {
    localStorage.setItem("timbra.devSamples", "1");
    const old = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (out, ...args) {
      if (out instanceof AudioDestinationNode) {
        window.m = this.context.createAnalyser();
        old.call(this, m);
      }
      return old.call(this, out, ...args);
    };
    const A = Audio;
    window.Audio = class extends A {
      constructor() {
        super();
        window.a = this;
      }
    };
  });
  await page.goto(origin);
  await page.getByRole("button", { name: "Play developer samples" }).click();
  await page.waitForFunction(() => !a.paused && a.currentTime > 0.1);
  const first = [],
    seeks = [];
  for (let i = 0; i < 10; i++) {
    const [ms, seek] = await page.evaluate(async () => {
      const start = performance.now();
      [...document.querySelectorAll("button")]
        .find((b) => b.textContent === "Play developer samples")
        .click();
      await new Promise((resolve, reject) => {
        const poll = () => {
          if (performance.now() - start > 3000)
            return reject(
              Error(
                "Signal timeout " +
                  a.paused +
                  " " +
                  a.currentTime +
                  " " +
                  window.m?.context.state +
                  " " +
                  document.body.innerText.slice(-120),
              ),
            );
          if (window.m) {
            const v = new Float32Array(m.fftSize);
            m.getFloatTimeDomainData(v);
            if (!a.paused && Math.max(...v) > 0.015) return resolve();
          }
          requestAnimationFrame(poll);
        };
        poll();
      });
      const t = performance.now();
      await new Promise((resolve) => {
        a.onseeked = resolve;
        a.currentTime = 13;
      });
      return [t - start, performance.now() - t];
    });
    first.push(ms);
    seeks.push(seek);
  }
  measure("firstSignal", first, 1000);
  measure("seeked", seeks, 500);
  console.log("browser", browser.version());
  const failures = [];
  for (const [width, height] of [
    [1440, 960],
    [390, 844],
    [320, 640],
    [820, 960],
  ]) {
    await page.setViewportSize({ width, height });
    for (const route of [
      "home",
      "now",
      "queue",
      "settings",
      "add",
      "library",
    ]) {
      await page.goto(origin + "#" + route);
      await page.waitForTimeout(100);
      if (
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        failures.push([width, route, "overflow"]);
      if (width === 390 || width === 1440) {
        const result = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        for (const v of result.violations)
          failures.push([width, route, v.id, v.nodes[0].target]);
      }
    }
  }
  report.failures = failures;
  console.log("failures", JSON.stringify(failures).slice(0, 1000));
  writeFileSync("artifacts/quality.json", JSON.stringify(report, null, 2));
  assert.equal(failures.length, 0);
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
