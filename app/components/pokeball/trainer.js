import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { dressHands } from "./gloves";
import { createRig } from "./rig";
import { celShade } from "./shading";
import {
  COIL,
  COIL_DEEP,
  DRAW,
  FINISH,
  HOLD,
  LAG,
  OVERHAND,
  SPEAK,
  LIFT,
  REACH,
  SWING,
  THROW,
  fingerLag,
} from "./poses";

export const BEATS = {
  macro: 0.148,
  reveal: 0.331,
  release: 0.652,
  pass: 0.683,
};
const RADIUS = 0.235;
const up = new T.Vector3(0, 1, 0);
const forward = new T.Vector3(0, 0, 1);
const smooth = (t) => t * t * (3 - 2 * t);
const into = (t) => t * t * (2 - t);
const out = (t) => t + t * t * (1 - t);
/** @typedef {Record<string, number[] | {aim: number[], twist?: number}>} Pose */
/** @type {[number, Pose, (t:number) => number, number, number][]} */
const keys = [
  [0, HOLD, smooth, 0, 0],
  [0.331, HOLD, smooth, 0, 0],
  [0.366, SPEAK, smooth, 0.015, -0.015],
  [0.423, SPEAK, smooth, 0.015, -0.015],
  [0.501, DRAW, smooth, 0.05, -0.08],
  [0.523, LIFT, into, 0.085, -0.105],
  [0.546, SWING, (t) => t, 0.12, -0.13],
  [0.569, REACH, (t) => t, 0.17, -0.16],
  [0.592, COIL, out, 0.22, -0.19],
  [0.61, COIL_DEEP, smooth, 0.25, -0.2],
  [0.63, OVERHAND, into, -0.04, -0.14],
  [0.655, THROW, out, -0.2, -0.18],
  [0.682, FINISH, smooth, -0.28, -0.23],
];

export function loadTrainer() {
  return new GLTFLoader().loadAsync("/pokeball/trainer.glb");
}

// Bake the rest-frame FK directions to local bone tracks once. Sampling
// interpolants directly also works for jumps, pauses and backward seeks.
function pitchClip(rig) {
  const rate = 480,
    frames = Math.ceil((BEATS.pass + 0.022) * rate) + 1;
  const times = Float32Array.from({ length: frames }, (_, i) => i / rate);
  const bones = Object.values(rig.bones);
  const tracks = bones.map(() => new Float32Array(frames * 4));
  const weight = new Float32Array(frames * 3);
  const hips = rig.bones.Hips,
    rest = hips.position.clone();
  const inverseParent = hips.parent.matrixWorld.clone().invert();
  const origin = new T.Vector3().applyMatrix4(inverseParent),
    offset = new T.Vector3();
  /** @type {[Pose, Pose, number]} */
  const tuple = [HOLD, HOLD, 0];
  let clock = 0;
  function interval(p) {
    let i = 0;
    while (i < keys.length - 2 && p >= keys[i + 1][0]) i++;
    return i;
  }
  function sample(name) {
    const p = clock - (LAG[name] ?? fingerLag(name));
    const i = interval(p),
      a = keys[i],
      b = keys[i + 1];
    tuple[0] = a[1];
    tuple[1] = b[1];
    tuple[2] = b[2](T.MathUtils.clamp((p - a[0]) / (b[0] - a[0]), 0, 1));
    return tuple;
  }
  for (let i = 0; i < frames; i++) {
    clock = times[i];
    rig.apply(sample);
    bones.forEach((b, j) => b.quaternion.toArray(tracks[j], i * 4));
    const j = interval(clock),
      a = keys[j],
      b = keys[j + 1];
    const t = smooth(T.MathUtils.clamp((clock - a[0]) / (b[0] - a[0]), 0, 1));
    offset
      .set(T.MathUtils.lerp(a[3], b[3], t), T.MathUtils.lerp(a[4], b[4], t), 0)
      .applyMatrix4(inverseParent)
      .sub(origin)
      .add(rest)
      .toArray(weight, i * 3);
  }
  const bindings = [],
    channels = [];
  bones.forEach((bone, i) => {
    const values = tracks[i];
    bone.quaternion.fromArray(values);
    if (!values.some((n, j) => Math.abs(n - values[j % 4]) > 1e-6)) return;
    channels.push(
      new T.QuaternionKeyframeTrack(bone.name + ".quaternion", times, values),
    );
    bindings.push(bone.quaternion);
  });
  channels.push(
    new T.VectorKeyframeTrack(hips.name + ".position", times, weight),
  );
  bindings.push(hips.position);
  const clip = new T.AnimationClip(
    "Presentation and overhand throw",
    -1,
    channels,
  );
  const interpolants = clip.tracks.map((track) =>
    track.InterpolantFactoryMethodLinear(),
  );
  return (p) =>
    interpolants.forEach((channel, i) =>
      bindings[i].fromArray(channel.evaluate(p)),
    );
}

