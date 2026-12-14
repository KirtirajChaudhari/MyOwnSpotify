import test from "node:test";
import assert from "node:assert/strict";
import { liveService } from "../server/live.js";
import { database } from "../server/store.js";
import { queue } from "../shared/queue.js";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
test("concurrent offers, stale readiness, aborted and revoked transfers", () => {
  const dir = mkdtempSync(join(tmpdir(), "timbra-tx-"));
  const store = database(dir),
    live = liveService(store);
  try {
    store.invite("one");
    for (const d of ["send", "receive", "third"])
      store.run(
        "INSERT INTO sessions VALUES(?,?,?,?)",
        d,
        "one",
        d,
        Date.now() + 60000,
      );
    const call = (device, op, body) =>
      live({ owner: "one", device }, { op, ...body });
    const offer = () =>
      call("send", "offer", {
        target: "receive",
        state: { q: queue(["demo0", "demo1"]), playing: true },
      });
    const first = offer();
    assert.throws(offer, /pending/);
    const advance = { id: first.id, rev: first.rev, phase: "ready" };
    assert.throws(() => call("third", "advance", advance));
    const ready = call("receive", "advance", advance);
    assert.throws(() => call("receive", "advance", advance), /Expired/);
    call("receive", "advance", {
      id: ready.id,
      rev: ready.rev,
      phase: "abort",
    });
    assert.equal(call("send", "poll").transfer, null);
    offer();
    store.run("DELETE FROM sessions WHERE device=?", "receive");
    assert.equal(call("send", "poll").transfer, null);
    assert.throws(offer);
  } finally {
    store.db.close();
    rmSync(dir, { recursive: true });
  }
});
