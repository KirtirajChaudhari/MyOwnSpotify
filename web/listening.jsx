import { useState } from "preact/hooks";
import { state as s, p, save, play, find, notice, isSample } from "./player.js";
import { aggregate, recommend } from "../shared/discovery.js";
export function Picks() {
  const tracks = p.tracks;
  const model = null; // Synthetic holdout underperformed. See docs/status.md.
  if (s.optOut || !tracks.length) return null;
  const picks = recommend(tracks, s, model, 3);
  if (!picks.length) return null;
  return (
    <>
      <h2>For you</h2>
      {picks.map(({ t, reason }) => (
        <div class="actions">
          <button type="button" onClick={() => play([t.id])}>
            {t.title} · {t.artist}
          </button>
          <small>{reason}</small>
          <button
            type="button"
            onClick={() => {
              s.dismissed ??= [];
              s.dismissed.push(t.id);
              save();
            }}
          >
            Dismiss
          </button>
          <button
            type="button"
            onClick={() => {
              s.less ??= [];
              s.less.push(t.artist);
              save();
            }}
          >
            Play less
          </button>
        </div>
      ))}
    </>
  );
}
export function Stats() {
  const [year, setYear] = useState(new Date().getFullYear());
  // Developer samples never count as listening.
  const stats = aggregate(
    s.events.filter((e) => s.devSamples || !isSample(e.id)),
    year,
  );
  const artists = new Map(),
    albums = new Map();
  for (const [id, n] of stats.top) {
    const t = find(id);
    artists.set(t.artist, (artists.get(t.artist) || 0) + n);
    albums.set(t.album, (albums.get(t.album) || 0) + n);
  }
  const top = (m) => [...m].sort((a, b) => b[1] - a[1])[0]?.[0];
  return (
    <>
      <h2>{year} recap</h2>
      <div class="actions">
        <button type="button" onClick={() => setYear(year - 1)}>
          Previous year
        </button>
        <button
          type="button"
          disabled={year >= new Date().getFullYear()}
          onClick={() => setYear(year + 1)}
        >
          Next year
        </button>
      </div>
      {stats.seconds ? (
        <>
          <p>
            {Math.round(stats.seconds)} seconds · {stats.plays} plays over 30
            seconds
          </p>
          <p>
            Most time with {top(artists)} · {top(albums)} ·{" "}
            {find(stats.top[0][0]).title}
          </p>
          {stats.months.map(([m, n]) => (
            <p>
              {m} · {Math.round(n)} s
            </p>
          ))}
        </>
      ) : (
        <p>No listening recorded for this year.</p>
      )}
    </>
  );
}
export function Preferences() {
  return (
    <>
      <button
        type="button"
        onClick={() => {
          s.optOut = !s.optOut;
          save();
        }}
      >
        Recommendations · {s.optOut ? "Off" : "On"}
      </button>
      <button
        type="button"
        onClick={() => {
          s.less = [];
          s.dismissed = [];
          save();
        }}
      >
        Reset recommendation feedback
      </button>
      <button
        type="button"
        onClick={() => {
          const a = document.createElement("a");
          a.download = "timbra.json";
          a.href = URL.createObjectURL(
            new Blob(
              [
                JSON.stringify({
                  version: 1,
                  likes: s.likes,
                  lists: s.lists,
                  follows: s.follows,
                  events: s.events,
                  tracks: p.tracks.map(
                    ({ id, title, artist, album, rights }) => ({
                      id,
                      title,
                      artist,
                      album,
                      ...(rights && {
                        licence: rights.licence,
                        licenceUrl: rights.licenceUrl,
                        source: rights.source,
                        attribution: rights.attribution,
                      }),
                    }),
                  ),
                }),
              ],
              { type: "application/json" },
            ),
          );
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        }}
      >
        Export library and history
      </button>
      <label>
        Import playlist references{" "}
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            try {
              const f = e.target.files[0];
              if (!f || f.size > 1000000) throw Error();
              const data = JSON.parse(await f.text());
              if (data.version !== 1 || !Array.isArray(data.lists))
                throw Error();
              let missing = 0;
              const lists = data.lists.map((l) => {
                if (typeof l.name !== "string" || l.name.length > 100)
                  throw Error();
                return {
                  name: l.name,
                  id: crypto.randomUUID(),
                  entries: l.entries.map(({ id }) => {
                    if (typeof id !== "string" || id.length > 160)
                      throw Error();
                    if (!p.tracks.some((t) => t.id === id)) missing++;
                    return { id, uid: crypto.randomUUID() };
                  }),
                };
              });
              s.lists.push(...lists);
              save();
              notice(
                lists.length +
                  " playlists · " +
                  missing +
                  " unresolved entries",
              );
            } catch {
              notice("Invalid Timbra export or file over 1 MB");
            }
          }}
        />
      </label>
    </>
  );
}
