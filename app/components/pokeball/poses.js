// Key poses for the trainer, authored against the storyboard references.
// Rotations are rest-frame deltas (see rig.js). +x is the trainer's left,
// +z faces the camera, so screen-left is -x.

const curl = (side, a, b, c) => {
  const s = side === "R" ? 1 : -1,
    out = {};
  ["B", "C", "D", "E"].forEach((f, i) => {
    const k = i * 0.05;
    out[side + "Finger" + f + "0"] = [0, 0, s * (a + k)];
    out[side + "Finger" + f + "1"] = [0, 0, s * (b + k)];
    out[side + "Finger" + f + "2"] = [0, 0, s * c];
  });
  return out;
};

// Rest positions on this skin put A opposite the palm and B through E in
// descending order from the thumb. The shorter outside digits curl earlier.
const GRIP = {
  RFingerA0: [-0.04, 0.22, -0.18], // thumb opposes the band
  RFingerA1: [0.18, 0.12, 0.2],
  RFingerA2: [0.12, 0, 0.24],
};
for (const [digit, spread, base, middle, tip] of [
  ["B", 0.07, 0.34, 0.68, 0.5], // index
  ["C", 0.015, 0.36, 0.74, 0.52], // middle
  ["D", -0.04, 0.42, 0.78, 0.55], // ring
  ["E", -0.1, 0.5, 0.84, 0.58], // little
]) {
  GRIP["RFinger" + digit + "0"] = [0, spread, base];
  GRIP["RFinger" + digit + "1"] = [0, 0, middle];
  GRIP["RFinger" + digit + "2"] = [0, 0, tip];
}
// A loose, natural hand: knuckles bent a little more than the tips.
const RELAXED_LEFT = curl("L", 0.32, 0.45, 0.3);

// Reference 1: the ball is presented to the lens, fingers over the red shell.
export const HOLD = {
  Spine0: [0, -0.06, 0],
  Spine1: [0.04, -0.22, 0],
  Neck: [0, 0.05, 0],
  Head: [-0.04, 0.07, 0.03],
  // Elbow low and out to the side, forearm rising toward the lens, so the
  // camera never looks down the short sleeve.
  RShoulder: [0, 0, -0.1],
  RArm: { aim: [-0.86, -0.12, 0.5] },
  RForeArm: { aim: [0.1, 0.95, 0.8] },
  RHand: [0, 0, 0.28],
  LArm: { aim: [0.25, -1, 0.05] },
  LForeArm: { aim: [0.1, -1, 0.25] },
  RThigh: { aim: [-0.12, -1, 0] },
  LThigh: { aim: [0.12, -1, 0] },
  ...GRIP,
  ...RELAXED_LEFT,
};

// A breath later: the line is spoken with a slight forward lean.
export const SPEAK = {
  ...HOLD,
  Spine1: [0.08, -0.25, 0.02],
  Head: [-0.05, 0.07, 0.035],
};

// Reference 2: ball drawn back beside the cap, elbow raised.
export const DRAW = {
  Hips: [0, -0.2, 0],
  Spine0: [0.04, -0.12, 0],
  Spine1: [0.1, -0.18, -0.04],
  Neck: [0.06, 0.12, 0],
  Head: [-0.19, 0.13, 0.06],
  // Elbow lifted above the shoulder; the forearm hangs back down so the ball
  // sits beside the cheek with the fingers wrapped over it (reference 2).
  RShoulder: [0, 0, -0.3],
  RArm: { aim: [-0.8, 0.8, -0.15], twist: -0.2 },
  // Rolling the forearm brings the glove over the front of the ball.
  RForeArm: { aim: [0.3, -0.1, 0.5], twist: 1.3 },
  RHand: [0.1, 0, 0.35],
  LArm: { aim: [0.45, -0.85, 0.35] },
  LForeArm: { aim: [0, -0.4, 1] },
  LHand: [0, 0, -0.3],
  RThigh: { aim: [-0.2, -1, 0.05] },
  LThigh: { aim: [0.2, -1, -0.05] },
  RJakets: [0.05, 0, 0],
  LJakets: [0.05, 0, 0],
  ...GRIP,
  ...RELAXED_LEFT,
};

// The ball rises straight up past the cap before tucking behind the head,
// so it travels over the face rather than across it.
export const LIFT = {
  ...DRAW,
  Hips: [0, -0.32, 0],
  Spine0: [0.045, -0.15, 0.015],
  Spine1: [0.1, -0.2, 0.01],
  Neck: [0.03, 0.18, 0],
  Head: [0.05, 0.27, 0.03],
  RShoulder: [0, 0, -0.35],
  RArm: { aim: [-0.95, 0.8, -0.1], twist: -0.2 },
  RForeArm: { aim: [-0.5, 0.85, 0.15], twist: 1.1 },
  RHand: [0.1, 0, 0.35],
};

