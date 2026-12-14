// Open catalogue in the client: online search, source switches, attribution
// and the plain-language explanation of where the music comes from.
import { useEffect, useState } from "preact/hooks";
import { state as s, p, request, save } from "./player.js";

// Unconfigured sources are ignored by the server, so all can default on.
export const defaultSources = ["commons", "archive", "jamendo", "subsonic"];
const names = {
  subsonic: "Your server",
  commons: "Wikimedia Commons",
  archive: "Internet Archive",
  jamendo: "Jamendo",
};
export const sourceName = (id) => names[id] || id;
export const sourcesOn = () => s.sources ?? defaultSources;

export function remember(tracks) {
  p.online ??= new Map();
  for (const t of tracks) p.online.set(t.id, t);
}

// One line of attribution, for example "CC BY 4.0 · Artist · via Source".
export function Credit({ t }) {
  if (!t.rights) return null;
  return (
    <p class="credit">
      {t.rights.licenceUrl ? (
        <a href={t.rights.licenceUrl} target="_blank" rel="noreferrer">
          {t.rights.licence}
        </a>
      ) : (
        t.rights.licence
      )}{" "}
      · {t.artist} · via{" "}
      <a href={t.rights.source} target="_blank" rel="noreferrer">
        {sourceName(t.provider)}
      </a>
    </p>
  );
}

let pending;
export function useOnline(query) {
  const [result, setResult] = useState({ tracks: [], sources: [] });
  useEffect(() => {
    const ids = sourcesOn();
    if (query.trim().length < 2 || !ids.length)
      return setResult({ tracks: [], sources: [] });
    if (!navigator.onLine)
      return setResult({ tracks: [], sources: [], offline: true });
    pending?.abort();
    const controller = new AbortController();
    pending = controller;
    setResult((r) => ({ ...r, loading: true }));
    fetch(
      "/api/catalog/search?" +
        new URLSearchParams({ q: query, sources: ids.join(",") }),
      {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(9000)]),
      },
    )
      .then((r) => r.json())
      .then((data) => {
        remember(data.tracks || []);
        setResult({ tracks: data.tracks || [], sources: data.sources || [] });
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setResult({
            tracks: [],
            sources: ids.map((id) => ({ id, state: "degraded" })),
          });
      });
    return () => controller.abort();
  }, [query, sourcesOn().join()]);
  return result;
}

export function SourceStates({ result }) {
  if (result.offline)
    return (
      <p class="calm">
        You are offline. Online sources will search again when you reconnect.
      </p>
    );
  if (result.loading) return <p class="calm">Searching open catalogues…</p>;
  return (
    <p class="calm">
      {result.sources.map((x) => (
        <span class={"source " + x.state}>
          {sourceName(x.id)} ·{" "}
          {x.state === "ok"
            ? `${x.count} found`
            : "not responding, showing other results"}
        </span>
      ))}
    </p>
  );
}

export function SourceSettings() {
  const [list, setList] = useState([]);
  useEffect(() => {
    request("catalog/sources").then(setList, () => setList([]));
  }, []);
  return (
    <>
      <h2>Online sources</h2>
      <p>
        Each switch below is one service Timbra contacts. Turning one off stops
        every request to it from this device.
      </p>
      {list.map((x) => (
        <label class="fader">
          <input
            type="checkbox"
            disabled={!x.available}
            checked={x.available && sourcesOn().includes(x.id)}
            onChange={(e) => {
              s.sources = e.target.checked
                ? [...sourcesOn(), x.id]
                : sourcesOn().filter((id) => id !== x.id);
              save();
            }}
          />
          <span>
            <b>{x.name}</b>
            <small>
              {x.available
                ? x.receives
                : "Needs the operator's own API key. Off."}
            </small>
          </span>
        </label>
      ))}
    </>
  );
}

export function WhereFrom() {
  return (
    <>
      <h1>Where does the music come from?</h1>
      <p>
        Timbra plays only music it is allowed to play. There are four places it
        comes from.
      </p>
      <h2>The starter collection</h2>
      <p>
        Real recordings by real artists, released under Creative Commons
        licences that allow sharing. They come with Timbra and play without an
        internet connection. Each one shows its licence and a link to its
        source. Curated by Timbra contributors; this is not a chart.
      </p>
      <h2>Open catalogues</h2>
      <p>
        When you are online, Timbra searches Wikimedia Commons and the Internet
        Archive for openly licensed music. Those services see what you search
        for and what you play. You can switch each one off in Settings.
      </p>
      <h2>Your own music</h2>
      <p>
        Mainstream songs, including Bollywood, Marathi and international chart
        music, cannot be streamed for free by an open-source app without a
        licence. If you own them as files, add them with Add my music and Timbra
        plays them in full. Files stay on your device.
      </p>
      <h2>Your own server</h2>
      <p>
        If you run Timbra at home, it can index a music folder and share it with
        people you invite.
      </p>
      <p>
        Timbra never copies music from YouTube, Spotify, JioSaavn or similar
        services.
      </p>
    </>
  );
}

