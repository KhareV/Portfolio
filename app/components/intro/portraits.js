import { ron } from "./ron.js";

// Mouth keys are relative to each text box. Hold the last pose through
// punctuation and use the same keys on the small figure in the room.
const deliveries = {
  blocked: [
    [0, "thin"], [0.125, "shout"], [0.25, "pressed"], [0.375, "thin"], [0.625, "breath"],
    [0.75, "thin"], [1, "open"], [1.125, "pressed"], [1.25, "open"], [1.375, "thin"],
    [1.5, "breath"], [1.75, "round"], [1.9, "thin"], [2, "open"], [2.125, "pressed"], [2.25, "thin"],
    [2.5, "pressed"], [2.625, "thin"], [2.75, "open"], [2.875, "round"], [3, "thin"],
    [3.125, "pressed"],
  ],
  gate: [
    // Speaks Parseltongue
    [0, "pressed"], [0.06, "thin"], [0.2, "open"], [0.31, "thin"], [0.42, "teeth"],
    [0.53, "open"], [0.68, "pressed"], [0.91, "breath"],
    // Open... Open! The seal starts moving on the second call.
    [1.08, "round"], [1.27, "pressed"], [1.35, "open"], [1.49, "thin"], [1.59, "pressed"],
    [1.72, "round"], [1.94, "pressed"], [2.02, "shout"], [2.23, "thin"], [2.38, "breath"],
  ],
  rescue: [
    // Ginny! Ginny!
    [0, "breath"], [0.05, "open"], [0.18, "thin"], [0.26, "open"], [0.4, "thin"],
    [0.5, "pressed"], [0.72, "open"], [0.88, "thin"], [1, "open"], [1.17, "thin"],
    [1.32, "breath"],
    // Please don’t be dead!
    [1.51, "pressed"], [1.62, "thin"], [1.81, "teeth"], [1.94, "round"],
    [2.13, "pressed"], [2.23, "thin"], [2.43, "open"], [2.6, "thin"], [2.73, "breath"],
  ],
  introduction: [
    // She’s still alive, Harry.
    [0.1, "teeth"], [0.24, "thin"], [0.43, "teeth"], [0.57, "thin"], [0.67, "open"],
    [0.82, "thin"], [0.91, "open"], [1.1, "teeth"], [1.22, "still"], [1.43, "open"],
    [1.6, "thin"], [1.77, "still"],
    // But only just.
    [2.21, "pressed"], [2.33, "open"], [2.51, "thin"], [2.68, "round"], [2.86, "thin"],
    [3.13, "teeth"], [3.25, "open"], [3.47, "teeth"], [3.63, "smirk"],
  ],
  challenge: [
    // Tom... Tom Riddle?
    [0.04, "open"], [0.24, "pressed"], [0.49, "open"], [0.66, "pressed"],
    [0.77, "open"], [0.94, "thin"], [1.09, "breath"], [1.3, "pressed"],
    // What have you done to her?
    [1.49, "round"], [1.61, "open"], [1.76, "thin"], [1.85, "open"], [1.99, "teeth"],
    [2.08, "round"], [2.23, "thin"], [2.32, "open"], [2.48, "thin"], [2.6, "round"],
    [2.71, "breath"], [2.77, "shout"], [2.96, "open"], [3.04, "thin"], [3.15, "pressed"],
  ],
  bargain: [
    [0, "round"], [0.25, "thin"], [0.625, "pressed"], [0.75, "open"], [0.875, "thin"],
    [1, "pressed"], [1.125, "open"], [1.25, "thin"], [1.5, "teeth"], [1.625, "thin"],
    [1.75, "open"], [2, "thin"], [2.125, "round"], [2.25, "thin"], [2.5, "round"],
    [2.75, "thin"], [2.875, "pressed"], [3, "open"], [3.125, "thin"], [3.375, "smirk"],
  ],
  remember: [
    [0, "thin"], [0.25, "open"], [0.375, "thin"], [0.625, "open"], [0.75, "thin"],
    [1, "pressed"], [1.25, "breath"], [1.375, "thin"], [1.5, "open"], [1.61, "thin"], [1.7, "round"],
    [1.875, "thin"], [2.125, "open"], [2.25, "pressed"],
  ],
  listen: [
    [0, "teeth"], [0.125, "round"], [0.375, "thin"], [0.5, "open"], [0.625, "thin"],
    [0.875, "pressed"], [1.125, "open"], [1.25, "thin"], [1.375, "round"], [1.5, "thin"],
    [1.75, "pressed"], [1.875, "thin"], [2.25, "teeth"], [2.5, "open"], [2.625, "thin"],
    [2.75, "smirk"],
  ],
  fear: [
    [0, "round"], [0.125, "thin"], [0.375, "open"], [0.5, "thin"], [0.625, "open"],
    [0.75, "teeth"], [0.875, "thin"], [1.125, "round"], [1.28, "thin"], [1.375, "open"], [1.5, "thin"],
    [1.75, "still"], [2, "thin"], [2.125, "teeth"], [2.25, "round"], [2.5, "thin"],
    [2.625, "open"], [2.875, "thin"], [3, "pressed"], [3.125, "smirk"],
  ],
  chamber: [
    [0, "teeth"], [0.125, "round"], [0.375, "thin"], [0.625, "round"], [0.75, "open"],
    [0.875, "pressed"], [1, "thin"], [1.125, "open"], [1.25, "pressed"], [1.375, "thin"],
    [1.625, "round"], [1.875, "pressed"], [2, "thin"], [2.125, "teeth"], [2.25, "open"],
    [2.375, "thin"], [2.5, "pressed"], [2.625, "thin"], [3, "smirk"],
  ],
  why: [
    [0, "round"], [0.25, "pressed"], [0.375, "open"], [0.5, "thin"], [0.625, "open"],
    [0.75, "thin"], [0.875, "round"], [1, "thin"], [1.25, "pressed"], [1.5, "teeth"],
    [1.625, "thin"], [1.75, "open"], [2, "pressed"], [2.125, "thin"], [2.375, "open"],
    [2.55, "thin"], [2.75, "shout"], [2.875, "thin"],
  ],
  lure: [
    [0, "pressed"], [0.125, "thin"], [0.25, "open"], [0.375, "thin"], [0.625, "round"],
    [0.75, "open"], [0.875, "thin"], [1, "round"], [1.25, "pressed"], [1.375, "thin"],
    [1.625, "pressed"], [1.75, "still"], [2, "teeth"], [2.125, "open"], [2.25, "thin"],
    [2.375, "pressed"], [2.5, "thin"], [2.625, "open"], [2.75, "thin"], [3, "smirk"],
  ],
  curse: [
    [0, "open"], [0.12, "thin"], [0.2, "round"], [0.375, "thin"], [0.625, "open"], [0.75, "thin"],
    [0.875, "pressed"], [1, "open"], [1.125, "thin"], [1.25, "teeth"], [1.375, "round"],
    [1.5, "thin"], [1.75, "teeth"], [1.875, "round"], [2.125, "thin"], [2.25, "open"],
    [2.375, "round"], [2.5, "pressed"], [2.625, "open"], [2.75, "thin"], [2.875, "teeth"],
    [3, "smirk"],
  ],
  realise: [
    [0, "round"], [0.125, "open"], [0.25, "thin"], [0.625, "open"], [0.75, "thin"],
    [0.875, "pressed"], [1, "round"], [1.125, "thin"], [1.375, "round"], [1.625, "thin"],
    [1.75, "teeth"], [1.875, "thin"], [2, "open"], [2.25, "thin"], [2.5, "open"],
    [2.62, "thin"], [2.7, "round"], [2.875, "pressed"],
  ],
  name: [
    [0, "open"], [0.25, "pressed"], [0.375, "thin"], [0.5, "open"], [0.625, "pressed"],
    [0.75, "round"], [0.9, "thin"], [1, "open"], [1.125, "thin"], [1.375, "still"], [1.75, "open"],
    [1.875, "thin"], [2, "open"], [2.125, "pressed"], [2.25, "round"], [2.5, "thin"],
    [2.625, "open"], [2.75, "round"], [2.875, "smirk"],
  ],
  parents: [
    [0, "round"], [0.25, "pressed"], [0.5, "breath"], [0.625, "round"], [0.875, "thin"],
    [1.125, "round"], [1.25, "open"], [1.375, "pressed"], [1.5, "breath"], [1.625, "thin"],
    [1.875, "open"], [2, "thin"], [2.125, "pressed"], [2.25, "open"], [2.375, "thin"],
    [2.625, "teeth"], [2.75, "pressed"],
  ],
  mother: [
    [0, "pressed"], [0.08, "open"], [0.25, "thin"], [0.375, "pressed"], [0.5, "thin"],
    [0.625, "open"], [0.75, "thin"], [0.875, "teeth"], [1, "open"], [1.125, "thin"],
    [1.25, "pressed"], [1.375, "teeth"], [1.5, "thin"], [1.625, "open"], [1.75, "thin"],
    [1.875, "open"], [2.125, "thin"], [2.25, "round"], [2.375, "pressed"],
  ],
  command: [
    [0, "open"], [0.125, "thin"], [0.375, "round"], [0.625, "teeth"], [0.75, "thin"],
    [1, "round"], [1.25, "thin"], [1.375, "open"], [1.5, "round"], [1.625, "breath"],
    [1.75, "teeth"], [1.875, "thin"], [2, "pressed"], [2.125, "thin"], [2.25, "round"],
    [2.5, "pressed"], [2.625, "thin"], [2.76, "teeth"], [2.87, "thin"], [2.98, "shout"], [3.14, "pressed"],
  ],
  panic: [
    // No! I won’t go back!
    [0, "round"], [0.2, "breath"], [0.29, "open"], [0.42, "round"], [0.55, "thin"],
    [0.64, "round"], [0.8, "pressed"], [0.88, "shout"], [1.07, "thin"], [1.2, "tense"],
    // Not into the diary!
    [1.38, "open"], [1.51, "thin"], [1.65, "round"], [1.78, "thin"], [1.91, "shout"],
    [2.08, "open"], [2.21, "thin"], [2.35, "breath"],
  ],
  confession: [
    // Harry... it was me! Ginny catches her breath before admitting what happened.
    [0.05, "open"], [0.19, "thin"], [0.32, "still"], [0.52, "thin"], [0.67, "round"],
    [0.79, "open"], [0.88, "still"], [1, "thin"], [1.14, "still"],
    // I opened the Chamber!
    [1.27, "open"], [1.42, "thin"], [1.52, "round"], [1.65, "still"], [1.76, "thin"],
    [1.88, "open"], [2, "thin"], [2.17, "open"], [2.28, "still"], [2.36, "open"], [2.48, "still"],
  ],
  diary: [
    [0, "open"], [0.125, "thin"], [0.375, "round"], [0.625, "thin"], [0.75, "open"],
    [0.875, "thin"], [1.125, "round"], [1.25, "open"], [1.375, "thin"], [1.625, "still"],
    [1.875, "thin"], [2, "open"], [2.25, "thin"], [2.5, "round"], [2.625, "open"],
    [2.75, "thin"], [3, "round"], [3.125, "thin"], [3.22, "still"],
  ],
  understand: [
    [0, "thin"], [0.125, "open"], [0.25, "thin"], [0.5, "round"], [0.625, "thin"],
    [0.75, "open"], [0.875, "thin"], [1.125, "still"], [1.25, "thin"], [1.5, "pressed"],
    [1.625, "open"], [1.75, "thin"], [1.875, "pressed"], [2, "round"], [2.125, "thin"],
    [2.25, "pressed"], [2.375, "thin"], [2.625, "round"], [2.75, "thin"], [2.875, "pressed"],
  ],
  where: [
    [0, "open"], [0.125, "thin"], [0.25, "round"], [0.375, "thin"], [0.625, "open"],
    [0.75, "thin"], [1, "round"], [1.125, "thin"], [1.5, "still"], [1.625, "open"],
    [1.75, "thin"], [2.125, "still"], [2.25, "round"], [2.375, "open"], [2.5, "thin"],
    [2.75, "open"], [2.875, "still"],
  ],
  comfort: [
    // Riddle’s gone, Ginny.
    [0.06, "thin"], [0.18, "open"], [0.36, "thin"], [0.49, "round"], [0.67, "thin"],
    [0.77, "breath"], [0.89, "thin"], [1.05, "open"], [1.24, "thin"], [1.38, "breath"],
    // Come on. Let’s find Ron.
    [1.61, "open"], [1.75, "pressed"], [1.83, "round"], [1.98, "still"], [2.09, "open"],
    [2.2, "thin"], [2.31, "teeth"], [2.39, "open"], [2.51, "thin"], [2.63, "round"], [2.81, "smile"],
  ],
  reunion: [
    // Ginny! Blimey... You’re alive!
    [0, "thin"], [0.07, "shout"], [0.25, "pressed"], [0.33, "open"], [0.5, "thin"],
    [0.56, "pressed"], [0.65, "open"], [0.8, "pressed"], [0.88, "thin"], [1.01, "breath"],
    [1.34, "round"], [1.52, "thin"], [1.61, "open"], [1.74, "thin"], [1.86, "open"],
    [2.06, "thin"], [2.13, "breath"], [2.26, "pressed"],
  ],
};
export function lipPose(delivery, age) {
  return deliveries[delivery].findLast(([time]) => time <= age)?.[1] ?? "still";
}
// The figure in the room moves its lips on every voiced key.
export function voiced(pose) {
  return pose === "thin" || pose === "teeth" || pose === "round" || pose === "open" || pose === "shout";
}
export const blinkTimes = {
  blocked: 1.3, remember: 1.4, listen: 1.15, fear: 1.92, chamber: 1.54, why: 1.32,
  lure: 1.85, curse: 1.5, realise: 0.92, name: 1.53, parents: 0.64, mother: 1.3,
  diary: 1.52, understand: 1.13, where: 1.85,
  reunion: 0.79, gate: 0.72, rescue: 1.38, challenge: 1.34, confession: 0.95, comfort: 1.42,
  introduction: 2.04, bargain: 1.22, command: 0.99, panic: 1.34,
};

