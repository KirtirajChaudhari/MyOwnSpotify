import { database } from "./store.js";
import { api as createApi } from "./api.js";
import { createServer } from "node:http";
import { send, json, check } from "./http.js";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
export function serve({
  port = Number(process.env.PORT || 4173),
  host = process.env.CONTAINER === "yes" ? "0.0.0.0" : "127.0.0.1",
  store = database(),
  settings = {},
  api = createApi(store, { ...settings, secure: !!process.env.PUBLIC_ORIGIN }),
} = {}) {
  const server = createServer(async (req, res) => {
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; connect-src 'self' https://upload.wikimedia.org https://archive.org https://*.archive.org; media-src 'self' blob: https://upload.wikimedia.org https://archive.org https://*.archive.org https://*.jamendo.com; img-src 'self' blob: data: https://archive.org https://*.archive.org https://*.jamendo.com; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("Cache-Control", "no-store");
    try {
      const origin = process.env.PUBLIC_ORIGIN || "http://" + req.headers.host;
      if (req.url === "/health" && req.method === "GET")
        return json(res, { ok: true });
      check(
        process.env.PUBLIC_ORIGIN
          ? new URL(origin).host === req.headers.host
          : [
              "http://127.0.0.1:" + server.address().port,
              "http://localhost:" + server.address().port,
            ].includes(origin),
        403,
      );
      check(!req.headers.origin || req.headers.origin === origin, 403);
      const url = new URL(req.url, origin),
        path = url.pathname;
      if (path === "/ready") {
        store.get("SELECT 1");
        return json(res, { ok: true });
      }
      if (api && path.startsWith("/api/")) return await api(req, res, url);
      check(["GET", "HEAD"].includes(req.method), 405);
      check(path === "/" || /^\/[\w-]+\.[a-z]+$/.test(path), 404);
      await send(
        req,
        res,
        resolve("dist", path === "/" ? "index.html" : path.slice(1)),
      );
    } catch (e) {
      if (res.headersSent || res.destroyed) return res.destroy();
      const status = e.status || (e.code === "ENOENT" ? 404 : 500);
      json(
        res,
        {
          code: "HTTP_" + status,
          message: e.status
            ? e.message
            : status === 404
              ? "Item unavailable"
              : "Please retry",
        },
        status,
      );
    }
  });
  server.once("close", () => store.db.close());
  server.listen(port, host, () =>
    console.log(
      JSON.stringify({
        event: "ready",
        url: "http://" + host + ":" + server.address().port,
      }),
    ),
  );
  return server;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  serve();
