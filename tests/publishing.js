import { chromium } from "playwright";
import { mkdtempSync, mkdirSync, copyFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { serve } from "../server/main.js";
import { database, token } from "../server/store.js";
import assert from "node:assert/strict";
const dir = mkdtempSync(join(tmpdir(), "timbra-publish-")),
  root = join(dir, "media"),
  store = database(dir),
  feedSecret = token();
mkdirSync(root);
copyFileSync("dist/demo1.wav", join(root, "Original.wav"));
const server = serve({
  port: 0,
  store,
  settings: { dir, root, owner: "artist", feedSecret },
});
await once(server, "listening");
const origin = "http://127.0.0.1:" + server.address().port;
const b = await chromium.launch({ channel: process.env.BROWSER || "chrome" });
const p = await b.newPage();
p.setDefaultTimeout(6000);
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const peer = { Authorization: "Bearer " + feedSecret };
const tracks = async () =>
  (await (await p.request.get(origin + "/api/feed", { headers: peer })).json())
    .tracks;
try {
  await p.goto(origin + "/#settings");
  await p.getByLabel("One-time code").fill(store.invite("artist"));
  await click("Sign in");
  await click("Rescan mounted folder");
  await p.getByText(/1 indexed/).waitFor();
  await click("My library");
  await click("Options Original");
  await p.getByText("Edit private release").click();
  const dialog = p.getByRole("dialog");
  await dialog.locator("[name=title]").fill("Afternoon");
  await dialog.locator("[name=artist]").fill("Session artist");
  await dialog.locator("[name=albumArtist]").fill("Session artist");
  await dialog.locator("[name=album]").fill("Session");
  await dialog.locator("[name=cover]").setInputFiles("docs/home-390.png");
  await click("Save draft");
  await p.getByText("Draft saved").waitFor();
  assert.equal((await tracks()).length, 0);
  assert(
    await p
      .locator(".rows img")
      .first()
      .evaluate((el) => el.naturalWidth === 180),
  );
  await click("Options Afternoon");
  p.on("dialog", (d) =>
    d.type() === "prompt"
      ? d.accept("Demo artist · permitted stream")
      : d.accept(),
  );
  await click("Publish to members");
  await dialog.waitFor({ state: "hidden" });
  const [t] = await tracks();
  assert.equal(t.title, "Afternoon");
  const read = () =>
    p.request.get(origin + t.url, { headers: { ...peer, Range: "bytes=0-3" } });
  assert.equal((await (await read()).body()).toString(), "RIFF");
  await click("Options Afternoon");
  await click("Withdraw");
  await dialog.waitFor({ state: "hidden" });
  assert.equal((await read()).status(), 404);
  console.log(
    "Browser sign-in, mounted draft, artwork, credit edits, publication and withdrawal OK",
  );
} finally {
  await b.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  rmSync(dir, { recursive: true, maxRetries: 3 });
}
