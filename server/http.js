import { open } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { extname } from "node:path";
export function range(header, size) {
  if (!header || !header.startsWith("bytes=") || header.includes(",")) return;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
  return start <= end ? { start, end } : null;
}
export const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".opus": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".flac": "audio/flac",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".webmanifest": "application/manifest+json",
};
export async function send(req, res, file, type) {
  const fd = await open(file, "r");
  try {
    const { size } = await fd.stat();
    const part = range(req.headers.range, size);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader(
      "Content-Type",
      type || types[extname(file).toLowerCase()] || "application/octet-stream",
    );
    if (part === null)
      return res.writeHead(416, { "Content-Range": "bytes */" + size }).end();
    if (part) {
      res.statusCode = 206;
      res.setHeader(
        "Content-Range",
        "bytes " + part.start + "-" + part.end + "/" + size,
      );
    }
    res.setHeader("Content-Length", part ? part.end - part.start + 1 : size);
    if (req.method === "HEAD" || !size) return res.end();
    await pipeline(fd.createReadStream({ ...part, autoClose: false }), res);
  } finally {
    await fd.close();
  }
}
export function json(res, data, status = 200) {
  res
    .writeHead(status, { "Content-Type": "application/json" })
    .end(JSON.stringify(data));
}
export function check(ok, status = 400, message = "Check request fields") {
  if (!ok) throw Object.assign(Error(message), { status });
}
