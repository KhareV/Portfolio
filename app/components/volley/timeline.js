// The Volley's clock. Scroll progress p (0–1) maps onto "match time" t in
// seconds through a monotone cubic, so the clock slows smoothly into bullet
// time at the strike and into the hold on the glass, with no kinks.

const smooth = (x) => x * x * (3 - 2 * x);

/** Fritsch–Carlson monotone cubic through (xs, ys). */
export function monotone(xs, ys) {
  const n = xs.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], u = (x - xs[i]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h * m[i + 1];
  };
}

// Scroll landmarks (p) and match time (t).
export const P = {
  lift: 0.075,      // live hero → sheet
  handoff: 0.175,   // paper ball: page world → pitch
  firstTouch: 0.205,
  strike: 0.645,
  lens: 0.772,      // ball reaches the glass: pitch → page world
  pressed: 0.805,
  open: 0.965,
};
export const T = { handoff: 0.55, firstTouch: 1.0, bounce: 6.86, strike: 7.5, swap: 7.64, lens: 8.0, end: 10.9 };
export const clock = monotone(
  [0, P.lift, P.handoff, P.firstTouch, 0.58, P.strike - 0.004, P.strike + 0.03, P.lens, 0.822, 1],
  [0, 0.05, T.handoff, T.firstTouch, 6.82, 7.46, 7.58, T.lens, 8.15, T.end],
);

// Touches: match time, the surface used, and how the ball leaves it.
export const CONTACTS = [
  { t: 1.0, part: "R_instep" },
  { t: 1.7, part: "L_instep" },
  { t: 2.4, part: "R_instep" },
  { t: 3.15, part: "R_thigh" },
  { t: 3.9, part: "L_thigh" },
  { t: 4.7, part: "head" },
  { t: 5.55, part: "head" },
  { t: 6.3, part: "chest" },
  { t: T.bounce, part: "ground" },
  { t: T.strike, part: "R_volley" },
];

// Key poses on the match clock. Each touch pose peaks on its contact.
const KEYS = [
  [0, "LOOK_UP"], [0.6, "READY"], [0.86, "R_INSTEP"], [1.0, "R_INSTEP"], [1.3, "BALANCE"],
  [1.56, "L_INSTEP"], [1.7, "L_INSTEP"], [2.0, "BALANCE"], [2.26, "R_INSTEP"], [2.4, "R_INSTEP"],
  [2.75, "BALANCE"], [3.0, "R_THIGH"], [3.15, "R_THIGH"], [3.5, "BALANCE"], [3.76, "L_THIGH"],
  [3.9, "L_THIGH"], [4.3, "HEAD_LOAD"], [4.7, "HEAD"], [5.12, "HEAD_LOAD"], [5.55, "HEAD"],
  [5.95, "HEAD_LOAD"], [6.3, "CHEST"], [6.62, "SET"], [7.08, "SET"], [7.34, "PLANT"],
  [7.5, "STRIKE"], [7.78, "FOLLOW"], [8.12, "RUN_B"],
];
// The run: alternate contacts every 0.17 s, then take-off, spin and land.
for (let t = 8.29, k = 0; t < 8.95; t += 0.165, k++) KEYS.push([t, k % 2 ? "RUN_B" : "RUN_A"]);
KEYS.push([9.05, "JUMP"], [9.34, "JUMP"], [9.6, "SIUU"], [T.end, "SIUU"]);
export const POSE_KEYS = KEYS;

/** [nameA, nameB, k] for match time t, eased within each segment. */
export function poseAt(t) {
  if (t <= KEYS[0][0]) return [KEYS[0][1], KEYS[0][1], 0];
  for (let i = 0; i < KEYS.length - 1; i++) {
    const [t0, a] = KEYS[i], [t1, b] = KEYS[i + 1];
    if (t <= t1) return [a, b, smooth((t - t0) / (t1 - t0))];
  }
  const last = KEYS[KEYS.length - 1][1];
  return [last, last, 0];
}

// Root motion: a small step into the volley, then the celebration run, the
// jump and the spin that lands facing the camera.
const rootX = monotone([0, 7.0, 7.4, 7.9, 8.2, 9.0, 9.6, T.end], [0, 0, 0.02, 0.06, 0.2, 2.05, 2.4, 2.4]);
const rootZ = monotone([0, 6.7, 7.1, 7.45, 7.9, 8.2, 9.0, 9.6, T.end], [0, -0.18, -0.12, 0.05, 0.22, 0.14, -0.95, -1.15, -1.15]);
const rootYaw = monotone([0, 7.6, 7.95, 8.25, 9.0, 9.45, 9.6, T.end], [0, 0, 0.6, 2.0, 2.1, -0.22, 0, 0]);
export function rootAt(t) {
  let y = 0;
  if (t > 9.0 && t < 9.6) { const u = (t - 9.0) / 0.6; y = 4 * 0.5 * u * (1 - u); }
  return { x: rootX(t), y, z: rootZ(t), yaw: rootYaw(t) };
}

// Pitch camera, in match time: wide → full figure → orbit → low and frontal.
export const CAMERA = [
  [0, [0, 2.5, 7.4], [0, 1.25, 0], 40],
  [0.55, [0.45, 1.85, 5.5], [0, 1.05, 0], 36],
  [1.0, [1.3, 1.2, 4.15], [0, 0.82, 0], 34],
  [2.6, [0.6, 1.1, 4.0], [0, 0.85, 0], 34],
  [3.9, [-1.05, 1.12, 3.9], [0, 0.88, 0], 34],
  [4.7, [-0.9, 1.2, 4.1], [0, 1.35, 0], 36],
  [5.6, [-0.65, 1.15, 3.9], [0, 1.4, 0], 36],
  [6.8, [-0.2, 0.8, 3.4], [0, 0.72, 0], 36],
  [7.45, [0.24, 0.62, 3.55], [0, 0.8, 0], 40],
  [8.0, [0.24, 0.62, 3.55], [0, 0.8, 0], 40],
  [8.7, [0.3, 0.75, 3.7], [0.3, 0.95, -0.5], 40],
  [T.end, [0.35, 0.85, 3.9], [0.4, 1.0, -1.1], 40],
];
