// One character per LCD pixel. Each set turns from the nape to full face.
// The last row sits at the chin. E and M are the moving eyelid and lip.
// w marks a catchlight, g and i the irises, r the glasses and p the cheeks.
const hair = [
  { x: "#05030b", h: "#171421", l: "#383247" },
  { x: "#15121b", h: "#292330", l: "#504355" },
  { x: "#622324", h: "#b1431e", l: "#e87932" },
  { x: "#621410", h: "#ce3910", l: "#ff9429", a: "#ffd06c" },
];
const skin = [
  { s: "#894636", t: "#d28a60", f: "#ffcb94", r: "#271827", v: "#b35232", M: "#854034" },
  { s: "#986555", t: "#d29b7b", f: "#f5d6b5", M: "#79473e" },
  { s: "#aa543c", t: "#e59a6b", f: "#ffe1ab", p: "#bd623f", M: "#a03d32" },
  { s: "#a74a28", t: "#f29054", f: "#ffcd96", p: "#cd6835", M: "#873015" },
];

const harry = [
  [
    "....xxxxx.xx.",
    "..xxhhhhhxxx.",
    ".xhhlhhllhhx.",
    ".xhlhhhhhxhx.",
    "xxhhhxhxhhhhx",
    ".xhxhxhhhxhx.",
    ".xhhxhhhhxx..",
    "..xxhhxhhxx..",
    "..txxhxxhxs..",
    "..sxxxxxxxs..",
    "...xshxxsx...",
    "....xsssx....",
    ".....sss.....",
  ],
  [
    "....xxxxx.xx.",
    "..xxhhhhhxxx.",
    ".xhhllhhhxhx.",
    ".xhllhhhhhxx.",
    "xxhhhhxhxhxhx",
    ".xhhhxhxxhxx.",
    ".xhxhxxxxttx.",
    ".xxhhxxxtsxt.",
    "..xhxxxxsss..",
    "..xxxxxxstt..",
    "...xhxxsst...",
    "....xxsst....",
    ".....sss.....",
  ],
  [
    "....xxxxx.xx.",
    "..xxhhhhhxxx.",
    ".xhhllhhhxhx.",
    ".xhllhhhhhhxx",
    "xxhhhhxhxhxx.",
    ".xhhhxxtxftx.",
    ".xhxhxtsrrrx.",
    ".xxhhxsrwEfr.",
    "..xxtsxrtgfr.",
    "..xxsstrrrtf.",
    "...xxsttfMM..",
    ".....stfft...",
    "......sst....",
  ],
  [
    "....xxxxx.xx.",
    "..xxhhhhhxxx.",
    ".xhhllhhhxhx.",
    "xxlhhhhhhhhxx",
    ".xhhhxxhxtxx.",
    ".xhhxstffvtx.",
    ".xhxtsrrrtrr.",
    ".xxtrwEfrxwEr",
    ".xtsrtgfrtfgr",
    "..xssrrrftrr.",
    "...xsttfMMft.",
    "....stffffs..",
    ".....sssts...",
  ],
  [
    "....xxxxx.xx.",
    "..xxhhhhhxxx.",
    ".xhhlhhllhhx.",
    "xxhhhhhhhhhxx",
    ".xhxhxtxhxhx.",
    ".xxtxfftvtfx.",
    ".xxrrrtrrrxx.",
    ".xrwEfrfEwrx.",
    ".srfgfrfgfrs.",
    "..srrrtrrrs..",
    "...stfMMfts..",
    "....tfffft...",
    ".....stts....",
  ],
];

