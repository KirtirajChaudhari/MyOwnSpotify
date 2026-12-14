// Starter shelf of real recordings. `node scripts/starter.js --refresh`
// resolves the curated picks against live sources and rewrites the manifest.
// Without flags it downloads missing files into dist/ and checks SHA-256.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { getJson, userAgent } from "../server/providers.js";
import { providers } from "../server/providers.js";

const manifestPath = "docs/catalogue/starter-manifest.json";
const limitBytes = 80 * 1024 * 1024;

// Curated by Timbra contributors. Language is taken from the file title or
// description on the source page and recorded per pick.
const picks = [
  ["commons", "File:Dilli Mein Ude Re.ogg", "Hindi"],
  ["commons", "File:Jan Satyagraha Pyaaro Re.ogg", "Hindi"],
  ["commons", "File:Janam Janam Udiya.ogg", "Hindi"],
  ["commons", "File:Honge Kaamyab Hindi - Aao Milkar Gaayein.opus", "Hindi"],
  ["commons", "File:Binbataye Hindi pop.oga", "Hindi"],
  ["commons", "File:Kirtana in Hindi.ogg", "Hindi"],
  ["commons", "File:Bharud a marathi lokgeet.ogg", "Marathi"],
  [
    "commons",
    "File:Odi Vilayadu Paapa Tamil - Aao Milkar Gaayein.opus",
    "Tamil",
  ],
  ["commons", "File:Paaddup paadi.ogg", "Tamil"],
  [
    "commons",
    "File:Niraas Nahi Hone Dega - Purvanchali-Bhojpuri-Awadhi Bhajan.ogg",
    "Bhojpuri",
  ],
  ["commons", "File:કાનુડાને કહી કહી થાકી. મેર કેશવ ભગત.ogg", "Gujarati"],
  [
    "commons",
    "File:Dhal disom re thari bati (santali folk song).ogg",
    "Santali",
  ],
  ["commons", "File:RanjitMakkuniRagaKaushiKanra.ogg", "Instrumental"],
  ["commons", "File:Sitar sample yaman.ogg", "Instrumental"],
  ["commons", "File:Aarti Puja, Ganpati Vandana.ogg", "Hindi"],
  ["commons", "File:Khung Taphao folk song.ogg", "Thai"],
  ["commons", "File:Te nasze szmurły.ogg", "Polish"],
  ["archive", "Escape_From_Lhasa", "Instrumental"],
  ["archive", "muthalsuvadu", "Tamil"],
  ["archive", "dmitriy-samoylenko-life-we-dance", "Instrumental"],
  ["archive", "BLUnderwood_Geo_Sync_Deluxe", "Instrumental"],
  ["archive", "NicolasFalcon-NicolasFalconaaahh011", "Instrumental"],
];
const perArchiveItem = 2;

const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

// One download at a time, paced, honouring 429 Retry-After. Completed
// downloads are kept in a local cache so an interrupted refresh resumes.
const cacheDir = ".cache/starter";
async function download(url, { patient = true } = {}) {
  const cached = `${cacheDir}/${sha(url)}`;
  if (existsSync(cached)) return readFileSync(cached);
  for (let attempt = 0; ; attempt++) {
    await new Promise((ok) => setTimeout(ok, 3000));
    const r = await fetch(url, {
      headers: { "user-agent": userAgent },
      signal: AbortSignal.timeout(120000),
    });
    if (r.status === 429 && patient && attempt < 5) {
      const wait =
        Number(r.headers.get("retry-after")) * 1000 || 30000 * 2 ** attempt;
      console.warn(
        `rate limited, waiting ${Math.round(wait / 1000)} s as the source asks`,
      );
      await new Promise((ok) => setTimeout(ok, Math.min(wait, 900000)));
      continue;
    }
    if (!r.ok) throw Error(`HTTP ${r.status} for ${url}`);
    const bytes = Buffer.from(await r.arrayBuffer());
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(cached, bytes);
    return bytes;
  }
}

