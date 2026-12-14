import test from "node:test";
import assert from "node:assert/strict";
import { search } from "../shared/find.js";

// Authored fixture metadata: invented titles and names.
const list = [
  { title: "दिल्ली में उड़े रे", artist: "Ekta Kala Manch" },
  {
    title: "Sapnon Ki Nagri",
    artist: "Meera Joshi; Arun Kale",
    composer: "Vikram Deshpande",
  },
  { title: "सपनों का शहर", artist: "Meera Joshi" },
  { title: "Roja Theme", artist: "A. R. Rahman" },
  { title: "Delhi Belly", artist: "Someone Else" },
];

test("B04 romanised and Devanagari queries cross scripts", () => {
  assert.equal(search(list, "dilli mein")[0].title, "दिल्ली में उड़े रे");
  assert.equal(search(list, "सपनों की नगरी")[0].title, "Sapnon Ki Nagri");
  assert.equal(
    search(list, "rehman")[0].title,
    "Roja Theme",
    "Rahman/Rehman variant",
  );
  assert.equal(
    search(list, "Delhi Belly")[0].title,
    "Delhi Belly",
    "exact beats fuzzy",
  );
});

test("B05 composer search finds works whose artist tag lists singers", () => {
  const found = search(list, "Vikram Deshpande");
  assert.equal(found[0].title, "Sapnon Ki Nagri");
  assert.equal(found.length, 1);
});
