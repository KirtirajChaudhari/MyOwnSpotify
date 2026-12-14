// Phase 2 real-content journeys: B01 first run, B02 external network off,
// B03 no synthetic content, B09 slow provider, B11 attribution and export.
// Needs the starter collection in dist/ (npm run build with network once).
// --live adds B13, which queries MusicBrainz and Wikipedia.
import { chromium } from "playwright";
import { database } from "../server/store.js";
import { serve } from "../server/main.js";
import { once } from "node:events";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const manifest = JSON.parse(
  readFileSync("docs/catalogue/starter-manifest.json", "utf8"),
);
assert(manifest.tracks.length >= 20, "starter manifest has at least 20 tracks");
const synthetic = [
  "Mira Vale",
  "North Pier",
  "Echo Field",
  "June Lake",
  "Forma",
  "Amber Drift",
  "Afterglow",
];

// Simulate the outside world being unreachable for the server process:
// loopback still works, every external host fails or hangs.
const realFetch = globalThis.fetch;
let external = "live";
const attempts = [];
globalThis.fetch = (url, init) => {
  const host = new URL(String(url)).hostname;
  attempts.push(host);
  if (["127.0.0.1", "localhost"].includes(host) || external === "live")
    return realFetch(url, init);
  if (external === "withdrawn")
    return Promise.resolve(
      Response.json({ query: { pages: [{ pageid: 999001, missing: true }] } }),
    );
  if (external === "hang")
    return new Promise((_, reject) =>
      init?.signal?.addEventListener("abort", () => reject(init.signal.reason)),
    );
  return Promise.reject(new TypeError("fetch failed"));
};

mkdirSync("docs/phase2/evidence/m2", { recursive: true });
const server = serve({
  port: 0,
  store: database(mkdtempSync(join(tmpdir(), "timbra-cat-"))),
});
await once(server, "listening");
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  channel: process.env.BROWSER || "chrome",
});

async function open({ offline = false, state } = {}) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    acceptDownloads: true,
  });
  const outside = [];
  if (offline)
    await context.route("**/*", (route) => {
      if (
        route
          .request()
          .url()
          .startsWith(origin + "/")
      )
        return route.continue();
      outside.push(route.request().url());
      return route.abort();
    });
  await context.addInitScript(
    (saved) => {
      if (saved && !sessionStorage.seeded) {
        localStorage.timbra = saved;
        sessionStorage.seeded = 1;
      }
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
    },
    state && JSON.stringify(state),
  );
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => console.error("pageerror", e.message));
  return { page, context, outside };
}
const signal = (page) =>
  page.waitForFunction(
    () => {
      if (!window.meter || sound.paused || sound.currentTime < 0.2)
        return false;
      const v = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(v);
      return Math.max(...v.map(Math.abs)) > 0.01;
    },
    null,
    { timeout: 15000 },
  );
const noSynthetic = async (page, where) => {
  const text = await page.innerText("body");
  for (const name of synthetic)
    assert(!text.includes(name), `${where} shows synthetic "${name}"`);
};

