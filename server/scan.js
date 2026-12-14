import { readdir, realpath, stat, lstat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative, isAbsolute, basename, sep } from "node:path";
import { parseFile } from "music-metadata";
import { isMainThread, parentPort, workerData } from "node:worker_threads";
import { database } from "./store.js";
import { tags } from "../shared/catalog.js";
export async function safe(root, name) {
  const base = await realpath(root),
    full = join(base, name),
    rel = relative(base, full);
  if (!rel || rel.startsWith("..") || isAbsolute(rel))
    throw Error("Outside collection");
  let path = base;
  for (const part of rel.split(sep)) {
    path = join(path, part);
    if ((await lstat(path)).isSymbolicLink()) throw Error("Links are disabled");
  }
  if ((await realpath(path)) !== path) throw Error("Moved");
  return path;
}
export async function scan(store, root, owner) {
  const { tx, all, run, get } = store;
  // Keep only path, id and stamp in memory; metadata is read on demand so a
  // rescan of a large unchanged library stays small.
  const old = new Map(
    all(
      "SELECT id,path,stamp FROM media WHERE owner=? AND available=1",
      owner,
    ).map((t) => [t.path, t]),
  );
  const seen = new Map(),
    result = { added: 0, unchanged: 0, errors: 0, duplicates: 0 };
  async function visit(dir) {
    for (const ent of await readdir(join(root, dir), { withFileTypes: true })) {
      const name = join(dir, ent.name);
      if (ent.isSymbolicLink()) continue;
      if (ent.isDirectory()) {
        await safe(root, name);
        await visit(name);
        continue;
      }
      if (!ent.isFile() || !/[.](wav|mp3|flac|m4a|aac|ogg|opus)$/i.test(name))
        continue;
      try {
        const file = await safe(root, name),
          info = await stat(file),
          stamp = info.size + "-" + info.mtimeMs;
        let row = old.get(name);
        if (row?.stamp === stamp) result.unchanged++;
        else {
          const info = await parseFile(file, {
            duration: true,
            skipCovers: true,
          });
          const digest = createHash("sha256").update(owner + "\0");
          for await (const chunk of createReadStream(file))
            digest.update(chunk);
          const id = digest.digest("hex");
          row = {
            id,
            path: name,
            stamp,
            // Keep metadata the owner already edited for this recording.
            meta:
              get("SELECT meta FROM media WHERE id=? AND owner=?", id, owner)
                ?.meta || JSON.stringify(tags(id, info, basename(name))),
          };
          result.added++;
        }
        if (seen.has(row.id)) result.duplicates++;
        else seen.set(row.id, row);
      } catch {
        result.errors++;
      }
    }
  }
  await visit("");
  tx(() => {
    run("UPDATE media SET available=0 WHERE owner=?", owner);
    const keep = store.db.prepare(
      "UPDATE media SET available=1,path=? WHERE id=? AND owner=?",
    );
    const upsert = store.db.prepare(
      "INSERT INTO media(id,owner,path,stamp,meta) VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET path=excluded.path,stamp=excluded.stamp,meta=excluded.meta,available=1",
    );
    for (const t of seen.values())
      if (t.meta === undefined) keep.run(t.path, t.id, owner);
      else upsert.run(t.id, owner, t.path, t.stamp, t.meta);
  });
  return result;
}
if (!isMainThread) {
  const store = database(workerData.dir);
  try {
    parentPort.postMessage(
      await scan(store, workerData.root, workerData.owner),
    );
  } finally {
    store.db.close();
  }
}
