import test from "node:test";
import assert from "node:assert/strict";
import { splitArtists, repairText } from "../shared/names.js";

test("B06 protected names stay whole, others split by rule", () => {
  assert.deepEqual(splitArtists("Shankar–Ehsaan–Loy"), ["Shankar–Ehsaan–Loy"]);
  assert.deepEqual(splitArtists("Shankar-Ehsaan-Loy & Sonu Nigam"), [
    "Shankar-Ehsaan-Loy",
    "Sonu Nigam",
  ]);
  assert.deepEqual(splitArtists("Vishal-Shekhar feat. Shreya Ghoshal"), [
    "Vishal-Shekhar",
    "Shreya Ghoshal",
  ]);
  assert.deepEqual(splitArtists("A & B"), ["A", "B"]);
  assert.deepEqual(splitArtists("A, B"), ["A", "B"]);
  assert.deepEqual(splitArtists("Earth, Wind & Fire, A"), [
    "Earth, Wind & Fire",
    "A",
  ]);
  assert.deepEqual(
    splitArtists("A & B", { separators: [";"] }),
    ["A & B"],
    "separators are configurable",
  );
  assert.deepEqual(
    splitArtists("अजय-अतुल; Lata"),
    ["अजय-अतुल", "Lata"],
    "hyphens never split",
  );
  assert.deepEqual(splitArtists("A; a"), ["A"], "duplicates removed");
});

test("B07 mojibake Devanagari is repaired or flagged", () => {
  const original = "लता मंगेशकर";
  const latin1 = Buffer.from(original, "utf8").toString("latin1");
  assert.deepEqual(repairText(latin1), {
    text: original,
    status: "repaired",
    original: latin1,
  });
  // Windows-1252 decoding maps some bytes to typographic characters.
  const cp = new TextDecoder("windows-1252").decode(
    Buffer.from("गाना", "utf8"),
  );
  assert.equal(repairText(cp).text, "गाना");
  assert.equal(
    repairText("Café Ñandú").status,
    "ok",
    "legitimate Latin text is untouched",
  );
  assert.equal(
    repairText("Ã©tÃ").status,
    "suspect",
    "broken bytes are flagged, not stored silently",
  );
  assert.equal(repairText("गाना").status, "ok");
});