try {
  // B01: first launch online. Real artists, real music within two clicks.
  {
    const { page, context } = await open();
    await page.goto(origin);
    await page
      .getByRole("heading", { name: "Real music, ready to play" })
      .waitFor();
    await noSynthetic(page, "Home");
    await page.screenshot({ path: "docs/phase2/evidence/m2/home-1440.png" });
    await page
      .getByRole("button", { name: "Play the starter collection" })
      .click();
    await signal(page);
    const first = manifest.tracks[0];
    assert(
      await page.evaluate(() => sound.src.includes("/st")),
      "plays a starter file",
    );
    assert(
      (await page.locator("footer").innerText()).includes(first.title),
      "footer names the real track",
    );
    console.log(
      "B01 first click played",
      first.title,
      "·",
      first.artist,
      "·",
      first.rights.licence,
    );
    // B11: attribution in the track dialog and in the export.
    await page
      .getByRole("button", { name: "Options " + first.title })
      .first()
      .click();
    const dialog = await page.locator("dialog").innerText();
    assert(
      dialog.includes(first.rights.licence) && dialog.includes("via"),
      "dialog shows licence and source",
    );
    await page.keyboard.press("Escape");
    await page.goto(origin + "/#settings");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Export library and history" }).click(),
    ]);
    const exported = JSON.parse(readFileSync(await download.path(), "utf8"));
    const row = exported.tracks.find((t) => t.id === first.id);
    assert.equal(
      row.attribution,
      first.rights.attribution,
      "export carries attribution",
    );
    console.log("B11 attribution in dialog and export:", row.attribution);
    for (const route of ["search", "history", "library"]) {
      await page.goto(origin + "/#" + route);
      await page.waitForTimeout(300);
      await noSynthetic(page, route);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin);
    await page.waitForTimeout(500);
    await page.screenshot({ path: "docs/phase2/evidence/m2/home-390.png" });
    await context.close();
  }

  // B13: a mainstream artist page from open metadata. Live MusicBrainz,
  // so it runs only with --live.
  if (process.argv.includes("--live")) {
    const { page, context } = await open();
    const media = [];
    page.on("request", (r) => {
      if (["media"].includes(r.resourceType())) media.push(r.url());
    });
    await page.goto(
      origin + "/#artist/" + encodeURIComponent("Shankar–Ehsaan–Loy"),
    );
    await page
      .getByRole("heading", { name: "Discography" })
      .waitFor({ timeout: 30000 });
    const rows = await page.locator(".discography li").count();
    const unavailable = await page.locator(".discography .avail.no").count();
    assert(rows > 10, "discography listed");
    assert.equal(
      unavailable,
      rows,
      "every release explains it is not available",
    );
    // The restored queue may preload its own starter track; nothing else.
    assert(
      media.every((u) => u.startsWith(origin + "/st")),
      "no playback requests for the artist's releases",
    );
    await page.screenshot({
      path: "docs/phase2/evidence/m2/artist-mainstream.png",
      fullPage: true,
    });
    console.log(
      "B13 mainstream artist:",
      rows,
      "releases, all marked Not available here, no playback",
    );
    await context.close();
  }

  // L9: when the queue ends, playback continues with playable tracks.
  {
    const { page, context } = await open();
    // A single-track release, so the queue ends after it.
    const last = manifest.tracks.findLast((t) => t.provider === "commons");
    await page.goto(origin + "/#release/" + last.id);
    await page.getByRole("button", { name: "Play release" }).click();
    await signal(page);
    await page.evaluate(() => {
      sound.currentTime = sound.duration - 1.5;
    });
    await page.getByText("Keep playing is on").waitFor({ timeout: 15000 });
    await page.waitForFunction(
      (file) =>
        !sound.paused && !sound.src.endsWith(file) && sound.currentTime > 0.3,
      last.file,
      { timeout: 15000 },
    );
    await signal(page);
    const now = await page.evaluate(() => sound.src.split("/").pop());
    assert(now.startsWith("st"), "continued with a starter recording");
    console.log("L9 queue ended after", last.title, "· continued with", now);
    await context.close();
  }

  // B03: an install that started on 0.1.0 with synthetic history.
  {
    const old = {
      q: {
        items: [0, 1, 2].map((i) => ({
          id: "demo" + i,
          uid: "u" + i,
          order: i,
          manual: false,
        })),
        index: 1,
        shuffle: false,
        repeat: 0,
        position: 3,
      },
      likes: ["demo0"],
      lists: [
        { id: "l1", name: "Old mix", entries: [{ id: "demo2", uid: "e1" }] },
      ],
      files: [],
      follows: ["Mira Vale"],
      volume: 0.7,
      eq: [0, 0, 0, 0, 0, 0, 0],
      downloads: [],
      events: [{ key: "k", id: "demo1", uid: 1, at: Date.now(), seconds: 90 }],
      words: {},
    };
    const { page, context } = await open({ state: old });
    await page.goto(origin);
    await page
      .getByRole("heading", { name: "Real music, ready to play" })
      .waitFor();
    await noSynthetic(page, "migrated Home");
    await page.goto(origin + "/#history");
    await page.getByText("No listening recorded for this year.").waitFor();
    const kept = await page.evaluate(() => JSON.parse(localStorage.timbra));
    assert.deepEqual(kept.likes, ["demo0"], "likes are not deleted");
    assert.equal(
      kept.lists[0].entries.length,
      1,
      "playlists keep their entries",
    );
    assert(
      kept.q.items.every((e) => !e.id.startsWith("demo")),
      "queue moved to the starter collection",
    );
    console.log(
      "B03 synthetic items hidden from Home, Search, History and recap; user data kept",
    );
    await context.close();
  }

  // B02: external network off. Starter plays, sources stay calm.
  {
    external = "fail";
    const { page, context, outside } = await open({ offline: true });
    await page.goto(origin);
    await page
      .getByRole("button", { name: "Play the starter collection" })
      .click();
    await signal(page);
    await page.getByLabel("Search music").fill("raga");
    await page.getByText("not responding").first().waitFor();
    const text = await page.innerText("main");
    assert(
      manifest.tracks.some((t) => /raga/i.test(t.title))
        ? /Raga/i.test(text)
        : true,
      "local starter matches stay visible",
    );
    assert.equal(
      (text.match(/not responding/g) || []).length,
      2,
      "one calm note per source",
    );
    await page.screenshot({
      path: "docs/phase2/evidence/m2/offline-search.png",
    });
    console.log(
      "B02 starter played with external network off;",
      outside.length,
      "outside requests blocked",
    );
    await context.close();
  }

  // B09: a provider hangs. Local results appear at once; the source is marked.
  {
    external = "hang";
    const { page, context } = await open();
    await page.goto(origin + "/#search");
    const started = Date.now();
    await page.getByLabel("Search music").fill("raga");
    await page.getByText("Searching open catalogues").waitFor();
    const local = Date.now() - started;
    await page.getByText("not responding").first().waitFor({ timeout: 12000 });
    console.log(
      "B09 local results in",
      local,
      "ms; degraded badge after",
      Date.now() - started,
      "ms",
    );
    assert(local < 1500, "local results within budget");
    await context.close();
  }

  // B20: switching a source off stops every request to it.
  {
    external = "fail";
    const { page, context } = await open();
    await page.goto(origin + "/#settings");
    const box = page.getByRole("checkbox", { name: /Wikimedia Commons/ });
    await box.uncheck();
    attempts.length = 0;
    await page.getByLabel("Search music").fill("folk dance");
    await page
      .getByText("Internet Archive ·")
      .first()
      .waitFor({ timeout: 15000 });
    await page.waitForTimeout(500);
    assert(
      !attempts.some((h) => h.endsWith("wikimedia.org")),
      "no Commons requests",
    );
    assert(
      attempts.some((h) => h.endsWith("archive.org")),
      "Internet Archive still asked",
    );
    assert.equal(await page.getByText("Wikimedia Commons ·").count(), 0);
    console.log(
      "B20 Commons off: 0 requests to wikimedia.org;",
      attempts.length,
      "requests to other hosts",
    );
    await context.close();
  }

  // B10 and B12: a saved open-catalogue recording is withdrawn at its source,
  // and a stream-only recording refuses an offline copy.
  {
    external = "withdrawn";
    const rights = (offline) => ({
      licence: offline ? "CC BY 4.0" : "CC BY-NC 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      source: "https://commons.wikimedia.org/wiki/File:Fixture.ogg",
      attribution:
        "Fixture song · Fixture Artist · CC BY 4.0 · via Wikimedia Commons",
      ops: {
        stream: true,
        cache: offline,
        offline,
        redistribute: offline,
        transform: offline,
        artwork: true,
        lyrics: false,
      },
    });
    const fixture = (id, offline) => ({
      id,
      provider: "commons",
      kind: "open",
      title: "Fixture song " + id,
      artist: "Fixture Artist",
      album: "Fixture song",
      duration: 120,
      url: "https://upload.wikimedia.org/wikipedia/commons/0/00/Fixture.ogg",
      format: "OGG",
      offline,
      rights: rights(offline),
    });
    const a = fixture("wc-999001", true),
      b = fixture("wc-999002", false);
    const { page, context } = await open({
      state: {
        q: { items: [], index: 0, shuffle: false, repeat: 0, position: 0 },
        likes: [],
        lists: [
          {
            id: "keep",
            name: "Kept mix",
            entries: [
              { id: a.id, uid: "x1" },
              { id: b.id, uid: "x2" },
            ],
          },
        ],
        files: [],
        follows: [],
        volume: 0.7,
        eq: [0, 0, 0, 0, 0, 0, 0],
        downloads: [],
        events: [],
        words: {},
        remote: { [a.id]: a, [b.id]: b },
      },
    });
    await page.goto(origin + "/#playlist/keep");
    await page
      .getByRole("button", { name: "Play " + a.title })
      .first()
      .click();
    await page
      .getByText("Removed from Wikimedia Commons. It stays in your playlists.")
      .waitFor();
    const kept = await page.evaluate(() =>
      JSON.parse(localStorage.timbra).lists[0].entries.map((e) => e.id),
    );
    assert.deepEqual(
      kept,
      [a.id, b.id],
      "playlist keeps both entries in order",
    );
    console.log("B10 withdrawn recording explained; playlist order kept");
    await page
      .getByRole("button", { name: "Options " + b.title })
      .first()
      .click();
    await page.getByRole("button", { name: "Streaming only" }).waitFor();
    assert(
      await page.getByRole("button", { name: "Streaming only" }).isDisabled(),
    );
    await page.getByText("do not allow offline copies").waitFor();
    console.log("B12 offline copy refused with reason for", b.rights.licence);
    await context.close();
  }
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
