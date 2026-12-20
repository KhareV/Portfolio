import { drawHarry, harryBrow } from "./harry.js";
import { drawRiddle, browPose as riddleBrow } from "./riddle.js";
import { drawRon } from "./ron.js";
import { cast, eyePose, lipPose } from "./portraits.js";

const ginnyEyes = {
  forward: ["sssssoooos", "ssokgcccgs", "ooigvxaaco", "oovyywcdos", "susoossouu", "oigddo", "igvack", "oyycds", "ossooo"],
  down:    ["sssssoooos", "ssssooooos", "oookgcccgs", "ooovxxacoo", "susooddosu", "oooook", "oigddo", "owwack", "ossdko"],
  wide:    ["sssoigddos", "soigccaags", "oogvyyacos", "oovyywcdos", "susoossouu", "oigddg", "ixyack", "oyycds", "ossooo"],
  half:    ["sssssoooos", "ssssooooos", "ooosssssoo", "ooigcccgos", "susoossouu", "oooook", "osssso", "ogddgk", "ossooo"],
  closed:  ["sssssoooos", "ssssooooos", "ooosssssoo", "ooigsssgos", "suoogdgouu", "oooook", "osssso", "oossok", "ogddgk"],
};

const ginnyMouth = {
  still: ["uuuuusss", "uozddgos", "ussssoss", "ussoosss"],
  thin:  ["uuuuusss", "uoigddgs", "ussoooss", "ussoosss"],
  open:  ["uuuuusss", "uoigddgs", "usgcccgs", "ussoosss"],
  round: ["uuuuusss", "uuskdgos", "uusdcgos", "ussoosss"],
};

const size = 96;
function rgba(hex) {
  const rgb = parseInt(hex.slice(1), 16);
  return (0xff000000 | ((rgb & 255) << 16) | (rgb & 0xff00) | (rgb >>> 16)) >>> 0;
}

function stamp(pixels, palette, [x, y], rows, scale = 2) {
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i < rows[j].length; i++) {
      // A space leaves the underlying layer visible. A dot paints the background.
      if (rows[j][i] === " ") continue;
      const color = palette[rows[j][i]];
      let start = (y + j * scale) * size + x + i * scale;
      for (let k = 0; k < scale; k++, start += size) pixels.fill(color, start, start + scale);
    }
  }
}

function baseLayer({ background, palette, base }) {
  const colors = { ".": rgba(background) };
  for (const [key, value] of Object.entries(palette)) colors[key] = rgba(value);
  const pixels = new Uint32Array(size * size);
  stamp(pixels, colors, [0, 0], base, size / base.length);
  return { colors, pixels };
}

export function createFaces({ S, R }) {
  const layers = cast.map(baseLayer);
  let last;
  return (kind, delivery, age) => {
    const lids = eyePose(delivery, age);
    const brow = kind === 0 ? harryBrow(delivery, age) : kind === 1 ? riddleBrow(delivery, age) : null;
    const mouth = lipPose(delivery, age);
    const tear = delivery === "confession" && age >= 1.02 ? 1 + Math.round(10 * S(age, 1.15, 2.32)) : 0;
    const fade = delivery === "panic" ? Math.round(70 * S(age, 0.3, 2.5)) : 0;
    const key = [kind, lids, brow, mouth, tear, fade].join("|");
    if (last?.key === key) return last;

    const { colors, pixels: base } = layers[kind];
    const pixels = base.slice();
    const paint = (x, y, rows, scale = 1) => stamp(pixels, colors, [x, y], rows, scale);
    if (kind === 0) {
      drawHarry(paint, brow, lids, mouth);
    } else if (kind === 1) {
      drawRiddle(paint, brow, lids, mouth);
    } else if (kind === 3) {
      drawRon(paint, lids, mouth);
    } else {
      const eyes = ginnyEyes[lids];
      paint(38, 40, eyes.slice(0, 5), 2);
      paint(62, 42, eyes.slice(5), 2);
      paint(50, 64, ginnyMouth[mouth], 2);
    }
    if (tear) {
      // Start at the lower lid and follow the curve of the cheek.
      const x = 67 + Math.floor(tear / 5);
      const y = 47 + tear;
      const drop = { w: rgba("#fff8e6"), b: rgba("#cfe6e8") };
      stamp(pixels, drop, [x, y], tear === 1 ? ["ww"] : ["bb", "wb", "ww"], 1);
    }
    // The diary dissolves from the edge, leaving the expression readable.
    for (let i = 0; i < fade; i++) {
      const x = Math.round(R(i, 6) * 30);
      const y = Math.round(31 - R(i, 8) * (x < 10 ? 31 : 4));
      stamp(pixels, colors, [3 * x, 3 * y], [".".repeat(Math.min(1 + i % 3, 32 - x))], 3);
    }
    last = { key, pixels };
    return last;
  };
}
