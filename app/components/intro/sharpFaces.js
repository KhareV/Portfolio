import { cast, eyePose, gazePose, lipPose } from "./portraits.js";

// Each frame holds both eyes in a single drawing. First five rows are
// the near eye, the last four the far eye. Rims are part of Harry's base.
const harryEyes = {
  forward: ["ghhihhhgf", "gfedcccdf", "glpqbbofg", "giqqbbohi", "hiiippphh", "fdcccl", "fpqbbg", "iqbboh", "hiippg"],
  glance:  ["ghhihhhgf", "gfdcccddf", "glpbboopg", "giqbboqhi", "hiipppihh", "fdcccl", "fpbbog", "ibboph", "hippig"],
  down:    ["ghhhhhggf", "ggfefeegf", "glddcccdf", "hhpqbbofg", "hiipbbohi", "gfeelf", "fdcccl", "ipqbbg", "hipboh"],
  wide:    ["ghfdccdfg", "gldpooodf", "flqqbboop", "giqqbboqi", "hiipppphh", "fdcccl", "lpqbbg", "qqbboh", "hipppg"],
  narrow:  ["ghggggggf", "ggfeeeeff", "glddcccdf", "gipqbbohi", "hiiippphh", "gfeedl", "fdcccl", "ipbbog", "hiipph"],
  half:    ["ghhhhhggf", "ggggggggf", "gghhhggff", "hldccccdg", "hiipoolhi", "gfeelf", "gggggf", "gdcccl", "hipolg"],
  closed:  ["ghhhhhggf", "ggggggggf", "gghhhhggf", "hglgggglh", "hiiddcdih", "gfeelf", "gggggf", "ilghhl", "hlddlg"],
};

const tomEyes = {
  forward: ["sroolhhim", "srolhccci", "rrohqqbch", "roluubcih", "rrrooolmr", "mhhiim", "hiqbcm", "luqbcj", "looomk"],
  glance:  ["sroolhhim", "srolhccci", "rrohcbcih", "rolubcqqh", "rrrooolmr", "mhhiim", "hibcim", "lqbcqm", "looomk"],
  down:    ["sroolhhim", "sroooohim", "rrolhccch", "rolquqbch", "rrooobicr", "mhhiim", "miihim", "lhcccm", "loqbck"],
  wide:    ["srooollim", "srohcccci", "rroqubbch", "roluubcih", "rrrooolmr", "mhhiim", "hqubcm", "luqbcj", "looomk"],
  narrow:  ["srooohhim", "sroohhhhi", "rrohcccch", "rolqubcih", "rrrolllmr", "mhhiim", "hihccm", "luqbcm", "looomk"],
  half:    ["sroohhhim", "sroooohim", "rrooroolm", "rolhcccch", "rrrooolmr", "mhhiim", "miollm", "lhcccm", "looomk"],
  closed:  ["sroohhhim", "sroooohim", "rroorrrrm", "roohhhhhh", "rrrooooor", "mhhiim", "miollm", "mooool", "lhhhmk"],
};

const ginnyEyes = {
  forward: ["sssssoooos", "ssokgcccgs", "ooigvxaaco", "oovyywcdos", "susoossouu", "oigddo", "igvack", "oyycds", "ossooo"],
  down:    ["sssssoooos", "ssssooooos", "oookgcccgs", "ooovxxacoo", "susooddosu", "oooook", "oigddo", "owwack", "ossdko"],
  wide:    ["sssoigddos", "soigccaags", "oogvyyacos", "oovyywcdos", "susoossouu", "oigddg", "ixyack", "oyycds", "ossooo"],
  half:    ["sssssoooos", "ssssooooos", "ooosssssoo", "ooigcccgos", "susoossouu", "oooook", "osssso", "ogddgk", "ossooo"],
  closed:  ["sssssoooos", "ssssooooos", "ooosssssoo", "ooigsssgos", "suoogdgouu", "oooook", "osssso", "oossok", "ogddgk"],
};

const harryMouth = {
  still:   ["jjiihhhhh", "igcbbbcgh", "iihhhhiih", "iihggghhh"],
  thin:    ["jjiihhhhh", "hgcccbcdg", "iihhggihh", "iihggghhh"],
  open:    ["jjiihhhhh", "igdcbbcdg", "ihgcddcgh", "iihgghhhh"],
  round:   ["jjiihhhhh", "iihecdghh", "iihcbcghh", "iihhghhhh"],
  smile:   ["jhiihhhgh", "ifdcccdfh", "iijiiihih", "iihggghhh"],
  pressed: ["jjiihhhhh", "igcccccgh", "iihhhhiih", "iihggghhh"],
};

