// Mouth keys are relative to each text box. Hold the last pose through
// punctuation and use the same keys on the small figure in the room.
const deliveries = {
  gate: [
    [0.05, "open"], [0.22, "thin"], [0.36, "open"], [0.52, "still"],
    [1.05, "open"], [1.22, "thin"], [1.32, "open"], [1.5, "still"],
    [1.72, "open"], [1.9, "thin"], [2.02, "open"], [2.3, "pressed"],
  ],
  rescue: [
    [0.04, "open"], [0.18, "thin"], [0.28, "open"], [0.42, "still"],
    [0.62, "open"], [0.74, "thin"], [0.86, "open"], [1, "thin"],
    [1.1, "open"], [1.26, "still"], [1.62, "thin"], [1.72, "open"],
    [1.92, "thin"], [2.04, "open"], [2.18, "thin"], [2.3, "open"], [2.5, "pressed"],
  ],
  challenge: [
    [0.05, "open"], [0.2, "thin"], [0.3, "open"], [0.44, "thin"],
    [0.52, "open"], [0.66, "thin"], [0.76, "open"], [0.92, "thin"],
    [1, "open"], [1.2, "pressed"], [1.55, "open"], [1.7, "thin"],
    [1.8, "open"], [1.93, "thin"], [2.02, "round"], [2.18, "thin"],
    [2.28, "round"], [2.44, "thin"], [2.52, "open"], [2.64, "thin"],
    [2.74, "open"], [2.98, "pressed"],
  ],
  confession: [
    [0.06, "open"], [0.2, "thin"], [0.3, "round"], [0.44, "thin"],
    [0.52, "open"], [0.62, "thin"], [0.7, "open"], [0.86, "still"],
    [1.06, "open"], [1.2, "thin"], [1.28, "open"], [1.42, "still"],
    [1.62, "open"], [1.76, "thin"], [1.86, "open"], [2, "thin"],
    [2.08, "open"], [2.2, "thin"], [2.3, "open"], [2.46, "still"],
  ],
  comfort: [
    [0.06, "open"], [0.2, "thin"], [0.28, "round"], [0.44, "still"],
    [0.62, "open"], [0.76, "thin"], [0.84, "open"], [0.98, "thin"],
    [1.06, "open"], [1.2, "smile"], [1.6, "thin"], [1.68, "open"],
    [1.82, "thin"], [1.9, "round"], [2.04, "still"], [2.2, "open"],
    [2.34, "thin"], [2.42, "open"], [2.56, "thin"], [2.64, "round"], [2.8, "smile"],
  ],
  introduction: [
    [0.12, "thin"], [0.35, "round"], [0.57, "thin"], [0.76, "still"],
    [0.88, "thin"], [1.12, "still"], [1.35, "open"], [1.53, "thin"],
    [1.8, "still"], [2.33, "thin"], [2.51, "round"], [2.76, "still"],
    [2.93, "open"], [3.08, "thin"], [3.21, "still"], [3.39, "smirk"],
  ],
  bargain: [
    [0.08, "thin"], [0.27, "open"], [0.42, "thin"], [0.66, "round"],
    [0.82, "thin"], [1.11, "still"], [1.35, "smirk"], [1.74, "thin"],
    [1.9, "open"], [2.08, "still"], [2.21, "thin"], [2.42, "round"],
    [2.59, "open"], [2.77, "thin"], [2.92, "still"],
  ],
  command: [
    [0, "pressed"], [0.2, "open"], [0.4, "thin"], [0.79, "pressed"],
    [1.33, "thin"], [1.63, "round"], [1.84, "thin"], [2.09, "pressed"],
    [2.48, "open"], [2.65, "thin"], [2.9, "pressed"],
  ],
  panic: [
    [0, "round"], [0.26, "pressed"], [0.42, "open"], [0.57, "thin"],
    [0.73, "open"], [0.9, "thin"], [1.15, "pressed"], [1.49, "round"],
    [1.69, "thin"], [1.86, "pressed"], [2, "shout"], [2.26, "pressed"],
  ],
};
export function lipPose(delivery, age) {
  return deliveries[delivery].findLast(([time]) => time <= age)?.[1] ?? "still";
}
// The figure in the room moves its lips on every voiced key.
export function voiced(pose) {
  return pose === "thin" || pose === "round" || pose === "open" || pose === "shout";
}
export const blinkTimes = {
  gate: 0.72, rescue: 1.38, challenge: 1.34, confession: 0.95, comfort: 1.42,
  introduction: 2.04, bargain: 1.22, command: 0.99, panic: 1.34,
};

