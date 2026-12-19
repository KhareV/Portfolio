// The light catches the broken lip and runs down two wet ridges. The
// dark side uses the same green-grey shadows as the Chamber stone.
const stone = {
  x: "#101516",
  d: "#222927",
  s: "#383e39",
  b: "#4d534b",
  m: "#6d7266",
  l: "#93968a",
  h: "#b9beae",
  w: "#e5e6ce",
};
const rows = [
  ".....xxxxxxx",
  "....xlhhlmmmxx",
  "...xhlmmbbbmmmxx",
  "..xwlmbbssblmmmbxx",
  ".xhlmmbbblmmmbbssbx",
  ".xwllmblhllmbbsddsbxx",
  "xlhwwhlhmbbbssbbmbbbmx",
  "xmbllhwlbbbssbmlmmmmmbx",
  "xhbsdmhlmbbbmmmlllmmbsx",
  "xhsddblwlhhllmmmbbssdsx",
  "xlssxshhwlmmbbbssdddbmx",
  "xlsdxsmhlbbsssdssddsmhx",
  "xmsdxdbhmssdsbbmdxdsmlx",
  ".xsdxddhlmsdsmhbdxdsmbx",
  ".xbdxddwmbsdslmbsxxdbsx",
  ".xmdxdswmbddshmsdxdssdx",
  ".xhdxdsllbdsbmbddxdsdx",
  "..xdsdslmbssslbdxxdbdx",
  "..xdmdbhlmdbsmmddxdsx",
  "..xdlsbhmbddsbbdxdssx",
  "...xbsmmmdxdslbdxsbdx",
  "...xdslsdxddsmmdxsdx",
  "....xshbdxdssbbdxsdx",
  "....xbdhddshmssdxmx",
  "....xdsmxdhmbsdxsx",
  ".....xssxshmbsdxdx",
  "......xdxbhlbdxdx",
  "......xxdmlmsdxsx",
  ".......xdhmbddxsx",
  ".......xbhmdsxsdx",
  ".......xblbdsxdx",
  "........xlmsdxdx",
  "........xmbsdxx",
  "........xslsdx",
  "........xdhmdx",
  ".........xlbdx",
  ".........xmbdx",
  ".........xsddx",
  "..........xbdx",
  "..........xsdx",
  "..........xdx",
  "..........xsx",
  "...........xx",
  "...........x",
];
const width = 23,
  height = rows.length;
const fallDistance = 132;
const contactSpeed = 2 * fallDistance;

// World-space impact marks, shared with the rumble and the stereo mix.
// The smaller stones land off the runner's line and clear the striking jaw.
// [time, x, y, scale]
export const rockImpacts = [
  [80.6, -50, 19, 1.1],
  [80.94, 29, 22, 0.94],
  [81.37, -54, -20, 0.76],
  [91.6, 37, 17, 1.04],
  [91.82, -36, 22, 0.82],
  [92.32, 65, -18, 0.91],
  [100, -24, 30, 1.12],
  [100.47, 65, 15, 0.87],
  [100.66, -66, -8, 0.7],
  [106.1, 4, 26, 1.03],
  [106.41, -48, 7, 0.78],
  [106.99, 64, -20, 0.92],
  [110.2, 63, 24, 1.08],
  [110.62, -8, 39, 0.93],
  [110.91, 22, -6, 0.79],
];

// The ceiling shudders before each volley. Let the frame steady briefly
// during free fall, then kick down on contact and damp the aftershocks.
// Use the loudest envelope so simultaneous hits cannot throw the camera
// outside the painted arena.
export function rockShake(t) {
  let warning = 0,
    shock = 0,
    kick = 0;
  for (const [hit, , , size] of rockImpacts) {
    const age = t - hit;
    if (age < -1.45 || age > 0.7) continue;
    if (age < 0) {
      const tremor = Math.min(1, (age + 1.45) / 0.36, -age / 0.54);
      warning = Math.max(warning, tremor * (size >= 1 ? 4.6 : 1.3));
    } else {
      shock = Math.max(shock, size ** 3 * 5.4 * (1 - age / 0.7) ** 2);
      kick = Math.max(kick, size * 5 * Math.max(0, 1 - age / 0.06));
    }
  }
  const a = Math.max(warning, shock);
  const x = a * (0.66 * Math.sin(t * 59) + 0.34 * Math.sin(t * 97));
  const y = a * (0.72 * Math.cos(t * 73) + 0.28 * Math.sin(t * 43)) - kick;
  return [Math.round(x), Math.round(Math.max(-8, y))];
}

