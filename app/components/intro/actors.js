import { head } from "./faces.js";

// A frame is drawn once, at LCD resolution. Local (0, 0) is the ground
// between the shoes. The same coordinates drive the wand and its effects.
const { abs, cos, sin, PI, round, min, max, hypot } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const offset = ([x, y], dx, dy) => [x + dx, y + dy];
const between = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const ink = "#05030b",
  black = "#100d19",
  cloth = "#292636",
  fold = "#494552";

// Integer scan lines keep diagonals crisp, including on the moving cloth.
// Sickly skin, green reflected light in the cloth. Preserve the dark
// outlines, glasses and wand so the pose remains readable on the paving.
const venomTint = {
  "#894636": "#48622d", "#d28a60": "#9cb940", "#ffcb94": "#def37c",
  "#572e2c": "#283e22", "#d38c65": "#9dae47", "#ae6650": "#6c8b32",
  "#07050e": "#0f2217", "#1e1e2c": "#24462a", "#393949": "#67854a",
  "#872025": "#5a5824", "#bc3728": "#96973c", "#9d2926": "#455428",
  "#393443": "#324332", "#e4aa50": "#b4c255", "#e0d6bd": "#c1d984",
};
function brushes(ctx, poisoned) {
  function box(color, [x, y], w = 1, h = 1) {
    ctx.fillStyle = poisoned ? venomTint[color] ?? color : color;
    ctx.fillRect(round(x), round(y), w, h);
  }
  function stroke(color, width, ...points) {
    const r = (width - 1) / 2;
    for (let j = 1; j < points.length; j++) {
      const a = points[j - 1],
        b = points[j];
      const n = max(1, Math.ceil(max(abs(a[0] - b[0]), abs(a[1] - b[1]))));
      for (let i = 0; i <= n; i++) {
        const [x, y] = between(a, b, i / n);
        if (width < 3) box(color, [x - r, y - r], width, width);
        else {
          box(color, [x - r + 1, y - r], width - 2, width);
          box(color, [x - r, y - r + 1], width, width - 2);
        }
      }
    }
  }
  function fill(color, ...points) {
    const ys = points.map((p) => p[1]);
    for (let y = Math.ceil(min(...ys)); y < max(...ys); y++) {
      const xs = [];
      let [a, b] = points.at(-1);
      for (const [x, h] of points) {
        if (b > y !== h > y) xs.push(round(mix(a, x, (y - b) / (h - b))));
        a = x;
        b = h;
      }
      xs.sort((x, y) => x - y);
      for (let i = 0; i < xs.length; i += 2) box(color, [xs[i], y], xs[i + 1] - xs[i]);
    }
  }
  return { box, stroke, fill };
}

// The sound planner and the drawn stride use the same distance scale.
export const stepDistance = 15;
const travelPerFrame = stepDistance / 12;

// At phases 6 and 18 the incoming heel strikes, then moves back by the track distance.
export function footfall(phase, pace) {
  const f = (phase + 18) % 24;
  const support = 12 - 4 * pace;
  const span = support * travelPerFrame;
  if (f <= support) return [span / 2 - f * travelPerFrame, 0];
  const t = (f - support) / (24 - support);
  const swing = sin(PI * t);
  return [
    span * (t - 0.5) - mix(2.3, 6.5, pace) * sin(2 * PI * t),
    swing * mix(3.5, 8, pace) * (1.42 - t),
  ];
}

// Garments use a single shadow mass. The lit edge switches sides at
// the turn, leaving the outline intact against both water and stone.
const uniforms = [
  {
    coat: "#07050e",
    fold: "#1e1e2c",
    light: "#393949",
    trim: "#872025",
    edge: "#bc3728",
    knit: "#393443",
    tie: "#9d2926",
    stripe: "#e4aa50",
  },
  {
    coat: "#222027",
    fold: "#393741",
    light: "#56545a",
    trim: "#45434b",
    edge: "#777278",
    knit: "#4b4854",
    tie: "#194338",
    stripe: "#a0b3a7",
  },
  {
    coat: "#100d19",
    fold: "#292636",
    light: "#494552",
    trim: "#752025",
    edge: "#b43824",
    knit: "#47404a",
    tie: "#872025",
    stripe: "#dba357",
  },
  {
    coat: "#550f18",
    fold: "#99201b",
    light: "#e54721",
    trim: "#74101b",
    edge: "#d9341c",
  },
];

