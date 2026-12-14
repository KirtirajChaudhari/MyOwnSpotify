import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { demos } from "../shared/catalog.js";
export function synth() {
  for (const [j, t] of demos.entries()) {
    const path = "dist" + t.url;
    if (existsSync(path)) {
      compact(path, readFileSync(path));
      continue;
    }
    const rate = 32000,
      n = Math.round(rate * t.duration),
      buf = Buffer.alloc(44 + n * 2);
    buf.write("RIFF");
    buf.writeUInt32LE(buf.length - 8, 4);
    buf.write("WAVEfmt ", 8);
    buf.writeUInt32LE(16, 16);
    buf.writeUInt16LE(1, 20);
    buf.writeUInt16LE(1, 22);
    buf.writeUInt32LE(rate, 24);
    buf.writeUInt32LE(rate * 2, 28);
    buf.writeUInt16LE(2, 32);
    buf.writeUInt16LE(16, 34);
    buf.write("data", 36);
    buf.writeUInt32LE(2 * n, 40);
    const tau = 2 * Math.PI,
      s = Math.sin,
      beat = 60 / t.bpm;
    let seed = 42;
    for (let i = 0; i < n; i++) {
      const time = i / rate,
        b = time / beat,
        k = Math.floor(b),
        bar = Math.floor(k / 4),
        u = b - k,
        p = b % 4;
      const degree = (bar + j) % 4,
        root = [0, -5, 3, -2][degree],
        notes = [0, degree === 0 ? 3 : 4, 7, 14, 15, 19];
      const wave = (m, x) =>
        tau * 440 * 2 ** ((t.key + root + m - 69) / 12) * x;
      const pad =
        notes
          .slice(0, 4)
          .reduce(
            (v, m) =>
              v +
              s(wave(m, p * beat) + 0.18 * s(4 * time)) +
              0.48 * s(wave(m, p * beat) * 1.003),
            0,
          ) *
        0.033 *
        Math.min(1, p * 6, (4 - p) * 5);
      const bass =
        0.17 *
        s(wave(-12, beat * u)) *
        Math.min(1, u * 60) *
        Math.exp(-2.3 * u);
      const kick =
        j === 3
          ? 0
          : 0.23 *
            s(200 * u + 22 * (1 - Math.exp(-32 * u))) *
            Math.exp(-10 * u);
      seed = (seed * 16807) % 2147483647;
      const hat =
        (seed / 2147483647 - 0.5) *
        (0.065 * Math.exp(-42 * ((u + 0.5) % 1)) +
          (k % 4 === 2 ? 0.14 : 0) * Math.exp(-16 * u));
      let lead = 0;
      for (let a = 0; a < 3; a++) {
        const h = ((((b * 2) % 1) + a) * beat) / 2,
          step = Math.floor(b * 2) - a;
        const m =
          notes[
            ([0, 2, 1, 4, 2, 3, 1, 5, 2, 0, 3, 2, 4, 1, 5, 3][
              (step + 16 + j * 3 + (bar % 3)) % 16
            ] +
              j) %
              6
          ] + 12;
        const ph = wave(m, h);
        lead +=
          0.119 *
          (s(ph + 0.35 * j * s(2 * ph) * Math.exp(-10 * h)) +
            0.22 * s(ph * 2)) *
          Math.min(1, h * 160) *
          Math.exp(-7 * h);
      }
      const v =
        (lead + pad + bass + kick + hat) *
        Math.min(1, time * 12, (t.duration - time) * 0.85);
      buf.writeInt16LE(Math.round(32000 * Math.tanh(v)), 44 + i * 2);
    }
    writeFileSync(path, buf);
    compact(path, buf);
  }
}

// Decimate the demo PCM by two with a symmetric binomial low-pass filter.
function compact(path, buf) {
  const name = path.replace(".wav", "-compact.wav");
  const count = Math.floor((buf.length - 44) / 4);
  const pcm = Buffer.alloc(44 + count * 2);
  buf.copy(pcm, 0, 0, 44);
  pcm.writeUInt32LE(pcm.length - 8, 4);
  pcm.writeUInt32LE(16000, 24);
  pcm.writeUInt32LE(32000, 28);
  pcm.writeUInt32LE(count * 2, 40);
  for (let i = 0; i < count; i++) {
    const j = 44 + i * 4;
    const l = buf.readInt16LE(j),
      r = buf.readInt16LE(j + 2),
      previous = i ? buf.readInt16LE(j - 2) : 0;
    pcm.writeInt16LE(Math.round((previous + 2 * l + r) / 4), 44 + i * 2);
  }
  writeFileSync(name, pcm);
}
