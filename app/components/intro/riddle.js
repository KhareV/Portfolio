// At 96px the far eye is only ten pixels across. Keep it paired with the
// near eye in each drawing. Seven rows face the light, six sit in shadow.
const eyes = {
  forward: [
    "hhiijjjiihhggffeffgh", "iihhiihgfedccaaacdfh", "jihgfdcqqqubbbcodegh", "kjigefuuuuobbbcofhii", "llkjihhqqqoocofghhij", "llkkjiihhgppgghhiijk", "lllkkkjjjiiiiiijjkkk",
    "hedcccdefA", "ecaaaaccde", "dqpuubbcce", "fquuobboff", "gpppfoofgg", "hgggffgggh",
  ],
  glance: [
    "hhiijjjiihhggffeffgh", "iihhiihgfedccaaacdfh", "jihgfdcqubbbcoqidegh", "kjigefqucbbbcoqqghii", "llkjihhqoocoopfghhij", "llkkjiihhgppgghhiijk", "lllkkkjjjiiiiiijjkkk",
    "hedcccdefA", "ecaaaaccde", "dqubbocqfe", "fqubbcoqfg", "gppfooffgg", "hgggffgggh",
  ],
  down: [
    "hhiijjjiihhggffeffgh", "iihhiiiiiihhggfeefgh", "jiiihhggfeddeeeeffgh", "kjigefdcaaaacccdefhi", "llkjhfquuucbbbcofhij", "llkkjigpppobbboghijk", "lllkkkjjjiiiiiijjkkk",
    "hedcccdefA", "hifggffged", "hgfeedddde", "fdccaaacde", "gfquubbcfg", "hggpobofgh",
  ],
  wide: [
    "hhiiihhggfeeeeddffgh", "iihhgfdccaaaaaaacdfh", "jihgecqqquubbbccdegh", "kjihequuuucbbbcopghi", "llkjhgquuuocccopghij", "llkkjihgppqqppghiijk", "lllkkkjjjiiiiiijjkkk",
    "hedcccccde", "ecacccacde", "dqquubbcce", "fquuubboff", "hgpqqooffg", "hgggffgggh",
  ],
  narrow: [
    "hhiijjjiihhggffeffgh", "iihhiihgfedccaaacdfh", "jiihgfedccaaaacdefgh", "kjigehqquuobbbcoghii", "llkjihhqqpoccoofghij", "llkkjiihhgppgghhiijk", "lllkkkjjjiiiiiijjkkk",
    "hedcccdefA", "ecaaaaccde", "ecccaaccef", "fquuobbcff", "gpppfoofgg", "hgggffgggh",
  ],
  half: [
    "hhiijjjiihhggffeffgh", "iihhhiihhggfgfffffgh", "jiihhhiiihhhggggffgh", "kjihgfedcccccccdefgh", "llkjihgppoocccofghij", "llkkjiihhgppgghhiijk", "lllkkkjjjiiiiiijjkkk",
    "hedcccdefA", "efghhfffed", "dfhhhfffed", "geccccccdf", "gfgfoooegg", "hgggffgggh",
  ],
  closed: [
    "hhiijjjiihhggffeffgh", "iihhhiihhggfgfffffgh", "jiihhhiiihhhggggffgh", "kjigghhhiiihhgggffhi", "llkjhfedcccccddfghij", "llkkjiihgggggghhiijk", "lllkkkjjjiiiiiijjkkk",
    "hedcccdefA", "efghhfffed", "dfhhhfffed", "geghhhhggf", "gfddcccdfg", "hgggffgggh",
  ],
  turn: [
    "hhiijjjiihhggffeffgh", "iihhiihgfedccaaacdfh", "jihgfdcqqubbbcqodegh", "kjigefquucbbbcoqfhii", "llkjihhqqoocofgghhij", "llkkjiihhgppgghhiijk", "lllkkkjjjiiiiiijjkkk",
    "hedcccdefA", "ecaaaaccde", "dqpubbccqe", "fquobbcoff", "gpppfoofgg", "hgggffgggh",
  ],
  dip: [
    "hhiijjjiihhggffeffgh", "iihhiihhhhggfedeeffh", "jihghhgfedccaaacdefh", "kjigefpqquubbbcofhii", "llkjihqquuobbbcohhij", "llkkjiihgpfoofghiijk", "lllkkkjjjiiiiiijjkkk",
    "hedcccdefA", "hfggfffeed", "dccaaaacde", "fquuubbcef", "ggppobbcfg", "hgggffgggh",
  ],
  startled: [
    "hhiiihhggfeeeeddffgh", "iihhgfdccaaaaaaacdfh", "jihgecqqqubbbcqudegh", "kjihequuucbbbcouqghi", "llkjhgquuocccoqpghij", "llkkjihgppqqppghiijk", "lllkkkjjjiiiiiijjkkk",
    "hedcccccde", "ecacccacde", "dquubbbcue", "fquubbcoff", "hgpqqooffg", "hgggffgggh",
  ],
  up: [
    "hhiihggfedcccdddefgh", "iihhgfedcbbbaccddffh", "jihgfecqubbbcqqodegh", "kjigefquoccoouqqghii", "llkjihpqqqqqppfghhij", "llkkjiihhgppgghhiijk", "lllkkkjjjiiiiiijjkkk",
    "hedcccdefA", "ecabbcaced", "dqubbcoqfe", "fquooquqfg", "gppfooffgg", "hgggffgggh",
  ],
};