const tom = [
  [
    "....xxxxx....",
    "..xxhhhhxxx..",
    ".xhhlllhhhhx.",
    ".xhlhhhhhxhx.",
    ".xhhhhhhhhhx.",
    ".xhhxhhhhxhx.",
    ".xxhhhhhhhxx.",
    "..xxhhxhhxx..",
    "..sxxxxxxxs..",
    "...xxxxxxx...",
    "....xsssx....",
    ".....stt.....",
    ".....stt.....",
  ],
  [
    "....xxxxx....",
    "..xxhhhhhxx..",
    ".xhhllllhhhx.",
    ".xhlhhhhhhxx.",
    ".xhhhhhhxhtx.",
    ".xhhxhhxxttt.",
    ".xhhhhxxssts.",
    "..xxhhxstxs..",
    "..xxhxxssst..",
    "...xxxxstt...",
    "....xxsst....",
    ".....sst.....",
    ".....stt.....",
  ],
  [
    "....xxxxx....",
    "..xxhhhhxxx..",
    ".xhhllhhhhxx.",
    ".xhlhhhhhhxx.",
    ".xhhhhhxxtt..",
    ".xhhxhxttff..",
    ".xhhxxtshhhs.",
    "..xhxtsfwEft.",
    "..xtsstffift.",
    "...xssttfttf.",
    "....xsttfMM..",
    ".....stfft...",
    "......sst....",
  ],
  [
    "....xxxxx....",
    "..xxhhhhxxx..",
    ".xlhhhxxhlhhx",
    ".xhhxxstxhxx.",
    ".xhhxstffxtx.",
    ".xhhxxtfffft.",
    ".xxxttbbftbb.",
    ".xtxstwEftwE.",
    ".xssttfiffti.",
    "..xssttfftft.",
    "...xsttfMMft.",
    "....stffffs..",
    ".....sssts...",
  ],
  [
    "....xxxxx....",
    "..xxhhhhxxx..",
    ".xhhllhhhhxx.",
    ".xhlhhhxhhhx.",
    ".xhhxxtttxhx.",
    ".xxstfffftsx.",
    ".xtbbtftbbtx.",
    ".stwEftfEwts.",
    "..tfitffift..",
    "..sttftffts..",
    "...stfMMfts..",
    "....tfffft...",
    ".....stts....",
  ],
];

const ginny = [
  [
    "....xxxxx....",
    "..xxhhhhhxx..",
    ".xhhlllhhlhx.",
    ".xllhhhhhhlx.",
    ".xlhhhhxhhhx.",
    ".xhhxhhxhhlx.",
    ".xhlxhhxhhhhx",
    "xhhhxhlhxhhlx",
    "xhlhxhhlxhhhx",
    "xhhlxhhhxhlhx",
    "xhhxhlhhxhhhx",
    "xhlxhhxhhxhlx",
    "xhhxhlxhhxhhx",
  ],
  [
    "....xxxxx....",
    "..xxhhhhhxx..",
    ".xhhlllhhlhx.",
    ".xllhhhhhlhx.",
    ".xlhhhxhxhht.",
    ".xhhxhhxhhst.",
    ".xhlxhhxhtsx.",
    "xhhhxhlhxtft.",
    "xhlhxhhlxft..",
    "xhhlxhhhxst..",
    "xhhxhlhhxs...",
    "xhlxhhxhx....",
    "xhhxhlxhx....",
  ],
  [
    "....xxxxx....",
    "..xxhhhhhxx..",
    ".xhhlllhhlhx.",
    ".xllhhhhhlhx.",
    ".xlhhhxhxhtx.",
    ".xhhxhhxhtft.",
    ".xhlxhhxtbhs.",
    "xhhhxhlxtwE..",
    "xhlhxhhxtfit.",
    "xhhlxhhxptff.",
    "xhhxhlhxsfM..",
    "xhlxhhxhstt..",
    "xhhxhlxhsst..",
  ],
  [
    "....xxxxx....",
    "..xxhhhhhxx..",
    ".xhhlllhhlhx.",
    ".xlhlhxlhlhx.",
    ".xlhhxtxhlhx.",
    ".xhhxtfftxhx.",
    ".xhlxtbbftbx.",
    "xhhxtwEftwEx.",
    "xhlxtfifftix.",
    "xhhxstpftptx.",
    "xhlhxstMMftx.",
    "xhhhxstfftxx.",
    "xhlhxxsstxhx.",
  ],
  [
    "....xxxxx....",
    "..xxhhhhhxx..",
    ".xhhllllhhhx.",
    ".xhlhhxhlhhx.",
    ".xhhhxtxhlhx.",
    "xhhlxtftxhhhx",
    "xhhxbbftbbhhx",
    "xhxtwEfEwtxhx",
    "xhxtfitiftxhx",
    "xhlstpfptslhx",
    "xhhxtfMftxhhx",
    "xhlhxsttsxhlx",
    "xhhxxsstxxhhx",
  ],
];

