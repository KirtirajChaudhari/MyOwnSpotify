import { build } from "esbuild";
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const version = require("../package.json").version;
const root =
  "artifacts/Timbra-" + version + "-" + process.platform + "-" + process.arch;
const path =
  process.platform === "darwin"
    ? "Electron.app/Contents/Resources"
    : "resources";
const app = join(root, path, "app");
cpSync("node_modules/electron/dist", root, { recursive: true });
mkdirSync(app, { recursive: true });
cpSync("dist", join(app, "dist"), { recursive: true });
for (const file of ["LICENSE", "THIRD_PARTY_NOTICES.md"])
  cpSync(file, join(app, file));
cpSync("docs/dependency-licenses.txt", join(app, "dependency-licenses.txt"));
writeFileSync(
  join(app, "package.json"),
  JSON.stringify({
    name: "timbra",
    productName: "Timbra",
    type: "module",
    version,
    main: "main.mjs",
  }),
);
await build({
  entryPoints: ["desktop/main.mjs", "server/scan.js"],
  outdir: app,
  entryNames: "[name]",
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  format: "esm",
  external: ["electron"],
  banner: {
    js: "import {createRequire as getRequire} from 'node:module';const require=getRequire(import.meta.url);",
  },
});
cpSync(join(app, "scan.mjs"), join(app, "scan.js"));
console.log(root);
