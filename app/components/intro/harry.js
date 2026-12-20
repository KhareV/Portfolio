// Harry is the supplied portrait on the 96px canvas, keyed to its own palette.
// Each pose is a stamp of only the cells it changes, built from the drawing's
// own cells: the iris block slides across the whites, the lid skin and lash
// line come down over the eye, the brow masses shift a row, and the lips are
// redrawn from their own lip, gap and skin tones while the jaw below them
// drops. Stamps are [x, y, rows] at one cell per pixel; a space keeps the base.

const eyes = {
  forward: null,
  turn: [50, 48, [
    "aa ibb",
    "eab MH",
    "icdsMH             diaa",
    "yilwNO            aa Cx",
    "                  bccHx",
    "                  iduNE",
  ]],
  glance: [48, 48, [
    "aaailcbb",
    "eabaSQMH",
    "icdsQQMH          adikeaa",
    "yilwBINO           aa FCx",
    "                  bccQQHx",
    "                  idu QNE",
  ]],
  up: [52, 49, [
    "icds",
    "QQMH",
    "BINO              bcc",
    "                 Qidu",
    "                  QNE",
  ]],
  wide: [47, 46, [
    "iwB uiid l",
    " lcbbaaa",
    " DMSQe ba         lhabde ww",
    "                   keaaadi",
    "                   axFC aa",
    "",
    "                      Q",
  ]],
  narrow: [48, 50, [
    "BBINyilw",
    "LJJBwqsB",
    "                     Q",
    "                  IIBwsuD",
    "                  Bww wB",
  ]],
  dip: [48, 48, [
    "yGEEBwo",
    "lcbba ai",
    "                  lqqwwql",
    "                  keaa di",
    "                     Q",
  ]],
  down: [48, 48, [
    "yGEEBwo",
    "lcbaa ib",
    "   eabaH          lqqwwql",
    "   yilwO          keaadi",
    "                     aaax",
    "                     bccE",
  ]],
  half: [48, 48, [
    "yGEEBwo",
    "lcbaa ib",
    "   eabaH          lqqwwql",
    "   yilwO          qwwyywq",
    "                  keaadia",
    "                     bccE",
  ]],
  closed: [48, 48, [
    "yGEEBwo",
    "wBEEuiid",
    "lcbaaaai          lqqwwql",
    "                  qwwyywq",
    "                  wyyzzyw",
    "                  keaaaad",
  ]],
};

const brows = {
  steady: null,
  lift: [44, 40, [
    "Lylllll OO",
    "ibbaaaaabcczP",
    "OOLIoi  aaaae",
    "LJGslc     ba",
    "    yGEEBwoii          Kxieaacl",
    "                       hbaa  aa",
    "                       d",
    "                       baclqqld f",
  ]],
  knit: [51, 42, [
    "IOORRR",
    " bcczP",
    "    ae",
    "aaa b           DPPPO",
    "                Kxie",
    "                h",
    "                dbaaa",
  ]],
  worry: [51, 41, [
    "abcczP",
    " aaaae",
    "    ba",
    "EBwoii          Kxiea",
    "                hbaa",
    "                d",
    "                baclq",
  ]],
};

const mouths = {
  still: null,
  pressed: [60, 71, [
    "dddd",
  ]],
  thin: [60, 71, [
    "d  d",
  ]],
  breath: [63, 71, [
    "d",
  ]],
  open: [40, 71, [
    "                aaaa",
    "              Gdaaaaaaaad",
    "               Gdbilllibd LJG",
    "LL      OO     IEGJBywB  LLJG",
    "        OO    OO JJLLLGGLLJI",
    "IILLLL        OLLE lilyB JIt",
    "wz               Gylioz JIG",
    "osIIJJLL  OOOOLJJByzyzEIJIv",
    "llqzEILL  OOOOLLJOLJLJIIIG",
    "yo lozIILLL PPRRRRPP  LLI",
    "Bzoo  IILLLLPPRRRRPP   L",
    "JGzs  oyzJJLLLOOPPOOOOOJ",
    "  Gyq  l yBJLLOOPPOOOOL",
    "LL JzqqqllllBEJJJJJGGEo",
    "      qqllll",
  ]],
  round: [43, 70, [
    "           OGBodb   qGL",
    "           OGqbaa  biGL",
    "             GdaaaadJL",
    "             IG BywBJ  LJG",
    "     OO     OJJJLLLGGLLJI",
    "           O LE   lyB JIt",
    "LLL         L G lioz   G",
    "            J ByzyzE JIv",
    "IJJLL  OOOOLLJOLJLJII G",
    "zEI                  I",
    "lozIILLL PPRRRRPP  LL",
    "o  oyzJJL          OJ",
    "s   l yBJLLOOPPOOOOL",
    "yq       BEJJJJJGGEo",
    "Jzqqqllll",
  ]],
  teeth: [43, 71, [
    "              MQSSQMd",
    "           Gdaaaaaaaad",
    "            IEG BywBBJ LJG",
    "     OO     OJJJLLLGGLLJI",
    "           O LE   lyB JIt",
    "LLL         L G lioz   G",
    "            J ByzyzE JIv",
    "IJJLL  OOOOLLJOLJLJII G",
    "zEI                  I",
    "lozIILLL PPRRRRPP  LL",
    "o  oyzJJL          OJ",
    "s   l yBJLLOOPPOOOOL",
    "yq       BEJJJJJGGEo",
    "Jzqqqllll",
  ]],
  shout: [39, 71, [
    "                  MQSSQMd",
    "               Gdaaaaaaaad",
    "               Gdaaaaaaaad LJG",
    " LL      OO     Gdbi l ibdLLJG",
    "I        OO    OIE JBywBB LLJG",
    "BIILLLL  OO    OO JJLLLGGLLJI",
    " wz LLL        O LEylilyBJJIt",
    "qosIIJJLL  OOOOLLJGyliozIJIG",
    " llqIJJLL  OOOOLJJByzyzEIJIv",
    "yyo zEIILLLOOOOLLJOLJLJIIIG",
    "GBzolozIILLLLPPRRRRPP   LI",
    "LJGzo  oILLLLPPRRRRPPOOLL",
    "   Gsq  yzJJLLLOOPPOOOOOJ",
    " LL yqqqllyBJLLOOPPOOOOL",
    "    JzqqqllllBEJJJJJGGEo",
    "        qllll",
  ]],
  smile: [54, 70, [
    "i          i",
    "Gq lda   dq",
  ]],
};

// The brows lead each change of focus and hold through a blink.
const expressions = {
  gate: [[0, "steady"], [0.55, "lift"], [1.07, "steady"], [1.68, "knit"], [2.61, "steady"]],
  rescue: [[0, "worry"], [1.28, "lift"], [1.95, "worry"], [2.55, "steady"]],
  challenge: [[0, "worry"], [0.83, "lift"], [1.23, "knit"], [2.27, "steady"], [2.66, "knit"]],
  comfort: [[0, "worry"], [1.59, "steady"], [2.1, "worry"]],
};

export function harryBrow(line, age) {
  return expressions[line].findLast(([start]) => start <= age)?.[1] ?? "steady";
}

export function drawHarry(paint, brow, gaze, mouth) {
  for (const stamp of [brows[brow], eyes[gaze] ?? eyes.forward, mouths[mouth] ?? mouths.still]) {
    if (stamp) paint(stamp[0], stamp[1], stamp[2]);
  }
}
