// Live verification: sample random playable tracks from each enabled source
// and decode every one end to end with FFmpeg. Uses the network.
// node scripts/sample-sources.js [count=25] [seed]
import { execFile } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import { providers, enabled, userAgent } from "../server/providers.js";

const run = promisify(execFile);
const count = Number(process.argv[2]) || 25;
const seed0 = Number(process.argv[3]) || 20261214;
let seed = seed0;
const random = () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};
const words = [
  "music",
  "song",
  "folk",
  "guitar",
  "piano",
  "raga",
  "dance",
  "jazz",
  "choir",
  "drum",
  "love",
  "night",
  "electronic",
  "ambient",
  "rock",
  "india",
  "voice",
  "live",
];

// Before decoding, wait as long as the source asks if it is rate limiting.
async function politely(url) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const r = await fetch(url, {
      headers: { "user-agent": userAgent, range: "bytes=0-0" },
    }).catch(() => null);
    await r?.body?.cancel();
    if (r?.status !== 429) return;
    const wait = Math.min(900, Number(r.headers.get("retry-after")) || 120);
    console.log(`rate limited, waiting ${wait} s as the source asks`);
    await new Promise((ok) => setTimeout(ok, wait * 1000));
  }
}

async function decode(t) {
  await politely(t.url);
  const started = Date.now();
  try {
    const { stderr } = await run(
      "ffmpeg",
      [
        "-hide_banner",
        "-user_agent",
        userAgent,
        "-i",
        t.url,
        "-map",
        "0:a:0",
        "-af",
        "volumedetect",
        "-f",
        "null",
        "-",
      ],
      { timeout: 300000, maxBuffer: 1 << 24 },
    );
    const max = Number(/max_volume: (-?[\d.]+) dB/.exec(stderr)?.[1]);
    const time = /time=(\d+):(\d+):([\d.]+)/g;
    let decoded = 0;
    for (const m of stderr.matchAll(time))
      decoded = +m[1] * 3600 + +m[2] * 60 + +m[3];
    const ok = max > -60 && decoded > 0.9 * t.duration;
    return {
      ok,
      decoded,
      maxDb: max,
      seconds: (Date.now() - started) / 1000,
      error: ok ? undefined : "silent or truncated",
    };
  } catch (e) {
    return {
      ok: false,
      // Skip FFmpeg progress lines; keep the last real message.
      error: (
        String(e.stderr || e.message)
          .split(/[\r\n]+/)
          .filter(
            (l) =>
              l.trim() &&
              !/time=|^\s*(Input|Output|Stream|Duration|Metadata)/.test(l),
          )
          .at(-1) || "ffmpeg exited " + e.code
      ).slice(0, 200),
    };
  }
}

const report = {
  date: new Date().toISOString(),
  seed: seed0,
  count,
  sources: {},
};
const only = process.env.SOURCES?.split(",");
for (const p of providers.filter(
  (x) => enabled(x) && (!only || only.includes(x.id)),
)) {
  const pool = new Map();
  const tried = [];
  while (pool.size < count * 3 && tried.length < words.length) {
    const word = words[Math.floor(random() * words.length)];
    if (tried.includes(word)) continue;
    tried.push(word);
    try {
      for (const t of await p.search(word, { limit: 20 })) pool.set(t.id, t);
    } catch (e) {
      console.warn(p.id, word, "search failed", e.message);
    }
  }
  const sample = [...pool.values()];
  for (let i = sample.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1));
    [sample[i], sample[k]] = [sample[k], sample[i]];
  }
  sample.length = Math.min(count, sample.length);
  const rows = [];
  for (const t of sample) {
    await new Promise((ok) => setTimeout(ok, 4000));
    const r = await decode(t);
    rows.push({
      id: t.id,
      title: t.title,
      artist: t.artist,
      licence: t.rights.licence,
      url: t.url,
      duration: t.duration,
      ...r,
    });
    console.log(
      p.id,
      r.ok ? "ok  " : "FAIL",
      Math.round(t.duration) + "s",
      t.title.slice(0, 50),
      r.error || "",
    );
  }
  const failed = rows.filter((r) => !r.ok).length;
  report.sources[p.id] = {
    queries: tried,
    pool: pool.size,
    sampled: rows.length,
    failed,
    failureRate: rows.length ? failed / rows.length : null,
    rows,
  };
  console.log(p.id, `${rows.length} sampled, ${failed} failed`);
}
mkdirSync("docs/catalogue/evidence", { recursive: true });
const out = `docs/catalogue/evidence/live-sample-${report.date.slice(0, 10)}-${Object.keys(report.sources).join("-")}.json`;
writeFileSync(out, JSON.stringify(report, null, 2));
console.log("wrote", out);
