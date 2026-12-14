import test from "node:test";
import assert from "node:assert/strict";
import { readExport, match } from "../shared/imports.js";

// Authored fixture in the shape of a Spotify account data export.
const playlist = {
  name: "Playlist1.json",
  data: {
    playlists: [
      {
        name: "Road trip",
        items: [
          {
            track: {
              trackName: "Dilli Mein Ude Re",
              artistName: "Ekta Kala Manch",
              albumName: "x",
            },
          },
          {
            track: {
              trackName: "Bharud a marathi lokgeet",
              artistName: "Someone Else",
              albumName: "x",
            },
          },
          {
            track: {
              trackName: "Chart Hit",
              artistName: "Famous Singer",
              albumName: "x",
            },
          },
        ],
      },
    ],
  },
};
const history = {
  name: "StreamingHistory_music_0.json",
  data: [
    {
      endTime: "2026-01-01 10:00",
      artistName: "Ekta Kala Manch",
      trackName: "Dilli Mein Ude Re",
      msPlayed: 200000,
    },
    {
      endTime: "2026-01-02 10:00",
      artistName: "Ekta Kala Manch",
      trackName: "Dilli Mein Ude Re",
      msPlayed: 1000,
    },
    {
      ts: "2026-01-03T10:00:00Z",
      master_metadata_track_name: "Unknown Song",
      master_metadata_album_artist_name: "Nobody",
      ms_played: 5000,
    },
  ],
};
const tracks = [
  { id: "st01", title: "Dilli Mein Ude Re", artist: "Ekta Kala Manch" },
  { id: "st07", title: "Bharud a marathi lokgeet", artist: "The open draft" },
];

test("B14 export import reports matched, ambiguous and unmatched", () => {
  const lists = readExport([playlist, history]);
  assert.deepEqual(
    lists.map((l) => l.name),
    ["Road trip", "Listening history"],
  );
  const road = match(lists[0].items, tracks);
  assert.deepEqual(
    road.matched.map((m) => m.track.id),
    ["st01"],
  );
  assert.equal(
    road.ambiguous.length,
    1,
    "same title, different artist is not merged",
  );
  assert.equal(road.unmatched[0].item.title, "Chart Hit");
  const played = match(lists[1].items, tracks);
  assert.equal(lists[1].items.length, 2, "history is deduplicated");
  assert.equal(played.matched.length, 1);
  assert.equal(played.unmatched.length, 1);
  assert.throws(
    () => readExport([{ name: "x.json", data: { hello: 1 } }]),
    /not a recognised/,
  );
});
