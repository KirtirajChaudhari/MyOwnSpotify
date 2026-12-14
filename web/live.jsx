import { useEffect, useState } from "preact/hooks";
import {
  state as s,
  me,
  p,
  current,
  find,
  load,
  request,
  toggle,
  seek,
  notice,
  save,
} from "./player.js";
import { safeAction } from "./extra.jsx";
const live = (op, data = {}) => request("live", { op, ...data });
const snapshot = () => ({ q: s.q, playing: p.playing });
let room,
  hosting = false,
  members = [],
  pending,
  released,
  processing = false,
  orig;
const advance = (t, phase, state) =>
  live("advance", { id: t.id, rev: t.rev, phase, state });
function restore() {
  if (orig) {
    s.q = orig;
    orig = null;
    load(false);
  }
  // An acknowledgement can be lost after the remote decoder has started.
  // Keep the source paused until the listener explicitly resumes.
  if (released)
    notice(
      "Transfer unconfirmed. Check the other device before pressing Play here.",
    );
  pending = null;
  released = null;
}
async function handoff(t) {
  if (!t) {
    if (pending || released) restore();
    return;
  }
  if (t.target === me.device) {
    if (t.phase === "prepare") {
      const id = t.state.q.items[t.state.q.index].id;
      if (!find(id).url) {
        await advance(t, "abort");
        notice("Cannot play this source");
        return;
      }
      pending = t.id;
      orig = s.q;
      s.q = t.state.q;
      await load();
      const start = Date.now();
      while (
        !["ready", "paused", "failed"].includes(p.status) &&
        Date.now() - start < 3500
      )
        await new Promise((r) => setTimeout(r, 50));
      if (p.status === "failed" || p.status === "loading") {
        await advance(t, "abort");
        restore();
        return;
      }
      await advance(t, "ready");
    } else if (t.phase === "released" && pending === t.id) {
      seek(t.state.q.position);
      if (t.state.playing) {
        toggle();
        await new Promise((r) => setTimeout(r, 250));
        if (!p.playing) {
          await advance(t, "abort");
          restore();
          notice("Press Play once here before transfer");
          return;
        }
      }
      try {
        await advance(t, "started");
        orig = null;
        pending = null;
        notice("Playing on this device");
      } catch (e) {
        if (p.playing) toggle();
        restore();
        throw e;
      }
    }
  } else if (t.phase === "ready" && !released) {
    if (current() !== t.state.q.items[t.state.q.index].id) {
      await advance(t, "abort");
      return;
    }
    released = snapshot();
    if (p.playing) toggle();
    await advance(t, "released", released);
  } else if (t.phase === "started") {
    released = null;
    await advance(t, "complete");
    notice("Playback transferred");
  }
}
async function tick() {
  if (processing || !navigator.onLine) return;
  processing = true;
  try {
    if (room) {
      const start = performance.now();
      const result = await live("sync", {
        room,
        state: hosting ? snapshot() : undefined,
      });
      if (hosting) {
        members = result.members;
        p.refresh();
        return;
      }
      const { q, playing } = result.state;
      const target = q.items[q.index];
      const position =
        q.position +
        (playing
          ? (result.now - result.at + (performance.now() - start) / 2) / 1000
          : 0);
      if (s.q.items[s.q.index]?.uid !== target.uid) {
        s.q = q;
        s.q.position = position;
        if (!find(target.id).url) {
          await load(false);
          notice("Room track unavailable on this device");
          return;
        }
        await load(playing);
      } else if (find(target.id).url) {
        s.q.items = q.items;
        s.q.index = q.index;
        if (Math.abs(position - s.q.position) > 0.45) seek(position);
        if (
          playing !== p.playing &&
          ["ready", "paused", "playing"].includes(p.status)
        )
          toggle();
      }
    } else await handoff((await live("poll")).transfer);
  } catch (e) {
    if (room && /Room closed|Sign in/.test(e.message)) {
      if (!hosting && p.playing) toggle();
      room = null;
      notice(e.message);
    } else if (orig) restore();
    else if (released) notice("Reconnecting to confirm the transfer…");
  } finally {
    processing = false;
  }
}
if (me.name) setInterval(tick, 550);
export function Devices() {
  const [devices, setDevices] = useState([]),
    [profile, setProfile] = useState({});
  const update = async () => {
    setDevices(await request("devices"));
    setProfile(await live("profile"));
  };
  useEffect(() => {
    if (me.name) update().catch((e) => notice(e.message));
  }, []);
  if (!me.name)
    return <p>Sign in under Settings for devices and listening rooms.</p>;
  return (
    <>
      <h2>Devices</h2>
      <p>Prepare the receiving device by pressing Play and pausing once.</p>
      {devices.map((d) => (
        <div class="actions">
          {d.device === me.device ? "This device" : d.device.slice(0, 8)}
          {d.device !== me.device && (
            <>
              <button
                type="button"
                disabled={!!room}
                onClick={safeAction(async () => {
                  await live("offer", { target: d.device, state: snapshot() });
                  notice("Preparing device…");
                })}
              >
                Transfer
              </button>
              <button
                type="button"
                onClick={safeAction(async () => {
                  await request("revoke", { device: d.device });
                  await update();
                })}
              >
                Revoke
              </button>
            </>
          )}
        </div>
      ))}
      <h2>Listening room</h2>
      {room ? (
        <>
          <p>Invite code</p>
          <input aria-label="Room code" readOnly value={room} />
          <button
            type="button"
            onClick={safeAction(async () => {
              await live("leave", { room });
              room = null;
              hosting = false;
              p.refresh();
            })}
          >
            Leave
          </button>
          {hosting &&
            members.map((peer) => (
              <button
                type="button"
                onClick={safeAction(() => live("kick", { room, peer }))}
              >
                Remove {peer}
              </button>
            ))}
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={safeAction(async () => {
              room = (await live("host", { state: snapshot() })).id;
              hosting = true;
              p.refresh();
            })}
          >
            Host room
          </button>
          <button
            type="button"
            onClick={safeAction(async () => {
              const id = prompt("Room code");
              if (id) {
                await live("join", { room: id });
                room = id;
                hosting = false;
                tick();
              }
            })}
          >
            Join room
          </button>
        </>
      )}
      <h2>Profile</h2>
      <button
        type="button"
        onClick={safeAction(async () =>
          setProfile(await live("profile", { share: !profile.share })),
        )}
      >
        Share published track count · {profile.share ? "On" : "Off"}
      </button>
      {profile.activity?.map((a) => (
        <p>
          {a.name} · {a.releases} published
        </p>
      ))}
      <form
        onSubmit={safeAction(async (e) => {
          e.preventDefault();
          const f = e.target.elements;
          await live("contact", { peer: f.peer.value, kind: f.kind.value });
          await update();
          notice("Saved");
        })}
      >
        <input aria-label="Account" name="peer" placeholder="Account" />
        <select aria-label="Action" name="kind">
          {["follow", "mute", "block", "report", "remove"].map((op) => (
            <option>{op}</option>
          ))}
        </select>
        <button type="submit">Apply</button>
      </form>
    </>
  );
}
