// The eyes use a fixed patch inside each rim. The far eye sits two
// rows lower. The brow and mouth stamps use [x, y, rows] on the same
// 96px grid, with spaces leaving the original artwork visible.
const eyes = {
  forward: [
    ["wBEuiidi", "lcbaaaai", "DMSQeabH", "HQQQbacH", "BBINidwO", "LJJBwqsB"],
    ["keaaaadi", "aFCQaabH", "xHQQbacH", "ENQQidul", "IIBwsuDb"],
  ],
  turn: [
    ["wBEuiidi", "lcaaaabi", "DMSaabQH", "HQQbacQH", "BBNidwNO", "LJJBwqsB"],
    ["keaaaadi", "aFCaabQH", "xHQbacQH", "ENQidull", "IIBwsuDb"],
  ],
  glance: [
    ["wBEuiidi", "lbaaaaci", "DMabeSQH", "HQbacQMH", "BBidwINO", "LJJBwqsB"],
    ["keaaaadi", "aFaabQQH", "xHbacQQH", "ENiduQul", "IIBwsuDb"],
  ],
  up: [
    ["wBEuiidi", "lcbaaaai", "DMSQbacH", "HQQQiduH", "BBINNINO", "LJJBwqsB"],
    ["keaaaadi", "aFCQbacH", "xHQQiduH", "ENQQQNul", "IIBwsuDb"],
  ],
  wide: [
    ["lcbaaaai", "DMSQeabH", "HSSSaabQ", "HQQQbacH", "BHNQiduN", "LJJBwqsB"],
    ["kFQQaabH", "aMSSaabQ", "xHQQbacH", "ENQQiduH", "IIBwsuDb"],
  ],
  narrow: [
    ["yGEEBwoi", "wBEEuiid", "lcbaaaai", "HQQQbacH", "BBIyuuwO", "LJJBwqsB"],
    ["lqqwwqll", "keaaaadi", "xHQQbacH", "EByyuuwl", "IIBwsuDb"],
  ],
  dip: [
    ["wBEuiidi", "lcbaaaai", "DMSdaabH", "HQQbacQH", "BBNbidwO", "LJJBwqsB"],
    ["keaaaadi", "aFCaabQH", "xHQbacQH", "ENQiduHl", "IIBwsuDb"],
  ],
  down: [
    ["yGEEBwoi", "wBEuiidi", "lcbaaaai", "SMSaabeQ", "BNQbacQO", "LJJiduBB"],
    ["lqqwwqll", "keaaaadi", "xHQaabQH", "ENQbacQl", "IIBiduDb"],
  ],
  soft: [
    ["wBEuiidi", "lcbbaaai", "DMSQeabH", "HNQQbacH", "BBIyuwwO", "LJJBwqsB"],
    ["keaaaadi", "aFCQaabH", "xHQQbacH", "ENByuuwl", "IIBwsuDb"],
  ],
  half: [
    ["yGEEBwoi", "wBEEuiid", "lcbaaaai", "HNQbacQO", "BBIyuuwO", "LJJBwqsB"],
    ["lqqwwqll", "qwwyywql", "keaaaadi", "ENQbacQl", "IIBwsuDb"],
  ],
  closed: [
    ["yGEEBwoi", "wBEEuiid", "wBEEBwoi", "lcbaaaai", "BBIyuuwO", "LJJBwqsB"],
    ["lqqwwqll", "qwwyywql", "wyyzzywl", "keaaaadi", "IIBwsuDb"],
  ],
};

// The upper rims start at rows 44 and 47. Keep each arch just above
// its rim and let the inner ends move by one pixel with the expression.
const brows = {
  steady: [
    ["LJJGzwqoBIOOR", "JzlhebbbecpGO", "BqoDGIIyoqlDG"],
    ["DPPPOsqq", "Kxkcebel", "hkoqwuic"],
  ],
  lift: [
    ["JGohcebeclzOR", "BolkzqqlolhDO", "OJGLJOOPOLJGI"],
    ["DKkcebcl", "KGzoqohh", "hkqzzyic"],
  ],
  knit: [
    ["LJJJGzGIOOORR", "JzleebbehlzGO", "OJIwBokheehDG"],
    ["DPPPOsqq", "KGIwoeel", "hceehlic"],
  ],
  worry: [
    ["LJJJGLzoohkGR", "JGolebbbeelDO", "BqokzGIJLGGIO"],
    ["DhkoxIqq", "Klhebeel", "hkwzzwic"],
  ],
  gentle: [
    ["LJJJGBqqzIORR", "JGoleceeehzGO", "BqopGIJzBqlDI"],
    ["DPPPOsqq", "Kxkceehl", "hkqwusic"],
  ],
};

const mouths = {
  still: null,
  pressed: [53, 70, [
    "OGBBzwwwwyyBGL",
    "IGzoiddddioyGL",
    "OOIEGJBywBBJLL",
  ]],
  thin: [53, 70, [
    "OGBziooooiwBGL",
    "IqoibaaaabioGL",
    "OOIEGJBywBBJLL",
  ]],
  breath: [53, 70, [
    "OGBGyoiiddqGGL",
    "IGqoldaaadiwGL",
    "OOIEGBwwwBBJLL",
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
  smile: [53, 70, [
    "OGqGJJJJGGyGGL",
    "IGoidlllidoGGL",
    "OOIEwiddiwBJLL",
    "OOOJJJBBBGGLLJ",
  ]],
};

// Hold his concern through the blink. The change of focus in the
// challenge comes before he addresses Tom directly.
const expressions = {
  remember: [[0, "lift"], [0.58, "steady"], [1.4, "worry"]],
  why: [[0, "knit"], [1.32, "lift"], [2.45, "knit"]],
  realise: [[0, "knit"], [0.92, "steady"], [2.1, "lift"]],
  parents: [[0, "lift"], [0.64, "worry"], [1.8, "knit"]],
  mother: [[0, "worry"], [1.3, "knit"]],
  understand: [[0, "lift"], [1.13, "gentle"]],
  gate: [[0, "steady"], [0.2, "lift"], [1.05, "steady"], [1.65, "knit"]],
  rescue: [[0, "worry"], [2.54, "gentle"]],
  challenge: [[0, "worry"], [0.96, "lift"], [1.3, "knit"]],
  comfort: [[0, "worry"], [0.54, "gentle"]],
};

export function harryBrow(line, age) {
  return expressions[line].findLast(([start]) => start <= age)?.[1] ?? "steady";
}

export function drawHarry(paint, brow, gaze, mouth) {
  const [near, far] = eyes[gaze] ?? eyes.forward;
  const [nearBrow, farBrow] = brows[brow];
  paint(44, 41, nearBrow);
  paint(67, 44, farBrow);
  paint(48, 47, near);
  paint(66, 50, far);
  // His quiet vowels use the one-row jaw drop, with the teeth covered.
  const quiet = brow === "gentle" && mouth === "open";
  const stamp = quiet ? mouths.teeth : mouths[mouth];
  if (stamp) paint(...stamp);
  if (quiet) paint(54, 71, ["Gqobaaaabio", "IGqdidddiqG"]);
}
