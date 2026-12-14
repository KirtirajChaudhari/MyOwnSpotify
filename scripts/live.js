import { commons, fetchTrack } from "../shared/commons.js";
import { parseBlob } from "music-metadata";
import { writeFile, mkdir } from "node:fs/promises";
await mkdir("artifacts", { recursive: true });
const blob = await fetchTrack(commons, new AbortController().signal);
console.log("SHA-256 verified", blob.size, (await parseBlob(blob)).format);
await writeFile("artifacts/live.ogg", new Uint8Array(await blob.arrayBuffer()));