// Hold a gaze through a phrase. Changes of direction mostly happen during
// a blink, when the pupil can move without sliding across the whole eye.
const looks = {
  blocked: [[0, "wide"], [1.3, "worried"], [2.5, "wide"]],
  remember: [[0, "forward"], [0.58, "dip"], [1.4, "forward"]],
  listen: [[0, "forward"], [1.15, "glance"], [2.3, "forward"]],
  fear: [[0, "down"], [1.92, "forward"], [2.67, "narrow"]],
  chamber: [[0, "forward"], [1.54, "down"], [2.64, "forward"]],
  why: [[0, "wide"], [0.54, "narrow"], [1.32, "forward"]],
  lure: [[0, "forward"], [1.85, "narrow"]],
  curse: [[0, "narrow"], [1.5, "forward"]],
  realise: [[0, "narrow"], [0.92, "forward"], [2.2, "wide"]],
  name: [[0, "down"], [1.53, "forward"], [2.4, "narrow"]],
  parents: [[0, "wide"], [0.64, "forward"], [1.84, "narrow"]],
  mother: [[0, "dip"], [1.3, "forward"], [2.11, "narrow"]],
  diary: [[0, "down"], [1.52, "forward"]],
  understand: [[0, "forward"], [1.13, "soft"]],
  where: [[0, "down"], [1.85, "wide"], [2.58, "forward"]],
  gate: [
    [0, "forward"], [0.23, "up"], [0.72, "glance"], [1.18, "turn"],
    [1.24, "forward"], [1.82, "narrow"], [2.54, "forward"],
  ],
  rescue: [
    [0, "down"], [0.81, "dip"], [1.38, "down"], [2.32, "dip"], [2.53, "down"],
  ],
  challenge: [
    [0, "down"], [0.9, "dip"], [0.97, "forward"], [1.04, "wide"],
    [1.34, "forward"], [2.16, "narrow"],
  ],
  comfort: [
    [0, "dip"], [1.42, "forward"], [2.21, "soft"],
  ],
  // The short turn and dip frames bridge two fixations with a single pixel.
  introduction: [
    [0, "forward"], [0.85, "dip"], [0.92, "down"], [1.24, "dip"],
    [1.3, "forward"], [2.04, "glance"], [2.68, "turn"], [2.74, "forward"], [3.21, "narrow"],
  ],
  bargain: [
    [0, "forward"], [0.49, "turn"], [0.55, "glance"], [1.22, "forward"],
    [2.48, "narrow"], [2.93, "forward"],
  ],
  command: [
    [0, "glance"], [0.14, "up"], [0.99, "down"], [2.03, "dip"],
    [2.09, "forward"], [2.48, "narrow"],
  ],
  panic: [
    [0, "wide"], [0.29, "startled"], [0.37, "glance"], [0.7, "turn"], [0.76, "dip"],
    [0.82, "down"], [1.34, "startled"], [1.6, "wide"], [2.28, "startled"],
  ],
  reunion: [[0, "wide"], [0.79, "worried"], [2.13, "soft"], [2.26, "hug"]],
  confession: [[0, "down"], [0.95, "forward"], [1.62, "wide"], [2.32, "forward"]],
};

