import { fetchTrack } from "../shared/commons.js";
import { queue, edit } from "../shared/queue.js";
import { get } from "idb-keyval";
import { demos } from "../shared/catalog.js";
export async function request(path, body) {
  const r = await fetch("/api/" + path, {
    signal: AbortSignal.timeout(path === "scan" ? 600000 : 8000),
    ...(body
      ? {
          method: "POST",
          headers: { "content-type": "application/json", "x-timbra": "1" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const data = await r.json();
  if (r.status === 401 && path !== "me" && path !== "login" && me?.name) {
    location.reload();
    throw Error("Session expired");
  }
  if (!r.ok) throw Error(data.message);
  return data;
}
export const me = await request("me").catch(() => ({}));
const scope = me.name ? "account." + me.name : "timbra";
export const storageKey = (id) => (scope === "timbra" ? id : scope + ":" + id);
export const state = JSON.parse(localStorage.getItem(scope) || "null") || {
  q: queue(demos.map((t) => t.id)),
  likes: [],
  lists: [],
  files: [],
  follows: [],
  volume: 0.76,
  eq: [0, 0, 0, 0, 0, 0, 0],
  downloads: [],
  events: [],
  words: {},
};
export const p = {
  status: "idle",
  playing: false,
  notice: "",
  starts: 0,
  stalls: 0,
  tracks: [],
  refresh: () => {},
};
export const current = () => state.q.items[state.q.index]?.id;
export const find = (id) =>
  p.index?.get(id) || {
    id,
    title: "Unavailable",
    artist: "Reconnect or restore this track",
    album: "",
  };
let timer,
  revision = 0,
  audio,
  ctx,
  source,
  url,
  gain,
  bands = [],
  last = 0,
  lastWrite = 0;
export const frequencies = [60, 170, 500, 1400, 4000, 10000];
export function save() {
  try {
    localStorage.setItem(scope, JSON.stringify(state));
  } catch {
    p.notice = "Device storage full. Export your library.";
  }
  p.refresh();
}
export function notice(text) {
  p.notice = text;
  clearTimeout(timer);
  timer = setTimeout(() => {
    p.notice = "";
    p.refresh();
  }, 4000);
  p.refresh();
}
export function effects() {
  if (!source) return;
  source.disconnect();
  let head = source;
  if (state.enabled) {
    head.connect(gain);
    head = bands.at(-1);
    gain.gain.setTargetAtTime(
      10 **
        (Math.min(
          0,
          state.eq[0] -
            state.eq.slice(1).reduce((n, x) => n + Math.max(0, x), 0),
        ) /
          20),
      ctx.currentTime,
      0.012,
    );
    bands.forEach((b, i) => {
      b.gain.setTargetAtTime(state.eq[i + 1], ctx.currentTime, 0.012);
    });
  } else bands.at(-1).disconnect();
  head.connect(ctx.destination);
}
function connect() {
  if (!window.AudioContext || !audio) return;
  if (!ctx) {
    ctx = new AudioContext();
    gain = ctx.createGain();
    let head = gain;
    bands = frequencies.map((f) => {
      const b = ctx.createBiquadFilter();
      b.type = "peaking";
      b.frequency.value = f;
      b.Q.value = 1;
      head.connect(b);
      head = b;
      return b;
    });
  }
  ctx.resume().catch(() => notice("Tap Play to enable sound"));
  if (!source) {
    source = ctx.createMediaElementSource(audio);
    effects();
  }
}
export function volume(n) {
  state.volume = n;
  if (audio) audio.volume = n;
  save();
}
export function seek(n) {
  if (audio && Number.isFinite(audio.duration)) {
    audio.currentTime = Math.min(Math.max(0, n), audio.duration);
    last = audio.currentTime;
    state.q.position = last;
    save();
  }
}
export function toggle() {
  if (!current()) return notice("Choose a track first");
  if (!audio || ["failed", "ended"].includes(p.status)) return load(true);
  if (!audio.paused) return audio.pause();
  connect();
  start(audio);
}
async function start(a) {
  try {
    await a.play();
  } catch (e) {
    if (a === audio && e.name !== "AbortError") {
      p.status = e.name === "NotAllowedError" ? "paused" : "failed";
      notice(
        p.status === "paused"
          ? "Press Play to resume"
          : "Cannot decode this source. Retry or skip.",
      );
    }
  }
}
export function play(ids, index = 0) {
  const { repeat, shuffle } = state.q;
  state.q = queue(ids, index);
  state.q.repeat = repeat;
  if (shuffle) edit(state.q, "shuffle");
  return load(true);
}
export function command(action, value) {
  const result = edit(state.q, action, value);
  if (result === "load" || result === "prepare")
    return load(result === "load" && (action !== "remove" || p.playing));
  if (result === "stop") {
    audio?.pause();
    p.status = "ended";
    p.playing = false;
  }
  if (["append", "insert"].includes(action))
    notice(action === "insert" ? "Playing next" : "Added to queue");
  save();
}
export async function load(run = false) {
  p.controller?.abort();
  p.controller = new AbortController();
  const rev = ++revision;
  const old = audio;
  audio = null;
  if (old) {
    old.pause();
    old.removeAttribute("src");
    old.load();
  }
  source?.disconnect();
  source = null;
  if (url) URL.revokeObjectURL(url);
  p.playing = false;
  p.status = "idle";
  p.duration = 0;
  save();
  if (!current()) return;
  const t = find(current()),
    pos = state.q.position;
  p.status = "loading";
  try {
    const metered =
      navigator.connection?.saveData ||
      navigator.connection?.type === "cellular";
    const compact =
      t.kind === "demo" &&
      !state.downloads.includes(t.id) &&
      (metered ? state.metered : state.unmeteredQuality) === "compact";
    let src = compact ? t.url.replace(".wav", "-compact.wav") : t.url;
    p.format = compact ? "WAV · 16 kHz" : t.format;
    if (t.kind === "file" || (t.kind && state.downloads.includes(t.id))) {
      const blob = await get(storageKey(t.id));
      if (rev !== revision) return;
      if (!blob)
        throw Error("Missing local copy. Import again or remove download.");
      src = url = URL.createObjectURL(blob);
    } else if (t.kind === "commons") {
      const blob = await fetchTrack(t, p.controller.signal);
      if (rev !== revision) return;
      src = url = URL.createObjectURL(blob);
    }
    if (!src) throw Error("Source unavailable. Reconnect or skip.");
    const a = new Audio();
    audio = a;
    a.preload = "auto";
    a.volume = state.volume;
    last = pos;
    for (const event of [
      "loadedmetadata",
      "canplay",
      "playing",
      "pause",
      "waiting",
      "seeking",
      "seeked",
      "ended",
      "error",
      "timeupdate",
    ]) {
      a.addEventListener(event, () => {
        if (rev !== revision) return;
        switch (event) {
          case "loadedmetadata":
            p.duration = a.duration;
            if (pos && pos < a.duration) a.currentTime = pos;
            break;
          case "canplay":
            if (p.status === "loading") p.status = "ready";
            break;
          case "playing":
            if (p.status !== "playing") p.starts++;
            p.status = "playing";
            p.playing = true;
            break;
          case "waiting":
            if (p.playing) p.stalls++;
            p.status = "buffering";
            break;
          case "pause":
            p.playing = false;
            if (!["ended", "failed"].includes(p.status)) p.status = "paused";
            save();
            break;
          case "seeking":
            p.status = "seeking";
            break;
          case "seeked":
            p.status = a.paused ? "paused" : "playing";
            last = a.currentTime;
            break;
          case "ended":
            return command("ended");
          case "error":
            p.status = "failed";
            p.playing = false;
            notice("Source unavailable. Retry or skip.");
            break;
          case "timeupdate": {
            const delta = a.currentTime - last;
            if (
              p.status === "playing" &&
              delta > 0 &&
              delta < 2 &&
              !state.private
            ) {
              let event = state.events.at(-1);
              if (
                !event ||
                event.uid !== rev ||
                event.id !== t.id ||
                Date.now() - event.at > 5000 ||
                new Date(event.at).getFullYear() !== new Date().getFullYear()
              ) {
                event = {
                  key: crypto.randomUUID(),
                  id: t.id,
                  uid: rev,
                  at: Date.now(),
                  seconds: 0,
                };
                state.events.push(event);
              }
              event.seconds += delta;
              event.at = Date.now();
            }
            last = state.q.position = a.currentTime;
            if (Date.now() - lastWrite > 2000) {
              lastWrite = Date.now();
              save();
            }
          }
        }
        p.refresh();
      });
    }
    a.src = src;
    if ("mediaSession" in navigator)
      navigator.mediaSession.metadata = new MediaMetadata({
        title: t.title,
        artist: t.artist,
        album: t.album,
      });
    if (run) {
      connect();
      await start(a);
    }
  } catch (e) {
    if (rev === revision) {
      p.status = "failed";
      notice(e.message);
    }
  }
}
if ("mediaSession" in navigator)
  for (const [action, handler] of Object.entries({
    play: () => !p.playing && toggle(),
    pause: () => audio?.pause(),
    nexttrack: () => command("next"),
    previoustrack: () => command("prev"),
    seekto: (e) => seek(e.seekTime),
  }))
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch {}
window.addEventListener("pagehide", save);