function shoes({ stroke, box }, hip, knee, sole, dx, dy, near, toe) {
  const ankle = offset(sole, 0, -3);
  const trouser = near ? "#45414c" : "#2b2836";
  stroke(ink, 5, hip, knee, ankle);
  stroke(trouser, 3, hip, knee, ankle);
  stroke(
    near ? "#68616a" : "#45414c",
    1,
    offset(knee, -1, -1),
    offset(between(knee, ankle, 0.67), -1, 0),
  );
  stroke(near ? "#302c37" : "#171521", 1, offset(knee, 1, 0), offset(ankle, 1, 0));
  const heel = offset(sole, -dx, -1 - toe * 2);
  const tip = offset(sole, dx * 2.5 + (dx < 0.1 ? Math.sign(sole[0]) : 0), dy - 1 + toe);
  stroke(ink, 4, heel, tip);
  stroke(near ? "#504c62" : "#332f43", 2, offset(heel, 0, -0.5), offset(tip, 0, -0.5));
  if (toe && dy < 0) stroke(ink, 2, heel, tip);
  else box(near ? "#91899c" : "#625b75", offset(tip, -1, -1), 2);
}

function sleeve(pen, kind, shoulder, elbow, hand, near, tip) {
  const { stroke, box } = pen;
  const { coat, fold, light, trim, edge } = uniforms[kind];
  const x = hand[0] - elbow[0],
    y = hand[1] - elbow[1];
  const len = hypot(x, y) || 1;
  const across = (n, along) => offset(hand, (n * y + along * x) / len, (along * y - n * x) / len);
  const cuff = across(0, -3);
  stroke(ink, 6, shoulder, elbow, cuff);
  stroke(coat, 5, shoulder, elbow, cuff);
  if (near) {
    const high = offset(shoulder, -1, -1);
    stroke(fold, 3, high, between(shoulder, elbow, 0.8));
    stroke(light, 1, offset(high, 0, -1), offset(high, -1, 1));
    stroke(fold, 2, offset(elbow, -1, 0), across(-1, -4));
    stroke(light, 1, across(-1, -5), across(0, -6));
  }
  stroke(ink, 3, across(-2, -3), across(2, -3));
  stroke(trim, 2, across(-2, -3), across(2, -3));
  stroke(near ? edge : trim, 1, across(-2, -3), across(0, -3));
  if (tip) {
    stroke("#35212a", 1, hand, tip);
    box("#ffcd88", tip);
  }
  stroke("#572e2c", 3, across(0, -1), hand);
  box(near ? "#d38c65" : "#ae6650", offset(hand, -1, -1), 2, 2);
  box(kind === 1 ? "#f5d6b5" : "#ffcb94", offset(hand, -1, -1), 2);
}