const tomMouth = {
  still:   ["sssssssr", "ohxssssr", "tsohwwhs", "tssxxyss", "tsssrrrs"],
  smirk:   ["ossssssr", "whosssxr", "tsohwwhs", "tssxxyss", "tsssrrrs"],
  pressed: ["sssssssr", "sssyyyss", "tshwwwho", "tssxyyss", "tsssrrrs"],
  thin:    ["sssssssr", "ssxoooss", "tohwewho", "tssxxyss", "tsssrrrs"],
  open:    ["sssssssr", "sohwwwhs", "towbbbes", "tsxhhoxs", "tsssrrrs"],
  round:   ["sssssssr", "ssxhhoxs", "tsowbexs", "tssxhyss", "tsssrrrs"],
  shout:   ["sssssssr", "sohwwwhs", "theuuueh", "tseabbes", "tsohhoss"],
};

const ginnyMouth = {
  still: ["uuuuusss", "uozddgos", "ussssoss", "ussoosss"],
  thin:  ["uuuuusss", "uoigddgs", "ussoooss", "ussoosss"],
  open:  ["uuuuusss", "uoigddgs", "usgcccgs", "ussoosss"],
  round: ["uuuuusss", "uuskdgos", "uusdcgos", "ussoosss"],
};

// Origins on the 96px canvas. The near eye has five rows, the far eye four.
const features = [
  {
    near: [38, 46], far: [68, 48], lips: [48, 68], eyes: harryEyes, mouths: harryMouth,
    glints: [[47, 51], [74, 51]], light: "p",
  },
  {
    near: [42, 42], far: [66, 43], lips: [51, 65], eyes: tomEyes, mouths: tomMouth,
    glints: [[53, 46], [72, 46]], light: "q",
  },
  { near: [38, 40], far: [62, 42], lips: [50, 64], eyes: ginnyEyes, mouths: ginnyMouth },
];

const size = 96;
function rgba(hex) {
  const rgb = parseInt(hex.slice(1), 16);
  return (0xff000000 | ((rgb & 255) << 16) | (rgb & 0xff00) | (rgb >>> 16)) >>> 0;
}

function stamp(pixels, palette, [x, y], rows, scale = 2) {
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i < rows[j].length; i++) {
      const color = palette[rows[j][i]];
      let start = (y + j * scale) * size + x + i * scale;
      for (let k = 0; k < scale; k++, start += size) pixels.fill(color, start, start + scale);
    }
  }
}

function baseLayer({ background, palette, base }, kind) {
  const colors = { ".": rgba(background) };
  for (const [key, value] of Object.entries(palette)) colors[key] = rgba(value);
  const pixels = new Uint32Array(size * size);
  stamp(pixels, colors, [0, 0], base, size / base.length);
  // Use the finer grid for the two diagonals of Harry's scar.
  if (kind === 0) {
    stamp(pixels, colors, [54, 34], [
      "iiiiim", "iiiimm", "iiimmj", "iimmjj", "jmmmmm",
      "mmmmmi", "jjimmj", "jjmmjj", "hmmiii", "hmiiii",
    ], 1);
  }
  if (kind === 1) {
    stamp(pixels, colors, [44, 38], ["vsroooss", "roihchio"]);
    stamp(pixels, colors, [56, 60], ["shostlo", "rxoholo", "tssorss"]);
  }
  return { colors, pixels };
}

export function createFaces({ S, R }) {
  const layers = cast.map(baseLayer);
  let last;
  return (kind, delivery, age) => {
    const face = features[kind];
    const gaze = gazePose(delivery, age);
    const lids = eyePose(delivery, age, gaze);
    const mouth = lipPose(delivery, age);
    const tear = delivery === "confession" && age >= 1.02 ? 1 + Math.round(10 * S(age, 1.15, 2.32)) : 0;
    const fade = delivery === "panic" ? Math.round(70 * S(age, 0.3, 2.5)) : 0;
    const key = [kind, gaze, lids, mouth, tear, fade].join("|");
    if (last?.key === key) return last;

    const { colors, pixels: base } = layers[kind];
    const pixels = base.slice();
    const eyes = face.eyes[lids];
    stamp(pixels, colors, face.near, eyes.slice(0, 5));
    stamp(pixels, colors, face.far, eyes.slice(5));
    stamp(pixels, colors, face.lips, face.mouths[mouth]);

    // A single pixel of reflected light follows each iris under the upper lid.
    if (face.glints && (lids === "forward" || lids === "wide" || lids === "glance")) {
      const shift = lids === "glance" ? 2 : 0;
      for (const [x, y] of face.glints) pixels[y * size + x - shift] = colors[face.light];
    }
    if (kind === 1) {
      // Lift the brows in alarm and angle them inwards on a threat.
      if (gaze === "wide") {
        stamp(pixels, colors, [44, 36], ["vvvmmhhs", "ssohicih", "srroolhm"]);
        stamp(pixels, colors, [66, 37], ["trrolm", "tmhcil", "rololm"]);
      } else if (gaze === "narrow") {
        stamp(pixels, colors, [44, 38], ["ssroossr", "sohhwior", "sroohwwi"]);
        stamp(pixels, colors, [66, 39], ["trrool", "roohhi", "miihim"]);
      }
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
