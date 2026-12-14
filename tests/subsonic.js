// B15: browse and play from a disposable Navidrome container holding only
// generated fixtures. Credentials must never reach the browser.
// Needs Docker and the deluan/navidrome image. node tests/subsonic.js
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { bareMp3, id3v23 } from "./fixtures.js";

const music = mkdtempSync(join(tmpdir(), "timbra-nd-music-"));
const scratch = mkdtempSync(join(tmpdir(), "timbra-nd-tones-"));
for (const [i, hz] of [220, 330, 440].entries())
  writeFileSync(
    join(music, `fixture${i}.mp3`),
    Buffer.concat([
      id3v23({
        TIT2: `Fixture Song ${i}`,
        TPE1: "Fixture Band",
        TALB: "Fixture Album",
        TRCK: String(i + 1),
      }),
      bareMp3(join(scratch, `tone${i}.mp3`), 20, hz),
    ]),
  );
const port = 4600 + Math.floor(Math.random() * 300);
const name = "timbra-navidrome-test-" + randomBytes(3).toString("hex");
const password = randomBytes(12).toString("hex");
execFileSync("docker", [
  "run",
  "-d",
  "--rm",
  "--name",
  name,
  "-p",
  `127.0.0.1:${port}:4533`,
  "-v",
  `${music.replace(/\\/g, "/")}:/music:ro`,
  "-e",
  "ND_LOGLEVEL=warn",
  "deluan/navidrome:latest",
]);
const nd = `http://127.0.0.1:${port}`;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
let browser, server;
// Fetch timeouts are unref'd; keep the process alive until cleanup runs.
const keepAlive = setInterval(() => {}, 1000);
try {
  for (let i = 0; i < 60; i++) {
    const ok = await fetch(nd + "/ping", {
      signal: AbortSignal.timeout(2000),
    }).then(
      (r) => r.ok,
      () => false,
    );
    if (ok) break;
    await wait(1000);
  }
  const admin = await fetch(nd + "/auth/createAdmin", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "fixture", password }),
  });
  assert(admin.ok, "admin created in disposable container");
  process.env.SUBSONIC_URL = nd;
  process.env.SUBSONIC_USER = "fixture";
  process.env.SUBSONIC_PASSWORD = password;
  const { subsonic } = await import("../server/subsonic.js");
  let songs = [];
  for (let i = 0; i < 60 && songs.length < 3; i++) {
    songs = await subsonic.search("Fixture").catch(() => []);
    if (songs.length < 3) await wait(1000);
  }
  assert.equal(songs.length, 3, "Navidrome indexed the fixtures");

  const { serve } = await import("../server/main.js");
  const { database } = await import("../server/store.js");
  server = serve({
    port: 0,
    store: database(mkdtempSync(join(tmpdir(), "timbra-ss-"))),
  });
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch({ channel: process.env.BROWSER || "chrome" });
  const page = await browser.newPage();
  const seen = [];
  page.on("response", async (r) => {
    const body = r.headers()["content-type"]?.includes("json")
      ? await r.text().catch(() => "")
      : "";
    seen.push({ url: r.url(), body });
  });
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (out, ...args) {
      if (out instanceof AudioDestinationNode) {
        window.meter = this.context.createAnalyser();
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
  await page.goto(origin + "/#search");
  await page.getByLabel("Search music").fill("Fixture Song");
  await page
    .getByText("Your server · 3 found")
    .waitFor({ timeout: 15000 })
    .catch(async (e) => {
      console.log(await page.innerText("main"));
      throw e;
    });
  await page
    .getByRole("button", { name: "Play Fixture Song 1 Fixture Band" })
    .click();
  await page.waitForFunction(
    () => {
      if (!window.meter || sound.paused || sound.currentTime < 0.3)
        return false;
      const v = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(v);
      return Math.max(...v.map(Math.abs)) > 0.01;
    },
    null,
    { timeout: 15000 },
  );
  assert(
    await page.evaluate(() => sound.src.includes("/api/subsonic/stream/")),
    "same-origin stream",
  );
  assert(
    seen.every((r) => !r.url.startsWith(nd)),
    "browser never contacts the Subsonic server",
  );
  assert(
    seen.every(
      (r) =>
        !r.body.includes(password) &&
        !/[?&]t=[a-f0-9]{32}/.test(r.body) &&
        !r.url.includes("u=fixture"),
    ),
    "no credentials or tokens reach the browser",
  );
  const range = await page.evaluate(
    async (src) => {
      const r = await fetch(src, { headers: { range: "bytes=0-99" } });
      return [r.status, (await r.arrayBuffer()).byteLength];
    },
    await page.evaluate(() => sound.src),
  );
  assert.deepEqual(range, [206, 100], "byte ranges pass through");
  mkdirSync("docs/phase2/evidence/m3", { recursive: true });
  console.log(
    "B15 Navidrome 0.65.0 disposable container: search, play with decoded signal, ranges 206, no credentials in browser",
  );
} finally {
  await browser?.close();
  server?.closeAllConnections();
  server?.close();
  execFileSync("docker", ["rm", "-f", name], { stdio: "ignore" });
  clearInterval(keepAlive);
}
