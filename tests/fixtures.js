// Generated audio fixtures with hand-built ID3v2.3 tags. ID3v2.3 text frames
// with encoding byte 0 are Latin-1, which is how old taggers stored UTF-8
// Devanagari and produced mojibake.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

// A short untagged MP3 made from a generated tone.
export function bareMp3(path, seconds = 1, hz = 440) {
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-f",
    "lavfi",
    "-i",
    `sine=frequency=${hz}:duration=${seconds}`,
    "-map_metadata",
    "-1",
    "-id3v2_version",
    "0",
    "-write_id3v1",
    "0",
    "-b:a",
    "32k",
    path,
  ]);
  return readFileSync(path);
}

function frame(id, bytes) {
  const head = Buffer.alloc(10);
  head.write(id, 0, "latin1");
  head.writeUInt32BE(bytes.length, 4);
  return Buffer.concat([head, bytes]);
}

// Text frames: { TIT2: Buffer | string, ... }. A Buffer is written raw after
// encoding byte 0 (Latin-1); a string is written as UTF-16 with BOM.
export function id3v23(frames) {
  const body = Buffer.concat(
    Object.entries(frames).map(([id, value]) =>
      frame(
        id,
        Buffer.isBuffer(value)
          ? Buffer.concat([Buffer.from([0]), value])
          : Buffer.concat([
              Buffer.from([1, 0xff, 0xfe]),
              Buffer.from(value, "utf16le"),
            ]),
      ),
    ),
  );
  const head = Buffer.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 0]);
  let size = body.length;
  for (let i = 9; i >= 6; i--) {
    head[i] = size & 0x7f;
    size >>= 7;
  }
  return Buffer.concat([head, body]);
}
