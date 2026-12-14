import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
const read = (file) => readFileSync(file, "utf8");
mkdirSync("artifacts", { recursive: true });
const deps = [];
let text = `# Timbra third-party notices

The proposed MIT licence applies to this project's code. Browser fonts are system fonts. Original demo recordings, compositions and artwork are generated locally from scripts/music.js and scripts/art.js. The intended separate grant is CC0 1.0 where the owner can grant those rights, pending review before publication. Demo names are fictional. The optional Leechfoot CC0 recording remains on Wikimedia Commons and is excluded from the distribution. See docs/research.md. User imports, private artwork and lyrics remain subject to their own rights.

Runtime browser and server dependency texts follow. MIT, BSD and ISC require their notices. Apache 2.0 remains applicable to idb-keyval. Electron packages retain the upstream LICENSE and Chromium notices in the runtime folder. System FFmpeg is used only for testing. Codec and patent review, mobile native transitive notices and platform signing remain release gates.

`;
for (const root of ["", "mobile/"]) {
  const lock = JSON.parse(read(root + "package-lock.json"));
  for (const [path, p] of Object.entries(lock.packages)) {
    if (!path) continue;
    deps.push({
      path: root + path,
      version: p.version,
      license: p.license,
      integrity: p.integrity,
      dev: !!p.dev,
    });
    if (root || p.dev) continue;
    const files = readdirSync(path).filter((x) =>
      /^(licen[cs]e|notice)(\.|$)/i.test(x),
    );
    if (path === "node_modules/@tokenizer/token" && !files.length) {
      text +=
        "## @tokenizer/token 0.3.0\n\nMIT declaration-only package, no JavaScript bundled. See https://github.com/Borewit/tokenizer-token\n\n";
      continue;
    }
    if (!files.length) throw Error("Missing licence " + path);
    for (const file of files)
      text +=
        "## " +
        path.slice(13) +
        " " +
        p.version +
        "\n\n" +
        read(path + "/" + file).trim() +
        "\n\n";
  }
}
writeFileSync("docs/dependency-licenses.txt", text);
writeFileSync("artifacts/dependencies.json", JSON.stringify(deps, null, 2));
