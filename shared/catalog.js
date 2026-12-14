import { repairText, splitArtists } from "./names.js";
// Real starter recordings verified at build time (scripts/starter.js).
export const starter = typeof STARTER === "undefined" ? [] : STARTER;
// Synthesised developer samples. Hidden unless Developer samples is on.
export const demos = [
  ["Amber Drift", "Mira Vale", "Afterglow", 86, 50, "Downtempo"],
  ["Tidal Bloom", "North Pier", "Blue Hour", 108, 53, "Electronic"],
  ["Violet Signal", "Echo Field", "In Orbit", 122, 57, "Synth"],
  ["Fern & Fog", "June Lake", "Canopy", 76, 48, "Ambient"],
  ["Soft Geometry", "Forma", "Tangents", 115, 55, "Electronic"],
].map(([title, artist, album, bpm, key, genre], i) => ({
  id: "demo" + i,
  title,
  artist,
  album,
  bpm,
  key,
  genre,
  duration: (64 * 60) / Number(bpm),
  sha: typeof DEMO_HASHES === "undefined" ? null : DEMO_HASHES[i],
  kind: "demo",
  cover: "/art" + i + ".svg",
  url: "/demo" + i + ".wav",
  format: "WAV · 32 kHz",
  offline: true,
}));
export function tags(id, { common: c, format: f }, name) {
  if (!f.duration || !Number.isFinite(f.duration) || !f.codec)
    throw Error("Missing duration or codec");
  // Repair mis-decoded text; keep a flag when it cannot be repaired.
  const flags = [];
  const clean = (s, fallback, field) => {
    const r = repairText(String(s || fallback).slice(0, 300));
    if (r.status !== "ok") flags.push(field + ":" + r.status);
    return r.text;
  };
  const artist = clean(c.artist, "Unknown artist", "artist");
  return {
    id,
    title: clean(c.title, name.replace(/\.[^.]+$/, ""), "title"),
    artist,
    artists:
      c.artists?.length > 1
        ? c.artists.map((a) => repairText(a).text)
        : splitArtists(artist),
    album: clean(c.album, "Loose tracks", "album"),
    // Credits with roles, so a composer search finds songs whose artist tag
    // lists only the singers.
    composer: c.composer?.length
      ? c.composer.map((x) => repairText(x).text).join("; ")
      : undefined,
    lyricist: c.lyricist?.length
      ? c.lyricist.map((x) => repairText(x).text).join("; ")
      : undefined,
    albumArtist: clean(c.albumartist, artist, "albumArtist"),
    ...(flags.length && { flags }),
    // ReplayGain, when the file carries it.
    trackGain: c.replayGainTrackGain?.dB,
    trackPeak: c.replayGainTrackPeak?.ratio,
    albumGain: c.replayGainAlbumGain?.dB,
    albumPeak: c.replayGainAlbumPeak?.ratio,
    disc: c.disk?.no || 1,
    no: c.track?.no || 1,
    genre: c.genre?.[0],
    credits: c.artists,
    duration: f.duration,
    format: [
      f.codec,
      f.sampleRate && f.sampleRate / 1000 + " kHz",
      f.bitsPerSample && f.bitsPerSample + " bit",
      f.bitrate && Math.round(f.bitrate / 1000) + " kbps",
    ]
      .filter(Boolean)
      .join(" · "),
  };
}
export const release = (t) =>
  JSON.stringify([t.kind, t.albumArtist || t.artist, t.album, t.releaseId]);