export function gazePose(delivery, age) {
  return looks[delivery].findLast(([time]) => time <= age)?.[1] ?? "forward";
}

export function eyePose(delivery, age, gaze = gazePose(delivery, age)) {
  // Lids snap shut and reopen a little more slowly.
  const dt = age - blinkTimes[delivery];
  if (dt >= -0.03 && dt < 0.045) return "closed";
  if (dt >= -0.075 && dt < 0.115) return "half";
  return gaze;
}

// Native portrait tiles. A dot fills with the speaker’s background.
const harry = {
  // The whole supplied portrait, head and shoulders, resampled to 96x96 on
  // its own palette and centred on the head. Where a 2x2 block is one tone
  // it is drawn as one pixel; eyes, brows and lips keep every cell.
  background: "#745387",
  palette: {
    a: "#110d0d", b: "#1d1112", c: "#291917", d: "#44100c", e: "#38201a", f: "#2e2133",
    g: "#631010", h: "#462820", i: "#5d2311", j: "#7f1515", k: "#5b3528", l: "#722f18",
    m: "#4d3755", n: "#9f1c1d", o: "#84361a", p: "#754636", q: "#933e1d", r: "#684c77",
    s: "#9c4623", t: "#795368", u: "#a94d27", v: "#935d4e", w: "#b7552a", x: "#a46745",
    y: "#c15d2f", z: "#c76537", A: "#99737a", B: "#d36d3b", C: "#a67d74", D: "#c37b57",
    E: "#db7642", F: "#b88478", G: "#e37f4a", H: "#cc8d68", I: "#ed8950", J: "#f7955a",
    K: "#e79a72", L: "#fba165", M: "#d9ad9f", N: "#ecaf80", O: "#fdaf78", P: "#fdbc8a",
    Q: "#ecc7ad", R: "#fdc89c", S: "#f5d5bf",
  },
  base: [
    "................................................................................................",
    ".........................................abbbbbbbb..............................................",
    ".....................................ffmbbbbccccbbbbbbbbbb......................................",
    "................................ccbfr..brbbbccccbbbbbbbbbbbfc.mf................................",
    ".............................rbbbbaaaarbbbbbbbaaeehhhhbbbbbbbbeeccc.............................",
    "...........................ffbbbbbaaaababbbbbbaaeehhhhbbbbbbbbeecccbc...........................",
    "..........................bbccbbaaaaaaaaaabbcccchkppeeeebbbbaaaab...cbc.........................",
    ".........................bbbccbbaaaaaaaaaabbccccbaaceeeebbbbaaaace...cbf........................",
    ".......................abbeekpppeeccbbaaaaaaaaaaeehbbccchheebbaabbaar.mb........................",
    ".....................aaabbeeekppeeccbbaaaaaaaaaaeehkkccchheebbaabbaaa..a........................",
    "....................aacceebbkpbbaaaaaaeebbaaaaaabbcckpkbccccbbbbbbaaaammm.......................",
    "...................aaacceeakpbbbaaaakheebbaaaaaabbccchpkccccbbbbbbaaaaaabbc.....................",
    "...................baaccaaeecaeebbhkkkkeccbbaaaaaaaakpppkcbbccbbaabbbbaab..c....................",
    "....................raccaaeeakeebbbbcaaaccbbaaaaaaaabccpppkcccbbaabbbbaabbr.cc..................",
    "..................r.aaaaccbbkkkabbaaaaaaaabbaaaaaaeeaaaaeebkeecceecaccaabbaaaam.................",
    "..................aaaaaaccbbkkaabbaaaaaaaabbaaaaaaeeaaaaeeaaeecceekkccaabbaaaabb................",
    "...............b.baaaaaabbbbkkaaaabbbbeeeeccbccaaaaahkccccbbcccchhhpppcbaaaaaaab................",
    "................baaaaaaabbbbkkaaaabbbbeeeecckkkbaaaaahccccbbcccchhcceppkaaaaaaa.b...............",
    "................mabbccaaaaeecccceeccccbbbbccbckkeeccaaeeeeaabbbbaaaaccppkkccaaa.f...............",
    "................ccbbccaaaaeecccceeccccbbbbcckhkkeeccaaeeeeaabbbbaaaabppekkccaaaa................",
    "..............ccaaeeccaaaabeppppaaaaaaccbbccbbckpcbbaaccccaaaaaaaaaaakhheeccccbbbr..............",
    "..............ccaaeeccaaaacppppaaaaaaaccbbccbbabhcbbaaccccaaaaaaaaaaaahheeccccbbbbb.............",
    "...........m.fbbacheaaaabbhhpcpaaacceebbaaaaaaeeccaacccceeeebbbbaabbbbaaeeeeaaccccc.............",
    "...........abbbbekpkaaaabbhhhbeaaacceebbaaaaaaeeccaacccceeeebbbbaabbbbaaeeeeaacccceeccc.........",
    "............abbbkbppaacceeccaaccbchhkkaabbbbaaaaaaccbbaaeecpkkhhccccaaaaeeccaaaaaacccc..........",
    ".............abbbkpbaacceeccaaccckhhkkaabbbbaaaaaacpbbaaeeeckkhhccccaaaaeeccaaaaaaccc...........",
    "...........rbbcceeaaaaeeeebbaaeehpppbbaaeebbaaaaeeepbbaaaabbccbbeeeebbcaaaccaaaaaabba...........",
    "..........rabbcceeaaaaeeeebbaaeeeppbbbaaeebbaaaaeebhbbaaaabbccbbeeeebbkhaaccaaaaaabbbb..........",
    "..........baaaccaaaaaaaaaaaaeebbeppbbbhhkkpaaaeeeehhbbbbeeaaaaaaaaaaaabpeebbccaaaaa.bb..........",
    "...........aaaccaaaaaaaaaaaaeebbekhebbhhkkpaaaeeeehhbbbbeeaaaaaaaaaaaaapeebbccaaaaaabr..........",
    ".........frabbbbaaaaaabbaaaabbccbbeeeeeeppaaaaccaaccaaeecceaaabbaaaaaaakaacceeccaabbb...........",
    ".........aaabbbbaaaaaabbaaaabbccbbeeeeeehbaaaaccaaccaaeecckeaabbaaaaaaahaacceeccaabba...........",
    ".........aaabbaaccccccbbaaaabbbbaaaaaaccccbalobbaabbaaaaeekkbbbbccaaaaaaaabbeehhccbba...........",
    "..........aabbaaccccccbbaaaabbbbaaaaaacccceyEwbbaabbaaaaeekkbbbbccaaaaaaaabbeehhccbbaa..........",
    ".........abbaaaaaaaabbaaccaaaaaaaaaabbaabboBOObaaabaaaaacchheekkbabbaaaaaaaaaabbccaabbb.........",
    ".........cbbaaaaaaaabbaaccaaaaaaaaaabbaabbBIOOzaaabqyaaacchheekkkkbbaaaaaaaaaabbccaabba.........",
    "..........aaccaaaaaaaaaaaaaaaaaaaaaaccaabbGOOOOzaaceEblaaabbeehhkecbaaaaaabbaaaaaaaacfa.........",
    "..........mcccaaaaaaaaaaaaaaaaaaaaaaccaabbGOOOwOaabyIJeqaabbeehhbbcoiaaaaabbaaaaaaaabra.........",
    "..........bbaaaaccbbccaaaaaaeeeeccbbaaaabwJJOyuBJecGPPLBBaaaaabbhhbbodaaaaaaaaaaccbb..b.........",
    "..........bbaaaaccbbccaaaaaaeeeeccbbaabibIJJPEPPPGwcPPRRPBaaaabbhhiywoaaiaaaaaaaccbb............",
    ".........abbaaeehkeeaaaaccaaaahkaaaaaaocbJLOPPGPRPIIzPRRROGaiaaaaiyByucalaaaaaaacccc............",
    ".........abbaaeepceeaaaaccaaaabaaaaaaabbIPPOLylllllIOORRRPPLeyaaaabGJBezolaaaaaacccc............",
    ".........aaaaaccccaaaacceehhaaaaaaaaqbkJOOPoibbaaaaabcczPPPOIzybaaakPLIJBoiabaaaaabbb...........",
    ".........maaaaccccaaaacceehhaaaaaaaoyELOOOoLOOLIoiaaaaaaezIOOLIybbavPOPLIqlaabaaaabbb...........",
    "...........raaaaaaaabbckbbbbbbaaaabyIIqyOsLLLJGslcaaaaababioOOPOlbcDPPPOsqqaaaaaaa.b............",
    "..........a.aaaaaaaabbaabbbbbbaaaabBIIlzqIJLIBuihcekcbaaaiesOOPPEbcKxieaaclaaaaaam.b............",
    "...........caaaaaaaaaaaabbccaaaaaaauIIBsGGGzuqdMyGEEBwoiialuJJPOGcEhbaaaaaaaaaaaab..............",
    "...........aaaaaaaaaaaaabbccaaaaaaabaczoGGEwibCiwBEuiidillauJJOOIBzdbaaaaaaaaaaamb..............",
    "............raaaaaaabbaaaaaaaaaaaaeEIobaeIEuieaylcbbaaaiooecEEOOJzsbaclqqldafaaa................",
    "............raaaaaaabbewaaaaaaaaaabBBJGubaaczcidDMSQeabaowwbEEOOwlhabdeqwwlaahac................",
    ".............aaaaaaaqyooloaaccaabyJJLzzEGGGbbaLyHQQQicdsPBzaGOPOlckeaaadiohaaaa.................",
    "............maaaaaaazqBLBlaaccaaiEJJLOOJywEEBaLLBBINyilwOOEaabcaabaxFCaaalaaaac.................",
    "............aaaaaaaaEqJJPOGqbbaaozJJLLPPLBsqsbLJLJJBwqsBGOLadoqobbxHQpbcckbeaab.................",
    "............amaaaaaawwJJKuuubbaacsJJLLPPPLBssaLLGGGGBwzJOOEbGOPPBaENQQidulacekaa................",
    "............f.aabbaabBOPwwuIJbaabBLLLLPPPPLBwaOOLLLLIIIOPEklLLRPIaIIBwsuDbb..ba.................",
    "...............abbaaauIRBGLyEGaawJLLLLPPPPOJBbOOLLLLIIPPLJbJLLPRObBwwwwBDar..bc.................",
    "...............aaaaaaawPLILwuOubIILLLLOOPPOOGGaPOOJJPPOOJvsLLLOSPbGzwyBKKb...c..................",
    "...............aaaaaaalGRRREssIsIILLLLOOPPOOGGDaOOJJPPOOpbLLLLOSRoGIEEGKK...mc..................",
    "................aaaaaaayEERRRwLLJJLLLLOOOOPPLEEEbNPPOOObbIOOJJLLSIcJJJIIK...b...................",
    ".................raaaaaIEEILPPLLJJLLLLOOOOPPPLEEEbcbaaaBJOOOJJLLRJeeJJIIK..cb...................",
    ".................f.aaaaaGJOOOOOIJJLLLLLLOOOOPPPGzyBBzzzOOOJJIJRRRRBabLLIG.aa....................",
    "...................aaaaaaoOOOOOEJJLLLLLLOOOOPPRRRROLLOPOOOJJPPRRRRIEbaaaaa......................",
    "...................aaaaaaaaqqsiwIILLLLLLLLOOPPPPRRPPPPPPOGJOOORRPOIzzzyy........................",
    "...................a.aaaaaaaaaawIILLLLLLLLOOPPPPRRPPPPPPOBIlhlzBGBwOLzyy........................",
    ".....................abbaaaaaoiuzJJJLLLLLLOOOOPPPPPPPPPPPIsoqsiwubBOOOIE........................",
    ".....................fbbaaaaassuyJJJLLLLLLOOOOPPPPPPPPPPPPOOOOqlowOOOOLv........................",
    ".....................aaaaaaaassqwJJJLLLLLLLLOOPPPPPPPPOOPPPPOOEGGLOOLLJ.........................",
    ".....................faaaaaaauEquIJJLLLLLLLLOOPPPPPPPPOOPPPPOOIOLOOOLLI.........................",
    ".......................aaaaaasGquEIIJJLLLLLLOOOOPPPPPOPPPPPPPRPROOOOII..........................",
    ".......................aaaaaalIyuuIIJJLLLLLLOOOOPPPPOOOOOJzoqwyywOOOII..........................",
    ".......................caaaaaaIIuuGIJJLLLLLLLLOOOOPPPOGBodbdiiddqGLLJz..........................",
    ".........................f.aaaIIuuyIJJLLLLLLLLOOOOPPOIqbdoldaaaaiGLLG...........................",
    "...........................aaaEEIuuuIIIILLLLLLLLOOOOOOOIEGJBywBBJLLJG...........................",
    "............................aaEEJIuuwIIILLLLLLLLOOOOOOOOJJJLLLGGLLJI............................",
    ".............................hEEJJzuuzIIIILLLLLLLLOOOOOLLEylilyBJJIt............................",
    ".............................pEEJJGuqsyBIILLLLLLLLOOOOLLJGyliozIJIG.............................",
    "..............................yIJJJJuqqqwzIIJJLLLLOOOOLJJByzyzEIJIv.............................",
    "..............................wIJJJJGuqqosIIJJLLLLOOOOLLJOLJLJIIIG..............................",
    "..............................uGJJLLIIyyllqzEIIILLLLPPRRRRPPOOLLI...............................",
    ".........................bbbbbsGJJLLIIyyyoolozIILLLLPPRRRRPPOOLL................................",
    ".......................ejjjjddiEIIOOOOIGBzooqqoyzJJLLLOOPPOOOOOJ................................",
    "......................dnjjjjddgEIIOOOOOLJGzsqqqllyBJLLOOPPOOOOLbdd..............................",
    ".....................bnnjjddbbbEIIOOOOOOLLGyqqqqllllBEJJJJJGGEobgggg............................",
    "...................fabnnjjddbbbEIIOOOOOOLLLJzqqqlllliiiiiiiiibbdggggg...........................",
    "................aaaaannnnnggbxzzGGLLOOOOOOLLJJssqqqqlliiiBBBbbdddgnnnndm..a.....................",
    "................aaaabnnnnnggDDzzGGLLOOOOOOLLJJEsqqqqlllEGGBBbbddnnnnnnnaaaaa....................",
    "...............cccffbnnnnngbDvEEIIJJOOOOOOLLJJJJsswwooEEGGEEbbddnnnnnnjjaaaac...................",
    "..............aaccfffgnnnnngiHEEIIJJOOOOOOLLJJJJIzwwqyEEGGEEbbddnnnnnnjjaaaaaaaaab..............",
    "............aaccaaccggggnnjjbHKEGGJJLLOOOOJJIIEEzzBBzJOOLLGBbbggnnnjggddccffffccaam.............",
    ".........aaaaaccaaccggggnnjjgdMQGGJJLLOOOOJJIIEEzzBBLOOOLLGdbbggnngdggddccffffccaaac............",
    ".........aaaccffffaadgggggnnggHMQEIIIILLOOJJGGBBBBLLPPRRRRPdggnnggddbbccffccaaaaaaaabb..........",
    "........raaaccffffaaabggggnngggMQSIIIILLOOJJGGBBBLLLPPRRRRPbggnnggddbbccffccaaaaaaaabb..........",
    "........bbbbaaccbbbbaaaaggjjnngcMSSSGIIILLLLEEzzzLPPPPPPRKbbnngggaccffccbbffffffffffbba.........",
    "......aabbbbaaccbbbbaaaaagjjnnjgbMSSSSIILLLLEEzzJPPPPPPPFAbbnngaabccffccbbffffffffffbbaf........",
    "....aaaaccffffffffccccccaaggjjnngvMMMMMMQGJJzzuyPPSSSSQAAbggngaabbaaaaaaffffbbaaaaaaaaaar.......",
    "....aaaaccffffffffccccccaaabjjnnjbAMMMMMtvJJzzzQxSSSSSACFbggjaaabbaaaaaaffffbbaaaaaaaaaaaf......",
  ],
};

