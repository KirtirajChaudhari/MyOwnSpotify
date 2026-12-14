// B08: scan a generated library, rescan it, and report throughput and memory.
// node scripts/bench-scan.js [files=50000]
// Files are one-second generated tones with unique ID3 tags (no real music).
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir, cpus, totalmem } from "node:os";
import { database } from "../server/store.js";
import { scan } from "../server/scan.js";
import { bareMp3, id3v23 } from "../tests/fixtures.js";

const files = Number(process.argv[2]) || 50000;
const dir = await mkdtemp(join(tmpdir(), "timbra-bench-"));
const root = join(dir, "music");
const audio = bareMp3(join(dir, "bare.mp3"));
let started = Date.now();
for (let i = 0; i < files; i++) {
  const folder = join(root, "artist" + (i % 2000), "album" + (i % 7));
  if (i < 14000) await mkdir(folder, { recursive: true });
  const tag = id3v23({
    TIT2: `Track ${i}`,
    TPE1: `Artist ${i % 2000}`,
    TALB: `Album ${i % 7} of ${i % 2000}`,
    TRCK: String((i % 12) + 1),
  });
  await writeFile(join(folder, `t${i}.mp3`), Buffer.concat([tag, audio]));
}
const generateSeconds = (Date.now() - started) / 1000;

let peak = 0;
const sample = setInterval(() => {
  peak = Math.max(peak, process.memoryUsage().rss);
}, 200);
const store = database(dir);
store.invite("owner");
const run = async (label) => {
  peak = process.memoryUsage().rss;
  const t0 = Date.now();
  const result = await scan(store, root, "owner");
  const seconds = (Date.now() - t0) / 1000;
  return {
    label,
    ...result,
    seconds,
    filesPerSecond: Math.round(files / seconds),
    peakRssMb: Math.round(peak / 1048576),
  };
};
const first = await run("first scan");
const second = await run("rescan unchanged");
clearInterval(sample);
const rows = store.get("SELECT count(*) n FROM media WHERE available=1").n;
store.db.close();
await rm(dir, { recursive: true, force: true, maxRetries: 3 });

const report = {
  date: new Date().toISOString(),
  files,
  hardware: {
    cpus: cpus().length,
    model: cpus()[0].model,
    memoryGb: Math.round(totalmem() / 1e9),
  },
  node: process.version,
  generateSeconds,
  runs: [first, second],
  rows,
  duplicatesCreated: rows - files,
};
console.log(JSON.stringify(report, null, 2));
mkdirSync("docs/phase2/evidence/m3", { recursive: true });
writeFileSync(
  `docs/phase2/evidence/m3/scan-${files}.json`,
  JSON.stringify(report, null, 2),
);
if (rows !== files || second.unchanged !== files) process.exitCode = 1;