function robe({ stroke, fill, box }, kind, view, neck, hip, tail, front, width) {
  const { coat, fold, light, trim, edge, knit, tie, stripe } = uniforms[kind];
  const left = offset(neck, -width, 1),
    right = offset(neck, width, 1);
  const waist = offset(hip, -width + 1, 0),
    belt = offset(hip, width - 1, 0);
  if (kind === 3) {
    // Ron wears a short jumper. The legs stay visible below its ribbed hem.
    stroke(ink, 3, left, waist, belt, right, left);
    fill(coat, left, waist, belt, right);
    fill(fold, left, offset(waist, 2, -2), offset(belt, 0, -4), right);
    stroke(light, 1, left, neck, right);
    stroke(trim, 2, waist, belt);
    stroke(edge, 1, offset(waist, 1, -1), offset(belt, -1, -1));
    if (view >= 0) stroke("#ffdfbb", 2, offset(neck, -2, 0), offset(neck, 2, 2), right);
    return;
  }
  const hem = offset(between(tail, front, 0.5), 0, 1);
  const contour = [neck, left, waist, tail, hem, front, belt, right, neck];
  stroke(ink, 2, ...contour);
  fill(coat, ...contour);
  // The lining rolls out as the robe trails behind the lifted heel.
  if (abs(view) < 2) {
    const tuck = offset(hip, -2, 0);
    const low = between(tail, hem, 0.3);
    const end = between(hem, front, view < 0 ? 0.15 : 0.6);
    fill(fold, waist, tuck, end, hem, low);
    fill(light, offset(waist, 1, 3), between(tuck, end, 0.7), hem, low);
  } else {
    fill(fold, waist, between(tail, hem, 0.55), offset(tail, 1, -1));
    fill(fold, belt, offset(front, -1, -1), between(front, hem, 0.36));
  }
  // Anchor the pleat at the waist and let its lower edge follow the hem.
  const pleat = between(tail, hem, 0.64);
  stroke(coat, 1, between(waist, hip, 0.48), offset(pleat, 0, -1));
  stroke(trim, 2, tail, hem, front);
  stroke(edge, 1, tail, between(tail, hem, 0.75));
  stroke(ink, 5, offset(neck, 0, -2), offset(neck, 0, 1));
  if (view < 0) {
    // The folded hood sits under the coloured band at the nape.
    const point = offset(between(neck, hip, 0.54), view === -1 ? -1 : 0, 0);
    const nearFold = offset(left, 1, 1), farFold = offset(right, -1, 1);
    fill(fold, nearFold, farFold, point);
    stroke(ink, 1, nearFold, point, farFold);
    stroke(light, 1, offset(nearFold, 1, 0), offset(point, 0, -2));
    return;
  }

  const shift = [width - 1, 1.5, 0][view];
  const top = offset(neck, shift, 1), bottom = offset(hip, shift, 0);
  const half = view === 0 ? 1 : 2;
  stroke(ink, 2 * half + 3, top, bottom);
  stroke(knit, 2 * half + 1, top, bottom);
  stroke(fold, 1, offset(top, -half, 0), offset(bottom, -half, -1));
  stroke(coat, 1, offset(bottom, -half, -1), offset(bottom, half, -1));

  // The shirt, tie and lapels share the same centre line as the sweater.
  const knot = between(top, bottom, 0.18);
  const seam = between(top, bottom, 0.62);
  const lapel = offset(left, 0, -2);
  stroke(ink, 3, lapel, offset(knot, -half, 1));
  stroke(trim, 2, lapel, offset(knot, -half, 1));
  stroke(edge, 1, lapel, between(lapel, knot, 0.52));
  if (view > 0) stroke(trim, 2, offset(right, 0, -2), offset(knot, half, 1));
  stroke(coat, 1, offset(knot, -half, 2), offset(seam, 0, 1), offset(knot, half, 2));
  stroke("#b4a699", 2, offset(top, -half, 0), knot, offset(top, half, 0));
  stroke("#e0d6bd", 1, offset(top, -half, 0), offset(knot, -1, 0));
  if (view) stroke("#e0d6bd", 1, offset(top, half, 0), offset(knot, 1, 0));
  stroke(tie, 2, knot, seam);
  // Snap the stripe to the same two columns as the tie at each angle.
  const band = between(knot, seam, 0.4).map(Math.floor);
  box(stripe, offset(band, 1, 0));
  box(stripe, offset(band, 0, 1));
}

function collar({ stroke }, kind, neck, chin, view) {
  const { coat, trim, edge } = uniforms[kind];
  const center = offset(neck, view === -1 ? -1 : 0, 0);
  const left = offset(center, -5, -1),
    right = offset(center, 5, -1);
  const dip = offset(center, view === -1 ? -1 : 0, 2);
  stroke(ink, 5, chin, center);
  stroke(coat, 4, left, dip, right);
  stroke(trim, 2, left, dip, right);
  stroke(edge, 1, left, between(left, dip, 0.55));
}

function hair({ stroke }, chin, sway) {
  for (let i = -2; i <= 2; i++) {
    const root = offset(chin, i * 2, -4);
    const bend = offset(root, sway * 0.5, 6);
    const end = offset(root, sway, 11 + (i % 2));
    stroke("#622324", 3, root, bend, end);
    stroke("#b1431e", 1, root, bend, offset(end, 0, -2));
    if (i === -1 || i === 1) stroke("#ef8436", 1, bend, offset(bend, 0, 2));
  }
}

// Launch, knees through, extension, heel contact and weight absorption.
// Each key is [pelvis drop, lean, leading foot x/lift, trailing foot x/lift].
// prettier-ignore
const leap = [
  [0, 1, 4, 0, -4, 0], [2, 2, 4, 0, -4, 0], [5, 4, 4, 0, -4, 0],
  [3, 3, 5, 2, -4, 0], [0, 2, 6, 5, -4, 0], [-1, 2, 7, 7, -5, 2],
  [0, 2, 8, 8, -6, 4], [0, 1, 8, 8, -8, 6], [0, 0, 9, 7, -9, 7],
  [0, -1, 10, 5, -9, 7], [0, -1, 9, 3, -8, 6], [0, 0, 7, 1, -7, 4],
  [1, 1, 6, 0, -6, 2], [4, 3, 5, 0, -5, 0], [5, 4, 4, 0, -4, 0],
  [3, 3, 4, 0, -4, 0], [1, 2, 4, 0, -4, 0], [0, 1, 4, 0, -4, 0],
];

