// Key poses for the Volley, authored on the player's own frame (see
// pokeball/rig.js): +x is his left, +y is up, +z is the direction he faces
// (towards the camera). Limbs are aimed; spine, neck and head take Euler
// deltas (rx > 0 leans or looks forward/down, ry > 0 turns to his left).

const mirror = (pose) => {
  const out = {};
  for (const [key, spec] of Object.entries(pose)) {
    const k = key.startsWith("R_") ? "L_" + key.slice(2) : key.startsWith("L_") ? "R_" + key.slice(2) : key;
    if (Array.isArray(spec)) out[k] = [spec[0], -spec[1], -spec[2]];
    else out[k] = { ...spec, aim: [-spec.aim[0], spec.aim[1], spec.aim[2]], twist: -(spec.twist || 0) };
  }
  return out;
};

const ARMS_DOWN = {
  L_UpperArm: { aim: [0.22, -1, 0.02] },
  L_Forearm: { aim: [0.14, -1, 0.28] },
  R_UpperArm: { aim: [-0.22, -1, 0.02] },
  R_Forearm: { aim: [-0.14, -1, 0.28] },
};
const ARMS_BALANCE = {
  L_UpperArm: { aim: [0.72, -0.82, 0.16] },
  L_Forearm: { aim: [0.42, -0.5, 0.88] },
  R_UpperArm: { aim: [-0.72, -0.82, 0.16] },
  R_Forearm: { aim: [-0.42, -0.5, 0.88] },
};
const STAND = {
  L_Thigh: { aim: [0.07, -1, 0.06] },
  L_Calf: { aim: [0.05, -1, -0.06] },
  L_Foot: { aim: [0, -0.42, 1] },
  R_Thigh: { aim: [-0.07, -1, 0.06] },
  R_Calf: { aim: [-0.05, -1, -0.06] },
  R_Foot: { aim: [0, -0.42, 1] },
};
// Weight on the balls of the feet, knees soft.
export const READY = {
  ...STAND,
  L_Thigh: { aim: [0.08, -1, 0.16] },
  L_Calf: { aim: [0.05, -1, -0.14] },
  R_Thigh: { aim: [-0.08, -1, 0.16] },
  R_Calf: { aim: [-0.05, -1, -0.14] },
  Pelvis: [0.04, 0, 0],
  Spine: [0.05, 0, 0],
  Spine2: [0.03, 0, 0],
  Head1: [0.22, 0, 0],
  ...ARMS_DOWN,
  L_UpperArm: { aim: [0.38, -1, 0.1] },
  R_UpperArm: { aim: [-0.38, -1, 0.1] },
};
export const LOOK_UP = { ...READY, Neck1: [-0.25, 0, 0], Head1: [-0.45, 0, 0], Spine2: [-0.06, 0, 0] };
export const BALANCE = { ...READY, ...ARMS_BALANCE, Head1: [0.38, 0, 0] };