const tom = {
  background: "#1667a3",
  palette: {
    a: "#0c0706", b: "#120704", c: "#2e180f", d: "#542512", e: "#743518", f: "#974920",
    g: "#ba6133", h: "#d97e44", i: "#ee9658", j: "#ffb478", k: "#ffc891", l: "#ffe0ad",
    n: "#8d3b20", o: "#452412", p: "#a76440", q: "#bda888", u: "#f6e8ce", t: "#ae5441",
    A: "#160c06", B: "#211109", C: "#301c11", D: "#442b1d", E: "#654637", F: "#895e42",
    G: "#0b231c", H: "#14382a", I: "#20533b", J: "#100e0e", K: "#201b1c", L: "#332d2c",
    M: "#85766d", N: "#b2a59b", O: "#decec0", P: "#fff4e6",
  },
  base: [
    "....................ABCCBAAAAa..................",
    ".................aABCDCAACDDDDCaa...............",
    "..............aaBAACCDAaBCDEEEECB...............",
    ".............aaCDCBBCAaACDCBCCDEBAaAA...........",
    "...........aaBCCABBCAAaABBBCCDEEDBaAaA..........",
    "..........aABAAACDCCDaaaBCBAABDDDBAaaBA.........",
    ".........aABCDCAaaBCDABBAABCCBaCECaAADAA........",
    ".........ABDCCDBBAaADBBAaBAAABBABBACCDAa........",
    ".........ABDEDCAACCCACACBaAaaaCaaaBCBBACB.......",
    ".........ABCDAADEDAACehhefaAaaDAAaAaBBBBa.......",
    "........aACCAACDCAAChikkjhhgdBDEBaAAAACC........",
    ".......aBCCBAaaAAAACgklllkkjihDCCAaBCDDCA.......",
    ".......aBAaAAAaACCCDgkllllkkjiaBCDBBAABBA.......",
    "........aaABCCBBDddgikllllkkkihACCAaaaaACBa.....",
    "........aABCBAACBBefkkklllkkkjfcACBAaaABBA......",
    ".......aABBAaaABDDgjkkklllkkkkifBAABAACAa.......",
    "........aaaaAABCDgijkkllllllkkkkighdAABa........",
    "........aaagjjhaBBfjjjkkkkllkkjjkjigBAa.........",
    "........aadgihhiACijjjjkkkkkkkjjigffAa..........",
    ".........afgjjjgACijjjjjjjjjjkjhgeheaa..........",
    ".........aegffhjdBgjjjjjjjjjjkjiigfe............",
    "..........dhfehjAgjllkkihhhiijkhggfg............",
    "...........gighjiiijkllkjijkjkleggh.............",
    "...........ahijjiiijkllkkjkkjkleghg.............",
    "...........Agjjjjiiijkllkkkkjkkhggh.............",
    "...........AAddggihijkllkkkjkkljggf.............",
    "............aaejghijjklllkkjggihgf..............",
    ".............agjjgjjjkllllkkjfefgf..............",
    ".............aijjghjjklllkkkkhgffg..............",
    "..............hijghjjklllkkjjiihgf..............",
    "..............gjjefjjkkkkkkijhhggf..............",
    "..............gijhfgjjkkkkkihhggf...............",
    "..............gijigegjjkkkkjiihgf...............",
    "..............gijjhffeijkkllkihf................",
    "..............gijjiifeegijkkkihf................",
    ".............agijjijjffdefihhha.................",
    "............aNgijjijjiheddeeMaaa................",
    "..........aaaOMhjjjjjjigeeeNMMaaaaa.............",
    ".........aJaaNPNijjijihhffNMMMaKKaaa............",
    "........aKKaaNNPPhjiihhgOOOMMMKKaaaaa...........",
    ".....aaaaKKaaMNOOPPihhNPPOOMMaKKaaaaaaaa........",
    "....aKKKaKKaaMOOOPPLOOMPPOOOMaKaaaKKKKKKaa......",
    "...aKKKKKKKKaaOOPPJJGGHGJOOOaKKaaKKKKaaaaaa.....",
    "..aaaaaKKKKKKaNOPPGNOHHHGOOaKKKaKKKaaaaaaaaa....",
    ".aaaaaaaaaKKKKaNPLGGHOOGGJOaKKKKKaaaaaKKKKKKKa..",
    "aKKKKKaaaaaKKKaaOJGGHGHONJaKKKKKaaaKKKKaaaaaaaa.",
    "aaaaKKKKKaaaJKKaMOGGHIIHGMJKKKaaaKKKaaaaaaaJKKKa",
    "aaaaaaaKKKKaaKKKaOGGONIHHaKKKaaKKJaaaaaaaKKKKKKK",
  ],
};

