// Exposure sheet in milliseconds relative to the sound and projectile cue.
// Each row poses the whole figure. The shoes stay on their marks while
// weight rolls from the back hip to the front knee. The last four poses
// let the arm fall under its own weight while the lining rolls back in.
// ms, hips x, drop, lean, elbow reach, wrist height, aim blend, wrist angle,
// free hand x/y, train extension, exposed lining
const keys = [
  [-570,  0, 1,  0,  5, 10, 0,  22, -2, 11, 0, 0],
  [-495,  0, 2,  0,  7,  8, 0,   2, -1, 10, 0, 0],
  [-435, -1, 3, -1,  9,  6, 0, -18,  0,  8, 1, 0],
  [-363, -2, 4, -2,  9,  3, 0, -38,  2,  6, 1, 0],
  [-285, -2, 5, -2,  8,  1, 0, -54,  3,  5, 0, 0],
  [-183, -2, 5, -2,  8,  0, 0, -61,  3,  5, 0, 0],
  [-129, -1, 5,  0,  9, -1, .18, -60, 0,  5, 0, 0],
  [ -88,  0, 5,  2, 11, -1, .42, -48,-3,  4, 1, .1],
  [ -55,  1, 5,  3, 12, -1, .70, -30,-6,  3, 3, .3],
  [ -26,  2, 5,  4, 13,  0, .92, -12,-8,  2, 5, .55],
  [ -10,  2, 5,  4, 13,  0, 1,    0,-9,  2, 6, .7],
  [  48,  2, 5,  4, 13,  0, 1,    2,-9,  3, 8, 1],
  [  95,  2, 5,  3, 12,  2, .94,  9,-8,  4, 9, .95],
  [ 145,  1, 4,  3, 11,  4, .79, 19,-7,  5, 8, .8],
  [ 195,  1, 3,  2, 10,  6, .58, 29,-6,  7, 6, .65],
  [ 245,  0, 2,  1,  8,  8, .36, 36,-5,  8, 4, .45],
  [ 298,  0, 1,  0,  6, 10, .16, 38,-4, 10, 2, .22],
  [ 355,  0, 1,  0,  4, 11, 0,   31,-3, 11, 1, 0],
];

// Expose quick arcs on ones, slower transfers on twos. The six-frame
// preparation and short release hold retain their exact drawings.
const poses = [];
for (let i = 0; i < keys.length; i++) {
  const a = keys[i], b = keys[i + 1];
  poses.push(a);
  if (!b || i === 4 || i === 10) continue;
  const interval = i >= 5 && i < 10 ? 1000 / 60 : 1000 / 30;
  const count = Math.round((b[0] - a[0]) / interval);
  for (let j = 1; j < count; j++) {
    poses.push(a.map((value, k) => value + (b[k] - value) * j / count));
  }
}

// Seconds from release for an exposure index.
export function castAge(frame) {
  return poses[Math.max(0, Math.min(poses.length - 1, frame))][0] / 1000;
}

export function castFrame(age) {
  let i = poses.length - 1;
  while (i && age * 1000 < poses[i][0]) i--;
  return i;
}

export function castingPose(frame, close, degrees) {
  const [, shift, drop, lean, reach, low, aim, wrist, back, down, train, lining] = poses[frame];
  const radians = Math.PI / 180;
  const angle = degrees * radians;
  // The cave obstacles are within arm's reach. Keep the elbow close
  // and pivot at the wrist so the tip never crosses the target.
  const scale = close ? 0.35 : 1;
  const length = close ? 3 : 13 - Math.max(0, degrees - 40) * 0.15;
  const age = poses[frame][0];
  const plant = (start, end) => Math.max(0, Math.min(1, (age - start) / 120, (end - age) / 110));
  return {
    front: plant(-505, 420),
    rear: plant(-570, 355),
    shift: shift * scale,
    drop: drop * scale,
    lean: lean * scale,
    hand: [
      reach * (close ? 0.6 : 1) * (1 - aim) + length * Math.cos(angle) * aim,
      low * (1 - aim) + (length * Math.sin(angle) + (close ? 4 : 0)) * aim,
    ],
    bend: close ? 4 : 5 - 4 * aim,
    angle: Math.min(72 * radians, wrist * radians + angle * aim),
    balance: [back * scale, close ? 6 + down * 0.5 : down],
    train: train * scale,
    lining: lining * scale,
  };
}
