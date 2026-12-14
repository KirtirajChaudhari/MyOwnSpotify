// Search relevance on an authored fixture: invented Hindi, Marathi and
// English titles and names. Queries are generated from the fixture: exact,
// prefix, one typo, other script, artist and composer. MRR and Recall@5 must
// not fall below the recorded floor.
import test from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdirSync } from "node:fs";
import { search } from "../shared/find.js";

// [stored title, the same title in the other script, artist, composer]
const rows = [
  ["सपनों की नगरी", "Sapnon Ki Nagri", "Meera Joshi", "Vikram Deshpande"],
  ["Barish Ki Raat", "बारिश की रात", "Arun Kale", "Nisha Rao"],
  ["चांदनी गली", "Chandni Gali", "Ritu Saxena", "Kabir Menon"],
  ["Pahadon Ka Geet", "पहाड़ों का गीत", "Sameer Iyer", "Vikram Deshpande"],
  ["मोगरा फुलला", "Mogra Phulla", "Sai Kulkarni", "Anand Gokhale"],
  ["Sanjvel", "सांजवेळ", "Prachi Patil", "Anand Gokhale"],
  ["गोदावरी काठी", "Godavari Kathi", "Omkar Joshi", "Mukta Bhide"],
  ["Pausachya Dhara", "पावसाच्या धारा", "Gauri Deshmukh", "Mukta Bhide"],
  ["दिल की बात", "Dil Ki Baat", "Kunal Verma", "Nisha Rao"],
  ["Safar Anokha", "सफ़र अनोखा", "Tara Singh", "Kabir Menon"],
  ["रंगीला सावन", "Rangeela Saawan", "Deepa Nair", "Harish Tiwari"],
  ["Mann Ka Mela", "मन का मेला", "Rohan Mehta", "Harish Tiwari"],
  ["झील किनारे", "Jheel Kinare", "Pooja Bansal", "Kabir Menon"],
  ["Tula Pahile", "तुला पाहिले", "Swapnil Pawar", "Mukta Bhide"],
  ["आठवणी", "Aathavani", "Neha Joglekar", "Anand Gokhale"],
  ["Morning Harbour", "Morning Harbour", "Lena Brooks", "Owen Clarke"],
  ["Paper Lanterns", "Paper Lanterns", "The Quiet Rooms", "Maya Fischer"],
  [
    "Northern Lights Waltz",
    "Northern Lights Waltz",
    "Ivo Marek",
    "Owen Clarke",
  ],
  ["Copper Sky", "Copper Sky", "June Halvorsen", "Maya Fischer"],
  ["Last Tram Home", "Last Tram Home", "The Quiet Rooms", "Owen Clarke"],
  ["गुलमोहर", "Gulmohar", "Kavya Reddy", "Harish Tiwari"],
  ["Ekta Ka Geet", "एकता का गीत", "Lokmanch Collective", "Nisha Rao"],
  ["सावरी", "Saavari", "Ira Kelkar", "Mukta Bhide"],
  ["Dhoop Chhaon", "धूप छांव", "Varun Ahuja", "Vikram Deshpande"],
  ["Rehmat", "रहमत", "Aamir Rahman", "Kabir Menon"],
];
const tracks = rows.map(([title, other, artist, composer], i) => ({
  id: "t" + i,
  title,
  other,
  artist,
  composer,
  album: "Album " + i,
}));

function typo(word) {
  const chars = [...word];
  if (chars.length < 5) return null;
  [chars[2], chars[3]] = [chars[3], chars[2]];
  return chars.join("");
}

const queries = [];
for (const t of tracks) {
  queries.push({ kind: "exact", q: t.title, want: [t.id] });
  queries.push({
    kind: "prefix",
    q: [...t.title].slice(0, 5).join(""),
    want: [t.id],
  });
  if (t.other !== t.title)
    queries.push({ kind: "other script", q: t.other, want: [t.id] });
  const longest = t.title.split(" ").sort((a, b) => b.length - a.length)[0];
  const misspelt = typo(longest);
  if (misspelt && /^[a-z]/i.test(longest))
    queries.push({ kind: "typo", q: misspelt, want: [t.id] });
  queries.push({
    kind: "artist",
    q: t.artist,
    want: tracks.filter((x) => x.artist === t.artist).map((x) => x.id),
  });
  queries.push({
    kind: "composer",
    q: t.composer,
    want: tracks.filter((x) => x.composer === t.composer).map((x) => x.id),
  });
}

test("relevance set: MRR and Recall@5 stay above the floor", () => {
  assert(queries.length >= 100, `${queries.length} queries`);
  let rr = 0,
    recall = 0;
  const byKind = {};
  for (const { kind, q, want } of queries) {
    const ids = search(tracks, q).map((t) => t.id);
    const first = ids.findIndex((id) => want.includes(id));
    const r = first < 0 ? 0 : 1 / (first + 1);
    const hit =
      want.filter((id) => ids.slice(0, 5).includes(id)).length /
      Math.min(5, want.length);
    rr += r;
    recall += hit;
    byKind[kind] ??= { n: 0, mrr: 0, recall5: 0 };
    byKind[kind].n++;
    byKind[kind].mrr += r;
    byKind[kind].recall5 += hit;
  }
  for (const k of Object.values(byKind)) {
    k.mrr = +(k.mrr / k.n).toFixed(3);
    k.recall5 = +(k.recall5 / k.n).toFixed(3);
  }
  const result = {
    queries: queries.length,
    mrr: +(rr / queries.length).toFixed(3),
    recall5: +(recall / queries.length).toFixed(3),
    byKind,
  };
  mkdirSync("artifacts", { recursive: true });
  writeFileSync("artifacts/relevance.json", JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
  // Floor recorded on 2026-12-14. Raise it when search improves.
  assert(result.mrr >= 0.9, `MRR ${result.mrr}`);
  assert(result.recall5 >= 0.9, `Recall@5 ${result.recall5}`);
});
