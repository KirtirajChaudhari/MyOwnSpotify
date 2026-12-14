import test from "node:test";
import assert from "node:assert/strict";
import { arrange } from "../shared/shelves.js";

const items = (ids) => ids.map((id) => ({ id }));

test("B18 sparse catalogue: no empty or short shelves, duplicate rule holds", () => {
  const all = items(["a", "b", "c", "d", "e", "f", "g"]);
  const result = arrange([
    { title: "Continue listening", items: all },
    { title: "Because you played", items: all },
    { title: "Rediscover", items: all },
    { title: "Too small", items: items(["x", "y"]) },
    { title: "Empty", items: [] },
  ]);
  assert.deepEqual(
    result.map((s) => s.title),
    ["Continue listening", "Because you played"],
  );
  const count = new Map();
  for (const s of result)
    for (const t of s.items) count.set(t.id, (count.get(t.id) || 0) + 1);
  assert(Math.max(...count.values()) <= 2);
  assert(result.every((s) => s.items.length >= 6));
});

test("unplayable items never fill a shelf", () => {
  const list = items(["a", "b", "c", "d", "e", "f"]).map((t, i) => ({
    ...t,
    ok: i > 0,
  }));
  assert.deepEqual(
    arrange([{ title: "x", items: list }], { playable: (t) => t.ok }),
    [],
  );
});