const ginny = {
  background: "#657e66",
  palette: {
    a: "#200907", b: "#1c1314", c: "#480e05", d: "#731704", e: "#402919", f: "#810807",
    g: "#962505", h: "#633a21", i: "#b33c09", j: "#855431", k: "#d85210", l: "#b06438",
    m: "#ed7621", n: "#99734f", o: "#db7947", p: "#f28b2a", q: "#b9946e", r: "#fba73d",
    s: "#f79b6b", t: "#c2a37e", u: "#ffba84", v: "#dec6a2", w: "#ffd49b", x: "#ffe5b4",
    y: "#fff0ca", z: "#812f18",
  },
  base: [
    ".................ccaaaccddkkigcc................",
    "............aacdidgdcaaaccdiikmrgd..............",
    "...........accgigdggdaacdddgiikrrigd............",
    "..........bcciiggggdccaacdgiggkkkrmic...........",
    ".........accdigdkkmicccaacdgdiiiikmmch..........",
    ".........cagidddrrgddccgcaaadgiiigdiigg.........",
    "........ccdgddddkkkiigcciaaccdgimpkgkkg.........",
    ".......acgddddiddmrrmkgcciccccgmrrmkggdc........",
    ".......acdddgiddiikrrkidckdaddddkrkmidgc........",
    ".......accddddcdiikigdddgoomgcaacmmiiggdc.......",
    "......acdcccdccigigcddgiossomkgaaimigggdc.......",
    "......accccccdggddccggiksuusomkicdmidgigd.......",
    "......cccccccigdcccikiosuuuussokgcgmkdgdgc......",
    ".....bdcccccgdcbcdgiigsuwwwwuusokddmigdggc......",
    ".....adccccdgcbcddddgiuuuwwxwussogdkiiggigd.....",
    ".....cdcbccccadddccdisuuuwxxwwussigdkiikkgd.....",
    ".....dccggcacddaacgmsuuwwwxwuwwuusmddkkkrig.....",
    "....cdciidacaaaaddkssuwwwwmiiwwwssogcdpkrrid....",
    "....ccgigccaaaaddkouuusmgdcdouuwioomcdgrkmid....",
    "....ccigcccaacdgdossokgdikkkouuukccdccgipkmid...",
    "....cdddcagomcaagsssssssooossuuskkiicaggmgpkd...",
    "....cgddcdkimiacossssooogdcaasuuskigcacaidkid...",
    "...cggdccioogidgosssokgdtwdassuuikxcaacgigiid...",
    "...cgddaamokdkiiosssuomvwwdossuwixxccaadikgdd...",
    "...cgddcakskdsoioosuuuoooomsouukosooaaacdkiddd..",
    "...cdddcagosgookoossouwuuwuuuuusousoacaacikgdd..",
    "...cddcdaakusmomoosuwowuuouossusousoaaaaadkkgd..",
    "..cdddcgcaaouusokoouwwwsuuuusswxosooaacaacikgd..",
    "..cdddcidaaakomokosuwwsuususosxxoosmaadcacdiid..",
    "..dgcccidbaaaadomssswxwwuuumgdcgiussacgcacgggd..",
    "..ddccdigdaaaadmmosswxxwuuuusokissssacggcciddd..",
    "..ddccggidaaaadgoosswxxxwuuuuuosssmaaddgddiddd..",
    ".ddccdigkgcaaacdmoosuwxwwuuuuussssgaaddidgicd...",
    ".ddccgmgkgdaaaadgmossuwwwuuuussssoaaadiiciicd...",
    ".dccdiriidgcaaacdiosssuwuuuuusssogaaciikdmgcd...",
    ".dccgikigcgdaaaagdissssuuuuuussskaaadiiidkgcdd..",
    ".dccikgggcgdcaaaigdiossuuuuuusoiaaaagkiidmdcdd..",
    "ddcdiidgcadgcaaaikiddkossuwxwuoaaaadimkdgmdcdc..",
    "dccdigddaadgcaacikmigddkoswwusdaaaagimidgiddgc..",
    "dccdiddcaacigaacikomkgddddkkkdaaaadikrgdiigdicc.",
    "dccdgdcaaacigaadggoookgddddcaaaaacggimdciiidicc.",
    "ccggccaaadggdcajlgosookkidjaaaaacgcikgccggmigdd.",
    "ccidcaaacdigcchvvjmoooolintqaaacgcgiicdaccikmgdc",
    "ccgdaaacdgiccahqvvvlmoolvvvjaacgdiiigddcacdkmidc",
    "cccaacddddcaaaaetxxxxjqxxvnbacdgdikiddddaaccgkid",
    "cdaaaabaaaaaaaaabvxhcfddqteacdggcimgccbeaaaaaagg",
    "caabbaaaaaaaabbbaetadfikdnaadigddikgcaaabaaaaaag",
    "aabbaaaabbbbaaabbaaacfkicaaadiddiigicaabbbbbaaaa",
  ],
};

export const cast = [harry, tom, ginny, ron];
