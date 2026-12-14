import test from "node:test";
import assert from "node:assert/strict";
import { queue, edit } from "../shared/queue.js";
import { range } from "../server/http.js";
test("A02 stable duplicates and pinned manual slots", () => {
  const q = queue(["A"]);
  for (const id of ["B", "B", "C"]) edit(q, "append", id);
  const first = q.items[1];
  edit(q, "remove", 2);
  edit(q, "shuffle");
  edit(q, "next");
  assert.equal(q.items[q.index], first);
  assert.equal(q.items[2].id, "C");
});
test("queue invariants and repeat", () => {
  const q = queue(["a", "b", "c", "d"]);
  edit(q, "repeat");
  edit(q, "ended");
  assert.equal(q.index, 0);
  edit(q, "next");
  assert.equal(q.index, 1);
  q.position = 8;
  edit(q, "prev");
  assert.equal(q.index, 1);
  for (let i = 0; i < 800; i++) {
    edit(q, "insert", "x");
    edit(
      q,
      ["shuffle", "down", "remove", "clear", "next", "prev", "up"][i % 7],
      i % Math.max(1, q.items.length),
      () => 0.4,
    );
    assert.ok(!q.items.length || q.items[q.index]);
    assert.equal(new Set(q.items.map((e) => e.uid)).size, q.items.length);
  }
});
test("A04 ranges", () => {
  assert.equal(range(null, 60), undefined);
  assert.deepEqual(range("bytes=-9", 60), { start: 51, end: 59 });
  assert.equal(range("bytes=60-", 60), null);
});
