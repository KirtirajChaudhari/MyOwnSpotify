// Client for the operator's own Subsonic or OpenSubsonic server (Navidrome,
// Gonic and others). Credentials stay on this server; the browser only sees
// same-origin stream URLs, relayed to that one configured server.
import { createHash, randomBytes } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { check } from "./http.js";

const config = () => {
  const {
    SUBSONIC_URL: url,
    SUBSONIC_USER: user,
    SUBSONIC_PASSWORD: password,
  } = process.env;
  if (!url || !user || !password) return null;
  const origin = new URL(url).origin;
  check(
    /^https?:$/.test(new URL(url).protocol),
    500,
    "SUBSONIC_URL must be http or https",
  );
  return { origin, user, password };
};

// Token authentication: t = md5(password + salt), never the password itself.
function endpoint(name, params = {}) {
  const c = config();
  check(c, 404, "No server configured");
  const salt = randomBytes(8).toString("hex");
  const q = new URLSearchParams({
    u: c.user,
    t: createHash("md5")
      .update(c.password + salt)
      .digest("hex"),
    s: salt,
    v: "1.16.1",
    c: "Timbra",
    f: "json",
    ...params,
  });
  return `${c.origin}/rest/${name}?${q}`;
}

async function call(name, params, signal) {
  const r = await fetch(endpoint(name, params), {
    redirect: "error",
    signal: AbortSignal.any([
      AbortSignal.timeout(8000),
      ...(signal ? [signal] : []),
    ]),
  });
  check(r.ok, 502, "Your server is not responding");
  const body = (await r.json())["subsonic-response"];
  check(
    body?.status === "ok",
    502,
    body?.error?.message || "Your server refused the request",
  );
  return body;
}

const ownServer = (title, artist) => ({
  licence: "Your own server",
  licenceUrl: "",
  source: "",
  attribution: `${title} · ${artist} · from your own server`,
  ops: {
    stream: true,
    cache: true,
    offline: true,
    redistribute: false,
    transform: false,
    artwork: true,
    lyrics: false,
  },
});

export const subsonic = {
  id: "subsonic",
  version: 1,
  name: "Your Subsonic server",
  get hosts() {
    return config() ? [new URL(config().origin).host] : [];
  },
  terms: "",
  receives:
    "Search terms and play requests go only to the server you configured.",
  configured: () => !!config(),
  async search(query, { signal, limit = 20 } = {}) {
    const body = await call(
      "search3",
      { query, songCount: String(limit), albumCount: "0", artistCount: "0" },
      signal,
    );
    return (body.searchResult3?.song || []).map((s) => ({
      id: "ss-" + s.id,
      provider: "subsonic",
      kind: "open",
      title: s.title,
      artist: s.artist || "Unknown artist",
      album: s.album || s.title,
      no: s.track,
      duration: s.duration,
      url: "/api/subsonic/stream/" + encodeURIComponent(s.id),
      format: [s.suffix?.toUpperCase(), s.bitRate && s.bitRate + " kbps"]
        .filter(Boolean)
        .join(" · "),
      offline: true,
      rights: ownServer(s.title, s.artist),
    }));
  },
  // Relay one stream with its byte range. Only ids, never URLs, come from
  // the client, so this cannot reach any other host.
  async stream(req, res, id) {
    check(/^[\w.-]{1,100}$/.test(id), 400);
    const controller = new AbortController();
    res.once("close", () => controller.abort());
    const headers = {};
    if (req.headers.range) headers.range = req.headers.range;
    const r = await fetch(endpoint("stream", { id, format: "raw" }), {
      headers,
      redirect: "error",
      signal: controller.signal,
    }).catch(() => null);
    check(r, 503, "Your server is not responding");
    check(
      r.ok && r.headers.get("content-type")?.startsWith("audio/"),
      r.status === 416 ? 416 : 404,
      "Not on your server",
    );
    res.statusCode = r.status;
    for (const h of [
      "accept-ranges",
      "content-length",
      "content-range",
      "content-type",
    ])
      if (r.headers.has(h)) res.setHeader(h, r.headers.get(h));
    return pipeline(Readable.fromWeb(r.body), res);
  },
};
