// Open catalogue providers. Each adapter returns normalised tracks that carry
// their rights record. Only operator-fixed hosts are contacted.
import { createHash } from "node:crypto";
import { check } from "./http.js";
import { subsonic } from "./subsonic.js";

const contact = process.env.TIMBRA_CONTACT || "self-hosted instance";
export const userAgent = `Timbra/0.1.0 (open-source music player; ${contact})`;

// Licences whose recordings may be bundled and downloaded (brief 3.3).
const BUNDLE = /^(CC0|CC BY(-SA)? \d(\.\d)?)$/;
// Additionally streamable but never bundled.
const STREAM =
  /^(CC0|CC BY(-SA)? \d(\.\d)?|CC BY-NC(-SA|-ND)? \d(\.\d)?|CC BY-ND \d(\.\d)?|Public domain)$/;

export function rights({
  licence,
  licenceUrl,
  source,
  title,
  artist,
  via,
  offline = true,
}) {
  const bundle = BUNDLE.test(licence);
  return {
    licence,
    licenceUrl,
    source,
    attribution: `${title} · ${artist} · ${licence} · via ${via}`,
    ops: {
      stream: STREAM.test(licence),
      cache: STREAM.test(licence) && offline,
      offline: STREAM.test(licence) && offline,
      redistribute: bundle,
      transform: bundle && !/ND/.test(licence),
      artwork: true,
      lyrics: false,
    },
  };
}

// Normalise a Creative Commons URL into a short name such as "CC BY-SA 3.0".
export function licenceName(url = "") {
  if (/publicdomain\/zero/.test(url)) return "CC0";
  if (/publicdomain\/mark/.test(url)) return "Public domain";
  const m = /licenses\/([a-z-]+)\/(\d(?:\.\d)?)/.exec(url);
  return m ? `CC ${m[1].toUpperCase()} ${m[2]}` : "";
}

const cache = new Map();
const queues = new Map();
const failures = new Map();

// GET JSON from a fixed host. Requests to one host run one at a time with a
// minimum gap. 429 and 5xx retry twice with jittered backoff.
export async function getJson(
  url,
  { signal, gap = 300, ttl = 600000, timeout = 8000 } = {},
) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  const host = new URL(url).host;
  const previous = queues.get(host) || Promise.resolve();
  let release;
  const turn = new Promise((r) => (release = r));
  queues.set(
    host,
    previous.then(() => turn),
  );
  await previous;
  try {
    for (let attempt = 0; ; attempt++) {
      signal?.throwIfAborted();
      const r = await fetch(url, {
        headers: {
          "user-agent": userAgent,
          "api-user-agent": userAgent,
          accept: "application/json",
        },
        redirect: "error",
        signal: AbortSignal.any([
          AbortSignal.timeout(timeout),
          ...(signal ? [signal] : []),
        ]),
      });
      const text = r.ok ? await r.text() : "";
      check(text.length < 4000000, 502, "Source response too large");
      let value;
      try {
        value = r.ok ? JSON.parse(text) : undefined;
      } catch {}
      // MediaWiki reports rate limits as an error body with HTTP 200.
      const limited =
        r.status === 429 ||
        r.status >= 500 ||
        value?.error?.code === "ratelimited";
      if (limited && attempt < 2) {
        const wait = Math.min(
          5000,
          Number(r.headers.get("retry-after")) * 1000 || 800 * 2 ** attempt,
        );
        await new Promise((ok) =>
          setTimeout(ok, wait * (0.75 + Math.random() / 2)),
        );
        continue;
      }
      check(value && !value.error, 502, "Source unavailable");
      cache.set(url, { at: Date.now(), value });
      if (cache.size > 500) cache.delete(cache.keys().next().value);
      return value;
    }
  } finally {
    setTimeout(release, gap);
  }
}

const strip = (html = "") =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

