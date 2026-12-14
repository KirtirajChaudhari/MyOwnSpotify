const fs = require("node:fs");
fs.mkdirSync("samples", { recursive: true });
for (let i = 0; i < 5; i++)
  fs.copyFileSync("../dist/demo" + i + ".wav", "samples/demo" + i + ".wav");
fs.copyFileSync("../shared/catalog.js", "samples/catalog.js");
fs.copyFileSync("../shared/commons.js", "samples/commons.js");