// Right instep: thigh up, shin hanging, foot level so its top is a table.
export const R_INSTEP = {
  ...BALANCE,
  L_Thigh: { aim: [0.06, -1, 0.08] },
  L_Calf: { aim: [0.04, -1, -0.1] },
  R_Thigh: { aim: [-0.08, -0.62, 0.8] },
  R_Calf: { aim: [-0.02, -1, 0.22] },
  R_Foot: { aim: [0.05, 0.12, 1] },
  Spine: [-0.06, 0.04, 0],
  Spine2: [0.02, 0.05, 0],
  Head1: [0.5, -0.06, 0],
};
export const L_INSTEP = mirror(R_INSTEP);
// Right thigh: horizontal, the shin hanging straight down.
export const R_THIGH = {
  ...BALANCE,
  L_Thigh: { aim: [0.06, -1, 0.06] },
  L_Calf: { aim: [0.04, -1, -0.12] },
  R_Thigh: { aim: [-0.04, 0.02, 1] },
  R_Calf: { aim: [-0.02, -1, 0.05] },
  R_Foot: { aim: [0, -0.7, 0.7] },
  Spine: [-0.1, 0.02, 0],
  Head1: [0.55, 0, 0],
};
export const L_THIGH = mirror(R_THIGH);
// Header: load (knees bend, chin tucked to sight the ball), then extend.
export const HEAD_LOAD = {
  ...BALANCE,
  L_Thigh: { aim: [0.12, -1, 0.5] },
  L_Calf: { aim: [0.06, -1, -0.48] },
  R_Thigh: { aim: [-0.12, -1, 0.5] },
  R_Calf: { aim: [-0.06, -1, -0.48] },
  L_Foot: { aim: [0, -0.35, 1] },
  R_Foot: { aim: [0, -0.35, 1] },
  Pelvis: [0.12, 0, 0],
  Spine: [-0.1, 0, 0],
  Spine2: [-0.08, 0, 0],
  Neck1: [-0.2, 0, 0],
  Head1: [-0.32, 0, 0],
};
export const HEAD = {
  ...BALANCE,
  ...STAND,
  L_Foot: { aim: [0, -0.8, 0.6] },
  R_Foot: { aim: [0, -0.8, 0.6] },
  Spine: [-0.08, 0, 0],
  Spine2: [-0.12, 0, 0],
  Neck1: [-0.3, 0, 0],
  Head1: [-0.4, 0, 0],
  L_UpperArm: { aim: [0.9, -0.3, 0.2] },
  R_UpperArm: { aim: [-0.9, -0.3, 0.2] },
};
// Chest: back arched under the ball, arms wide.
export const CHEST = {
  ...HEAD_LOAD,
  Pelvis: [0.05, 0, 0],
  Spine: [-0.22, 0, 0],
  Spine1: [-0.14, 0, 0],
  Spine2: [-0.16, 0, 0],
  Neck1: [0.15, 0, 0],
  Head1: [0.35, 0, 0],
  L_UpperArm: { aim: [1, -0.1, -0.25] },
  L_Forearm: { aim: [0.8, 0.2, 0.3] },
  R_UpperArm: { aim: [-1, -0.1, -0.25] },
  R_Forearm: { aim: [-0.8, 0.2, 0.3] },
};
// Watching the bounce, weight shifting back.
export const SET = {
  ...READY,
  L_Thigh: { aim: [0.12, -1, 0.3] },
  L_Calf: { aim: [0.06, -1, -0.12] },
  R_Thigh: { aim: [-0.1, -1, -0.12] },
  R_Calf: { aim: [-0.05, -1, -0.25] },
  Spine: [0.14, -0.1, 0],
  Head1: [0.45, 0, 0],
  ...ARMS_BALANCE,
};
// Plant the left foot, load the right leg behind, arms opening.
export const PLANT = {
  L_Thigh: { aim: [0.14, -1, 0.34] },
  L_Calf: { aim: [0.08, -1, -0.08] },
  L_Foot: { aim: [0.05, -0.4, 1] },
  R_Thigh: { aim: [-0.12, -0.8, -0.62] },
  R_Calf: { aim: [-0.04, -0.15, -1] },
  R_Foot: { aim: [0, 0.7, -0.6] },
  Pelvis: [0.1, -0.22, 0],
  Spine: [0.12, -0.12, 0.04],
  Spine2: [0.08, -0.1, 0],
  Head1: [0.42, 0.1, 0],
  L_UpperArm: { aim: [0.95, -0.15, 0.4] },
  L_Forearm: { aim: [0.5, 0.1, 0.85] },
  R_UpperArm: { aim: [-0.85, -0.4, -0.45] },
  R_Forearm: { aim: [-0.5, -0.6, -0.6] },
};
// Contact: the leg swings through straight, laces on the ball, toe pointed.
export const STRIKE = {
  L_Thigh: { aim: [0.12, -1, 0.12] },
  L_Calf: { aim: [0.06, -1, -0.16] },
  L_Foot: { aim: [0.05, -0.4, 1] },
  R_Thigh: { aim: [-0.06, -0.52, 0.86] },
  R_Calf: { aim: [-0.03, -0.42, 1] },
  R_Foot: { aim: [0, -0.62, 0.8] },
  Pelvis: [-0.06, 0.18, 0],
  Spine: [-0.14, 0.1, 0],
  Spine2: [-0.04, 0.08, 0],
  Head1: [0.5, -0.05, 0],
  L_UpperArm: { aim: [1, 0.1, -0.15] },
  L_Forearm: { aim: [0.75, 0.25, 0.4] },
  R_UpperArm: { aim: [-1, 0.05, 0.3] },
  R_Forearm: { aim: [-0.6, 0.1, 0.8] },
};
export const FOLLOW = {
  ...STRIKE,
  R_Thigh: { aim: [0.18, 0.25, 1] },
  R_Calf: { aim: [0.15, 0.2, 1] },
  R_Foot: { aim: [0.1, -0.2, 1] },
  L_Calf: { aim: [0.06, -1, -0.3] },
  L_Foot: { aim: [0, -0.9, 0.4] },
  Pelvis: [-0.1, 0.38, 0],
  Spine: [-0.18, 0.2, 0],
  L_UpperArm: { aim: [0.8, 0.1, -0.6] },
  R_UpperArm: { aim: [-0.6, -0.1, 0.8] },
  R_Forearm: { aim: [0.2, 0.1, 1] },
};
// Running: two contact frames, arms pumping opposite to legs.
export const RUN_A = {
  L_Thigh: { aim: [0.06, -0.5, 0.86] },
  L_Calf: { aim: [0.04, -1, 0.2] },
  L_Foot: { aim: [0, -0.3, 1] },
  R_Thigh: { aim: [-0.06, -0.86, -0.5] },
  R_Calf: { aim: [-0.03, -0.3, -1] },
  R_Foot: { aim: [0, 0.4, -0.9] },
  Pelvis: [0.16, 0, 0],
  Spine: [0.1, -0.1, 0],
  Head1: [-0.1, 0.06, 0],
  L_UpperArm: { aim: [0.22, -0.8, -0.6] },
  L_Forearm: { aim: [0.1, 0.1, -1] },
  R_UpperArm: { aim: [-0.22, -0.8, 0.6] },
  R_Forearm: { aim: [-0.1, 0.6, 0.8] },
};
export const RUN_B = mirror(RUN_A);
// Take-off: arms swing up, the body coils for the spin.
export const JUMP = {
  L_Thigh: { aim: [0.18, -0.5, 0.8] },
  L_Calf: { aim: [0.08, -1, -0.25] },
  L_Foot: { aim: [0, -0.8, 0.5] },
  R_Thigh: { aim: [-0.18, -0.5, 0.8] },
  R_Calf: { aim: [-0.08, -1, -0.25] },
  R_Foot: { aim: [0, -0.8, 0.5] },
  Spine: [-0.08, 0, 0],
  Head1: [-0.2, 0, 0],
  L_UpperArm: { aim: [0.6, 0.6, 0.3] },
  L_Forearm: { aim: [0.3, 1, 0.2] },
  R_UpperArm: { aim: [-0.6, 0.6, 0.3] },
  R_Forearm: { aim: [-0.3, 1, 0.2] },
};
// The landing: feet wide, chest out, arms thrust down and out. Siuuu.
export const SIUU = {
  L_Thigh: { aim: [0.5, -1, 0.12] },
  L_Calf: { aim: [0.32, -1, -0.12] },
  L_Foot: { aim: [0.25, -0.4, 1] },
  R_Thigh: { aim: [-0.5, -1, 0.12] },
  R_Calf: { aim: [-0.32, -1, -0.12] },
  R_Foot: { aim: [-0.25, -0.4, 1] },
  Pelvis: [0.1, 0, 0],
  Spine: [-0.12, 0, 0],
  Spine2: [-0.16, 0, 0],
  Neck1: [-0.1, 0, 0],
  Head1: [-0.3, 0, 0],
  L_UpperArm: { aim: [0.6, -1, 0.32] },
  L_Forearm: { aim: [0.55, -1, 0.42] },
  R_UpperArm: { aim: [-0.6, -1, 0.32] },
  R_Forearm: { aim: [-0.55, -1, 0.42] },
};

export const POSES = { READY, LOOK_UP, BALANCE, R_INSTEP, L_INSTEP, R_THIGH, L_THIGH, HEAD_LOAD, HEAD, CHEST, SET, PLANT, STRIKE, FOLLOW, RUN_A, RUN_B, JUMP, SIUU };