// Between the cap and the coil: the hand sweeps up and back over the shoulder.
export const SWING = {
  Hips: [0, -0.45, 0],
  Spine0: [0.05, -0.18, 0.03],
  Spine1: [0.1, -0.22, 0.06],
  Neck: [0, 0.25, 0],
  Head: [0.24, 0.4, 0.05],
  // The draw-back arm carried round by the extra shoulder turn: the ball
  // is cocked up behind the head, clear of the face, as the torso turns.
  RShoulder: [0, 0, -0.3],
  RArm: { aim: [-0.45, 0.85, -0.6], twist: -0.2 },
  RForeArm: { aim: [0.35, 0.2, 0.1], twist: 1.0 },
  RHand: [0.1, 0, 0.35],
  LArm: { aim: [-0.75, -0.05, 0.65] },
  LForeArm: { aim: [-0.8, 0.05, 0.6] },
  LHand: [0, 0, -0.1],
  RThigh: { aim: [-0.25, -1, 0.12] },
  RLeg: { aim: [-0.1, -1, 0] },
  LThigh: { aim: [0.3, -1, -0.1] },
  LLeg: { aim: [0.15, -1, 0.03] },
  RJakets: [0.08, 0, 0.1],
  LJakets: [0.06, 0, 0.08],
  ...GRIP,
  ...curl("L", 0.4, 0.5, 0.3),
};

// Between the swing and the coil the throwing arm rises up and back over the
// shoulder, so the ball never crosses the face on its way behind him.
export const REACH = {
  Hips: [-0.03, -0.7, 0.06],
  Spine0: [0.055, -0.21, 0.045],
  Spine1: [0.105, -0.33, 0.095],
  Neck: [0, 0.33, 0],
  Head: [0.18, 0.62, -0.02],
  RShoulder: [0, 0, -0.1],
  RArm: { aim: [0.6, 0.6, -0.5], twist: 0 },
  RForeArm: { aim: [0.75, 0.55, -0.35], twist: 0.7 },
  RHand: [0, 0, 0.5],
  LArm: { aim: [-0.85, 0.12, 0.67] },
  LForeArm: { aim: [-0.9, 0.05, 0.58] },
  LHand: [0, 0, -0.1],
  RThigh: { aim: [-0.28, -1, 0.16] },
  RLeg: { aim: [-0.11, -1, 0] },
  LThigh: { aim: [0.35, -1, -0.12] },
  LLeg: { aim: [0.18, -1, 0.04] },
  RJakets: [0.1, 0, 0.15],
  LJakets: [0.08, 0, 0.12],
  ...GRIP,
  ...curl("L", 0.3, 0.4, 0.25),
};

// Reference 3: the coil. Shoulders past the hips, glove arm pointing at the
// target on screen-left, and the throwing arm cocked in an L: elbow level with
// the shoulder and behind it, forearm upright, ball beside the ear. Eyes stay
// on the visitor.
export const COIL = {
  Hips: [-0.06, -0.94, 0.12],
  Spine0: [0.06, -0.24, 0.06],
  Spine1: [0.1, -0.41, 0.15],
  Neck: [0, 0.4, 0],
  Head: [0.12, 0.84, -0.1],
  RShoulder: [0, 0, -0.22],
  RArm: { aim: [0.86, 0.17, -0.48], twist: 0.12 },
  RForeArm: { aim: [0.2, 0.95, -0.22], twist: 0.6 },
  // Wrist cocked back behind the ball (negative z extends it in this rig).
  RHand: [0, 0, -0.2],
  LArm: { aim: [-0.88, 0.34, 0.46] },
  LForeArm: { aim: [-0.55, 0.56, 0.62] },
  LHand: [0, 0, -0.1],
  RThigh: { aim: [-0.3, -1, 0.2] },
  RLeg: { aim: [-0.12, -1, 0] },
  LThigh: { aim: [0.4, -1, -0.15] },
  LLeg: { aim: [0.2, -1, 0.05] },
  RJakets: [0.12, 0, 0.2],
  LJakets: [0.1, 0, 0.15],
  ...GRIP,
  ...curl("L", 0.25, 0.3, 0.2),
};

