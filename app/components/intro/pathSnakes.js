// Clockwise outlines on the passage artwork, inset from the kerbs for
// the width of the head. Stops are on the near side of each bend.
const bends = [
  {
    stop: 25.14,
    item: "cauldron",
    center: [49, 382],
    walls: [
      [33, 367],
      [48, 367],
      [65, 372],
      [66, 394],
      [57, 405],
      [34, 408],
    ],
  },
  {
    stop: 27.64,
    item: "potion",
    center: [-44, 337],
    walls: [
      [-71, 314],
      [-49, 319],
      [-16, 331],
      [-17, 352],
      [-66, 341],
      [-72, 331],
    ],
  },
  {
    stop: 32.22,
    item: "coin",
    center: [37, 238],
    walls: [
      [21, 221],
      [32, 221],
      [50, 226],
      [55, 244],
      [39, 256],
      [21, 261],
    ],
  },
];

export const release = 0.18;
export const impact = release + 0.22;
export const drop = impact + 0.52;
const hops = [
  [0.20, 13],
  [0.10, 3],
  [0.06, 1],
];
const flight = 0.24;
export const pickup = drop + hops.reduce((sum, [duration]) => sum + duration, flight);

function patrol({ center: [cx, cy], walls, stop, item }, index, random) {
  const inside = (x, y) =>
    walls.every(([ax, ay], i) => {
      const [bx, by] = walls[(i + 1) % walls.length];
      return (bx - ax) * (y - ay) >= (by - ay) * (x - ax);
    });
  const spine = [];
  let x = cx,
    y = cy,
    course = index * 2,
    heading = course,
    steps = 0,
    turnUntil = 0;
  function step() {
    // Steer into the bend before the snout reaches the lip. Only the
    // head navigates. Every link follows the same one-pixel footprints.
    if (steps >= turnUntil && !inside(x + 7 * Math.cos(heading), y + 7 * Math.sin(heading))) {
      turnUntil = steps + 11;
      course = Math.atan2(cy - y, cx - x) + (random() - 0.5) * 1.55;
    }
    const delta = course + (steps < turnUntil ? 0 : 0.85) * Math.sin(steps * 0.21) - heading;
    heading += Math.max(-0.26, Math.min(0.26, Math.atan2(Math.sin(delta), Math.cos(delta))));
    if (!inside(x + Math.cos(heading), y + Math.sin(heading))) {
      heading = course = Math.atan2(cy - y, cx - x);
    }
    x += Math.cos(heading);
    y += Math.sin(heading);
    spine.unshift([Math.round(x), Math.round(y)]);
    if (spine.length > 32) spine.pop();
    steps++;
  }
  for (let i = 0; i < 32; i++) step();
  let distance = 0;
  return {
    stop,
    item,
    index,
    spine,
    age: null,
    get defeated() {
      return this.age >= impact;
    },
    get collected() {
      return this.age >= pickup;
    },
    move(dt) {
      distance += dt * (25 + index * 2);
      while (distance >= 1) {
        step();
        distance--;
      }
    },
  };
}

// Keep the simulation clock separate from the camera track. Waiting for a
// cast must neither freeze the water and snakes nor skip subsequent shots.
export function pathSnakes(random = Math.random) {
  const snakes = bends.map((bend, i) => patrol(bend, i, random));
  let active = null,
    time = 0;
  return {
    snakes,
    get active() {
      return active;
    },
    get time() {
      return time;
    },
    advance(t, dt = 0) {
      if (t <= 20) {
        for (const snake of snakes) {
          snake.age = null;
        }
        active = null;
        time = 0;
        return t;
      }
      if (active && active.age === null && t < active.stop) active = null;
      if (!active) active = snakes.find((s) => !s.defeated && t >= s.stop) ?? null;
      if (active) t = active.stop;
      if (t < 42.82) time += dt;
      for (const snake of snakes) {
        if (snake.age === null) {
          if (t < 42.82) snake.move(dt);
        } else if (snake.age < pickup + 0.18) {
          if (!snake.defeated) snake.move(Math.min(dt, impact - snake.age));
          snake.age += dt;
        }
      }
      // The hit releases the route. Blinking, bouncing and collecting run
      // on the patrol clock even if Harry stays put or reaches another bend.
      if (active?.defeated) active = null;
      return t;
    },
    strike() {
      if (!active || active.age !== null) return false;
      active.age = 0;
      return true;
    },
  };
}

