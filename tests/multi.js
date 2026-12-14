import { chromium } from "playwright";
import { database } from "../server/store.js";
import { serve } from "../server/main.js";
import { once } from "node:events";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
const file = join(mkdtempSync(join(tmpdir(), "timbra-file-")), "sketch.mp3");
const store = database(mkdtempSync(join(tmpdir(), "timbra-multi-")));
const server = serve({ port: 0, store });
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port + "/";
const b = await chromium.launch({ channel: process.env.BROWSER || "chrome" });
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
async function client(name) {
  const p = await b.newPage();
  p.setDefaultTimeout(8500);
  p.on("pageerror", (e) => console.log("error", e.message));
  await p.addInitScript(() => {
    localStorage.setItem("timbra.devSamples", "1");
    const A = Audio;
    window.Audio = class extends A {
      constructor() {
        super();
        window.a = this;
        this.onplaying = () => (window.started = Date.now());
        this.onpause = () => (window.stopped = Date.now());
      }
    };
  });
  const r = await p.request.post(url + "api/login", {
    headers: { "x-timbra": "1" },
    data: { code: store.invite(name) },
  });
  assert(r.ok());
  await p.goto(url);
  await click(p, "Play developer samples");
  await p.waitForFunction(() => a.currentTime > 0.3);
  await click(p, "This device");
  return p;
}
try {
  const target = await client("a");
  await click(target, "Pause");
  const src = await client("a");
  await click(src, "Transfer");
  await target.waitForFunction(() => !a.paused && a.currentTime > 0.45);
  await src.waitForFunction(() => a.paused);
  await target.waitForTimeout(1300);
  const left = await src.evaluate(() => [a.currentTime, stopped, a.paused]);
  const right = await target.evaluate(() => [a.currentTime, started, a.paused]);
  assert(left[2] && !right[2]);
  console.log(
    "transfer gap ms",
    right[1] - left[1],
    "position error s",
    Math.abs(right[0] - left[0] - (Date.now() - right[1]) / 1000),
  );
  await click(target, "Host room");
  const code = await target.getByLabel("Room code").inputValue();
  const guest = await client("b");
  await click(guest, "Pause");
  guest.once("dialog", (d) => d.accept(code));
  await click(guest, "Join room");
  await guest.waitForFunction(() => !a.paused && a.currentTime > 2);
  await guest.waitForTimeout(2000);
  const pos = (p) => p.evaluate(() => a.currentTime);
  const drift = Math.abs((await pos(guest)) - (await pos(target)));
  console.log("room late join drift s", drift);
  assert(drift < 1);
  await click(target, "Remove b");
  await guest.waitForFunction(() => a.paused);
  console.log("party removal stopped playback");
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-i",
    "dist/demo2.wav",
    "-t",
    "20",
    "-metadata",
    "title=Private sketch",
    file,
  ]);
  const toast = (p) => p.getByRole("status").innerText();
  await src.goto(url + "#add");
  await src.locator("input[type=file]").first().setInputFiles(file);
  await click(src, "Play Private sketch Unknown artist");
  await src.waitForFunction(() => !a.paused && a.currentTime > 0.3);
  await click(src, "This device");
  await click(src, "Transfer");
  await src
    .getByText("Device-only file. Original player stays active.")
    .waitFor();
  await src.waitForTimeout(600);
  assert(await src.evaluate(() => !a.paused && a.src.startsWith("blob:")));
  assert(await target.evaluate(() => !a.src.startsWith("blob:")));
  console.log("A09 refused transfer kept source playing ·", await toast(src));
  await target.goto(url + "#add");
  await target.locator("input[type=file]").first().setInputFiles(file);
  await click(target, "Play Private sketch Unknown artist");
  await target.waitForFunction(() => !a.paused && a.src.startsWith("blob:"));
  const late = await client("c");
  await click(late, "Pause");
  late.once("dialog", (d) => d.accept(code));
  await click(late, "Join room");
  await late.getByText("Room track unavailable on this device").waitFor();
  assert(await late.evaluate(() => a.paused && !a.src.startsWith("blob:")));
  const fileId = await target.evaluate(
    () => JSON.parse(localStorage["account.a"]).files[0].id,
  );
  assert.equal(
    (await late.request.get(url + "api/audio/" + fileId)).status(),
    404,
  );
  console.log("A11 late join without source · paused, no media access");
} finally {
  await b.close();
  server.closeAllConnections();
  server.close();
}