// At a sprint each planted boot travels 1.5px back per frame. After
// toe-off the heel folds up behind the knee before the next foot strike.
export function runningFoot(phase) {
  const f = (phase + 18) % 24;
  if (f <= 8) return [6 - 1.5 * f, 0];
  const t = (f - 8) / 16;
  return [12 * t - 6 - 6 * sin(2 * PI * t), 9 * sin(PI * t) * (1.4 - t)];
}

// Ron plants the leading heel, absorbs his weight and brings the back
// foot under him. Each pose gives hip drop, lean and rear ankle lift.
const stop = [
  [0, 4, 5], [1, 3, 3], [3, 2, 1], [4, 0, 0], [3, -1, 1],
  [2, 0, 2], [1, 1, 1], [0, 1, 0], [0, 0, 0],
];

function figure(pen, kind, view, mode, frame, speaking) {
  const pace = mode === "run" ? 1 : mode === "jog" ? 0.5 : 0;
  const sprint = kind === 3 && mode === "run";
  const together = mode === "together";
  const join = mode === "join" ? frame / 5 : 0;
  const guiding = mode === "lead" || mode === "lookBack";
  const moving = pace > 0 || mode === "walk" || guiding || together;
  const brake = mode === "brake";
  const [sink, shift, heelLift] = brake ? stop[frame] : [0, 0, 0];
  // Ron reaches for Ginny before he drops to her height. Continue the
  // same gesture into the hug so his hands never fall back to his sides.
  const reachOut = mode === "catch" ? min(1, frame / 10) : 0;
  const jump = mode === "jump",
    cast = mode === "cast",
    idle = mode === "idle" || mode === "guard" || mode === "clasp";
  const order = mode === "command" ? frame / 8 : 0;
  const panic = mode === "panic" ? frame / 8 : 0;
  const guard = mode === "guard" ? frame / 8 : 0;
  const clasp = mode === "clasp" ? frame / 8 : 0;
  const hug = mode === "catch" ? max(0, frame - 10) / 10 : mode === "hug" ? min(1, frame / 10) : 0;
  const concern = reachOut * (1 - hug);
  const squeeze = mode === "hug" ? max(0, frame - 10) / 2 : 0;
  const kneel = mode === "reach" ? frame / 6 : kind === 3 ? hug * 0.69 : 0;
  const brace = mode === "brace" ? frame / 7 : 0;
  const cough = mode === "cough" ? frame / 7 : 0;
  const recoil = mode === "hurt" ? frame / 7 : 0;
  const thrust = cast ? frame / 7 : 0;
  const [drop, pitch, lead, up, trail, lift] = jump ? leap[frame] : [0, 0];
  // At rest the hips open toward the camera, even when looking sideways.
  const restingSideways = idle && view === 0;
  const facing = restingSideways ? 1 : view;
  const angle = restingSideways ? PI / 6 : (view * PI) / 4;
  const dx = cos(angle),
    dy = sin(angle);
  const turn = (point, forward, side, height) =>
    offset(point, forward * dx - side * dy, (forward * dy + side * dx) / 1.65 - height);
  const size = [0, 3, -2, 2][kind];
  const cycle = ((frame - 6) * PI) / 12;
  const bounce = moving
    ? (sprint ? 1.65 : mix(0.95, 1.55, pace)) * sin(2 * cycle + mix(0.85, 0.4, pace))
    : 0;
  const crouch = sink + 2 * concern + drop + kneel * 8 + 3 * brace + 2 * recoil + 4 * cough + (cast ? 2 : 0);
  const hip = [hug * 2, -18 - size * 0.5 + bounce + crouch];
  const lean =
    shift + 3 * concern + pitch + 6 * panic + 2 * guard + 2 * clasp +
    (moving ? mix(kind === 1 ? 0.5 : 1.3, 4.8, pace) : 0) +
    kneel * (kind === 3 ? 3 : 4) + (kind === 2 ? hug : 0) + squeeze * 0.5 +
    brace * 2 -
    recoil * 5 +
    thrust * 3 + cough * 6;
  const neck = turn(
    hip,
    lean,
    moving ? 0.65 * sin(cycle) : 0,
    14 + size * 0.5 - abs(lean) * 0.35 + (mode === "idle" && frame & 1 ? 1 : 0),
  );
  const chin = turn(neck, kind === 1 ? 0.5 : 1, 0, (view < 0 ? -1.1 : -0.2) - kneel * 2);
  // Tuck their chins past each other as the shoulders come together.
  if (hug) chin[0] -= (kind === 2 ? 3 : 2) * hug;
  const heels = [],
    hands = [],
    legs = [];
  const swing = mix([5, 3, 4, 6][kind], 9, pace);
  const flight = jump ? sin((frame * PI) / 17) : 0;
  let tip;
  for (const side of [-1, 1]) {
    const near = side === 1;
    const phase = (frame + (near ? 0 : 12)) % 24;
    const stand = (cast ? 5 : 2.3 - 1.8 * abs(dy)) + 3 * (brace + recoil) + 4 * kneel;
    let step = -side * stand, height = 0;
    if (sprint) [step, height] = runningFoot(phase);
    else if (brake) {
      step = near ? max(0, 6 - frame * 1.7) : -2 - 4 * sin(PI * frame / 8);
      height = near ? 0 : heelLift;
    } else if (moving) [step, height] = footfall(phase, pace);
    else if (jump) [step, height] = near ? [trail, lift] : [lead, up];
    const foot = turn([0, -1], step, side * (moving ? 2 : 2.5), height);
    if (!sprint && pace && step < 0) foot[0] -= dx * min(4, height) * pace;
    const socket = turn(hip, 0, side * 1.8, 0);
    const flex = max(0, 0.7 + 0.85 * height + 0.6 * crouch - abs(step) * 0.22);
    const drive = (jump && !near ? 0.45 : pace * 0.43) * height;
    const knee = turn(between(socket, foot, 0.51), flex + drive, 0, height * 0.38 + drive);
    if (sprint || brake) {
      // Solve the two equal leg segments in profile. The knee stays in
      // front of the ankle, even when the trailing heel comes up high.
      const vx = foot[0] - socket[0], vy = foot[1] - 3 - socket[1];
      const length = hypot(vx, vy) || 1;
      const bend = Math.sqrt(max(0, 8.7 ** 2 - (length / 2) ** 2)) / length;
      knee[0] = socket[0] + vx / 2 + vy * bend;
      knee[1] = socket[1] + vy / 2 - vx * bend;
    }
    if (near && kneel) knee[1] += 5 * kneel;
    if (kind === 3 && hug) {
      knee[0] = mix(knee[0], near ? 0 : 8, hug);
      knee[1] = mix(knee[1], near ? 0 : -10, hug);
      foot[0] = mix(foot[0], near ? -8 : 7, hug);
    }
    legs.push(() => shoes(pen, socket, knee, foot, dx, dy, near, height > 3 && step < 0 ? 1 : 0));

    // The trailing foot lifts the back of the robe. The heel and sole
    // turn toward the camera underneath the curved, raised hem.
    if (kind !== 3 && moving && view < 0 && step < -1 && height > 1) {
      const { coat, fold, trim } = uniforms[kind];
      const heel = offset(foot, -dx * 1.4, -3);
      const bend = offset(heel, 0, -3);
      const root = offset(hip, side * 2, 2);
      heels.push({
        side,
        bend,
        draw: () => {
          const { stroke } = pen;
          stroke(coat, 7, root, bend);
          stroke(fold, 3, offset(root, -1, 2), offset(bend, -1, 0));
          stroke(trim, 2, offset(bend, -3, 2), bend, offset(bend, 3, 2));
          stroke("#666379", 4, offset(heel, 0, -1), offset(heel, dx * 2, 3));
          stroke(ink, 3, heel, offset(heel, dx * 2, 4));
        },
      });
    }
    const arm = moving ? -side * swing * cos(cycle + 0.55 * pace) : 0;
    const shoulder = turn(neck, arm * 0.18, side * (3.8 + abs(dy)), -3 + 0.12 * arm);
    let hand = turn(
      shoulder,
      arm + mix(0.5, 1, pace),
      side * 0.8,
      -12 + abs(arm) * 0.35 + pace * (4 + arm * 0.18),
    );
    if (view === -2 && moving) {
      hand[0] += side * (0.7 + 0.13 * abs(arm));
      hand[1] += arm * 0.22;
    }
    if (idle && kind === 0) hand = turn(shoulder, near ? -0.3 : 2, side, -12);
    if (idle && view >= 0 && view < 2 && !near) hand = offset(neck, 6, 14);
    if (idle && kind === 1 && (near || view < 0 || view === 2))
      hand = turn(shoulder, near ? 0.6 : 1, side * 0.5, -12);
    if (idle && kind === 2 && view >= 0)
      hand = near ? turn(shoulder, 3.7, -2.5, -5) : turn(shoulder, 2, 0, -11);
    if (mode === "command" || mode === "panic") {
      // One hand behind his back. The other points, then grasps at the diary.
      hand = near
        ? between(offset(neck, -6, 14), offset(neck, 12, 7), panic)
        : between(offset(neck, 5, 14), offset(neck, 16, 0), order + panic);
    }
    if (guard && near) hand = between(hand, offset(neck, 9, 6), guard);
    if (clasp) hand = between(hand, offset(chin, near ? 2 : 5, 3), clasp);
    if (jump) hand = turn(shoulder, side * 10 * flight, side * 2, -11 + (near ? 14 : 9) * flight);
    if (mode === "reach") hand = turn(shoulder, (near ? 3 : 11) * kneel, side, -12 + kneel * 2);
    if (reachOut) {
      const reach = near ? reachOut ** 2 : reachOut;
      hand = between(hand, offset(neck, near ? 8 : 12, near ? 8 : 4), reach);
    }
    if (hug) {
      // Reach past the other shoulder. Ron is in front, with the near
      // sleeve crossing Ginny's back as he drops to one knee.
      const reach = offset(neck, near ? 12 : 10, kind === 3 ? -1 : 5);
      hand = between(hand, reach, hug);
    }
    if (brace) hand = turn(shoulder, (near ? 6 : 10) * brace, side * 2, -12 + brace * 10);
    if (recoil) hand = turn(shoulder, (near ? -8 : 6) * recoil, side * 2, -12 + recoil * 9);
    if (cough) {
      const cover = Math.min(1, cough * 2.4);
      hand = near ? between(hand, offset(chin, 3, 0), cover) : offset(hand, -4 * cough, 3 * cough);
    }
    if (cast)
      hand = near
        ? offset(shoulder, 6 + 7 * thrust, -1 + (1 + view * 2) * thrust)
        : turn(shoulder, -6 * thrust, side * 2, -10 + 4 * thrust);
    let elbow = turn(between(shoulder, hand, 0.5), -1 - 3.5 * pace, side * 0.5, -1 - pace);
    if (idle && !near && view >= 0 && view < 2) elbow = offset(neck, 5, 8);
    if (idle && kind === 2 && near && view >= 0) elbow = turn(shoulder, 0.5, 0.5, -8);
    if (order && !near) elbow = between(elbow, offset(neck, 10, 2), order);
    if (reachOut) elbow = between(elbow, offset(neck, near ? 2 : 5, near ? 9 : 7), reachOut);
    if (hug) elbow = between(elbow, offset(neck, 6, kind === 3 ? 4 : 7), hug);
    if (guiding && near) {
      elbow = offset(neck, -6, 8);
      hand = offset(neck, -8, 6);
    }
    if (sprint || brake) {
      // Bent elbows pump opposite the landing boot. On the last step the
      // hands drop and the shoulders carry through over the planted leg.
      const pump = sprint ? -side * cos(cycle + 0.45) : -side;
      const weight = sprint ? 1 : 1 - frame / 8;
      elbow = between(elbow, offset(shoulder, 6 * pump - 2, 5 - 2 * abs(pump)), weight);
      hand = between(hand, offset(shoulder, 8 * pump + 3, 4 - 4 * pump), weight);
    }
    if ((together || join) && !near) {
      hand = between(hand, [9, -17], together ? 1 : join);
      elbow = offset(between(shoulder, hand, 0.5), 0, 1);
    }
    if (near && cough) elbow = turn(shoulder, 4, 2, -8);
    if (cast && near) elbow = offset(between(shoulder, hand, 0.5), -1, 4 - 4 * thrust);
    if (near && !kind) {
      tip = cast
        ? offset(hand, 3 + 8 * thrust, -10 + (9 + view * 2) * thrust)
        : offset(hand, idle && view >= 0 ? 9 : view === -2 ? 6 : 4 + arm * 0.55, 8 - arm * 0.77);
      if (guiding) tip = offset(hand, -5, -7);
      if (guard) tip = offset(hand, 9, 8 - 16 * guard);
      if (cough) tip = offset(hand, 9, -5);
      if (jump || brace || recoil) tip = offset(hand, 7, -7);
      tip = tip.map(round);
    }
    const wand = near ? tip : null;
    hands.push(() => sleeve(pen, kind, shoulder, elbow, hand, near, wand));
  }
  const billow = (moving ? 2 + 5 * pace : 0) + flight * 7 + (moving ? sin(2 * cycle - 1) : 0);
  const hem = hip[1] + 13.5 - 0.65 * crouch - (moving ? 2 : 0);
  const drift = moving ? dy * 1.8 * sin(cycle - 1) : 0;
  const width = 4 + abs(dy) + (view < 0 ? 0.5 : 0);
  const flare = view < 0 && moving ? 0.5 + pace : 0;
  const tail = [
    hip[0] - width - 1 - flare - dx * (billow + 2.5) + drift,
    hem - billow * (view < 0 ? 0.35 : 0.64) + drift * 0.5,
  ];
  const front = [
    hip[0] + width + flare + drift - dx * (2 + billow * 0.4) + (view === -1 ? 2 : 0),
    hem - billow * 0.23 - drift * 0.65,
  ];
  for (const { side, bend } of heels) {
    // Carry the outside corner with the heel instead of letting a flat
    // hem cut across the ankle at the point of maximum extension.
    const corner = view === -2 && side > 0 ? front : tail;
    corner[0] = mix(corner[0], bend[0] + (corner === front ? 4 : -4), 0.75);
    corner[1] = bend[1] + 2;
  }
  const sway = -dx * (moving ? 3 + sin(cycle - 0.6) : 1);
  const open = facing > 0;
  if (!open) legs[0]();
  const farHandVisible = abs(view) === 2;
  if (!farHandVisible) hands[0]();
  if (kind === 2 && view >= 0) hair(pen, chin, sway);
  // In profile the near knee passes through the slit.
  const covered = view < 0 && kind !== 3;
  if (covered) legs[1]();
  if (kind === 1) {
    const corner = offset(tail, -4 - order * 5, 2 - 6 * order);
    const collar = offset(neck, -5, -2);
    const edge = between(collar, corner, 0.65);
    pen.fill(ink, collar, edge, corner, offset(tail, 6, 2), neck);
    pen.fill("#223139", offset(collar, 1, 1), offset(corner, 2, -2), tail);
    pen.stroke("#49605f", 1, collar, edge, corner);
  }
  robe(pen, kind, facing, neck, hip, tail, front, width);
  if (kind === 1 && facing === 1) {
    pen.box("#153938", offset(neck, -2, 5), 3, 4);
    pen.box("#b0d1c0", offset(neck, -2, 5), 3);
    pen.box("#91b8a5", offset(neck, -1, 6), 1, 3);
    pen.box("#e8f6dc", offset(neck, 0, 5));
    if (order > 0.8 || panic > 0.8)
      pen.box("#f5d6b5", offset(neck, 16, -1), 4);
  }
  for (const heel of heels) heel.draw();
  if (open) legs[0]();
  if (!covered) legs[1]();
  if (kind === 2 && view >= 0) {
    const hem = offset(hip, 0, 5);
    pen.fill(
      "#2a2433",
      offset(hip, -3, 0),
      offset(hip, 3, 0),
      offset(hem, 4.5, 0),
      offset(hem, -4, 0),
    );
    for (const x of [-2, -0.5, 1, 2.5]) {
      pen.stroke("#494552", 1, offset(hip, x, 0), offset(hem, x * 1.4, 0));
    }
    pen.stroke(ink, 1, offset(hem, -4, 0), offset(hem, 4.5, 0));
  }
  if (farHandVisible) hands[0]();
  if (view < 0) collar(pen, kind, neck, chin, view);
  if (kind === 2 && view < 0) hair(pen, chin, sway);
  if (kind === 2) hands[1]();
  if (kind === 2 && view >= 0) {
    const lock = offset(chin, -4, -3);
    const end = offset(chin, -4 + sway, 5);
    pen.stroke("#721e14", 3, lock, end);
    pen.stroke("#ce4317", 1, lock, offset(end, 0, -1));
    pen.box("#ffab46", offset(lock, -1, 1), 3);
    for (let i = 0; i < 4; i++) {
      const plait = offset(end, i % 2, 2 * i);
      pen.box("#7c2516", plait, 2, 3);
      pen.box("#dd5621", plait, 1, 2);
    }
    pen.box("#eab54a", offset(end, 0, 7), 3);
  }
  const blink = (mode === "idle" && frame > 1) || (brake && frame === 7) || cough > 0.55 || hug > 0.75;
  const headView = mode === "lookBack" || mode === "join" || (kind === 2 && hug > 0.55) ? 1 : facing;
  head(pen, kind, headView, chin, blink, cough * 0.28, speaking || cough > 0.45);
  if (kind !== 2) hands[1]();
  return tip;
}

