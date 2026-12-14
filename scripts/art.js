import { writeFileSync } from "node:fs";
const colors = [
  ["#343368", "#fe8260", "#ffdc88", "#a53f55", "#652e50", "#292140", "#16182e"],
  ["#185788", "#7de5de", "#f7eac6", "#4495c0", "#226fa2", "#0f4773", "#0b254a"],
  ["#262041", "#ec85cc", "#ffc9db", "#b256b3", "#793d94", "#48246d", "#1c163e"],
  ["#184b4d", "#c4d697", "#fff2bc", "#78a77b", "#336f61", "#175352", "#092c37"],
  ["#fbaf69", "#f55739", "#ffedbe", "#c62834", "#912440", "#502137", "#2e192d"],
];
export function art() {
  for (let j = 0; j < 6; j++) {
    let seed = 61 + j * 381;
    const r = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    const hero = j === 5,
      w = hero ? 1780 : 600,
      c = hero
        ? [
            "#30305d",
            "#ff9469",
            "#ffe4a1",
            "#bd5960",
            "#713951",
            "#332645",
            "#171b39",
          ]
        : colors[j];
    const sun = hero ? 1270 : [240, 400, 298, 370, 224][j];
    let body =
      '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="' +
      c[0] +
      '"/><stop offset=".64" stop-color="' +
      c[1] +
      '"/></linearGradient><linearGradient id="shade"><stop stop-color="#151930"/><stop offset=".8" stop-color="#191932" stop-opacity="0"/></linearGradient><filter id="paper"><feTurbulence baseFrequency=".59" numOctaves="3" stitchTiles="stitch"/></filter></defs><rect width="100%" height="100%" fill="url(#sky)"/>';
    function path(d, fill) {
      body += '<path fill="' + fill + '" d="' + d + '"/>';
    }
    for (let i = 0; i < 110; i++)
      body +=
        '<circle cx="' +
        ~~(w * r()) +
        '" cy="' +
        ~~(r() * 268) +
        '" fill="#fff9db" r="' +
        (0.3 + r() * 1.6).toFixed(1) +
        '"/>';
    body +=
      '<circle cx="' +
      sun +
      '" cy="239" r="' +
      (hero ? 115 : 127) +
      '" fill="' +
      c[2] +
      '"/>';
    for (let i = 0; i < 32; i++) {
      let x = ~~(w * r()),
        y = ~~(145 + r() * 148);
      path("M" + x + " " + y + "l" + ~~(180 * r()) + " 4h-230z", "#ffdfb638");
    }
    if (j === 2 || j === 4)
      for (let i = 0; i < 11; i++)
        body +=
          '<ellipse transform="rotate(-32 300 250)" cx="300" cy="250" rx="' +
          (206 + 12 * i) +
          '" ry="' +
          (46 + 7 * i) +
          '" stroke="#fff8de" stroke-width="2" fill="none"/>';
    for (let l = 0; l < 4; l++) {
      let d = "M0 600",
        trees = "",
        noise = 0;
      for (let x = 0; x <= w; x += 2) {
        noise = noise * 0.91 + r() * 9 - 4.5;
        let y = ~~(
          292 +
          l * 65 +
          48 * Math.cos((x - sun) / 110 + l * 0.55) +
          31 * Math.sin(x / 58 + l * 4 + j) +
          (j === 1 || j === 4 ? 0 : noise) -
          Math.abs(x - sun) * 0.09
        );
        d += "L" + x + " " + y;
        if ((hero || [0, 3].includes(j)) && l > 1 && r() < 0.29) {
          let h = ~~((8 + r() ** 3 * 64) * (l - 1));
          trees +=
            "M" +
            x +
            " " +
            (y - h) +
            "l-" +
            ~~(h * 0.13) +
            " " +
            h +
            "h" +
            ~~(h * 0.26) +
            "z";
        }
      }
      path(d + "V600Z" + trees, c[l + 3]);
    }
    for (let i = 0; i < 6; i++) {
      let x = ~~(sun + 132 + 100 * r()),
        y = ~~(87 + 110 * r());
      path("M" + x + " " + y + "q10 -1 16 7q6 -9 19 -9q-13 3 -19 15z", c[6]);
    }
    if (j === 4) {
      body += '<rect width="600" height="600" fill="#ffc282"/>';
      for (let i = 0; i < 6; i++) {
        const x = (i % 3) * 200,
          y = i < 3 ? 0 : 300;
        const shade = [
          "#ed522e",
          "#45213d",
          "#ff7d3b",
          "#db3538",
          "#ffead2",
          "#ed522e",
        ][i];
        body +=
          '<path d="M' +
          x +
          " " +
          (y + 300) +
          'v-200a100 100 0 0 1 200 0v200Z" fill="' +
          shade +
          '"/>';
      }
      for (let i = 0; i < 17; i++)
        body +=
          '<path d="M-40 ' +
          (i * 11 + 70) +
          " Q 255 " +
          (i * 11 + 80) +
          " 270 " +
          (i * 11 + 240) +
          " T650 " +
          (i * 11 + 390) +
          '" stroke="#fff4cf" fill="none" stroke-width="4"/>';
      body +=
        '<circle cx="437" cy="184" r="110" fill="#532138"/><circle cx="437" cy="184" r="69" fill="#f66239"/>';
    }
    if (j === 1) {
      body += '<path d="M0 290H600V600H0Z" fill="#1a5e97"/>';
      for (let i = 0; i < 220; i++) {
        const y = 290 + r() * 310;
        const x = 400 + (r() - 0.5) * (125 + y - 290);
        path("M" + x + " " + y + "h" + (r() * 80 + 5) + "l-20 3z", "#97faf1a6");
      }
      path("M105 352h154l-30 22h-95zM184 347V132l-76 215z", "#102c51");
      path("M190 347V170q22 128 65 177z", "#fff6db");
      for (let i = 0; i < 28; i++)
        body +=
          '<path d="M-50 ' +
          (i * 12 + 410) +
          ' q150 -80 320 -12 t360 -20" fill="none" stroke="' +
          (i % 3 ? "#102e55" : "#63b9c8") +
          '" stroke-width="8"/>';
    }
    if (hero) body += '<rect width="100%" height="100%" fill="url(#shade)"/>';
    body +=
      '<rect width="100%" height="100%" filter="url(#paper)" opacity=".18" style="mix-blend-mode:overlay"/>';
    writeFileSync(
      "dist/" + (hero ? "hero" : "art" + j) + ".svg",
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
        w +
        ' 600">' +
        body +
        "</svg>",
    );
  }
}
