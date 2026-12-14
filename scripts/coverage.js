// Measure language coverage on the enabled open sources. Counts are keyword
// and metadata matches, sampled live; see docs/catalogue/coverage.md for the
// method and its limits. Uses the network. node scripts/coverage.js
import { mkdirSync, writeFileSync } from "node:fs";
import { getJson, providers } from "../server/providers.js";

const languages = [
  ["Hindi", "hin"],
  ["Marathi", "mar"],
  ["Tamil", "tam"],
  ["Telugu", "tel"],
  ["Bengali", "ben"],
  ["Kannada", "kan"],
  ["Malayalam", "mal"],
  ["Gujarati", "guj"],
  ["Punjabi", "pan"],
  ["Odia", "ori"],
  ["Bhojpuri", "bho"],
  ["English", "eng"],
  ["Spanish", "spa"],
];
const commons = providers.find((p) => p.id === "commons");
const archiveLicences =
  '("http://creativecommons.org/licenses/by/3.0/" OR "http://creativecommons.org/licenses/by/4.0/" OR "http://creativecommons.org/licenses/by-sa/3.0/" OR "http://creativecommons.org/licenses/by-sa/4.0/" OR "http://creativecommons.org/publicdomain/zero/1.0/")';
const pause = () => new Promise((ok) => setTimeout(ok, 6000));
const safely = (work) => work.catch((e) => `error: ${e.message}`);

const rows = [];
for (const [name, code] of languages) {
  const search = `filetype:audio "${name}" (song OR music OR folk OR geet OR bhajan)`;
  const raw = await safely(
    getJson(
      "https://commons.wikimedia.org/w/api.php?" +
        new URLSearchParams({
          action: "query",
          format: "json",
          list: "search",
          srsearch: search,
          srnamespace: "6",
          srlimit: "1",
          srinfo: "totalhits",
        }),
      { gap: 2000 },
    ),
  );
  await pause();
  const playable = await safely(
    commons.search(`"${name}" (song OR music OR folk OR geet OR bhajan)`, {
      limit: 50,
    }),
  );
  await pause();
  const count = async (q) =>
    (
      await getJson(
        "https://archive.org/advancedsearch.php?" +
          new URLSearchParams({ q, rows: "0", output: "json" }),
        { gap: 2000 },
      )
    ).response.numFound;
  const base = `collection:netlabels AND mediatype:audio AND licenseurl:${archiveLicences}`;
  const iaField = await count(`${base} AND language:(${code} OR "${name}")`);
  const iaKeyword = await count(`${base} AND ("${name}")`);
  rows.push({
    language: name,
    commonsKeywordHits: raw.query?.searchinfo.totalhits ?? raw,
    commonsPlayableInFirst50: Array.isArray(playable)
      ? playable.length
      : playable,
    commonsPlayableBundleable: Array.isArray(playable)
      ? playable.filter((t) => t.rights.ops.redistribute).length
      : playable,
    archiveItemsLanguageField: iaField,
    archiveItemsKeyword: iaKeyword,
  });
  console.log(rows.at(-1));
}
const total = (
  await getJson(
    "https://archive.org/advancedsearch.php?" +
      new URLSearchParams({
        q: `collection:netlabels AND mediatype:audio AND licenseurl:${archiveLicences}`,
        rows: "0",
        output: "json",
      }),
  )
).response.numFound;
mkdirSync("docs/catalogue/evidence", { recursive: true });
const out = {
  date: new Date().toISOString(),
  archiveNetlabelItemsPermissive: total,
  rows,
};
writeFileSync(
  `docs/catalogue/evidence/coverage-${out.date.slice(0, 10)}.json`,
  JSON.stringify(out, null, 2),
);
console.log("archive permissive netlabel items:", total);