async function refresh() {
  const commons = providers.find((p) => p.id === "commons");
  const archive = providers.find((p) => p.id === "archive");
  const titles = picks.filter((p) => p[0] === "commons").map((p) => p[1]);
  const q = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    titles: titles.join("|"),
    prop: "imageinfo",
    iiprop: "url|size|mime|extmetadata",
    iiextmetadatafilter: "LicenseShortName|LicenseUrl|Artist|ImageDescription",
  });
  const pages = (await getJson("https://commons.wikimedia.org/w/api.php?" + q))
    .query.pages;
  const tracks = [];
  const rejected = [];
  for (const [source, ref, language] of picks) {
    let found;
    if (source === "commons") {
      const page = pages.find((p) => p.title === ref.replace(/_/g, " "));
      found = page && commons.track(page) ? [commons.track(page)] : [];
    } else found = (await archive.item(ref)).slice(0, perArchiveItem);
    if (!found.length)
      rejected.push({
        ref,
        reason: "missing, too short or licence not streamable",
      });
    for (const t of found) {
      if (!t.rights.ops.redistribute) {
        rejected.push({
          ref,
          reason: `${t.rights.licence} is outside the bundling policy`,
        });
        continue;
      }
      tracks.push({ ...t, language });
    }
  }
  let total = 0;
  const out = [];
  for (const [n, t] of tracks.entries()) {
    const bytes = await download(t.url);
    if (total + bytes.length > limitBytes) {
      rejected.push({ ref: t.title, reason: "size budget reached" });
      continue;
    }
    total += bytes.length;
    const ext = t.url.split("?")[0].split(".").pop().toLowerCase();
    const id = "st" + String(n + 1).padStart(2, "0");
    out.push({
      id,
      file: `${id}.${ext}`,
      url: t.url,
      bytes: bytes.length,
      sha256: sha(bytes),
      title: t.title,
      artist: t.artist,
      album: t.album,
      language: t.language,
      duration: t.duration,
      format: t.format,
      provider: t.provider,
      cover: t.cover,
      rights: t.rights,
    });
    console.log(
      id,
      t.language,
      t.title,
      "·",
      t.artist,
      "·",
      t.rights.licence,
      (bytes.length / 1e6).toFixed(1) + " MB",
    );
  }
  const manifest = {
    version: 1,
    curator: "Curated by Timbra contributors",
    retrieved: new Date().toISOString().slice(0, 10),
    policy: "CC0, CC BY and CC BY-SA only (brief section 3.3)",
    sizeLimitBytes: limitBytes,
    totalBytes: total,
    tracks: out,
    rejected,
  };
  mkdirSync("docs/catalogue", { recursive: true });
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  console.log(
    out.length,
    "tracks",
    (total / 1e6).toFixed(1),
    "MB",
    rejected.length,
    "rejected",
  );
}

// Fetch missing starter files into dist/. Returns the verified subset that the
// client may list, so a partial or offline fetch never shows broken items.
export async function fetchStarter(dir = "dist") {
  if (!existsSync(manifestPath)) return [];
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const ready = [];
  for (const t of manifest.tracks) {
    const path = `${dir}/${t.file}`;
    try {
      if (!existsSync(path) || sha(readFileSync(path)) !== t.sha256) {
        const bytes = await download(t.url, { patient: false });
        if (sha(bytes) !== t.sha256) throw Error("checksum mismatch");
        writeFileSync(path, bytes);
      }
      const { url, sha256, bytes, cover, ...rest } = t;
      ready.push({
        ...rest,
        kind: "starter",
        url: "/" + t.file,
        offline: true,
      });
    } catch (e) {
      console.warn(`starter ${t.id} unavailable: ${e.message}`);
    }
  }
  return ready;
}

if (process.argv[1]?.endsWith("starter.js")) {
  if (process.argv.includes("--refresh")) await refresh();
  else console.log((await fetchStarter()).length, "starter tracks ready");
}