// The coil keeps loading through its hold, so the scroll never parks on a
// frozen frame: a touch more turn, the elbow drifts back, the glove reaches.
export const COIL_DEEP = {
  ...COIL,
  Hips: [-0.07, -0.99, 0.13],
  Spine1: [0.11, -0.47, 0.17],
  RArm: { aim: [0.8, 0.24, -0.55], twist: 0.14 },
  RForeArm: { aim: [0.14, 0.95, -0.3], twist: 0.62 },
  LArm: { aim: [-0.92, 0.38, 0.4] },
  LForeArm: { aim: [-0.66, 0.5, 0.56] },
};

// Overhand: hips have unwound first, the elbow is high and leading, the ball
// rides up behind the head before the forearm whips forward.
export const OVERHAND = {
  Hips: [0.04, -0.25, 0],
  Spine0: [0.1, -0.2, -0.02],
  Spine1: [0.14, -0.05, -0.08],
  Neck: [0, 0.15, 0],
  Head: [-0.08, 0.15, 0.05],
  RShoulder: [0, 0.1, -0.2],
  RArm: { aim: [-0.89, 0.55, -0.4] },
  RForeArm: { aim: [0.15, 1, -0.45] },
  // Layback: the wrist stays extended so the ball rides on the finger pads
  // behind the hand instead of the glove curling over the top of it.
  RHand: [0, 0, -0.5],
  LArm: { aim: [-0.55, -0.35, 0.75] },
  LForeArm: { aim: [0.25, -0.15, 1] },
  LHand: [0, 0, -0.3],
  RThigh: { aim: [-0.3, -1, 0.3] },
  RLeg: { aim: [-0.12, -1, -0.05] },
  LThigh: { aim: [0.38, -1, -0.15] },
  LLeg: { aim: [0.18, -1, 0.02] },
  RJakets: [0.15, 0, 0.25],
  LJakets: [0.12, 0, 0.2],
  ...GRIP,
  ...curl("L", 0.7, 0.9, 0.6),
};

// Reference 4: release. Unwound, leaning in, arm whipped toward camera-left.
export const THROW = {
  Hips: [0.1, 0.25, 0],
  Spine0: [0.25, 0.18, -0.05],
  Spine1: [0.3, 0.22, -0.1],
  Neck: [-0.1, -0.1, 0],
  Head: [-0.35, -0.69, 0.13],
  RShoulder: [0, 0.2, -0.05],
  RArm: { aim: [-0.5, 0, 1] },
  RForeArm: { aim: [-0.55, -0.08, 1] },
  // Still behind the ball as it leaves the fingers; the snap comes after.
  RHand: [-0.1, -0.17, -0.12],
  LArm: { aim: [0.55, -0.6, -0.5] },
  LForeArm: { aim: [0, 0.35, 0.9] },
  LHand: [0, 0, -0.4],
  RThigh: { aim: [-0.3, -1, 0.4] },
  RLeg: { aim: [-0.15, -1, -0.15] },
  LThigh: { aim: [0.35, -1, -0.15] },
  LLeg: { aim: [0.15, -1, 0] },
  RJakets: [-0.15, 0, -0.25],
  LJakets: [-0.12, 0, -0.2],
  ...curl("R", 0.05, 0.1, 0.05),
  ...RELAXED_LEFT,
};

// Weight travels over the front leg after the ball is free.
export const FINISH = {
  ...THROW,
  Hips: [0.15, 0.46, -0.12],
  Spine0: [0.24, 0.27, -0.1],
  Spine1: [0.3, 0.2, -0.16],
  Head: [-0.46, -0.93, 0.28],
  RArm: { aim: [-0.2, -0.38, 1] },
  RForeArm: { aim: [0.29, -0.52, 1] },
  // Follow-through: the wrist snaps down once the ball is free.
  RHand: [-0.19, -0.22, 0.34],
  RJakets: [-0.21, 0.13, -0.29],
  LJakets: [-0.19, 0.04, -0.23],
};

// Successive drawing timing: the body leads and the extremities follow.
// Values shift each bone's clock in scroll progress.
export const LAG = {
  Hips: -0.008,
  Spine0: -0.004,
  Spine1: 0,
  LShoulder: 0.002,
  RShoulder: 0.003,
  Neck: 0.003,
  Head: 0.005,
  Hat: 0.008,
  RArm: 0.005,
  LArm: 0.004,
  RForeArm: 0.009,
  LForeArm: 0.007,
  RHand: 0.012,
  LHand: 0.01,
  RJakets: 0.02,
  LJakets: 0.02,
  RCollar: 0.014,
  LCollar: 0.014,
  BCollar: 0.014,
};
export const fingerLag = (name) => (/^[RL]Finger/.test(name) ? 0.013 : 0);
