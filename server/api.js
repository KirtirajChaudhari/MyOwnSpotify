import { peerClient, feedKey } from "./feed.js";
import { describe, federated, recheck } from "./providers.js";
import { artist } from "./metadata.js";
import { subsonic } from "./subsonic.js";
import { liveService } from "./live.js";
import { Worker } from "node:worker_threads";
import { parseCookie, stringifySetCookie } from "cookie";
import { stat } from "node:fs/promises";
import { check, send, json } from "./http.js";
import { token, hash } from "./store.js";
import { safe } from "./scan.js";
async function body(req) {
  check(
    req.headers["content-type"] === "application/json" &&
      req.headers["x-timbra"] === "1",
    403,
  );
  const parts = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    check(size <= 256000, 413);
    parts.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(parts).toString());
    if (value && typeof value === "object" && !Array.isArray(value))
      return value;
  } catch {}
  check(false);
}
export function api(
  store,
  {
    root = process.env.MEDIA_ROOT,
    owner = process.env.MEDIA_OWNER,
    dir = process.env.DATA || ".data",
    secure = false,
    feedSecret = process.env.FEED_SECRET,
    peerOrigin = process.env.PEER_ORIGIN,
    peerKey = process.env.PEER_SECRET,
  } = {},
) {
  const { get, run, all, tx } = store;
  const live = liveService(store);
  const peer = peerClient(peerOrigin, peerKey);
  let busy = false;
  const counters = {
    scans: 0,
    unreadable: 0,
    peerFailures: 0,
    mediaRequests: 0,
  };
  return async (req, res, url) => {
    const path = url.pathname.slice(5),
      write = req.method === "POST";
    check(write || ["GET", "HEAD"].includes(req.method), 405);
    const input = write ? await body(req) : {};
    const sid = hash(parseCookie(req.headers.cookie || "").timbra || "");
    const session = get(
      "SELECT * FROM sessions WHERE digest=? AND expires>?",
      sid,
      Date.now(),
    );
    if (path === "login" && write) {
      const key = hash(String(input.code)),
        value = token(),
        device = crypto.randomUUID();
      const name = tx(() => {
        const ticket = get(
          "DELETE FROM tickets WHERE digest=? AND expires>? RETURNING owner",
          key,
          Date.now(),
        );
        check(ticket, 401, "Request a new one-time code");
        run(
          "INSERT INTO sessions VALUES(?,?,?,?)",
          hash(value),
          ticket.owner,
          device,
          Date.now() + 30 * 86400000,
        );
        return ticket.owner;
      });
      res.setHeader(
        "Set-Cookie",
        stringifySetCookie({
          name: "timbra",
          value,
          httpOnly: true,
          sameSite: "strict",
          secure,
          path: "/",
          maxAge: 2592000,
        }),
      );
      return json(res, { name, device });
    }
    if (path === "me")
      return json(
        res,
        session
          ? {
              name: session.owner,
              device: session.device,
              peer: !!peer,
              scan: !!root && session.owner === owner,
            }
          : {},
      );
    // Open catalogue data is public. On a network-facing instance it still
    // needs a session so the server is not an anonymous search relay.
    if (path === "catalog/sources" && !write) return json(res, describe());
    if (path === "catalog/search" && !write) {
      check(session || !secure, 401, "Sign in again");
      const q = String(url.searchParams.get("q") || "")
        .trim()
        .slice(0, 120);
      check(q.length >= 2, 400, "Type at least two characters");
      const ids = String(url.searchParams.get("sources") || "").split(",");
      return json(res, await federated(q, ids));
    }
    if (path === "catalog/artist" && !write) {
      check(session || !secure, 401, "Sign in again");
      return json(res, await artist(url.searchParams.get("name")));
    }
    if (path.startsWith("subsonic/stream/") && !write) {
      check(session || !secure, 401, "Sign in again");
      return subsonic.stream(req, res, decodeURIComponent(path.slice(16)));
    }
    if (path === "catalog/check" && !write) {
      check(session || !secure, 401, "Sign in again");
      const p = url.searchParams;
      return json(
        res,
        await recheck({
          provider: p.get("provider"),
          id: p.get("id"),
          url: p.get("url"),
        }),
      );
    }
    const remote =
      !write &&
      feedKey(req, feedSecret) &&
      (path === "feed" || path.startsWith("audio/"));
    check(session || remote, 401, "Sign in again");
    const user = remote ? "" : session.owner;
    if (path === "metrics" && !write) {
      check(user === owner, 403);
      return json(res, {
        ...counters,
        scanning: busy,
        databaseBytes: get(
          "SELECT page_count * page_size AS bytes FROM pragma_page_count(), pragma_page_size()",
        ).bytes,
      });
    }
    if (peer && path.startsWith("peer/") && !write) {
      try {
        return await peer(
          req,
          res,
          path,
          url.searchParams.get("offset") || "0",
        );
      } catch (e) {
        counters.peerFailures++;
        throw e;
      }
    }
    if (path === "live" && write) return json(res, live(session, input));
    if (path === "logout" && write) {
      run("DELETE FROM sessions WHERE digest=?", sid);
      return json(res, {});
    }
    if (path === "devices" && !write)
      return json(
        res,
        all(
          "SELECT device,expires FROM sessions WHERE owner=? AND expires>?",
          user,
          Date.now(),
        ),
      );
    if (path === "revoke" && write) {
      run(
        "DELETE FROM sessions WHERE device=? AND owner=?",
        input.device,
        user,
      );
      return json(res, {});
    }
    if (path === "scan" && write) {
      check(root && user === owner, 403);
      check(!busy, 409, "Scan in progress");
      busy = true;
      try {
        const result = await new Promise((resolve, reject) => {
          const w = new Worker(new URL("./scan.js", import.meta.url), {
            workerData: { root, owner, dir },
            resourceLimits: { maxOldGenerationSizeMb: 256 },
          });
          w.once("message", resolve);
          w.once("error", reject);
          w.once("exit", () => reject(Error()));
        });
        counters.scans++;
        counters.unreadable += result.errors;
        return json(res, result);
      } finally {
        busy = false;
      }
    }
    if (path === "credits" && write) {
      const row = get(
        "SELECT meta,terms FROM media WHERE id=? AND owner=?",
        input.id,
        user,
      );

      check(row && !row.terms, 409, "Withdraw before changing credits");

      const meta = JSON.parse(row.meta);

      for (const field of ["title", "artist", "album", "albumArtist"]) {
        check(
          typeof input[field] === "string" &&
            input[field].trim() &&
            input[field].length <= 240,
        );

        meta[field] = input[field].trim();
      }

      check(Number.isInteger(input.no) && input.no >= 1 && input.no <= 10000);

      meta.no = input.no;

      if (input.cover) {
        check(
          typeof input.cover === "string" &&
            input.cover.length < 120000 &&
            /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(input.cover),
        );

        const bytes = Buffer.from(input.cover.slice(23), "base64");

        // Only use a small baseline or progressive JPEG thumbnail.

        let valid = false;

        for (let i = 2; i + 10 < bytes.length && bytes[i] === 255;) {
          const marker = bytes[i + 1],
            length = bytes.readUInt16BE(i + 2);

          if (length < 2 || i + 2 + length > bytes.length) break;

          if ([192, 194].includes(marker)) {
            valid =
              bytes.readUInt16BE(i + 5) <= 512 &&
              bytes.readUInt16BE(i + 7) <= 512;
            break;
          }

          i += length + 2;
        }

        check(valid, 400, "Invalid JPEG thumbnail");

        meta.cover = input.cover;
      }

      run(
        "UPDATE media SET meta=? WHERE id=? AND owner=?",
        JSON.stringify(meta),
        input.id,
        user,
      );

      return json(res, {});
    }

    if (path === "publish" && write) {
      check(typeof input.terms === "string" && input.terms.length <= 500);
      check(
        run(
          "UPDATE media SET terms=?,syndicated=? WHERE id=? AND owner=?",
          input.terms.trim() || null,
          Number(!!input.terms.trim() && input.syndicate === true),
          input.id,
          user,
        ).changes,
        404,
      );
      return json(res, {});
    }
    if (path === "tracks" || path === "feed") {
      const rows = all(
        "SELECT meta,terms,owner FROM media WHERE available=1 AND (owner=? OR terms IS NOT NULL) AND syndicated>=? ORDER BY id LIMIT 201 OFFSET ?",
        path === "feed" ? "" : user,
        Number(remote),
        Math.max(0, Number(url.searchParams.get("offset")) || 0),
      );
      return json(res, {
        version: 1,
        more: rows.length > 200,
        tracks: rows.slice(0, 200).map((r) => {
          const t = JSON.parse(r.meta);
          if (path === "feed") delete t.cover;
          return {
            ...t,
            kind: "server",
            url: "/api/audio/" + t.id,
            own: user === r.owner,
            terms: r.terms,
            offline: false,
          };
        }),
      });
    }
    if (path.startsWith("audio/")) {
      const row = get(
        "SELECT * FROM media WHERE id=? AND available=1 AND (owner=? OR terms IS NOT NULL) AND syndicated>=?",
        path.slice(6),
        user,
        Number(remote),
      );
      check(row && root && row.owner === owner, 404);
      const file = await safe(root, row.path).catch(() => null);
      check(file, 404);
      const info = await stat(file);
      check(
        info.size + "-" + info.mtimeMs === row.stamp,
        409,
        "Rescan changed recording",
      );
      counters.mediaRequests++;
      return send(req, res, file);
    }
    if (path === "mixes" && !write)
      return json(
        res,
        all(
          "SELECT m.*,coalesce(a.role,'owner') role FROM mixes m LEFT JOIN members a ON a.mix=m.id AND a.member=? WHERE m.owner=? OR a.member=?",
          user,
          user,
          user,
        ).map((r) => ({ ...r, body: JSON.parse(r.body) })),
      );
    if (path === "share" && write) {
      check(
        get("SELECT id FROM mixes WHERE id=? AND owner=?", input.id, user),
        403,
      );
      check(
        input.member !== user &&
          get("SELECT name FROM users WHERE name=?", input.member),
        400,
        "Unknown account",
      );
      if (input.role === "remove")
        run(
          "DELETE FROM members WHERE mix=? AND member=?",
          input.id,
          input.member,
        );
      else {
        check(["editor", "viewer"].includes(input.role));
        run(
          "INSERT OR REPLACE INTO members VALUES(?,?,?)",
          input.id,
          input.member,
          input.role,
        );
      }
      return json(res, {});
    }
    if (path === "mix" && write)
      return json(
        res,
        tx(() => {
          const { id, op, version, body } = input;
          check(
            [id, op].every(
              (x) => typeof x === "string" && /^[\w-]{1,64}$/.test(x),
            ),
          );
          const mix = get("SELECT * FROM mixes WHERE id=?", id);
          if (mix)
            check(
              mix.owner === user ||
                get(
                  "SELECT 1 FROM members WHERE mix=? AND member=? AND role='editor'",
                  id,
                  user,
                ),
              403,
            );
          if (get("SELECT op FROM edits WHERE mix=? AND op=?", id, op))
            return { version: mix.version, replayed: true };
          check(
            (mix?.version || 0) === version,
            409,
            "Refresh the playlist and reapply your edit",
          );
          check(
            typeof body?.name === "string" &&
              body.name.length <= 100 &&
              Array.isArray(body.entries) &&
              body.entries.every(
                (e) =>
                  typeof e?.id === "string" &&
                  /^[\w-]{1,80}$/.test(e.id) &&
                  typeof e.uid === "string" &&
                  /^[\w-]{1,64}$/.test(e.uid),
              ) &&
              new Set(body.entries.map((e) => e.uid)).size ===
                body.entries.length,
          );
          run(
            "INSERT INTO mixes VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body,version=excluded.version",
            id,
            user,
            version + 1,
            JSON.stringify({
              name: body.name,
              entries: body.entries.map(({ uid, id }) => ({ uid, id })),
            }),
          );
          run("INSERT INTO edits VALUES (?,?)", id, op);
          return { version: version + 1 };
        }),
      );
    check(false, 404);
  };
}