const brows = {
  calm: [
    "kkkkkkjjjjjllllkkkkk", "kkkkihheddeefhijjjjk", "jihfecCCcccdddefghij", "hgghiiihgfedcCCcdehi", "hiiijjiihggffedccdfi",
    "kkjjihgeeddB", "kjigedcCCcAA", "jhecccdefghA",
  ],
  lift: [
    "kkjihheddeefhijkkkkk", "jihfecCCccddddefhijk", "hgghiiihgfedcCCcdehi", "hiiijjiihggffedccdfi", "hiijjjjjiihhggffeehi",
    "kkjjihgeeddB", "kjigedcCCcAA", "jhecccdefghA",
  ],
  knit: [
    "kkkkkkkkkklllllkkkkk", "kkkkkkiijjjjjkkkkkkk", "jjiihhedddeefhijjijk", "hggdecCCcCcdddefghij", "hiiihhhgfedcCCccdedi",
    "kkjjjiiihgfe", "kjjjiigfdcca", "jhggeccCCdha",
  ],
  alarm: [
    "kkjihgefedddeehijkkk", "jigedcCCcccdccdeghjk", "hgghhhiihgfggfghdegi", "hiijjjiijjjjjihhgfhi", "hiijjjjiijjjjjiihhhi",
    "jjigedccdeda", "ihdccdeeffAA", "hefghhhiigfA",
  ],
  worry: [
    "kkkkkkjjjjjlllkjjjjk", "kkkkjiihhggffeedeehi", "jjihgeeddcccCCccdfhi", "hhgfeddddeeffghiihhi", "hiiijjiiiihhgghhiggi",
    "ihdcccdeeffB", "hddeefghihAA", "hfghiihigghA",
  ],
};