// Pre-cut the actual sprite on irregular seams. Every opaque pixel belongs
// to exactly one piece, so the first impact frame still fits together.
function fracture(layer, dot, broad = false) {
  const centers = [
    [5, 5],
    [16, 7],
    [3, 17],
    [10, 16],
    [18, 19],
    [10, 26],
    [11, 36],
    [11, 42],
  ];
  const parts = centers.map(([x, y]) => ({ x, y, pixels: [] }));
  // A second, blunt profile sheared along a diagonal vein. Reuse the
  // broken crown, with a thicker lip and a short chipped lower face.
  const profile = broad
    ? [
        ...rows.slice(0, 18),
        "..xldxhmmdhbxmmlbhbsdx",
        "..xsdllbbxhlmsdbxlsdx",
        "..xddlmdsxlmmbbdxlsdx",
        "...xhmbbxhmmbdbssdx",
        "...xlmbsxllbdslbdx",
        "...xsddmllbssbdssx",
        "....xxhllsdsbdxdx",
        ".....xllbssdxxdx",
        ".....xlsddxdxx",
        "......xsddxx",
        ".......xdx",
      ]
    : rows;
  const offset = height - profile.length;
  const whole = layer(width, height, () => {
    profile.forEach((row, j) => {
      const y = j + offset;
      for (let x = 0; x < row.length; x++) {
        const color = stone[row[x]];
        if (!color) continue;
        dot(x, y, color);
        const u = x + Math.sin(1.72 * y),
          v = (j * height) / profile.length + 1.4 * Math.cos(1.3 * x);
        const distance = (p) => (u - p.x) ** 2 + (v - p.y) ** 2;
        const part = parts.reduce((a, b) => (distance(a) < distance(b) ? a : b));
        part.pixels.push([x, y, color]);
      }
    });
  });
  for (const p of parts) {
    p.y = offset + Math.round((p.y * (height - offset)) / height);
    p.image = layer(width, height, () => {
      for (const pixel of p.pixels) dot(...pixel);
    });
    p.bottom = Math.max(...p.pixels.map(([, y]) => y)) + 1;
  }
  return { whole, parts };
}

// Measure time from first contact. The stone is still moving down as the
// fault reaches the crown. Small splinters kick back up and skip on impact.
// Use closed-form motion so pausing or rewinding never changes the debris.
function fragment(p, time, seed, R) {
  const side = p.x === 11 ? (R(seed, 7) < 0.5 ? 1 : -1) : Math.sign(p.x - 11);
  const delay = (height - p.bottom) * 0.0023;
  const t = Math.max(0, time - delay);
  const gap = height - p.bottom - delay * contactSpeed;
  const speed = p.y > 30 ? -70 - 38 * R(seed, 2) : 60 + 100 * R(seed, 2);
  const gravity = 590;
  const impact = Math.sqrt(speed ** 2 + 2 * gravity * gap);
  const landing = (impact - speed) / gravity;
  let h = Math.max(0, gap - speed * t - gravity * t * t * 0.5);
  let travel = Math.min(t, landing);
  let elapsed = t - landing;
  let rebound = impact * (0.21 + 0.15 * R(seed, 3));
  for (let k = 0; elapsed > 0 && k < 2; k++) {
    const duration = (2 * rebound) / gravity;
    const dt = Math.min(elapsed, duration);
    h = dt * (rebound - gravity * dt * 0.5);
    travel += dt * (k ? 0.12 : 0.44);
    elapsed -= duration;
    rebound *= 0.28;
  }
  const distance = side * (24 + 46 * R(seed, 5)) * travel;
  const angle = side * (3 + 6 * R(seed, 8)) * travel;
  const sin = Math.sin(angle),
    cos = Math.cos(angle);
  let lowest = -Infinity;
  for (const [x, y] of p.pixels) lowest = Math.max(lowest, (x - p.x) * sin + (y - p.y) * cos);
  return {
    x: p.x - 11 + distance,
    y: -lowest - 1 - h + contactSpeed * Math.min(0, time - delay) + travel * (31 * R(seed, 6) - 14),
    angle,
  };
}