const commons = {
  id: "commons",
  version: 1,
  name: "Wikimedia Commons",
  hosts: ["commons.wikimedia.org", "upload.wikimedia.org"],
  terms:
    "https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia",
  receives:
    "Search terms and the recordings you play. Your IP address is visible to Wikimedia.",
  async search(query, { signal, limit = 20 } = {}) {
    const q = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      generator: "search",
      gsrsearch: "filetype:audio " + query,
      gsrnamespace: "6",
      gsrlimit: String(Math.min(50, limit * 2)),
      prop: "imageinfo",
      iiprop: "url|size|mime|extmetadata",
      iiextmetadatafilter:
        "LicenseShortName|LicenseUrl|Artist|ImageDescription",
    });
    const data = await getJson("https://commons.wikimedia.org/w/api.php?" + q, {
      signal,
    });
    const pages = (data.query?.pages || []).sort((a, b) => a.index - b.index);
    return pages
      .map((p) => this.track(p))
      .filter(Boolean)
      .slice(0, limit);
  },
  track(p) {
    const i = p.imageinfo?.[0];
    const m = i?.extmetadata || {};
    const licence = m.LicenseShortName?.value || "";
    // Short clips are mostly pronunciations or effects, not music.
    if (!i || !(i.duration >= 45) || /^File:(LL-|[A-Z][a-z]-)/.test(p.title))
      return null;
    // Field recordings: xeno-canto ids or a Latin species name first.
    if (/\bXC\d{4,}\b|^File:[A-Z][a-z]+ [a-z]+( [a-z]+)? - /.test(p.title))
      return null;
    if (!i.url.startsWith("https://upload.wikimedia.org/")) return null;
    const title = p.title
      .slice(5)
      .replace(/\.[^.]+$/, "")
      .replace(/_/g, " ")
      // File names such as "RagaYamanKalyan" read better as words.
      .replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2");
    const artist = strip(m.Artist?.value).slice(0, 120) || "Unknown artist";
    const r = rights({
      licence,
      licenceUrl: m.LicenseUrl?.value,
      source: i.descriptionurl,
      title,
      artist,
      via: "Wikimedia Commons",
    });
    if (!r.ops.stream) return null;
    return {
      id: "wc-" + p.pageid,
      provider: "commons",
      kind: "open",
      title,
      artist,
      album: title,
      duration: i.duration,
      url: i.url.split("?")[0],
      format: i.mime
        .replace("application/ogg", "Ogg")
        .replace("audio/", "")
        .toUpperCase(),
      description: strip(m.ImageDescription?.value).slice(0, 300),
      offline: r.ops.offline,
      rights: r,
    };
  },
};

const archiveLicences = [
  "http://creativecommons.org/licenses/by/3.0/",
  "http://creativecommons.org/licenses/by/4.0/",
  "http://creativecommons.org/licenses/by-sa/3.0/",
  "http://creativecommons.org/licenses/by-sa/4.0/",
  "http://creativecommons.org/publicdomain/zero/1.0/",
];
const seconds = (length) =>
  String(length || "")
    .split(":")
    .reduce((t, n) => t * 60 + Number(n), 0);

const archive = {
  id: "archive",
  version: 1,
  name: "Internet Archive",
  hosts: ["archive.org", "*.archive.org"],
  terms: "https://archive.org/about/terms.php",
  receives:
    "Search terms and the recordings you play. Your IP address is visible to the Internet Archive.",
  async search(query, { signal, limit = 20 } = {}) {
    const q = new URLSearchParams({
      q: `(${query.replace(/[():"\\]/g, " ")}) AND collection:netlabels AND mediatype:audio AND licenseurl:(${archiveLicences.map((l) => '"' + l + '"').join(" OR ")})`,
      rows: "4",
      output: "json",
      sort: "downloads desc",
    });
    q.append("fl[]", "identifier");
    const data = await getJson("https://archive.org/advancedsearch.php?" + q, {
      signal,
      gap: 1000,
    });
    const items = await Promise.all(
      (data.response?.docs || []).map((d) =>
        this.item(d.identifier, { signal }).catch(() => []),
      ),
    );
    return items.flat().slice(0, limit);
  },
  async item(identifier, { signal } = {}) {
    check(/^[\w.-]{1,100}$/.test(identifier), 400);
    const d = await getJson("https://archive.org/metadata/" + identifier, {
      signal,
      gap: 1000,
      ttl: 86400000,
    });
    const meta = d.metadata || {};
    const licence = licenceName(meta.licenseurl);
    if (!archiveLicences.includes(meta.licenseurl)) return [];
    const album = String(meta.title || identifier).slice(0, 200);
    return (d.files || [])
      .filter((f) => f.format === "VBR MP3" && seconds(f.length) >= 45)
      .slice(0, 30)
      .map((f) => {
        const title = String(f.title || f.name.replace(/\.mp3$/i, "")).slice(
          0,
          200,
        );
        const artist = String(
          f.creator || f.artist || meta.creator || "Unknown artist",
        ).slice(0, 120);
        const r = rights({
          licence,
          licenceUrl: meta.licenseurl,
          source: "https://archive.org/details/" + identifier,
          title,
          artist,
          via: "Internet Archive",
        });
        return {
          // Short stable id that fits playlist and sync validation.
          id:
            "ia-" +
            createHash("sha256")
              .update(identifier + "/" + f.name)
              .digest("hex")
              .slice(0, 24),
          provider: "archive",
          kind: "open",
          title,
          artist,
          album,
          no: Number.parseInt(f.track) || undefined,
          duration: seconds(f.length),
          url: `https://archive.org/download/${identifier}/${encodeURIComponent(f.name)}`,
          cover: `https://archive.org/services/img/${identifier}`,
          format: "MP3 (VBR)",
          offline: r.ops.offline,
          rights: r,
        };
      });
  },
};

