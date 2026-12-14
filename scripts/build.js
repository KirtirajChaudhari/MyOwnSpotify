import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { demos } from "../shared/catalog.js";
import { build } from "esbuild";
import { cpSync, mkdirSync } from "node:fs";
import { art } from "./art.js";
import { synth } from "./music.js";
import { fetchStarter } from "./starter.js";
mkdirSync("dist", { recursive: true });
cpSync("public", "dist", { recursive: true });
art();
synth();
// Offline builds keep whatever starter files are already verified in dist/.
const starter = await fetchStarter();
console.log(starter.length + " starter recordings ready");
const hash = (file) =>
  createHash("sha256")
    .update(readFileSync("dist/" + file))
    .digest("hex");
await build({
  define: {
    DEMO_HASHES: JSON.stringify(demos.map((t) => hash(t.url.slice(1)))),
    STARTER: JSON.stringify(starter),
  },
  entryPoints: ["web/main.jsx"],
  jsx: "automatic",
  jsxImportSource: "preact",
  external: ["/hero.svg"],
  format: "esm",
  bundle: true,
  minify: true,
  outfile: "dist/app.js",
  target: "es2022",
});

writeFileSync(
  "dist/sw.js",
  readFileSync("public/sw.js", "utf8").replace(
    "BUILD_HASH",
    [
      "app.js",
      "app.css",
      "index.html",
      "hero.svg",
      "art0.svg",
      "art1.svg",
      "art2.svg",
      "art3.svg",
      "art4.svg",
      "sw.js",
    ]
      .map(hash)
      .join("")
      .replace(/(.{10}).{54}/g, "$1"),
  ),
);
