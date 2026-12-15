// One character per LCD pixel. Each set turns from the nape to full face.
// The last row sits at the chin. E and M are the moving eyelid and lip.
// w marks a catchlight, r the lower rims of the glasses and p the cheeks.
const hair = [
  { x: "#05030b", h: "#100e19", l: "#201b26" },
  { x: "#201618", h: "#402924", l: "#664339" },
  { x: "#622324", h: "#b1431e", l: "#ef8436" },
];
const skin = [
  { s: "#894636", t: "#d28a60", f: "#ffcb94", r: "#492828", M: "#854034" },
  { s: "#986555", t: "#d29b7b", f: "#f5d6b5", M: "#79473e" },
  { s: "#aa543c", t: "#e59a6b", f: "#ffe1ab", p: "#d07551", M: "#a03d32" },
];

const harry = [
  [
    "...xxxxx...",
    ".xxxxxxxx..",
    "..xxhxxxxx.",
    ".xxxxxxxxx.",
    "xxxxxxxxxx.",
    ".xxxhhxxxxx",
    ".xhxxxxxxx.",
    ".txxxxxxxs.",
    "..xxxhxxx..",
    "...xxsxx...",
    "....sss....",
  ],
  [
    "...xxxxx...",
    "..xxxxxxx..",
    ".xxxxhxxxx.",
    ".xxxxxxxxxx",
    ".xxxxxxxxx.",
    ".xxxxxxxxt.",
    ".xxxxxtxxx.",
    ".xxxxxsxtf.",
    "..xxxxsst..",
    "...xxsst...",
    "....sss....",
  ],
  [
    "...xxxxx...",
    "..xxxxxxx..",
    ".xxxhxxxxx.",
    ".xxxxxxxxxx",
    ".xxxxxxtxt.",
    ".xxxxxtxxx.",
    ".xxxtsxxwEx",
    "..xxstsrft.",
    "..xxsttft..",
    "...ssstfM..",
    ".....stt...",
  ],
  [
    "...xxxxx...",
    "..xxxxxxx..",
    ".xxxhxxxxx.",
    ".xxxxxtxxx.",
    "xxxxxxtftx.",
    ".xxxtxxfxx.",
    ".xtxxwExwEr",
    ".xsttrrfrt.",
    "..xsttfft..",
    "...sstfMt..",
    ".....stt...",
  ],
  [
    "...xxxxx...",
    "..xxxxxxx..",
    ".xxxhxxxxx.",
    ".xxxtxtxxx.",
    "xxxttxfttx.",
    ".xxxxfxxxx.",
    ".xwExxxEwx.",
    ".strrfrrts.",
    "..sttftts..",
    "...tfMft...",
    "....ttt....",
  ],
];

const tom = [
  [
    "...xxxxx...",
    "..xhhhhxx..",
    ".xhhllhhhx.",
    ".xhlhhhhhx.",
    ".xhhhhhhxx.",
    ".xhhxhxhxx.",
    ".txhxxxxxs.",
    "..xxxxxxx..",
    "...xxxxx...",
    "....sss....",
    "....stt....",
  ],
  [
    "...xxxxx...",
    "..xhhhhxx..",
    ".xhhlllhhx.",
    ".xhlhhhhhx.",
    ".xhhhhhxxt.",
    ".xhhxhxxxs.",
    ".xxxhxtxst.",
    "..xxxxsstt.",
    "...xxxsst..",
    "....xsst...",
    "....stt....",
  ],
  [
    "....xxxx...",
    "..xxhhhhxx.",
    ".xhlllhhhx.",
    ".xhhhhhxxt.",
    ".xhhhhxttf.",
    ".xxhhxthhs.",
    ".xxtxstwE..",
    "..xsxttfft.",
    "..xxsttft..",
    "...sssttM..",
    ".....stt...",
  ],
  [
    "....xxxxx..",
    "..xxhhhhxx.",
    ".xhhlllhhx.",
    ".xhhhttxxx.",
    ".xhhxttfft.",
    ".xxhthhtsh.",
    ".xtxswEfwE.",
    "..sstttfft.",
    "...xsttftt.",
    "....stMMt..",
    ".....stt...",
  ],
  [
    "...xxxxx...",
    "..xhhhhxx..",
    ".xhhlllhhx.",
    ".xhhxtttxx.",
    ".xxttffftx.",
    ".xxhhfshhx.",
    ".sfEtsfEfs.",
    "..sttffts..",
    "..sttftts..",
    "...stMMt...",
    "....stt....",
  ],
];

const ginny = [
  [
    "...xxxxx...",
    "..xhhhhhx..",
    ".xhlllllhx.",
    ".xllhhhlhx.",
    ".xhlhhhlhx.",
    ".xhhhhhhhhx",
    ".xhxhhhxhhx",
    "xhhxhlhxhhx",
    "xhlxhlhhxhx",
    "xhhxhhhhxhx",
    "xhhxhxhlxhx",
  ],
  [
    "...xxxxx...",
    "..xhhhhhx..",
    ".xhlllllhx.",
    ".xllhhhhhhx",
    ".xhlhhhxht.",
    ".xhhhhxhxt.",
    ".xhxhhxhts.",
    "xhhxhlhxtf.",
    "xhlxhlhxt..",
    "xhhxhhhxs..",
    "xhhxhxhx...",
  ],
  [
    "...xxxxx...",
    "..xhhhhhx..",
    ".xhllllhhx.",
    ".xhlhhhlhx.",
    ".xhhhxhxtf.",
    ".xhlhxhtsh.",
    "xhhxhxtwE..",
    "xhlxhtptff.",
    "xhhxhxstt..",
    "xhhhlxsfM..",
    "xhhxhx.st..",
  ],
  [
    "...xxxxx...",
    "..xhhhhhx..",
    ".xhllllhhx.",
    ".xhlhhxlhx.",
    ".xhhhxtxhhx",
    "xhhlxstfts.",
    "xhhxtwEfwE.",
    "xhlxstpftp.",
    "xhhxstffft.",
    "xhhhxstMt..",
    "xhhlhxstt..",
  ],
  [
    "...xxxxx...",
    "..xhhhhhx..",
    ".xhllllhhx.",
    ".xhlhxhhlx.",
    "xhhhxftxhhx",
    "xhxstfftsx.",
    "xhwEftfEwhx",
    "xhpttfttphx",
    "xhxtffftxhx",
    "xhhxtMtxhhx",
    "xhlxsttxhlx",
  ],
];

export function head({ box }, kind, view, chin, blink, tilt = 0, speaking = false) {
  const rows = [harry, tom, ginny][kind][view + 2];
  // Close the eye and its catchlight together, keeping the glasses intact.
  const eye = blink ? skin[kind].s : "#190e15";
  const palette = {
    ...hair[kind],
    ...skin[kind],
    E: eye,
    w: blink ? skin[kind].s : "#fff4d6",
    M: speaking ? "#39131a" : skin[kind].M,
  };
  const [x, y] = chin.map(Math.round);
  // Rotate about the neck only when Ginny sits up. Sample backwards so a
  // diagonal never leaves transparent holes in the cheek or hair.
  const c = Math.cos(tilt),
    s = Math.sin(tilt);
  for (let j = tilt ? -12 : -10; j <= (tilt ? 6 : 0); j++) {
    for (let i = tilt ? -12 : -5; i <= 5; i++) {
      const px = Math.round(i * c + j * s) + 5;
      const py = Math.round(j * c - i * s) + 10;
      const color = palette[rows[py]?.[px]];
      if (color) box(color, [x + i, y + j]);
    }
  }
}