const skin = {
  k: "#0a1119",
  d: "#22333e",
  s: "#395968",
  b: "#55879c",
  l: "#80b6c8",
  h: "#c2e4e7",
  g: "#ffcc68",
  t: "#ed785e",
};
const white = "#f7fff9";
const flash = Object.fromEntries(Object.keys(skin).map((key) => [key, white]));
const profile = ["..kkkk..", ".kblhlk.", "blhbkglk", "sbbskkld", "dsbblhhk", ".kdsddk.", "..kkkk.."];
const front = ["..blb..", ".khlbk.", "klblblk", "kgklkgk", "kshlhsk", ".kbdbk.", "..kkk.."];
const away = ["..kkk..", ".khlbk.", "klblblk", "kdblbdk", "ksblbsk", ".ksbsk.", "..dsd.."];
// The cauldron, potion and coin share a palette and sit on a common baseline.
const items = [
  [
    "...kkkkkkk...",
    "..kwwlllggk..",
    ".kwroofoorgk.",
    ".klrofoorrgk.",
    ".kgllggggsdk.",
    "kgsgssssssdk",
    "ksglgdddddsgk",
    "kgwhgsdddddsk",
    "ksggsdddddgsk",
    ".kssdddddgsk",
    ".kkddddsssk",
    "..kkkkkkkkk",
    "..dk.....dk",
  ],
  [
    "...krrrk...",
    "...kooork",
    "..kwwllgk",
    "...kwsdk",
    "...klgsk",
    "..kwllggk",
    ".kwshpssgk",
    "kwlpppppbsk",
    "khwhppppbbk",
    "klphpppbbbk",
    ".khpppbbsk",
    ".kgppbbsgk",
    "..kgggggk",
    "...kkkkk",
  ],
  [
    "....kkkkk",
    "..kkwwwllkk",
    ".kwyfffoogk",
    ".kwfrrroorgk",
    "kwfrfyfroork",
    "kwfrfyfrffrk",
    "kwfrfyfrfork",
    "klorrroooork",
    ".kyoffffork",
    "..kloooork",
    "...kkkkkk",
  ],
];
const metal = {
  k: "#090914",
  d: "#161626",
  s: "#36374e",
  g: "#73748a",
  l: "#afbcd2",
  w: "#fcffec",
  r: "#9e4425",
  o: "#e48925",
  f: "#ffca47",
  y: "#ffef97",
  b: "#3532a5",
  p: "#716bfa",
  h: "#afe6ff",
};
export function bounce(age) {
  for (const [duration, height] of hops) {
    if (age < duration) {
      const t = age / duration;
      return Math.round(4 * height * t * (1 - t));
    }
    age -= duration;
  }
  return 0;
}