// Jamendo needs the operator's own client ID. Its API terms forbid offline
// access, so offline and cache stay off for every Jamendo item.
const jamendo = {
  id: "jamendo",
  version: 1,
  name: "Jamendo",
  hosts: ["api.jamendo.com", "*.jamendo.com"],
  terms: "https://devportal.jamendo.com/api_terms_of_use",
  receives:
    "Search terms, the operator's client ID and the recordings you play.",
  configured: () => /^[a-f0-9]{8}$/i.test(process.env.JAMENDO_CLIENT_ID || ""),
  async search(query, { signal, limit = 20 } = {}) {
    const q = new URLSearchParams({
      client_id: process.env.JAMENDO_CLIENT_ID,
      format: "json",
      limit: String(limit),
      search: query,
      audioformat: "mp32",
      include: "licenses",
    });
    const data = await getJson("https://api.jamendo.com/v3.0/tracks/?" + q, {
      signal,
    });
    return (data.results || []).map((t) => {
      const licence = licenceName(t.license_ccurl);
      const r = rights({
        licence,
        licenceUrl: t.license_ccurl,
        source: t.shareurl,
        title: t.name,
        artist: t.artist_name,
        via: "Jamendo",
        offline: false,
      });
      return {
        id: "jm-" + t.id,
        provider: "jamendo",
        kind: "open",
        title: t.name,
        artist: t.artist_name,
        album: t.album_name,
        duration: t.duration,
        url: t.audio,
        cover: t.image,
        format: "MP3",
        offline: false,
        rights: r,
      };
    });
  },
};

export const providers = [commons, archive, jamendo, subsonic];

// Recheck one recording at the moment of use. Returns the current track with
// its rights, or a reason it can no longer be played here.
export async function recheck({ provider, id, url }, { signal } = {}) {
  if (provider === "commons") {
    check(/^wc-\d{1,12}$/.test(id), 400);
    const q = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      pageids: id.slice(3),
      prop: "imageinfo",
      iiprop: "url|size|mime|extmetadata",
      iiextmetadatafilter:
        "LicenseShortName|LicenseUrl|Artist|ImageDescription",
    });
    const data = await getJson("https://commons.wikimedia.org/w/api.php?" + q, {
      signal,
      ttl: 3600000,
    });
    const page = data.query?.pages?.[0];
    if (!page || page.missing || !page.imageinfo)
      return { available: false, reason: "Removed from Wikimedia Commons." };
    const t = commons.track(page);
    return t
      ? { available: true, track: t }
      : {
          available: false,
          reason:
            "Its licence on Wikimedia Commons no longer allows playback here.",
        };
  }
  if (provider === "archive") {
    const m = /^https:\/\/archive\.org\/download\/([\w.-]{1,100})\/(.+)$/.exec(
      url || "",
    );
    check(m && /^ia-[a-f0-9]{24}$/.test(id), 400);
    const t = (await archive.item(m[1], { signal })).find((x) => x.id === id);
    return t
      ? { available: true, track: t }
      : {
          available: false,
          reason: "Removed from the Internet Archive, or its licence changed.",
        };
  }
  return { available: true };
}

export function enabled(provider) {
  return provider.configured ? provider.configured() : true;
}

export function describe() {
  return providers.map(({ id, name, terms, receives, hosts }) => ({
    id,
    name,
    terms,
    receives,
    hosts,
    available: enabled(providers.find((p) => p.id === id)),
  }));
}

// Search every requested provider in parallel. A slow or failing provider is
// reported as degraded and never blocks the others.
export async function federated(query, ids, { budget = 6000 } = {}) {
  const chosen = providers.filter((p) => ids.includes(p.id) && enabled(p));
  const results = await Promise.all(
    chosen.map(async (p) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), budget);
      try {
        const tracks = await p.search(query, { signal: controller.signal });
        failures.set(p.id, 0);
        return { id: p.id, state: "ok", tracks };
      } catch {
        failures.set(p.id, (failures.get(p.id) || 0) + 1);
        return { id: p.id, state: "degraded", tracks: [] };
      } finally {
        clearTimeout(timer);
      }
    }),
  );
  // Interleave sources so one provider never buries another.
  const tracks = [];
  for (let i = 0; results.some((r) => r.tracks[i]); i++)
    for (const r of results) if (r.tracks[i]) tracks.push(r.tracks[i]);
  return {
    sources: results.map(({ id, state, tracks }) => ({
      id,
      state,
      count: tracks.length,
    })),
    tracks,
  };
}

export const providerFailures = () => Object.fromEntries(failures);
