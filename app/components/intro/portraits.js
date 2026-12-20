// Mouth keys are relative to each text box. Hold the last pose through
// punctuation and use the same keys on the small figure in the room.
const deliveries = {
  gate: [
    // Open... Come on, open!
    [0.05, "round"], [0.24, "pressed"], [0.36, "open"], [0.49, "thin"], [0.62, "still"],
    [1.04, "open"], [1.2, "pressed"], [1.32, "open"], [1.5, "thin"], [1.61, "breath"],
    [1.73, "round"], [1.94, "pressed"], [2.03, "shout"], [2.22, "open"], [2.31, "thin"],
    [2.42, "pressed"], [2.68, "breath"],
  ],
  rescue: [
    // Ginny, it’s Harry. Squeeze my hand.
    [0.04, "open"], [0.19, "thin"], [0.28, "teeth"], [0.43, "still"],
    [0.61, "open"], [0.74, "teeth"], [0.88, "open"], [1.03, "thin"],
    [1.12, "teeth"], [1.26, "breath"], [1.54, "teeth"], [1.66, "round"],
    [1.76, "teeth"], [1.91, "pressed"], [2.02, "open"], [2.16, "thin"],
    [2.3, "open"], [2.49, "thin"], [2.59, "still"],
  ],
  challenge: [
    // She’s barely breathing!
    [0.05, "teeth"], [0.2, "pressed"], [0.29, "open"], [0.46, "thin"],
    [0.53, "teeth"], [0.66, "pressed"], [0.77, "open"], [0.89, "teeth"],
    [1.02, "open"], [1.15, "thin"], [1.27, "breath"],
    // What did you do to her?
    [1.52, "round"], [1.61, "open"], [1.74, "thin"], [1.84, "open"],
    [1.97, "teeth"], [2.04, "round"], [2.17, "thin"], [2.28, "round"],
    [2.47, "teeth"], [2.53, "round"], [2.65, "thin"], [2.76, "shout"],
    [2.94, "open"], [3.03, "thin"], [3.15, "pressed"],
  ],
  confession: [
    [0.06, "open"], [0.2, "thin"], [0.3, "round"], [0.44, "thin"],
    [0.52, "open"], [0.62, "thin"], [0.7, "open"], [0.86, "still"],
    [1.06, "open"], [1.2, "thin"], [1.28, "open"], [1.42, "still"],
    [1.62, "open"], [1.76, "thin"], [1.86, "open"], [2, "thin"],
    [2.08, "open"], [2.2, "thin"], [2.3, "open"], [2.46, "still"],
  ],
  comfort: [
    // I know. I found it. Come on. I’ve got you.
    [0.06, "open"], [0.2, "thin"], [0.29, "round"], [0.46, "still"],
    [0.61, "open"], [0.76, "teeth"], [0.85, "open"], [0.98, "thin"],
    [1.07, "open"], [1.21, "smile"], [1.62, "open"], [1.76, "pressed"],
    [1.88, "round"], [2.05, "still"], [2.2, "open"], [2.33, "teeth"],
    [2.43, "open"], [2.55, "thin"], [2.65, "round"], [2.81, "smile"],
  ],
  introduction: [
    // She wrote to me, Harry.
    [0.12, "teeth"], [0.23, "thin"], [0.35, "round"], [0.55, "thin"],
    [0.65, "round"], [0.78, "pressed"], [0.88, "teeth"], [1.08, "still"],
    [1.33, "open"], [1.51, "thin"], [1.62, "teeth"], [1.8, "still"],
    // I wrote back.
    [2.28, "open"], [2.42, "thin"], [2.51, "round"], [2.73, "pressed"],
    [2.91, "open"], [3.08, "thin"], [3.21, "still"], [3.39, "smirk"],
  ],
  bargain: [
    [0.08, "open"], [0.22, "thin"], [0.33, "teeth"], [0.46, "thin"],
    [0.55, "round"], [0.71, "open"], [0.82, "thin"], [0.93, "teeth"],
    [1.11, "still"], [1.35, "smirk"], [1.69, "teeth"], [1.82, "thin"],
    [1.92, "open"], [2.08, "pressed"], [2.2, "teeth"], [2.39, "round"],
    [2.55, "thin"], [2.65, "open"], [2.82, "teeth"], [2.96, "smirk"],
  ],
  command: [
    // Basilisk... Leave the girl. Take him.
    [0, "pressed"], [0.12, "open"], [0.29, "teeth"], [0.4, "thin"],
    [0.51, "open"], [0.61, "teeth"], [0.79, "pressed"],
    [1.23, "teeth"], [1.43, "thin"], [1.53, "open"], [1.66, "thin"],
    [1.77, "round"], [1.96, "thin"], [2.09, "pressed"],
    [2.4, "teeth"], [2.48, "open"], [2.65, "thin"], [2.76, "open"], [2.9, "pressed"],
  ],
  panic: [
    [0, "round"], [0.22, "breath"], [0.33, "tense"], [0.42, "open"],
    [0.57, "thin"], [0.73, "open"], [0.92, "thin"], [1.04, "teeth"],
    [1.19, "breath"], [1.37, "pressed"], [1.47, "round"], [1.61, "open"],
    [1.76, "thin"], [1.89, "teeth"], [2, "shout"], [2.22, "pressed"], [2.34, "breath"],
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
  gate: 0.72, rescue: 1.38, challenge: 1.34, confession: 0.95, comfort: 1.42,
  introduction: 2.04, bargain: 1.22, command: 0.99, panic: 1.34,
};

// Hold a gaze through a phrase. Changes of direction mostly happen during
// a blink, when the pupil can move without sliding across the whole eye.
const looks = {
  gate: [
    [0, "forward"], [0.23, "up"], [0.72, "glance"], [1.18, "turn"],
    [1.24, "forward"], [1.82, "narrow"], [2.54, "forward"],
  ],
  rescue: [
    [0, "down"], [0.78, "dip"], [1.38, "wide"], [1.9, "forward"],
    [1.99, "dip"], [2.06, "down"],
  ],
  challenge: [
    [0, "down"], [0.9, "dip"], [0.97, "forward"], [1.04, "wide"],
    [1.34, "narrow"], [2.33, "forward"], [2.77, "narrow"],
  ],
  comfort: [
    [0, "down"], [0.58, "dip"], [1.42, "forward"], [2.08, "dip"], [2.18, "down"],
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

export const cast = [harry, tom, ginny];
