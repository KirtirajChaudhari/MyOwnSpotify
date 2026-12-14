import { mkdirSync, writeFileSync } from "node:fs";
import { fit, recommend } from "../shared/discovery.js";
mkdirSync("artifacts", { recursive: true });
const tracks = Array.from({ length: 120 }, (_, i) => ({
  id: "t" + i,
  artist: "a" + (i % 40),
  album: "r" + Math.floor(i / 3),
  genre: "g" + (i % 8),
  bpm: 80 + (i % 6) * 10,
}));
const model = fit(tracks);
writeFileSync("artifacts/synthetic-v1.json", JSON.stringify(model));
const trials = 48,
  k = 5;
for (const m of [null, model]) {
  const exposed = new Set();
  let hits = 0,
    ndcg = 0,
    diversity = 0;
  for (let i = 0; i < trials; i++) {
    const events = Array.from({ length: 6 }, (_, step) => ({
      at: step,
      id: "t" + ((i + step * 8) % 120),
      seconds: 35,
    }));
    const target = events.pop().id;
    const result = recommend(tracks, { events, likes: [] }, m, k).map(
      (x) => x.t,
    );
    result.forEach((t) => {
      exposed.add(t.id);
    });
    diversity += new Set(result.map((t) => t.artist)).size;
    const rank = result.findIndex((t) => t.id === target);
    if (rank >= 0) {
      hits++;
      ndcg += 1 / Math.log2(2 + rank);
    }
  }
  console.log({
    algorithm: m ? "tfidf-v1" : "baseline",
    trials,
    k,
    recall: hits / trials,
    ndcg: ndcg / trials,
    coverage: exposed.size / tracks.length,
    artists: diversity / trials,
  });
}