export function rockfall({ c, layer, at, dot, rect, queue, shadowAt, S, R }) {
  const shapes = [fracture(layer, dot), fracture(layer, dot, true)];
  function paving(t, seed, size) {
    // Pebbles break loose before the main stone. Their shadows converge
    // on the same spot as the growing shadow of the suspended rock.
    if (t < 0) {
      for (let i = 0; i < 12; i++) {
        const age = t + 1.18 - R(seed, i) * 0.66;
        if (age < 0 || age > 0.53) continue;
        const x = (R(i, seed) - 0.5) * 28 * size;
        const h = Math.max(0, 106 - 620 * age * age);
        const y = (R(seed, i + 14) - 0.5) * 8;
        if (h < 36) rect(x, y, 2, 1, "#16222083");
        rect(x, y - h, 2, 2, stone.d);
        dot(x, y - h, stone.l);
      }
      return;
    }
    c.globalAlpha = S(t, 1.45, 0.72);
    for (let i = 0; i < 6; i++) {
      const angle = i * 1.05 + R(seed, i);
      const reach = (9 + 13 * R(i, seed)) * size * S(t, 0, 0.12);
      for (let j = 1; j <= reach; j++) {
        const x = j * Math.cos(angle);
        const y = 0.52 * j * Math.sin(angle) + Math.sin(j + seed) * 0.74;
        dot(x, y + 1, "#b5bd9685");
        dot(x, y, "#182424b0");
      }
    }
  }
  function debris(t, seed, parts) {
    for (const [i, p] of parts.entries()) {
      const key = seed * 11 + i;
      const { x, y, angle } = fragment(p, t, key, R);
      at(x, y, () => {
        c.globalAlpha = S(t, 1.18 + 0.28 * R(key, 1), 0.79);
        c.rotate(angle);
        c.drawImage(p.image, -p.x, -p.y);
      });
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 22; i++) {
      const speed = 48 + 100 * R(seed, i);
      const age = t - 0.13 * R(i, seed);
      if (age < 0 || age > speed / 240) continue;
      const x = (R(i, seed + 1) - 0.5) * 157 * age;
      const y = age * (240 * age - speed);
      rect(x, y, i % 3 ? 1 : 2, 1, [stone.l, stone.d, stone.m, stone.s][i % 4]);
    }
    // A low puff of dust spreads along the paving.
    for (let i = 0; i < 38; i++) {
      const age = t - R(i, seed + 2) * 0.18;
      if (age < 0 || age > 0.45) continue;
      const x = (R(i, seed + 3) - 0.5) * (16 + 94 * age);
      const y = 6 * R(i, seed) - age * (12 + 26 * R(seed, i));
      c.globalAlpha = 0.64 * S(age, 0.45, 0.08);
      const r = Math.round(1 + age * 5);
      rect(x - r, y, 2 * r + 1, r, i % 3 ? stone.l : stone.h);
      rect(x - r + 1, y - 1, 2 * r - 1, 1, stone.h);
    }
  }
  return function hazards(t) {
    for (const [hit, x, y, size] of rockImpacts) {
      const dt = t - hit;
      if (dt < -1.18 || dt > 1.46) continue;
      const seed = Math.round(hit * 100);
      const side = R(seed, 4) < 0.5 ? -1 : 1;
      const { whole, parts } = shapes[+(x > 0 && size > 0.9)];
      const radius = size * (4 + 10 * S(dt, -0.8, 0)) * S(dt, 0.32, 0.04);
      at(x, y, () => paving(dt, seed, size));
      if (radius > 1) shadowAt([x, y], radius);
      if (dt < -1) continue;
      queue(y, () =>
        at(x, y, () => {
          c.scale(size * side, size);
          if (dt >= 0) {
            debris(dt, seed, parts);
            return;
          }
          const fall = fallDistance * dt * (2 + dt);
          c.translate(Math.round(dt * (R(seed, 0) * 24 - 12)), Math.round(fall));
          c.rotate(dt * (R(seed, 1) - 0.5) * 0.65);
          c.drawImage(whole, -11, -height);
        }),
      );
    }
  };
}