// Hold a gaze through a phrase. Changes of direction mostly happen during
// a blink, when the pupil can move without sliding across the whole eye.
const looks = {
  gate: [[0, "forward"], [0.72, "glance"], [1.32, "forward"], [1.91, "narrow"]],
  rescue: [[0, "down"], [1.38, "wide"], [2.08, "down"]],
  challenge: [[0, "down"], [1.04, "forward"], [1.34, "narrow"], [2.61, "forward"]],
  comfort: [[0, "down"], [1.42, "forward"], [2.2, "down"]],
  introduction: [[0, "forward"], [0.92, "down"], [2.04, "forward"], [3.21, "narrow"]],
  bargain: [[0, "narrow"], [1.22, "forward"], [2.42, "narrow"]],
  command: [[0, "glance"], [0.99, "down"], [2.09, "forward"], [2.48, "narrow"]],
  panic: [[0, "wide"], [0.79, "down"], [1.34, "wide"]],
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
  background: "#856f90",
  palette: {
    a: "#0d090f", b: "#11080a", c: "#341819", d: "#662812", e: "#95411f", f: "#be6034",
    g: "#e48250", h: "#f9a56d", i: "#ffbc81", j: "#ffdda1", k: "#fff0be", l: "#834124",
    m: "#d15a3a", n: "#8a2321", o: "#265041", p: "#cfaf86", q: "#fff4d5", s: "#f8e5c4",
    u: "#beae94", v: "#908173", w: "#a74e37", A: "#05050b", B: "#100f1c", C: "#201f30",
    D: "#423d59", E: "#635a78", G: "#852022", H: "#b52b19",
  },
  base: [
    ".....................BBAAAABB...................",
    "...............BBBAAAAAAABBBAABB....B...........",
    ".............BAAAAAAAACCCCCCCBBAAAABA...........",
    "........BBBAAABBBAAAAABCCDDDCCBCBAAAAAB.........",
    "..........AAAAABCCBAABBCDCBCCDBBCBBAAABBB.......",
    "........BAAAABBBBCBABBCBBABAAABCCBBBAAAAA.......",
    ".......BAABCCCBBAAACCCBAAAABABBBCCBBAAAAAAB.....",
    "......BABBCCDDEECBBCCCBABBAAAABBDCCBAAAAAAAB....",
    "....BBAAABCCDDCBBBCBBBAAAABAABABBDCCBAABAAAA....",
    "......BAABBCCBABBBAAABBAAAAAAABABBCCBBABAAAB....",
    "....BAAABBBAABBAAAABBBCAABAAAABBAABCBBABAAAAB...",
    "...BAAABBBAAABAAAAABCCBABBCCBBBBAAABBBBBBBAAAB..",
    "...BAABBAABAABBBABBBCBBCBBCCBBABBBAABBBAAAAAA...",
    "..BAAABBAAAAABBABBBBBAABBCCBABBBAAAAAABBAAAAB...",
    "....BAAAAAAAAAAABBBAAAABCBBBcABBBBABBAABAAAAAB..",
    "...BAAAAAAAABBAAAAAABBABBBAAdlAABBBABABBBBAAAA..",
    "...AAAAAAAABBBAAAAABBAABAehggfghAAAABABAAAAABA..",
    "...AAAAAAABBAAAAABBAAAAAghhiimjghAABAAABAAAAB...",
    "..BAAAAAAAAAAAABAldAABceiiiimjiigcAABAAABABAAB..",
    "..BAAAAAAAAAAAAAegcdcefiijjmmmjjigceAABAAAABA...",
    "....AAAAAAAAAAAdfggedcccdhijmjjgicccdAAABAAAA...",
    "...BAAAAAAAAAABffgcaAAAAacghmiihhhdccdeABAAA....",
    "...BAAAAAAABAAAggcaafghhfcaacihhgcaAaaacfBBAB...",
    "....BAAAchhglAAccaaghhiihhgfacghgaaghhhaaaBA....",
    "....BAAghijigeaaaaagfdccccdlcaccaafdccclcaBA....",
    ".....AdfghfehiddaaaflpqbboogcAAAAafpqbbgcaB.....",
    "....BAeghdegghlggaahiqpbboihcalgcaiqbbohcaA.....",
    "......Aghffghggggcahiiippphhcaigcahippigca......",
    "......Begghiiigghhcaiiijjjicaijiicaighcaa.......",
    ".......cehhhgiiigghcaiihhicahjjkigcaaaaca.......",
    ".......Bcdegffghhgiicaaaaacghijkjighgfee........",
    "........cdcddffgggijhgcclghihhijjihggfee........",
    "........Acddeeffggijkkjjjihfdefgihhggfe.........",
    "........BABAacdefgiijkkjiiiiihhhhhihgf..........",
    "..........BAAccdeefgghhijjiihhhhihihgf..........",
    "..........BBAAcdeefgfghhigcbbbcghhggf...........",
    "............AAAcdeefefghiihhhhiihgggf...........",
    ".............AAcdeeeeefgiihggghhhggf............",
    "...............ccdeeeefghhijjiihhgf.............",
    "...............cdddcddeefghiiiihgf..............",
    "..............ddeedccdddfghiiihgee..............",
    ".............Bdfffeedddddeefgfedd...............",
    "...........AAAvuhgfffededccddeevva..............",
    ".........AAAAAuvsshhggffffeeevuussAA............",
    ".......BAAAAGGAuvssihgggghhuusssvGGGAAB.........",
    "....BAAAAAAGHGHGAvusihhhghuusssvGHGGAAAAAB......",
    "..BAAAAAAAGGHGGHHAuusvvuuvvussscHGGGAAAAAAABB...",
    "BAAAAAAAAGGGGGGHGGAuvvGnHHGvsvcHHGGAAAAAAABBAAA.",
  ],
};

