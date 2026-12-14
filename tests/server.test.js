import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  copyFile,
  rename,
  writeFile,
  rm,
  mkdir,
} from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { database, token } from "../server/store.js";
import { serve } from "../server/main.js";
import { backup } from "../server/store.js";
import { once } from "node:events";
test("A04 A05 A06 A10 A14 scan, protection, edits and restore", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "timbra-")),
    root = join(dir, "music"),
    other = join(dir, "restore");
  await mkdir(root);
  await mkdir(other);
  await copyFile("dist/demo0.wav", join(root, "音.wav"));
  const feedSecret = token(),
    store = database(dir),
    server = serve({
      port: 0,
      store,
      settings: { dir, root, owner: "a", feedSecret },
    });
  await once(server, "listening");
  let peer;
  t.after(async () => {
    if (peer) {
      peer.closeAllConnections();
      await new Promise((resolve) => peer.close(resolve));
    }
    server.closeAllConnections();
    server.close();
    await once(server, "close");
    await rm(dir, { force: true, recursive: true, maxRetries: 3 });
  });
  const call = (cookie, path, data, headers = {}, host = server) =>
    fetch("http://127.0.0.1:" + host.address().port + "/api/" + path, {
      headers: {
        cookie,
        "content-type": "application/json",
        "x-timbra": "1",
        ...headers,
      },
      method: data ? "POST" : "GET",
      body: JSON.stringify(data),
    });
  async function login(name) {
    const code = store.invite(name),
      r = await call("", "login", { code });
    assert.equal(r.status, 200);
    assert.equal((await call("", "login", { code })).status, 401);
    return r.headers.get("set-cookie").split(";")[0];
  }
  const a = await login("a"),
    b = await login("b");
  const read = async (user, path, data) => {
    const r = await call(user, path, data);
    const value = await r.json();
    assert.equal(r.status, 200, JSON.stringify(value));
    return value;
  };
  assert.equal((await read(a, "scan", {})).added, 1);
  assert.equal((await read(a, "scan", {})).unchanged, 1);
  const track = (await read(a, "tracks")).tracks[0],
    url = track.url.slice(5);
  await rename(join(root, "音.wav"), join(root, "moved.wav"));
  await writeFile(join(root, "bad.mp3"), "oops");
  assert.equal((await read(a, "scan", {})).errors, 1);
  assert.equal((await read(a, "tracks")).tracks[0].id, track.id);
  assert.equal((await read(b, "tracks")).tracks.length, 0);
  assert.equal((await call(b, url)).status, 404);
  assert.equal((await call(b, "scan", {})).status, 403);
  assert.equal((await call("", url)).status, 401);
  for (const [range, status, n] of [
    ["bytes=0-9", 206, 10],
    ["bytes=-7", 206, 7],
    ["bytes=99999999-", 416, 0],
    ["", 200, Math.round(track.duration * 32000) * 2 + 44],
  ]) {
    const r = await call(a, url, undefined, { range });
    assert.equal(r.status, status);
    assert.equal((await r.arrayBuffer()).byteLength, n);
  }
  await read(a, "publish", { id: track.id, terms: "Permitted stream" });
  assert.equal((await read(b, "feed")).tracks.length, 1);
  const otherStore = database(join(dir, "peer"));
  peer = serve({
    port: 0,
    store: otherStore,
    settings: {
      peerOrigin: "http://127.0.0.1:" + server.address().port,
      peerKey: feedSecret,
    },
  });
  await once(peer, "listening");

  const c = (
    await call("", "login", { code: otherStore.invite("c") }, {}, peer)
  ).headers
    .get("set-cookie")
    .split(";")[0];
  const query = async () =>
    await (await call(c, "peer/tracks", undefined, {}, peer)).json();
  assert.deepEqual((await query()).tracks, []);
  await read(a, "publish", {
    id: track.id,
    terms: "Also peer streaming",
    syndicate: true,
  });
  const published = (await query()).tracks[0];
  assert.equal(published.artist, track.artist);
  const peerStream = () =>
    call(c, published.url.slice(5), undefined, { range: "bytes=0-3" }, peer);
  assert.equal(await (await peerStream()).text(), "RIFF");
  await read(a, "publish", { id: track.id, terms: "" });
  assert.equal((await peerStream()).status, 404);
  assert.equal((await call(b, url)).status, 404);
  const body = {
    name: "mix",
    entries: [
      { id: track.id, uid: "x" },
      { id: track.id, uid: "y" },
    ],
  };
  const edit = { id: "list", op: "new", version: 0, body };
  await read(a, "mix", edit);
  assert.deepEqual(await read(b, "mixes"), []);
  await read(a, "share", { id: "list", member: "b", role: "editor" });
  const next = { ...edit, version: 1, op: "change" };
  await read(b, "mix", next);
  assert.ok((await read(b, "mix", next)).replayed);
  assert.equal((await call(a, "mix", { ...next, op: "racing" })).status, 409);
  await read(a, "share", { id: "list", member: "b", role: "remove" });
  assert.equal((await call(b, "mix", next)).status, 403);
  assert.deepEqual(await read(b, "mixes"), []);
  assert.equal((await call(b, "metrics")).status, 403);
  await read(b, "revoke", { device: (await read(b, "me")).device });
  assert.equal((await call(b, "tracks")).status, 401);
  await backup(store.db, join(other, "library.sqlite"));
  const metrics = await read(a, "metrics");
  assert(
    metrics.databaseBytes > 0 &&
      metrics.scans === 3 &&
      metrics.unreadable === 1,
  );
  assert.equal((await call(b, "metrics")).status, 401);
  const restored = database(other);
  assert.deepEqual(
    JSON.parse(restored.get("SELECT body FROM mixes").body),
    body,
  );
  assert.equal(
    restored.get("SELECT path FROM media WHERE id=?", track.id).path,
    "moved.wav",
  );
  assert.equal(restored.get("SELECT count(*) n FROM members").n, 0);
  restored.db.close();
});
