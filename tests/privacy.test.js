import { test } from "node:test";
import assert from "node:assert/strict";
import { fit, recommend, aggregate } from "../shared/discovery.js";
import { search, lyrics } from "../shared/find.js";
import { demos } from "../shared/catalog.js";
import { fetchTrack } from "../shared/commons.js";
test("A07 no stream-only download", () =>
  assert.rejects(fetchTrack({ offline: false }), /permission/));
test("A12 sparse and private, dismiss and opt-out", () => {
  const m = fit(demos),
    s = { events: [{ id: "demo3", seconds: 7 }], likes: [], private: true };
  assert.deepEqual(
    recommend(demos, s, m),
    recommend(demos, { ...s, events: [] }, m),
  );
  s.dismissed = ["demo2"];
  s.blocked = ["June Lake"];
  assert.equal(recommend(demos, s, m).length, 3);
});
test("partial, deduplicated late event, timezone and deletion", () => {
  const event = {
    id: "demo2",
    key: "1",
    at: Date.parse("2025-12-31T23:58:00Z"),
    seconds: 20,
  };
  const rows = [
    event,
    event,
    { ...event, key: "2", at: event.at + 200000, seconds: 35 },
  ];
  assert.equal(aggregate(rows, 2025, "UTC").seconds, 20);
  assert.equal(aggregate(rows, 2026, "Asia/Kolkata").seconds, 55);
  assert.equal(aggregate(rows, 2026, "Asia/Kolkata").plays, 1);
  assert.equal(aggregate([], 2026).seconds, 0);
});
test("search variants and timed text", () => {
  const list = [
    { title: "Étoile" },
    { title: "Étoile live" },
    { title: "朝" },
    { title: "Étoile remaster" },
  ];
  assert.equal(search(list, "etoile")[0].title, "Étoile");
  assert.equal(search(list, "朝").length, 1);
  assert.equal(search(list, "etoiel").length, 3);
  assert.equal(search(list, "never").length, 0);
  assert.deepEqual(lyrics("[offset:+200]\n[00:01.20][00:03.2]風\nplain"), [
    { time: 1, body: "風" },
    { time: 3, body: "風" },
    { time: null, body: "plain" },
  ]);
});