const tom = {
  background: "#1667a3",
  palette: {
    a: "#030404", b: "#150500", c: "#39270e", d: "#262b21", e: "#6b1101", f: "#0d4268",
    g: "#044476", h: "#903604", i: "#6c4927", j: "#5a4c38", k: "#456067", l: "#a85215",
    m: "#9c5528", n: "#677b77", o: "#c9713c", p: "#b47558", q: "#8c8d7b", r: "#f29c69",
    s: "#fdb47e", t: "#fed39f", u: "#d1d8cc", v: "#fff2c4", w: "#5e2a17", x: "#cd7853",
    y: "#ec9870",
  },
  base: [
    "................................",
    "...........gdadbccjjcf..........",
    ".........gabcbbccccjjjcf........",
    ".......fddbbcbbbbbbbcbbdfjj.....",
    "......gdjjbbbcbbccbbbbbbbcj.....",
    "......djjccbbccbbbbbbcbjbjcf....",
    "......cjccjcbelohhcbcjccjbjd....",
    ".....gccbbcbeooroolcbjjbjcjf....",
    ".....dcjbbbbhrrrrrrlbcjccbcdf...",
    ".....dbcbbcilrtttttrlbccbbbdd...",
    ".....dbbbbchottvvvvvtrleccag....",
    ".....djbbciortvvvvvvvtrohca.....",
    ".....dihechostvvvvvvvvtrccg.....",
    ".....gdmlclrrsrhieosvvvtol......",
    "......gphclrrsstohiirtohhh......",
    ".......thoorrroohcchrtiicp......",
    ".......rlrorrrohucclstlqcp......",
    ".......prroorrrrrroortoook......",
    ".......kpoolrstttttsrtrsok......",
    ".........molotvvtttrrvtrm.......",
    ".........eooltvvttshoslr........",
    ".........clolsvttttsssro........",
    "..........moosvttssssssr........",
    "..........eoorttttstssoo........",
    "..........eloosttttsssrm........",
    "..........melorstttttpk.........",
    "..........mlelorssvvtm..........",
    "........ggholeeeooooec..........",
    ".......ddqmoollmquuqcbdfg.......",
    ".....gaccuqprooquuuqdabaaafg....",
    "...gaaadcuuqjjjuuuqdabbbbbaagg..",
    ".gaaaabccuuqjjjuuqdabbbbbbbbaag.",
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
