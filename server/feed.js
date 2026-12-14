import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { check, json } from "./http.js";
import { hash } from "./store.js";
import { timingSafeEqual } from "node:crypto";
export function feedKey(req, secret) {
  return (
    typeof secret === "string" &&
    secret.length >= 32 &&
    timingSafeEqual(
      Buffer.from(hash(req.headers.authorization || "")),
      Buffer.from(hash("Bearer " + secret)),
    )
  );
}
// Only the operator may configure destinations. Never consume URLs supplied in metadata.
export function peerClient(origin, key) {
  if (!origin || !key) return;
  const url = new URL(origin);
  check(
    url.origin === origin &&
      (url.protocol === "https:" ||
        ["127.0.0.1", "localhost"].includes(url.hostname)),
  );
  return async (req, res, path, offset) => {
    const controller = new AbortController();
    res.once("close", () => controller.abort());
    const headers = {
      authorization: "Bearer " + key,
      "accept-encoding": "identity",
    };
    const stream = path.startsWith("peer/audio/");
    const id = path.slice(11);
    if (stream) {
      check(/^[a-f0-9]{64}$/.test(id));
      if (req.headers.range) headers.range = req.headers.range;
    } else check(path === "peer/tracks" && /^\d{1,8}$/.test(offset));
    const response = await fetch(
      origin + "/api/" + (stream ? "audio/" + id : "feed?offset=" + offset),
      {
        headers,
        redirect: "error",
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(stream ? 3600000 : 8000),
        ]),
      },
    ).catch(() => null);
    check(response, 503, "Peer unreachable");
    if (response.status === 416) {
      res.writeHead(416, {
        "Content-Range": response.headers.get("content-range") || "bytes */0",
      });
      return res.end();
    }
    check(response.ok, 404, "Peer source unavailable");
    const size = Number(response.headers.get("content-length"));
    if (stream) {
      check(
        response.headers.get("content-type")?.startsWith("audio/") &&
          size > 0 &&
          size <= 1024 ** 3,
        502,
      );
      for (const h of [
        "accept-ranges",
        "content-length",
        "content-range",
        "content-type",
      ])
        if (response.headers.has(h)) res.setHeader(h, response.headers.get(h));
      res.statusCode = response.status;
      return pipeline(Readable.fromWeb(response.body), res);
    }
    const chunks = [];
    let bytes = 0;
    for await (const chunk of response.body) {
      bytes += chunk.length;
      check(bytes <= 2000000, 502);
      chunks.push(chunk);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    check(
      data.version === 1 &&
        Array.isArray(data.tracks) &&
        data.tracks.length <= 200,
      502,
    );
    return json(res, {
      version: 1,
      more: data.more === true,
      tracks: data.tracks.map(
        ({ id, title, artist, album, format, duration, terms }) => {
          check(
            /^[a-f0-9]{64}$/.test(id) &&
              [title, artist, album, format, terms].every(
                (s) => typeof s === "string" && s.length <= 500,
              ) &&
              Number.isFinite(duration) &&
              duration > 0,
            502,
          );
          return {
            id: "peer-" + id,
            title,
            artist,
            album,
            terms,
            format,
            duration,
            kind: "peer",
            url: "/api/peer/audio/" + id,
            offline: false,
          };
        },
      ),
    });
  };
}