export function drawPatrol({ c, at, dot, rect, stamp, shadowAt, queue }, path) {
  function loot({ index, age }, x, y, [hx, hy]) {
    const rows = items[index];
    const progress = Math.max(0, 1 + (age - pickup) / flight);
    if (progress > 0) {
      const hand = hx + (index === 1 ? -6 : 6);
      if (progress >= 1) {
        const spread = Math.round((age - pickup) * 34);
        for (const side of [-1, 1]) {
          dot(hand + side * spread, hy - 16, metal.f);
          dot(hand, hy - 16 + side * spread, metal.w);
        }
        return;
      }
      x = Math.round(x + (hand - x) * progress);
      y = Math.round(y + (hy - 10 - y) * progress - 5 * Math.sin(progress * Math.PI));
    } else shadowAt([x, y], 6);
    const top = y - rows.length - bounce(age - drop);
    stamp(x - Math.floor(rows[0].length / 2), top, rows, metal);
    for (let i = 0; i < 2; i++) {
      const phase = ((age - drop) * 1.35 + i * 0.48) % 1;
      if (phase < 0.65) {
        const sx = x + (i ? 3 : -2),
          sy = top - 1 - Math.round(phase * 9);
        dot(sx, sy, metal.w);
        if (phase > 0.24 && phase < 0.36) {
          dot(sx - 1, sy, metal.f);
          dot(sx + 1, sy, metal.f);
          dot(sx, sy - 1, metal.w);
          dot(sx, sy + 1, metal.w);
        }
      }
    }
  }
  function slither({ spine, index, age }, lit) {
    const colors = lit ? flash : skin;
    // Paint the silhouette first to keep a continuous dark underside at turns.
    for (let i = 0; i < spine.length; i++) {
      const [x, y] = spine[i],
        r = i < 20 ? 2 : i < 28 ? 1 : 0;
      rect(x - r, y - r - 2, 2 * r + 1, 2 * r + 2, colors.k);
    }
    for (let i = 0; i < 29; i++) {
      const [x, y] = spine[i],
        r = i < 20 ? 1 : 0;
      rect(x - r, y - r - 2, 2 * r + 1, 2 * r + 2, colors.s);
    }
    for (let i = 0; i < 26; i++) {
      const [x, y] = spine[i],
        r = i < 20 ? 1 : 0;
      rect(x - r, y - r - 2, 2 * r + 1, r + 1, colors.b);
    }
    for (let i = 0; i < 23; i++) {
      const [x, y] = spine[i];
      // Keep the markings attached to the same links through each bend.
      const ridge = y - (i < 20 ? 3 : 2);
      dot(x, ridge, i % 6 < 2 ? colors.h : colors.l);
      if (i % 6 === 3 && i < 20) dot(x, ridge + 1, colors.s);
    }
    const [x, y] = spine[0],
      dx = x - spine[4][0],
      dy = y - spine[4][1];
    const phase = (path.time + index * 0.53) % 1.7;
    // Stagger the flicks and retract the tongue before the impact flash.
    const flick = age === null && phase < 0.18;
    const extended = phase >= 0.04 && phase < 0.14;
    at(x, y - 2, () => {
      if (Math.abs(dx) < 2) {
        stamp(-3, dy < 0 ? -6 : -1, dy < 0 ? away : front, colors);
        if (flick) {
          if (dy < 0) c.scale(1, -1);
          dot(0, 6, colors.t);
          if (extended) stamp(-1, 7, [".t.", "t.t"], colors);
        }
      } else {
        c.scale(dx < 0 ? -1 : 1, 1);
        stamp(-3, -3, profile, colors);
        if (flick) {
          dot(5, 1, colors.t);
          if (extended) stamp(6, 0, [".t", "t.", ".t"], colors);
        }
      }
    });
  }
  return (hero) => {
    for (const snake of path.snakes) {
      const { spine, age } = snake;
      const [x, y] = spine[8];
      if (age >= pickup + 0.18) continue;
      if (age >= drop) {
        queue(age > pickup - flight ? hero[1] + 1 : y, () => loot(snake, x, y, hero));
      } else if (age === null || age < impact) queue(y, () => slither(snake, false));
      else {
        const elapsed = age - impact;
        // Two short reappearances after the full white contact frame.
        if (elapsed < 0.14 || (elapsed >= 0.24 && elapsed < 0.35) || (elapsed >= 0.4 && elapsed < 0.48))
          queue(y, () => slither(snake, elapsed < 0.14 || elapsed >= 0.4));
      }
    }
  };
}