const mouths = {
  still: [
    "llkkkkkkkjjhgffg", "lkkkkkkjjjhhggfg", "kgehiijhhgghhhgf", "iheddeeedddddefh",
    "kjihhgggfffeffgh", "kkjjjjiihhhghhgf", "kkkkkjihhgggghgf", "kkkkkjihgffghigf",
  ],
  smirk: [
    "llkkkkkkkjjhgffg", "lghikkkjjjhhggfg", "keedhijjhhhgheef", "iheddeeedddddefh",
    "kjihhgggfffeffgh", "kkjjjjiihhhghhgf", "kkkkkjihhgggghgf", "kkkkkjihgffghigf",
  ],
  pressed: [
    "llkkkkkkkjjhgffg", "lkkkkkkjjjhhggfg", "kkjjiihhghhhgggf", "jihedddcccccdefg",
    "kjihhggffffffggh", "kkjjjjiihhhghhgf", "kkkkkjihhgggghgf", "kkkkkjihgffghigf",
  ],
  thin: [
    "llkkkkkkkjjhgffg", "lkkkkkkjjjhhggfg", "kjihggfffffffggf", "ihgeddccccccdefh",
    "kjihggnnnnneffgh", "kkjjjjiihhhghhgf", "kkkkkjihhgggghgf", "kkkkkjihgffghigf",
  ],
  open: [
    "llkkkkkkkjjhgffg", "lkkkkkkjjjhhggfg", "kjihgedddddeffgf", "ihecaaabbbbbaedf",
    "kjiecannttacdfgh", "kkjihghhhhhgghgf", "kkkkkjihhgggghgf", "kkkkkjihgffghigf",
  ],
  round: [
    "llkkkkkkkjjhgffg", "lkkkkkkjjjhhggfg", "kkjihgfedddffggf", "jjiihgcbbbacedgh",
    "kkjiihecnncdfggh", "kkjjjihgggghhigf", "kkkkkjihhgggghgf", "kkkkkjihgffghigf",
  ],
  teeth: [
    "llkkkkkkkjjhgffg", "lkkkkkkjjjhhggfg", "kjihggfffffffggf", "ihihedquuqqcdefh",
    "kjigedccccddffgh", "kkjjjjiihhhghhgf", "kkkkkjihhgggghgf", "kkkkkjihgffghigf",
  ],
  shout: [
    "llkkkkkkkjjhgffg", "lkkjiihhgfgghhgf", "kjiedqquuuuqccgf", "ihdcabbbbbbbaedf",
    "kgecaaaaaaaacdfg", "kkgedntttttcdehg", "kkjihdeeeedfghhg", "kkkkjiihhhhigghf",
  ],
  tense: [
    "llkkkkkkkjjhgffg", "lkkkkkkjjjhhggfg", "kkjjiihhghhgihgf", "kjheddccccccdehg",
    "kighggnnnnffffhh", "kkjjjjiihhhghhgf", "kkkkkjihhgggghgf", "kkkkkjihgffghigf",
  ],
  breath: [
    "llkkkkkkkjjhgffg", "lkkkkkkjjjhhggfg", "kjihggfffffffggf", "jihedccaaaccdefh",
    "kiheecnnnnncefgh", "kkjjihhhgggghigf", "kkkkkjihhgggghgf", "kkkkkjihgffghigf",
  ],
};

const nose = [
  "kkkjjjklligg", "kkjjijklljfg", "kkihijklljhe", "kjihjkkllkig",
  "kihffhhijjhg", "kjfecceghhfe", "kkihgffgfeeF", "kkkjihheddfg",
];

// Brows lead some changes of gaze and hold through blinks.
const expressions = {
  listen: [[0, "calm"], [1.1, "lift"], [2.2, "calm"]],
  fear: [[0, "calm"], [1.9, "lift"], [2.6, "knit"]],
  chamber: [[0, "lift"], [1.5, "calm"]],
  lure: [[0, "calm"], [1.85, "knit"]],
  curse: [[0, "knit"], [1.5, "lift"]],
  name: [[0, "calm"], [1.53, "lift"], [2.4, "calm"]],
  introduction: [[0, "calm"], [0.74, "lift"], [1.47, "calm"], [2.86, "lift"], [3.28, "calm"]],
  bargain: [[0, "lift"], [0.88, "calm"], [1.3, "lift"], [1.85, "calm"], [2.38, "knit"]],
  command: [[0, "knit"], [0.22, "calm"], [1.35, "knit"], [1.94, "calm"], [2.37, "knit"]],
  panic: [[0, "alarm"], [0.55, "worry"], [1.26, "alarm"], [1.76, "worry"], [1.97, "alarm"]],
};

export function browPose(line, age) {
  return expressions[line].findLast(([start]) => start <= age)?.[1] ?? "calm";
}

// Catchlights follow the pupils. A lowered lid hides both reflections.
const glints = {
  forward: [52, 67], turn: [51, 66], glance: [50, 65], up: [50, 65],
  wide: [52, 67], startled: [51, 66],
};

export function drawRiddle(paint, brow, gaze, mouth) {
  const pair = eyes[gaze];
  const arch = brows[brow];
  paint(40, 33, arch.slice(0, 5));
  paint(62, 35, arch.slice(5));
  paint(40, 38, pair.slice(0, 7));
  paint(62, 38, pair.slice(7));
  if (glints[gaze]) {
    const [near, far] = glints[gaze];
    paint(near, 40, ["u"]);
    paint(far, 40, ["q"]);
  }
  paint(54, 48, nose);
  paint(49, 56, mouths[mouth]);
  // The jaw pivots below the ear. Only the chin moves over the neck shadow.
  const drop = mouth === "shout" ? 2 : mouth === "open" || mouth === "round" ? 1 : 0;
  if (drop) {
    paint(40, 64 + drop, [
      "gjjkkkkjiihg", "feijkkllkihf", "feegijkkkihf", "jffdefihhha",
    ], 2);
  }
}
