export const fold = (s) =>
  String(s || "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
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
  return list
    .map((t) => [
      t,
      Math.max(
        ...(field ? [field] : ["title", "artist", "album", "genre"]).map(
          (key, i) => {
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
                      : 0) -
              i * 3
            );
          },
        ),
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
