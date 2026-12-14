import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { database } from "../server/store.js";
import { scan } from "../server/scan.js";
import { bareMp3, id3v23 } from "./fixtures.js";

test("B06 B07 through the scanner: names split by rule, mojibake repaired", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "timbra-scan-"));
  const root = join(dir, "music");
  await (await import("node:fs/promises")).mkdir(root);
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const audio = bareMp3(join(dir, "bare.mp3"));
  const write = (name, frames, hz) =>
    writeFile(
      join(root, name),
      Buffer.concat([
        id3v23(frames),
        hz ? bareMp3(join(dir, hz + ".mp3"), 1, hz) : audio,
      ]),
    );
  // UTF-8 Devanagari bytes stored as if they were Latin-1.
  await write("mojibake.mp3", {
    TIT2: Buffer.from("सपनों की नगरी", "utf8"),
    TPE1: "Shankar–Ehsaan–Loy & Meera Joshi",
  });
  await write("plain.mp3", { TIT2: "A, B test", TPE1: "A, B" }, 523);
  const store = database(dir);
  store.invite("owner");
  try {
    const result = await scan(store, root, "owner");
    assert.equal(result.added, 2);
    const rows = Object.fromEntries(
      store
        .all("SELECT path, meta FROM media")
        .map((r) => [r.path, JSON.parse(r.meta)]),
    );
    const m = rows["mojibake.mp3"];
    assert.equal(m.title, "सपनों की नगरी", "mojibake repaired");
    assert.deepEqual(m.flags, ["title:repaired"], "repair is recorded");
    assert.deepEqual(m.artists, ["Shankar–Ehsaan–Loy", "Meera Joshi"]);
    assert.deepEqual(rows["plain.mp3"].artists, ["A", "B"]);
    const again = await scan(store, root, "owner");
    assert.equal(again.unchanged, 2, "rescan creates no duplicates");
  } finally {
    store.db.close();
  }
});
