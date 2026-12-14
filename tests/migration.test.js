import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { database } from "../server/store.js";
test("v1 account survives migration and restart", () => {
  const dir = mkdtempSync(join(tmpdir(), "timbra-db-"));
  const v1 = database(dir);
  v1.invite("keep");
  v1.db.exec(
    "DROP TABLE edits;DROP TABLE members;DROP TABLE mixes;DROP TABLE contacts;DROP TABLE profiles;DROP TABLE reports;ALTER TABLE media DROP COLUMN syndicated;PRAGMA user_version=1",
  );
  v1.db.close();
  for (let i = 0; i < 2; i++) {
    const current = database(dir);
    assert.equal(current.get("SELECT name FROM users").name, "keep");
    assert.equal(current.get("PRAGMA user_version").user_version, 4);
    current.db.close();
  }
  rmSync(dir, { recursive: true });
});
