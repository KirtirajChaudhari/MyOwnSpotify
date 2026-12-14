// Read a listener's own data export from another service and match it
// against what is playable here. Runs locally; nothing is uploaded.
// Field names follow the Spotify account data export (Playlist*.json,
// StreamingHistory*.json and the extended history). Verify against a real
// export before relying on them.
import { fold } from "./find.js";

const key = (title, artist) => fold(title) + "\u0001" + fold(artist);

// Returns [{name, items: [{title, artist, album}]}] for playlists, plus one
// pseudo-list named "Listening history" of distinct played tracks.
export function readExport(files) {
  const lists = [];
  const history = new Map();
  for (const { name, data } of files) {
    if (Array.isArray(data?.playlists))
      for (const pl of data.playlists)
        lists.push({
          name: String(pl.name || "Imported playlist").slice(0, 100),
          items: (pl.items || [])
            .map((i) => i.track)
            .filter(Boolean)
            .map((t) => ({
              title: t.trackName,
              artist: t.artistName,
              album: t.albumName,
            })),
        });
    else if (Array.isArray(data))
      for (const row of data) {
        const title = row.trackName ?? row.master_metadata_track_name;
        const artist = row.artistName ?? row.master_metadata_album_artist_name;
        if (title && artist)
          history.set(key(title, artist), {
            title,
            artist,
            album: row.master_metadata_album_album_name,
          });
      }
    else throw Error(`${name} is not a recognised export file`);
  }
  if (history.size)
    lists.push({
      name: "Listening history",
      history: true,
      items: [...history.values()],
    });
  return lists;
}

// Exact title and artist match → matched. Same title with another or several
// candidates → ambiguous. Otherwise unmatched. Never merges on title alone.
export function match(items, tracks) {
  const byKey = new Map(),
    byTitle = new Map();
  for (const t of tracks) {
    const k = key(t.title, t.artist);
    byKey.set(k, [...(byKey.get(k) || []), t]);
    byTitle.set(fold(t.title), [...(byTitle.get(fold(t.title)) || []), t]);
  }
  const report = { matched: [], ambiguous: [], unmatched: [] };
  for (const item of items) {
    const exact = byKey.get(key(item.title, item.artist)) || [];
    if (exact.length === 1) report.matched.push({ item, track: exact[0] });
    else if (exact.length > 1 || byTitle.has(fold(item.title)))
      report.ambiguous.push({
        item,
        candidates: exact.length ? exact : byTitle.get(fold(item.title)),
      });
    else report.unmatched.push({ item });
  }
  return report;
}