// Ron's swept fringe, cowlick and freckles follow the second mockup.
const ron = [
  [
    "...xhx..xx...", "..xxlhxxhhxx.", ".xhlhhhlalhx.", "xlahxhlhhxhxx",
    ".hxxhlahxhlhx", "xhhlhxhhhlhxx", ".xlahxhlhhxhx", "xhxhhlhhxhlhx",
    ".xhlhhxhhlhx.", "..xhxhlhhxxt.", "..txhhhxxht..", "...sxhxhxs...", ".....sss.....",
  ],
  [
    "...xhx..xx...", "..xxlhxxhhxx.", ".xhlhhhlalhx.", "xlahxhlhhxhxx",
    ".hxxhlahxhlhx", "xhhlhxhhhlhxx", ".xlahxhlhhxt.", "xhxhhlhhxtft.",
    ".xhlhhxhsttx.", "..xhxhlxstf..", "...xhxhxst...", "....xxsst....", ".....sss.....",
  ],
  [
    "...xhx..xx...", "..xxlhxxhhxx.", ".xhlhhhlalhx.", "xlahxhlhhxhxx",
    ".hxxhlahxhlhx", "xhhlhxhhxttx.", ".xlahxxtfbbt.", "xhxhhtstfwE..",
    ".xhlhttxfift.", "..xhxstpfpff.", "...xxsttfMM..", ".....stfft...", "......sst....",
  ],
  [
    "...xhx..xx...", "..xxlhxxhhxx.", ".xhlhhhlalhx.", "xlahxhlhhxhxx",
    ".hxxhlahxhlhx", "xhhlhxxttfhx.", ".xlahstbbftbx", "xhxhttwEftwE.",
    ".xhttffiffti.", "..xsstpftpfp.", "...xstffMMft.", "....stffffs..", ".....sssts...",
  ],
  [
    "...xhx..xx...", "..xxlhxxhhxx.", ".xhlhhhlalhx.", "xlahxhlhhxhxx",
    ".hxxhlahxhlhx", "xhhlhxttfhhx.", ".xxtbbftbbhx.", ".xtwEftfEwtx.",
    ".stfitftifts.", "..tpfftpfpt..", "...stfMMfts..", "....tfffft...", ".....stts....",
  ],
];

export function head({ box }, kind, view, chin, blink, tilt = 0, speaking = false) {
  const rows = [harry, tom, ginny, ron][kind][view + 2];
  const [x, y] = chin.map(Math.round);
  if (view === 1 && !tilt && kind === 1) {
    box("#15121b", [x - 1, y - 13], 6, 2);
    box("#292330", [x, y - 13], 4);
    box("#15121b", [x + 2, y - 14], 2);
    box("#504355", [x + 1, y - 12], 4);
  }
  if (view >= 0 && kind === 0) {
    box("#05030b", [x - 4, y - 13], 2);
    box("#171421", [x - 3, y - 12], 3);
    box("#05030b", [x, y - 13], 1, 2);
  }
  const eye = blink ? skin[kind].s : "#190e15";
  const palette = {
    ...hair[kind],
    ...skin[kind],
    E: eye,
    i: blink ? skin[kind].t : kind === 1 ? "#392125" : "#693527",
    g: blink ? skin[kind].t : "#246350",
    b: kind === 1 ? "#5c3932" : "#9b4021",
    w: blink ? skin[kind].s : "#fff4d6",
    M: speaking ? "#39131a" : skin[kind].M,
  };
  // Sample backwards about the neck during recovery and coughing so a
  // diagonal never leaves transparent holes in the cheek or hair.
  const c = Math.cos(tilt),
    s = Math.sin(tilt);
  for (let j = tilt ? -14 : -12; j <= (tilt ? 6 : 0); j++) {
    for (let i = tilt ? -14 : -6; i <= 6; i++) {
      const px = Math.round(i * c + j * s) + 6;
      const py = Math.round(j * c - i * s) + 12;
      // Open the jaw by one pixel without moving the chin or the hair.
      const lip = speaking && rows[py - 1]?.[px] === "M" && rows[py]?.[px] === "f";
      const color = lip ? "#bd6355" : palette[rows[py]?.[px]];
      if (color) box(color, [x + i, y + j]);
    }
  }
}