// Import playlists and history from another service's data export. Files are
// read in this browser and matched against what is playable here.
export function BringHistory() {
  const [report, setReport] = useState(null);
  return (
    <>
      <h2>Bring your music history</h2>
      <p>
        Choose the JSON files from your own data export of another service, for
        example Playlist1.json or StreamingHistory_music_0.json from a Spotify
        account data download. They are read on this device and never uploaded.
      </p>
      <label class="fader">
        Data export files
        <input
          type="file"
          multiple
          accept=".json,application/json"
          onChange={async (e) => {
            const { readExport, match } = await import("../shared/imports.js");
            try {
              const files = [];
              for (const f of e.target.files) {
                if (f.size > 50000000) throw Error(`${f.name} is over 50 MB`);
                files.push({ name: f.name, data: JSON.parse(await f.text()) });
              }
              const rows = readExport(files).map((list) => ({
                list,
                result: match(list.items, p.tracks),
              }));
              for (const { list, result } of rows)
                if (!list.history && result.matched.length)
                  s.lists.push({
                    id: crypto.randomUUID(),
                    name: list.name,
                    entries: result.matched.map((m) => ({
                      id: m.track.id,
                      uid: crypto.randomUUID(),
                    })),
                  });
              save();
              setReport(rows);
            } catch (err) {
              setReport({ error: err.message });
            }
            e.target.value = "";
          }}
        />
      </label>
      {report?.error && <p role="alert">{report.error}</p>}
      {Array.isArray(report) && (
        <div role="status">
          {report.map(({ list, result }) => (
            <p>
              <b>{list.name}</b> · {result.matched.length} playable here ·{" "}
              {result.ambiguous.length} need your choice ·{" "}
              {result.unmatched.length} not available here
              {!list.history &&
                result.matched.length > 0 &&
                " · saved as a playlist"}
            </p>
          ))}
        </div>
      )}
    </>
  );
}

// Open metadata for an artist page: a sourced bio and the discography, each
// release marked with whether and how it can be played here.
export function ArtistInfo({ name, tracks }) {
  const [info, setInfo] = useState(null);
  useEffect(() => {
    if (!navigator.onLine || !sourcesOn().length)
      return setInfo({ offline: true });
    setInfo(null);
    request("catalog/artist?" + new URLSearchParams({ name })).then(
      setInfo,
      () => setInfo({ failed: true }),
    );
  }, [name]);
  if (!info)
    return <p class="calm">Looking up {name} in open music databases…</p>;
  if (info.offline)
    return <p class="calm">Artist details need an internet connection.</p>;
  if (info.failed)
    return (
      <p class="calm">
        Open music databases are not responding. Try again later.
      </p>
    );
  if (!info.found)
    return (
      <p class="calm">
        No confident match for {name} in MusicBrainz, so no details are shown.
      </p>
    );
  const albums = new Map(tracks.map((t) => [t.album.toLowerCase(), t]));
  const groups = Object.groupBy(info.releaseGroups, (g) => g.type);
  return (
    <>
      {info.bio && (
        <section>
          <h2>About</h2>
          <p dir="auto">{info.bio.text}</p>
          <p class="credit">
            From{" "}
            <a href={info.bio.source} target="_blank" rel="noreferrer">
              {info.bio.via}
            </a>{" "}
            ·{" "}
            <a href={info.bio.licenceUrl} target="_blank" rel="noreferrer">
              {info.bio.licence}
            </a>{" "}
            · retrieved {info.bio.retrieved}
          </p>
        </section>
      )}
      <h2>Discography</h2>
      <p class="credit">
        {info.releaseGroupCount} releases listed by{" "}
        <a href={info.source} target="_blank" rel="noreferrer">
          MusicBrainz
        </a>{" "}
        · retrieved {info.retrieved}
        {info.releaseGroups.length < info.releaseGroupCount &&
          ` · showing the first ${info.releaseGroups.length}`}
      </p>
      <p class="calm">
        Releases marked "Not available here" have no licensed recording in
        Timbra's sources. If you own them, add your copy with Add my music.
      </p>
      {Object.entries(groups).map(([type, list]) => (
        <>
          <h3>{type}</h3>
          <ul class="discography">
            {list.map((g) => {
              const here = albums.get(g.title.toLowerCase());
              return (
                <li>
                  <span dir="auto">{g.title}</span>{" "}
                  <small>{g.date.slice(0, 4)}</small>{" "}
                  <span class={"avail " + (here ? "ok" : "no")}>
                    {here
                      ? here.kind === "file" || here.kind === "server"
                        ? "In your library"
                        : "Playable · " +
                          (here.kind === "starter"
                            ? "Starter collection"
                            : sourceName(here.provider))
                      : "Not available here"}
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      ))}
    </>
  );
}
