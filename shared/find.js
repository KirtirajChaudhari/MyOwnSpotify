// Case, width and Latin diacritics fold away. Devanagari keeps its vowel
// signs; nukta forms match their base letter and chandrabindu matches anusvara.
export const fold = (s) =>
  String(s || "")
    .normalize("NFKD")
    .replace(
      /([\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}])\p{M}+/gu,
      "$1",
    )
    .replace(/़/g, "")
    .replace(/ँ/g, "ं")
    .normalize("NFC")
    .toLowerCase()
    .trim();

// Devanagari to a plain Latin spelling. Inherent "a" is added after a
// consonant unless a vowel sign or virama follows.
const consonants = Object.fromEntries(
  [..."कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ"].map((c, i) => [
    c,
    "k kh g gh n ch chh j jh n t th d dh n t th d dh n p ph b bh m y r l v sh sh s h l".split(
      " ",
    )[i],
  ]),
);
const vowels = Object.fromEntries(
  [..."अआइईउऊऋएऐओऔ"].map((c, i) => [
    c,
    "a aa i ii u uu ri e ai o au".split(" ")[i],
  ]),
);
const signs = Object.fromEntries(
  [..."ािीुूृेैोौंः"].map((c, i) => [
    c,
    "aa i ii u uu ri e ai o au n h".split(" ")[i],
  ]),
);
export function romanise(text) {
  const chars = [...fold(text)];
  let out = "";
  chars.forEach((c, i) => {
    if (consonants[c] !== undefined) {
      out += consonants[c];
      const next = chars[i + 1];
      // Anusvara and visarga follow the inherent vowel rather than replace it.
      if (next !== "्" && (signs[next] === undefined || "ंः".includes(next)))
        out += "a";
    } else out += vowels[c] ?? signs[c] ?? (c === "्" ? "" : c);
  });
  return out;
}

// A lossy consonant skeleton so that spellings such as "Rahman" and
// "Rehman", or "दिल्ली" and "Dilli", compare equal.
export function skeleton(text) {
  return romanise(text)
    .replace(/ph/g, "f")
    .replace(/w/g, "v")
    .replace(/z/g, "j")
    .replace(/q/g, "k")
    .replace(/([bcdfgjklmnpqrstvxy])h/g, "$1")
    .replace(/[aeiou]/g, "")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/(.)\1+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}
function near(a, b) {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length)
    return (
      a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] &&
        a[i + 1] === b[i] &&
        a.slice(i + 2) === b.slice(i + 2))
    );
  return a.length > b.length
    ? a.slice(i + 1) === b.slice(i)
    : b.slice(i + 1) === a.slice(i);
}
export function search(list, query, field) {
  const q = fold(query);
  if (!q) return list;
  const sk = skeleton(query);
  return list
    .map((t) => [
      t,
      Math.max(
        ...(field
          ? [field]
          : ["title", "artist", "album", "composer", "lyricist", "genre"]
        ).map((key, i) => {
          const s = fold(t[key]);
          return (
            (s === q
              ? 100
              : s.startsWith(q)
                ? 70
                : s.includes(q)
                  ? 45
                  : s.split(/\s+/).some((w) => near(q, w))
                    ? 20
                    : sk.length >= 2 && skeleton(t[key]).includes(sk)
                      ? 15
                      : 0) -
            i * 3
          );
        }),
      ),
    ])
    .filter((x) => x[1] > 0)
    .sort((a, b) => b[1] - a[1])
    .map((x) => x[0]);
}
export function lyrics(text) {
  const lines = [];
  const offset = Number(text.match(/\[offset:([+-]?\d+)\]/i)?.[1] || 0) / 1000;
  for (const line of text.split(/\r?\n/)) {
    const body = line.replace(/\[[^\]]+\]/g, "").trim();
    if (!body) continue;
    const stamps = [...line.matchAll(/\[(\d+):([0-5]\d(?:\.\d+)?)\]/g)];
    if (!stamps.length) lines.push({ time: null, body });
    for (const [, m, s] of stamps)
      lines.push({ time: Math.max(0, +m * 60 + Number(s) - offset), body });
  }
  return lines.sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity));
}
