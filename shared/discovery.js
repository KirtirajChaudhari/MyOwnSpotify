// v1. Binary term frequencies with smoothed inverse document frequency.
function terms(t) {
  return [
    "artist=" + t.artist,
    "album=" + t.album,
    ...(t.genre ? ["genre=" + t.genre] : []),
    ...(t.bpm ? ["tempo=" + Math.round(t.bpm / 20)] : []),
  ];
}
export function fit(tracks) {
  const counts = new Map();
  for (const t of tracks)
    for (const f of terms(t)) counts.set(f, (counts.get(f) || 0) + 1);
  return {
    version: 1,
    size: tracks.length,
    weights: Object.fromEntries(
      [...counts].map(([f, n]) => [
        f,
        1 + Math.log((1 + tracks.length) / (1 + n)),
      ]),
    ),
  };
}
function vector(t, model) {
  const keys = terms(t),
    norm = Math.hypot(...keys.map((f) => model.weights[f] || 1));
  return keys.map((f) => [f, (model.weights[f] || 1) / norm]);
}
export function recommend(tracks, s, model, k = 5) {
  const candidates = tracks.filter(
    (t) => !s.dismissed?.includes(t.id) && !s.blocked?.includes(t.artist),
  );
  const catalogue = new Map(candidates.map((t) => [t.id, t]));
  const profile = new Map(),
    familiar = new Set(s.follows || []);
  const recent =
    s.private || s.optOut
      ? []
      : s.events.filter((e) => e.seconds >= 5).slice(-80);
  const seen = new Set(recent.slice(-2).map((e) => e.id));
  const learn =
    model?.version === 1 &&
    model.size === tracks.length &&
    !s.optOut &&
    !s.private;
  if (!s.optOut && !s.private)
    for (const id of [...recent.map((e) => e.id), ...s.likes]) {
      const t = catalogue.get(id);
      if (!t) continue;
      familiar.add(t.artist);
      if (learn)
        for (const [f, w] of vector(t, model))
          profile.set(f, (profile.get(f) || 0) + w);
    }
  const norm = Math.hypot(...profile.values()) || 1;
  const ordered = candidates
    .map((t) => {
      const similarity = learn
        ? vector(t, model).reduce(
            (v, [f, w]) => v + (Number(w) * (profile.get(f) || 0)) / norm,
            0,
          )
        : 0;
      const known = !s.optOut && familiar.has(t.artist);
      const score =
        similarity +
        (known ? 0.25 : 0) -
        (seen.has(t.id) ? 2 : 0) -
        (s.less?.includes(t.artist) ? 1 : 0);
      return {
        t,
        score,
        reason:
          similarity > 0.001
            ? "Similar credits, genre or tempo"
            : known
              ? "Artist in your library"
              : "Explore the collection",
      };
    })
    .sort((a, b) => b.score - a.score || a.t.id.localeCompare(b.t.id));
  const artists = new Set(),
    picks = [],
    rest = [];
  for (const item of ordered) {
    if (artists.has(item.t.artist)) rest.push(item);
    else picks.push(item);
    artists.add(item.t.artist);
  }
  return [...picks, ...rest].slice(0, k);
}
export function aggregate(
  events,
  year,
  zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
) {
  const calendar = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
  });
  const unique = new Map();
  for (const e of events)
    if (e.seconds > 0 && e.seconds > (unique.get(e.key)?.seconds || 0))
      unique.set(e.key, e);
  const byTrack = new Map(),
    months = new Map();
  let seconds = 0,
    plays = 0;
  for (const e of unique.values()) {
    const [month, y] = calendar.format(e.at).split("/");
    if (year && Number(y) !== year) continue;
    seconds += e.seconds;
    plays += Number(e.seconds >= 30);
    byTrack.set(e.id, (byTrack.get(e.id) || 0) + e.seconds);
    months.set(y + "-" + month, (months.get(y + "-" + month) || 0) + e.seconds);
  }
  return {
    seconds,
    plays,
    months: [...months].sort(),
    top: [...byTrack].sort((a, b) => b[1] - a[1]),
  };
}
