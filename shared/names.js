// Artist name splitting and text repair for scanned tags.

// Names that contain separators but are one artist. Hyphens and dashes are
// never separators, so composer duos joined by them stay whole anyway; the
// list also protects "&" and "," inside real names.
export const protectedNames = [
  "Shankar–Ehsaan–Loy",
  "Vishal–Shekhar",
  "Salim–Sulaiman",
  "Sajid–Wajid",
  "Jatin–Lalit",
  "Laxmikant–Pyarelal",
  "Kalyanji–Anandji",
  "Shankar–Jaikishan",
  "Nadeem–Shravan",
  "Ajay–Atul",
  "Simon & Garfunkel",
  "Earth, Wind & Fire",
  "Crosby, Stills, Nash & Young",
  "Hall & Oates",
];
export const defaultSeparators = [
  ";",
  "/",
  ",",
  "&",
  " feat. ",
  " ft. ",
  " featuring ",
  " with ",
];

// Placeholder delimiters from the Unicode private use area.
const open = String.fromCharCode(0xe000);
const close = String.fromCharCode(0xe001);
const placeholder = new RegExp(open + "(\\d+)" + close, "g");

const fold = (s) =>
  s
    .normalize("NFKC")
    .replace(/[‐-―−]/g, "-")
    .toLowerCase();

// Split one artist tag into names. Protected names are matched first
// (dash variants and case ignored) and never split.
// ponytail: positions come from the folded string, so a name that NFKC
// changes in length could be cut wrongly; map offsets if that ever appears.
export function splitArtists(
  tag,
  { separators = defaultSeparators, keep = protectedNames } = {},
) {
  let text = String(tag || "").trim();
  if (!text) return [];
  const held = [];
  for (const name of keep) {
    const at = fold(text).indexOf(fold(name));
    if (at >= 0) {
      held.push(text.slice(at, at + name.length));
      text =
        text.slice(0, at) +
        open +
        (held.length - 1) +
        close +
        text.slice(at + name.length);
    }
  }
  let parts = [text];
  for (const sep of separators) parts = parts.flatMap((p) => p.split(sep));
  return parts
    .map((p) => p.replace(placeholder, (_, i) => held[i]).trim())
    .filter(Boolean)
    .filter((p, i, all) => all.findIndex((x) => fold(x) === fold(p)) === i);
}

// Windows-1252 characters for bytes 0x80–0x9F; other bytes match Latin-1.
const cp1252 = [
  0x20ac, 0x81, 0x201a, 0x192, 0x201e, 0x2026, 0x2020, 0x2021, 0x2c6, 0x2030,
  0x160, 0x2039, 0x152, 0x8d, 0x17d, 0x8f, 0x90, 0x2018, 0x2019, 0x201c, 0x201d,
  0x2022, 0x2013, 0x2014, 0x2dc, 0x2122, 0x161, 0x203a, 0x153, 0x9d, 0x17e,
  0x178,
];
function bytesOf(text) {
  const out = [];
  for (const ch of text) {
    const code = ch.codePointAt(0);
    const at = cp1252.indexOf(code);
    if (at >= 0) out.push(0x80 + at);
    else if (code <= 0xff) out.push(code);
    else return null;
  }
  return Buffer.from(out);
}

// A Latin-1 letter followed by a UTF-8 continuation byte or a cp1252 symbol.
const suspicious = /[À-ÿ][\u0080-¿–-›€™Œ-ƒˆ-˜]/;

// Detect UTF-8 text that was decoded as Latin-1 or Windows-1252, as happens
// with Devanagari in old ID3v2.3 tags. Repairs when the bytes form valid
// UTF-8. Otherwise the text is flagged as suspect, never silently stored.
export function repairText(text) {
  const value = String(text ?? "");
  if (!suspicious.test(value)) return { text: value, status: "ok" };
  const bytes = bytesOf(value);
  if (bytes) {
    const fixed = new TextDecoder("utf-8").decode(bytes);
    const wide = [...fixed].some((c) => c.codePointAt(0) > 0xff);
    if (!fixed.includes("�") && wide)
      return { text: fixed, status: "repaired", original: value };
  }
  return { text: value, status: "suspect" };
}
