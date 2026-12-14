export const commons = {
  id: "commons-leechfoot-1",
  version: 1,
  kind: "commons",
  title: "Wikipedia guitar solo",
  artist: "Leechfoot",
  album: "Guitar solo in F♯ minor",
  terms: "CC0 1.0 · Leechfoot",
  source: "https://commons.wikimedia.org/wiki/File:Wikipedia_guitar_solo.ogg",
  url: "https://upload.wikimedia.org/wikipedia/commons/b/b6/Wikipedia_guitar_solo.ogg",
  duration: 42.004897959,
  format: "Ogg Vorbis",
  offline: true,
  sha: "d6ff6cafd3025db2e2215b32e3e7e6411fa08a8d2e0fca7c3353b5a4a82523a5",
};
export async function fetchTrack(t, signal) {
  if (!t.offline || !t.sha) throw Error("Offline permission missing");
  const r = await fetch(t.url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
    redirect: "error",
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (r.status === 429) throw Error("Source rate limited. Try later.");
  if (!r.ok || Number(r.headers.get("content-length")) > 8000000)
    throw Error("Source unavailable");
  const parts = [];
  let size = 0;
  const reader = r.body.getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 8000000) {
      await reader.cancel();
      throw Error("Recording too large");
    }
    parts.push(value);
  }
  const blob = new Blob(parts, {
    type: t.kind === "demo" ? "audio/wav" : "audio/ogg",
  });
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await blob.arrayBuffer(),
  );
  if (
    [...new Uint8Array(digest)]
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("") !== t.sha
  )
    throw Error("Recording changed. Refresh the catalogue.");
  return blob;
}