// Camera keys store target, viewing direction, roll reference, log distance
// and field of view. Hermite tangents are zero at the held compositions.
function cameraTrack(shots) {
  const values = shots.map((s) => [
    ...s.target,
    ...s.dir,
    ...s.up,
    Math.log(s.dist),
    s.fov,
  ]);
  const slopes = shots.map((s, i) =>
    values[i].map((_, j) =>
      s.hold || i === 0 || i === shots.length - 1
        ? 0
        : (values[i + 1][j] - values[i - 1][j]) /
          (shots[i + 1].p - shots[i - 1].p),
    ),
  );
  const result = new Float64Array(11);
  return (p) => {
    let i = 0;
    while (i < shots.length - 2 && p > shots[i + 1].p) i++;
    const span = shots[i + 1].p - shots[i].p;
    const t = T.MathUtils.clamp((p - shots[i].p) / span, 0, 1),
      blend = smooth(t);
    for (let j = 0; j < result.length; j++) {
      result[j] =
        T.MathUtils.lerp(values[i][j], values[i + 1][j], blend) +
        span * t * (1 - t) * ((1 - t) * slopes[i][j] - t * slopes[i + 1][j]);
    }
    return result;
  };
}

export function createTrainer(gltf, ball) {
  const model = gltf.scene,
    scene = new T.Scene();
  const camera = new T.PerspectiveCamera(40, 1, 0.006, 120);
  scene.add(model, ball, camera);
  model.traverse((o) => {
    if (o.isSkinnedMesh) o.frustumCulled = false;
  });
  // Keep the game backpack in its authored hierarchy; omit it in this shot.
  model.getObjectByName("Object_7").visible = false;
  dressHands(model);
  const cel = celShade(model);
  const rig = createRig(model);
  const socket = rig.bones.REffBall;
  const grip = new T.Object3D();
  // In rest space the palm faces down. Convert once through the imported
  // 8.029x skeleton scale and the prop bone's rolled local axes.
  grip.position.copy(
    socket.worldToLocal(
      new T.Vector3(-0.212, -0.238, 0.003).add(
        rig.bones.RHand.getWorldPosition(new T.Vector3()),
      ),
    ),
  );
  socket.add(grip);
  const mouthAnchor = new T.Object3D(),
    head = rig.bones.Head;
  mouthAnchor.position.copy(
    head.worldToLocal(
      new T.Vector3(0, 0.08, 0.3).add(head.getWorldPosition(new T.Vector3())),
    ),
  );
  head.add(mouthAnchor);
  // Tapered streaks sit just behind the shell in camera space. The ball
  // occludes their roots as its silhouette crosses the lens.
  const strokes = [];
  for (let i = 0; i < 11; i++) {
    const y = (i - 5) * 0.16,
      reach = 1.4 + 0.8 * (0.5 + 0.5 * Math.cos(i * 9.7));
    strokes.push(0.26, y - 0.024, 0, reach, y + 0.14, 0, 0.26, y + 0.024, 0);
  }
  const smearGeometry = new T.BufferGeometry();
  smearGeometry.setAttribute(
    "position",
    new T.Float32BufferAttribute(strokes, 3),
  );
  const smear = new T.Mesh(
    smearGeometry,
    new T.MeshBasicMaterial({
      color: 0xe9ffff,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  scene.add(smear);
  const sample = pitchClip(rig);
  const jaw = rig.bones.LowerJaw;
  const jawRest = jaw.quaternion.clone();
  const jawAxis = new T.Vector3(1, 0, 0).applyQuaternion(
    rig.info.get(jaw).restWorld.clone().invert(),
  );
  const turn = new T.Quaternion();
  function pose(p, talk = 0) {
    sample(p);
    jaw.quaternion.copy(jawRest).multiply(turn.setFromAxisAngle(jawAxis, talk));
    model.updateMatrixWorld(true);
  }
  const vec = (x, y, z) => new T.Vector3(x, y, z);
  const gripAt = (p) => {
    pose(p);
    return grip.getWorldPosition(new T.Vector3());
  };
  const held = gripAt(0);
  // Turn the illustrated button toward the reveal camera. This correction is
  // fixed in the grip frame and therefore rotates with the wrist in the coil.
  const facing = new T.Matrix4().lookAt(vec(0.26, 0.12, 1), vec(0, 0, 0), up);
  grip.quaternion
    .copy(socket.getWorldQuaternion(new T.Quaternion()))
    .invert()
    .multiply(new T.Quaternion().setFromRotationMatrix(facing));
  model.updateMatrixWorld(true);
  const heldQuat = grip.getWorldQuaternion(new T.Quaternion());
  const drawn = gripAt(0.501),
    drawFace = head.getWorldPosition(new T.Vector3()).add(vec(0, 0.26, 0.1));
  const dt = 0.0005,
    start = gripAt(BEATS.release),
    releaseQuat = grip.getWorldQuaternion(new T.Quaternion());
  const velocity = gripAt(BEATS.release + dt)
    .sub(gripAt(BEATS.release - dt))
    .multiplyScalar(0.5 / dt);
  const duration = BEATS.pass - BEATS.release,
    end = new T.Vector3();
  const dir = new T.Vector3(),
    target = new T.Vector3(),
    screen = new T.Vector3();
  const ballUp = up.clone().applyQuaternion(heldQuat);
  const axis = forward.clone().applyQuaternion(heldQuat);
  let width = 1,
    height = 1,
    track,
    macroRadius = 1,
    passRadius = 1;
  const mouth = { x: 0, y: 0 };

  function placeCamera(p) {
    const s = track(p);
    target.fromArray(s);
    dir.fromArray(s, 3).normalize();
    camera.up.fromArray(s, 6).normalize();
    camera.fov = s[10];
    camera.updateProjectionMatrix();
    camera.position.copy(target).addScaledVector(dir, Math.exp(s[9]));
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }
  function resize(w, h) {
    width = w;
    height = h;
    camera.aspect = w / h;
    const portrait = w < h;
    const fit = (f) =>
      T.MathUtils.radToDeg(
        2 *
          Math.atan(
            Math.tan(T.MathUtils.degToRad(f / 2)) *
              Math.max(1, 1.53 / camera.aspect),
          ),
      );
    function shot(p, target, dir, dist, fov, hold = false, roll = up) {
      return { p, target, dir: dir.normalize(), dist, fov, up: roll, hold };
    }
    const macroFov = portrait ? 44 : 36;
    macroRadius = Math.hypot(w, h) * 0.57;
    passRadius = Math.hypot(w, h) * 0.61;
    const depth = (r, fov) =>
      RADIUS /
      Math.sin(
        Math.atan(((2 * r) / h) * Math.tan(T.MathUtils.degToRad(fov / 2))),
      );
    function present(p, r, bx, by) {
      const fov = portrait ? 66 : 48;
      const d = depth(r, fov),
        half = d * Math.tan(T.MathUtils.degToRad(fov / 2));
      const look = vec(portrait ? -0.42 : 0.2, 0.08, 1).normalize(),
        right = up.clone().cross(look).normalize();
      const centre = held
        .clone()
        .addScaledVector(right, (1 - 2 * bx) * half * camera.aspect)
        .addScaledVector(look.clone().cross(right), (2 * by - 1) * half);
      return shot(p, centre, look, d, fov, true);
    }
    track = cameraTrack([
      shot(
        BEATS.macro,
        held,
        axis.clone(),
        depth(macroRadius, macroFov),
        macroFov,
        true,
        ballUp,
      ),
      present(
        BEATS.reveal,
        portrait ? w * 0.2 : Math.min(h * 0.27, w * 0.17),
        portrait ? 0.29 : 0.27,
        portrait ? 0.56 : 0.72,
      ),
      present(
        0.423,
        portrait ? w * 0.203 : Math.min(h * 0.273, w * 0.172),
        portrait ? 0.29 : 0.27,
        portrait ? 0.56 : 0.72,
      ),
      shot(
        0.501,
        drawn
          .clone()
          .lerp(drawFace, 0.58)
          .add(vec(0.06, -0.18, 0)),
        vec(-0.34, 0.15, 1),
        2.4,
        fit(44),
        true,
      ),
      shot(
        0.6,
        vec(0.09, 3.38, 0.02),
        vec(0.25, 0.04, 1),
        portrait ? 4.35 : 3.95,
        fit(35),
        true,
      ),
      shot(0.65, vec(-0.45, 3.48, 0.54), vec(-0.25, 0.1, 1), 3.6, fit(40)),
      shot(
        BEATS.pass,
        vec(-0.45, 3.44, 0.58),
        vec(-0.26, 0.09, 1),
        3.5,
        fit(40),
        true,
      ),
    ]);
    placeCamera(BEATS.pass);
    end
      .set(0, 0, -depth(passRadius, camera.fov))
      .applyMatrix4(camera.matrixWorld);
  }

  // The same lens and mesh render every shot. Only the path changes from
  // screen composition to the prop joint, to free flight, then tracking.
  function compose(x, y, r, quaternion) {
    const half = Math.tan(T.MathUtils.degToRad(camera.fov * 0.5));
    const d =
      RADIUS / Math.sin(Math.atan((2 * Math.max(0.1, r) * half) / height));
    // Scale distant, subpixel appearances into the camera's depth range.
    const z = Math.min(60, d);
    ball.scale.setScalar((RADIUS * z) / d);
    ball.position
      .set(
        ((2 * x) / width - 1) * z * half * camera.aspect,
        (1 - (2 * y) / height) * z * half,
        -z,
      )
      .applyMatrix4(camera.matrixWorld);
    ball.quaternion.copy(camera.quaternion).multiply(quaternion);
  }
  const releaseSpin = new T.Quaternion();
  const launchQuat = new T.Quaternion();
  function update(p, talk) {
    placeCamera(p);
    smear.visible = p > BEATS.release && p < BEATS.pass;
    model.visible = p >= BEATS.macro && p < BEATS.pass;
    if (model.visible) pose(p, talk);
    ball.scale.setScalar(RADIUS);
    if (p < BEATS.macro || p >= BEATS.pass) return;
    if (p <= BEATS.release) {
      grip.getWorldPosition(ball.position);
      grip.getWorldQuaternion(ball.quaternion);
    } else {
      const t = (p - BEATS.release) / duration;
      // Hermite flight starts with the wrist's measured linear velocity.
      // Bow the middle of the path past the left of the lens; both endpoints
      // and their first derivatives are unaffected by the lateral offset.
      ball.position
        .lerpVectors(start, end, smooth(t))
        .addScaledVector(velocity, duration * t * (1 - t) * (1 - t))
        .addScaledVector(up, 5.5 * t * t * (1 - t) * (1 - t))
        .addScaledVector(
          dir.set(1, 0, 0).applyQuaternion(camera.quaternion),
          -4.8 * t * t * (1 - t) * (1 - t),
        );
      ball.quaternion
        .copy(releaseQuat)
        .multiply(releaseSpin.setFromAxisAngle(up, 2.25 * t * t));
      const exposure = Math.sin(Math.PI * t);
      smear.position.copy(ball.position);
      smear.quaternion.copy(camera.quaternion);
      smear.scale.set(RADIUS * (1 + exposure), RADIUS, RADIUS);
      smear.material.opacity = 0.65 * exposure * exposure;
    }
    mouthAnchor.getWorldPosition(screen).project(camera);
    mouth.x = (0.5 + 0.5 * screen.x) * width;
    mouth.y = (0.5 - 0.5 * screen.y) * height;
  }
  function trackingOrientation() {
    return launchQuat
      .copy(camera.quaternion)
      .invert()
      .multiply(releaseQuat)
      .multiply(releaseSpin.setFromAxisAngle(up, 2.25));
  }
  const chestBone = rig.bones.Spine1;
  return {
    scene,
    camera,
    mouth,
    model,
    cel,
    chest: (out) => chestBone.getWorldPosition(out),
    update,
    resize,
    compose,
    trackingOrientation,
    get macroRadius() {
      return macroRadius;
    },
    get passRadius() {
      return passRadius;
    },
  };
}
