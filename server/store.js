import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
export const backup = (db, path) => db.prepare("VACUUM INTO ?").run(path);
export const token = () => randomBytes(32).toString("hex");
export const hash = (s) => createHash("sha256").update(s).digest("hex");
export function database(dir = process.env.DATA || ".data") {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(dir, "library.sqlite"));
  db.exec(
    "PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL",
  );
  const migrations = [
    `CREATE TABLE users(name TEXT PRIMARY KEY);
 CREATE TABLE tickets(digest TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES users ON DELETE CASCADE,expires INTEGER NOT NULL);
 CREATE TABLE sessions(digest TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES users ON DELETE CASCADE,device TEXT UNIQUE NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE media(id TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES users ON DELETE CASCADE,path TEXT NOT NULL,stamp TEXT NOT NULL,meta TEXT NOT NULL,available INTEGER NOT NULL DEFAULT 1,terms TEXT);
 CREATE INDEX media_owner ON media(owner,available);`,
    `CREATE TABLE mixes(id TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES users ON DELETE CASCADE,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE members(mix TEXT REFERENCES mixes ON DELETE CASCADE,member TEXT REFERENCES users ON DELETE CASCADE,role TEXT NOT NULL,PRIMARY KEY(mix,member));
 CREATE TABLE edits(mix TEXT REFERENCES mixes ON DELETE CASCADE,op TEXT NOT NULL,PRIMARY KEY(mix,op));`,
    `CREATE TABLE contacts(owner TEXT REFERENCES users,peer TEXT REFERENCES users,kind TEXT,PRIMARY KEY(owner,peer));CREATE TABLE reports(owner TEXT REFERENCES users,peer TEXT REFERENCES users,at INTEGER);CREATE TABLE profiles(owner TEXT PRIMARY KEY REFERENCES users,shared INTEGER);`,
    `ALTER TABLE media ADD COLUMN syndicated INTEGER NOT NULL DEFAULT 0;`,
  ];
  function tx(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  tx(() => {
    let v = Number(db.prepare("PRAGMA user_version").get().user_version);
    if (v > migrations.length) throw Error("Database requires newer Timbra");
    while (v < migrations.length) {
      db.exec(migrations[v]);
      db.exec("PRAGMA user_version=" + ++v);
    }
  });
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const get = (sql, ...args) => db.prepare(sql).get(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  function invite(name) {
    if (!/^[a-z0-9_-]{1,40}$/i.test(name))
      throw Error("Use a short account name");
    const key = token();
    run("INSERT OR IGNORE INTO users VALUES (?)", name);
    run(
      "INSERT INTO tickets VALUES (?,?,?)",
      hash(key),
      name,
      Date.now() + 900000,
    );
    return key;
  }
  return { db, run, get, all, invite, tx };
}
