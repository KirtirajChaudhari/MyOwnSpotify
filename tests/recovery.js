import { chromium } from "playwright";
import { serve } from "../server/main.js";
import { database } from "../server/store.js";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const dir = mkdtempSync(join(tmpdir(), "timbra-offline-"));
const server = serve({ port: 0, store: database(dir) });
await once(server, "listening");
const origin = "http://127.0.0.1:" + server.address().port + "/";
let ctx, page;
async function start(offline = false) {
  ctx = await chromium.launchPersistentContext(join(dir, "profile"), {
    channel: process.env.BROWSER || "chrome",
    offline,
  });
  page = await ctx.newPage();
  page.setDefaultTimeout(7000);
  await page.addInitScript(() => {
    localStorage.setItem("timbra.devSamples", "1");
    const A = Audio;
    window.Audio = class extends A {
      constructor() {
        super();
        window.a = this;
      }
    };
    const old = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (node, ...args) {
      if (node instanceof AudioDestinationNode) {
        window.m = this.context.createAnalyser();
        old.call(this, m);
      }
      return old.call(this, node, ...args);
    };
  });
}
const click = (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
try {
  await start();
  await page.goto(origin + "#release/demo0");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  let release;
  const held = new Promise((r) => (release = r));
  await page.route("**/demo0.wav", async (r) => {
    if (r.request().resourceType() !== "fetch") return r.continue();
    await held;
    await r.abort().catch(() => {});
  });
  await click("Options Amber Drift");
  await click("Download");
  await click("Pause download");
  release();
  assert.deepEqual(
    await page.evaluate(() => JSON.parse(localStorage.timbra).downloads),
    [],
  );
  await ctx.close();
  await start();
  await page.goto(origin + "#downloads");
  await click("Restart download");
  await page.waitForFunction(
    () => JSON.parse(localStorage.timbra).downloads.length === 1,
  );
  await page.goto(origin + "#settings");
  await page.getByText("Private listening · Off").click();
  let attempts = 0;
  await page.route("https://upload.wikimedia.org/**", (r) => {
    attempts++;
    return r.abort();
  });
  await page.goto(origin + "#add");
  await click("Add open recording");
  await click("Play release");
  await page.getByRole("button", { name: "Retry" }).waitFor();
  await click("Home");
  await click("Play developer samples");
  await page.waitForFunction(
    () => window.a && a.currentTime > 0.55 && !a.paused,
  );
  assert.equal(attempts, 1);
  await click("Pause");
  assert.deepEqual(
    await page.evaluate(() => JSON.parse(localStorage.timbra).events),
    [],
  );
  console.log("A12 private history and A13 failed remote to local");
  await ctx.close();
  server.closeAllConnections();
  server.close();
  await once(server, "close");
  await start(true);
  await page.goto(origin + "#downloads");
  await click("Play Amber Drift Mira Vale");
  await page.waitForFunction(
    () =>
      window.m && a.src.startsWith("blob:") && !a.paused && a.currentTime > 0.3,
  );
  await page.getByLabel("Seek", { exact: true }).press("PageUp");
  await page.waitForFunction(() => {
    const v = new Float32Array(m.fftSize);
    m.getFloatTimeDomainData(v);
    return a.currentTime > 4 && Math.max(...v) > 0.01;
  });
  await click("Save Amber Drift to playlist");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "New playlist" })
    .click();
  await page.getByLabel("Playlist name").fill("Airplane");
  await click("Save playlist");
  await page.waitForURL("**/#playlist/*");
  await page.reload();
  await page.getByRole("heading", { name: "Airplane" }).waitFor();
  console.log(
    "A08 interrupted download, restart, full browser cold boot with stopped server, seek, signal and offline save",
  );
} finally {
  await ctx?.close();
  if (server.listening) {
    server.closeAllConnections();
    server.close();
  }
}