// Relative to her final standing mark. Shoulders lead the recovery, then
// the near foot comes under the body before taking her weight.
function rise(pen, frame) {
  if (frame === 48) return figure(pen, 2, 0, "idle", 0, false);
  const { stroke, fill } = pen;
  const ease = (a, b) => {
    const t = min(1, max(0, (frame - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const stir = ease(0, 10),
    sit = ease(9, 24),
    tuck = ease(18, 32),
    stand = ease(30, 48);
  const hip = [-13 + 8 * sit + 5 * tuck, -6 - 2 * sit - 2 * tuck - 7 * stand];
  const neck = [
    -24 + 3 * stir + 14 * sit + 8 * tuck - stand,
    -10 - (frame < 0 ? 1 : 0) - stir - 8 * sit - 2 * tuck - 9 * stand,
  ];
  const chin = offset(neck, -2 + 3 * sit, -1 - stir + sit);
  const hem = between(hip, [0, -4], 0.8);
  const elbow = [-20 + 13 * sit + 4 * stand, -6 - 4 * sit - 11 * stand];
  const hand = [-15 + 8 * sit + 9 * stand, -2 - 2 * tuck - 16 * stand];
  const hairEnd = offset(chin, -9 + 3 * sit, 4 + 4 * sit);
  stroke("#571821", 7, chin, hairEnd);
  stroke("#a53015", 5, chin, hairEnd);
  stroke("#dd5a20", 1, offset(chin, -1, 1), offset(hairEnd, 0, -1));
  for (const side of [-1, 1]) {
    const foot = [3 * side + 3 * tuck * (1 - stand) - 5 * side * tuck, side - 1];
    const knee = [
      -7 + 6 * sit + (side === 1 ? 6 : 1) * tuck - 4 * side * stand,
      -4 - (side === 1 ? 5 : 2) * sit - 3 * tuck + side * stand * 2,
    ];
    shoes(pen, hip, knee, foot, 1, 0, side > 0, 0);
  }
  sleeve(pen, 2, neck, between(neck, hip, 0.6), offset(hip, 4, -2), false);
  if (sit < 1) {
    stroke(ink, 10, neck, hip);
    stroke(black, 8, neck, hip);
    fill(ink, offset(hip, -5, -3), offset(hip, 3, -4), offset(hem, 2, 3), offset(hip, -4, 4));
    stroke(cloth, 6, neck, hip, hem);
    stroke("#912525", 2, offset(neck, 0, -3), offset(hip, 1, -3));
    stroke("#d5cdc3", 2, offset(neck, 0, -3), offset(neck, 2, -1));
    stroke(fold, 1, offset(hip, -1, 2), offset(hem, -1, 1));
  } else robe(pen, 2, 0, neck, hip, offset(hip, -5, 7 + 7 * stand), hem, 4);
  if (sit > 0.7) hair(pen, chin, -1);
  head(pen, 2, stand > 0.5 ? 1 : 0, offset(chin, 0, 1 - sit), stir < 0.7, -1.4 * (1 - sit));
  sleeve(pen, 2, neck, elbow, hand, true);
}

export function characterFrames(make) {
  // Keep a few sheets per playback instead of a GPU surface for every pose.
  const width = 80,
    height = 64,
    originX = 43,
    originY = 55;
  const cache = new Map();
  let image;
  return (kind, view, mode, frame, speaking = false, poisoned = false) => {
    const key = [kind, view, mode, frame, speaking, poisoned].join("/");
    if (!cache.has(key)) {
      const slot = cache.size % 64;
      const x = (slot % 8) * width,
        y = Math.floor(slot / 8) * height;
      if (!slot) image = make(8 * width, 8 * height);
      const ctx = image.getContext("2d");
      ctx.save();
      ctx.translate(x + originX, y + originY);
      const pen = brushes(ctx, poisoned);
      const tip =
        mode === "rise" ? rise(pen, frame) : figure(pen, kind, view, mode, frame, speaking);
      ctx.restore();
      cache.set(key, {
        source: [image, x, y, width, height, -originX, -originY, width, height],
        tip: tip || [0, 0],
      });
    }
    return cache.get(key);
  };
}
