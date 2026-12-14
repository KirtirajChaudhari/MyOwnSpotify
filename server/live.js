import { check } from "./http.js";
import { token } from "./store.js";
function validate(state) {
  const q = state?.q;
  check(
    typeof state?.playing === "boolean" &&
      Array.isArray(q?.items) &&
      q.items.length <= 500 &&
      q.items.length > 0 &&
      Number.isInteger(q.index) &&
      q.items[q.index] &&
      Number.isFinite(q.position) &&
      q.position >= 0 &&
      [0, 1, 2].includes(q.repeat) &&
      typeof q.shuffle === "boolean",
  );
  const items = q.items.map(({ uid, id, manual, order }) => {
    check(
      typeof id === "string" &&
        /^[\w-]{1,80}$/.test(id) &&
        typeof uid === "string" &&
        uid.length <= 64 &&
        Number.isInteger(order),
    );
    return { id, uid, manual: !!manual, order };
  });
  return {
    playing: state.playing,
    q: {
      index: q.index,
      items,
      shuffle: q.shuffle,
      repeat: q.repeat,
      position: q.position,
    },
  };
}
export function liveService({ get, run, all }) {
  const transfers = new Map(),
    rooms = new Map();
  let revision = 0;
  return (session, b) => {
    const { owner, device } = session;
    const now = Date.now();
    const valid = (d) =>
      get("SELECT owner FROM sessions WHERE device=? AND expires>?", d, now)
        ?.owner;
    for (const [key, t] of transfers)
      if (t.until < now || !valid(t.source) || !valid(t.target))
        transfers.delete(key);
    for (const [key, r] of rooms)
      if (r.until < now || !valid(r.host)) rooms.delete(key);
    const tx = transfers.get(owner),
      room = rooms.get(b.room);
    const blocked = (name) =>
      get(
        "SELECT 1 FROM contacts WHERE kind='block' AND ((owner=? AND peer=?) OR (peer=? AND owner=?))",
        name,
        owner,
        name,
        owner,
      );
    if (b.op === "poll") {
      const transfer =
        tx && [tx.source, tx.target].includes(device) ? tx : null;
      return { now, transfer };
    }
    if (b.op === "offer") {
      check(!tx, 409, "Another transfer is pending");
      check(device !== b.target && valid(b.target) === owner, 403);
      const state = validate(b.state);
      check(
        !state.q.items.some((e) => e.id.startsWith("file")),
        409,
        "Device-only file. Original player stays active.",
      );
      const t = {
        id: token(),
        source: device,
        target: b.target,
        state,
        phase: "prepare",
        until: now + 12000,
        rev: ++revision,
      };
      transfers.set(owner, t);
      return t;
    }
    if (b.op === "advance") {
      check(tx && b.id === tx.id && b.rev === tx.rev, 409, "Expired transfer");
      check([tx.target, tx.source].includes(device), 403);
      if (
        b.phase === "abort" ||
        (b.phase === "complete" &&
          tx.phase === "started" &&
          device === tx.source)
      ) {
        transfers.delete(owner);
        return {};
      }
      const expected = {
        prepare: [tx.target, "ready"],
        ready: [tx.source, "released"],
        released: [tx.target, "started"],
      }[tx.phase];
      check(
        expected && expected[0] === device && expected[1] === b.phase,
        409,
        "Stale player state",
      );
      if (b.phase === "released") tx.state = validate(b.state);
      tx.phase = b.phase;
      tx.rev = ++revision;
      tx.until = now + 8000;
      return tx;
    }
    if (b.op === "contact") {
      check(
        ["block", "mute", "follow", "remove", "report"].includes(b.kind) &&
          typeof b.peer === "string" &&
          b.peer !== owner &&
          get("SELECT 1 FROM users WHERE name=?", b.peer),
      );
      if (b.kind === "report")
        run("INSERT INTO reports VALUES(?,?,?)", owner, b.peer, now);
      else if (b.kind === "remove")
        run("DELETE FROM contacts WHERE owner=? AND peer=?", owner, b.peer);
      else
        run(
          "INSERT OR REPLACE INTO contacts VALUES(?,?,?)",
          owner,
          b.peer,
          b.kind,
        );
      return {};
    }
    if (b.op === "profile") {
      if (typeof b.share === "boolean")
        run("INSERT OR REPLACE INTO profiles VALUES(?,?)", owner, +b.share);
      return {
        share: !!get("SELECT shared FROM profiles WHERE owner=?", owner)
          ?.shared,
        activity: all(
          "SELECT peer FROM contacts JOIN profiles ON profiles.owner=peer AND shared=1 WHERE contacts.owner=? AND kind='follow'",
          owner,
        )
          .filter((x) => !blocked(x.peer))
          .map((x) => ({
            name: x.peer,
            releases: get(
              "SELECT count(*) n FROM media WHERE owner=? AND terms IS NOT NULL AND available=1",
              x.peer,
            ).n,
          })),
      };
    }
    if (b.op === "host") {
      for (const [key, r] of rooms) if (r.host === device) rooms.delete(key);
      const id = token();
      rooms.set(id, {
        host: device,
        owner,
        until: now + 15000,
        state: validate(b.state),
        at: now,
        rev: ++revision,
        members: new Map(),
        kicked: new Set(),
      });
      return { id };
    }
    check(
      room && !blocked(room.owner) && !room.kicked.has(owner),
      404,
      "Room closed or access removed",
    );
    if (b.op === "leave") {
      if (device === room.host) rooms.delete(b.room);
      else room.members.delete(device);
      return {};
    }
    if (b.op === "kick") {
      check(room.host === device, 403);
      room.kicked.add(b.peer);
      for (const [d, n] of room.members)
        if (n === b.peer) room.members.delete(d);
      return {};
    }
    if (b.op === "join") {
      check(room.host !== device && room.members.size < 50, 403);
      room.members.set(device, owner);
    }
    if (device === room.host) {
      if (b.state) {
        room.state = validate(b.state);
        room.at = now;
        room.rev = ++revision;
      }
      room.until = now + 15000;
      return { members: [...room.members.values()], now, rev: room.rev };
    }
    check(room.members.get(device) === owner, 403);
    return { state: room.state, at: room.at, now, rev: room.rev };
  };
}
