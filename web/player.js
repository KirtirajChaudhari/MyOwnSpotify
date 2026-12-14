import { fetchTrack } from "../shared/commons.js";
import { queue, edit } from "../shared/queue.js";
import { get } from "idb-keyval";
import { starter, demos } from "../shared/catalog.js";
import { recommend } from "../shared/discovery.js";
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
// Developer samples can also be switched on for the whole device, which is
// how the automated suites reach the synthesised fixtures.
const deviceSamples = localStorage.getItem("timbra.devSamples") === "1";
export const state = {
  q: queue((deviceSamples ? demos : starter).map((t) => t.id)),
  likes: [],
  lists: [],
  files: [],
  follows: [],
  volume: 0.76,
  eq: [0, 0, 0, 0, 0, 0, 0],
  downloads: [],
  events: [],
  words: {},
  devSamples: deviceSamples,
  ...JSON.parse(localStorage.getItem(scope) || "null"),
};
// Synthesised samples are developer fixtures. Hide them from installs that
// started on 0.1.0 without deleting anything else the listener kept.
if (
  !state.devSamples &&
  state.q.items.length &&
  state.q.items.every((e) => e.id.startsWith("demo"))
) {
  state.q = queue(starter.map((t) => t.id));
}
export const isSample = (id) => /^demo\d/.test(id);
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
  p.index?.get(id) ||
  p.online?.get(id) || {
    id,
    title: "Unavailable",
    artist: "Reconnect or restore this track",
    album: "",
  };
let timer,
  revision = 0,
  audio,
  ctx,
  norm,
  source,
  url,
  gain,
  bands = [],
  last = 0,
  lastWrite = 0;
export const frequencies = [60, 170, 500, 1400, 4000, 10000];
// Keep open-catalogue metadata for everything the listener holds on to, so
// queues, likes and playlists still resolve after a reload.
function keepRemote() {
  const ids = new Set([
    ...state.q.items.map((e) => e.id),
    ...state.likes,
    ...state.downloads,
    ...state.lists.flatMap((l) => l.entries.map((e) => e.id)),
    ...state.events.slice(-200).map((e) => e.id),
  ]);
  const kept = {};
  for (const id of ids) {
    const t = p.online?.get(id) || state.remote?.[id];
    if (t) kept[id] = t;
  }
  state.remote = kept;
}
export function save() {
  keepRemote();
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
// Loudness normalisation from ReplayGain tags. Album gain is used while
// neighbouring queue entries share the album; peaks cap the gain so the
// adjustment never clips. Without tags the gain stays at 0 dB.
export function loudness(t) {
  if (state.normalise === false || !t) return 1;
  const near = [state.q.index - 1, state.q.index + 1]
    .map((i) => find(state.q.items[i]?.id))
    .some((x) => x.album && x.album === t.album);
  const album = near && t.albumGain != null;
  const db = album ? t.albumGain : t.trackGain;
  if (db == null) return 1;
  const peak = album ? t.albumPeak : t.trackPeak;
  const linear = 10 ** (db / 20);
  return peak > 0 ? Math.min(linear, 1 / peak) : linear;
}
export function effects() {
  if (!source) return;
  source.disconnect();
  norm.disconnect();
  source.connect(norm);
  norm.gain.value = loudness(find(current()));
  let head = norm;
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
    norm = ctx.createGain();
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
// Continue after the queue ends with tracks that are playable right now:
// nothing already queued, no samples, online sources only when online.
function keepPlaying() {
  const queued = new Set(state.q.items.map((e) => e.id));
  const pool = p.tracks.filter(
    (t) =>
      !queued.has(t.id) &&
      !isSample(t.id) &&
      !t.unavailable &&
      (t.kind !== "open" || navigator.onLine),
  );
  return recommend(pool, state, null, 5).map(({ t, reason }) => ({
    ...t,
    reason,
  }));
}
export function command(action, value) {
  const result = edit(state.q, action, value);
  if (result === "load" || result === "prepare")
    return load(result === "load" && (action !== "remove" || p.playing));
  if (result === "stop" && action === "ended" && state.autoplay !== false) {
    const more = keepPlaying();
    if (more.length) {
      for (const t of more) edit(state.q, "append", t.id);
      notice("Keep playing is on · " + more[0].reason);
      return command("next");
    }
  }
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
    } else if (t.kind === "open") {
      // Recheck rights at the moment of use. If the source cannot be reached,
      // the audio request itself decides.
      const check = await fetch(
        "/api/catalog/check?" +
          new URLSearchParams({ provider: t.provider, id: t.id, url: t.url }),
        {
          signal: AbortSignal.any([
            p.controller.signal,
            AbortSignal.timeout(4000),
          ]),
        },
      )
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      if (rev !== revision) return;
      if (check && !check.available) {
        state.remote[t.id] = { ...t, unavailable: check.reason };
        throw Error(check.reason + " It stays in your playlists.");
      }
      if (check?.track)
        Object.assign(t, {
          rights: check.track.rights,
          unavailable: undefined,
        });
    }
    if (!src) throw Error("Source unavailable. Reconnect or skip.");
    const a = new Audio();
    audio = a;
    // Remote sources must allow CORS, or Web Audio would output silence.
    if (/^https:/.test(src)) a.crossOrigin = "anonymous";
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
            notice(
              t.kind === "open"
                ? `${t.title} did not load from its source. Check your connection, retry or skip.`
                : "Source unavailable. Retry or skip.",
            );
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
        artwork: t.cover ? [{ src: t.cover }] : [],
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
