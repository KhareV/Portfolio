import * as T from "three";
import { createRig } from "../pokeball/rig";
import { POSES } from "./poses";
import { poseAt, rootAt } from "./timeline";

const HEIGHT = 1.87;
export const BALL_RADIUS = 0.11;
const keyOf = (name) => name.match(/Bip01_(.+?)_0?\d+_\d+$/)?.[1] ?? name;

export function createPlayer(gltf) {
  const model = gltf.scene;
  const group = new T.Group();
  const box = new T.Box3().setFromObject(model);
  const scale = HEIGHT / (box.max.y - box.min.y);
  model.scale.setScalar(scale);
  group.add(model);
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    o.frustumCulled = false;
    const m = o.material;
    if (m.map) m.map.anisotropy = 4;
    // The sock shell sits inside the calf at the back; ease it outward.
    if (m.map?.name === "socks") {
      const p = o.geometry.attributes.position, n = o.geometry.attributes.normal;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * 0.32, p.getY(i) + n.getY(i) * 0.32, p.getZ(i) + n.getZ(i) * 0.32);
      p.needsUpdate = true;
    }
    if (m.map?.name === "shirt" || m.map?.name === "shorts") { m.roughness = 0.72; m.sheen = 0.4; }
  });
  const rig = createRig(model, keyOf);
  const b = rig.bones;
  const feet = [b.L_Foot, b.R_Foot, b.L_Toe0, b.R_Toe0];
  const v = new T.Vector3(), w = new T.Vector3(), facing = new T.Vector3();
  let last = -1;

  function setTime(t) {
    if (t === last) return;
    last = t;
    const [a, c, k] = poseAt(t);
    const A = POSES[a], B = POSES[c];
    rig.apply(() => [A, B, k]);
    // A slow breath in the chest so a held frame still lives.
    b.Spine2?.rotateX(Math.sin(t * 2.1) * 0.012);
    const root = rootAt(t);
    group.position.set(root.x, 0, root.z);
    group.rotation.y = root.yaw;
    group.updateMatrixWorld(true);
    // Keep the lowest foot on the turf (soles sit ~4 cm under the toe joint).
    let low = Infinity;
    for (const f of feet) low = Math.min(low, f.getWorldPosition(v).y);
    group.position.y = root.y - (low - 0.035);
    group.updateMatrixWorld(true);
  }

  /** World position of the ball's centre where it meets a surface. */
  function contact(part, out) {
    facing.set(0, 0, 1).applyQuaternion(group.quaternion);
    const up = w.set(0, 1, 0);
    if (part === "R_instep" || part === "L_instep" || part === "R_volley") {
      const side = part[0];
      const foot = b[side + "_Foot"].getWorldPosition(out);
      const toe = b[side + "_Toe0"].getWorldPosition(v);
      foot.lerp(toe, 0.55);
      if (part === "R_volley") return foot.addScaledVector(facing, BALL_RADIUS * 0.95).addScaledVector(up, 0.03);
      return foot.addScaledVector(up, 0.05 + BALL_RADIUS);
    }
    if (part === "R_thigh" || part === "L_thigh") {
      const side = part[0];
      b[side + "_Thigh"].getWorldPosition(out).lerp(b[side + "_Calf"].getWorldPosition(v), 0.62);
      return out.addScaledVector(up, 0.08 + BALL_RADIUS);
    }
    if (part === "head") return b.Head1.getWorldPosition(out).addScaledVector(up, 0.13 + BALL_RADIUS).addScaledVector(facing, 0.03);
    if (part === "chest") return b.Spine4.getWorldPosition(out).addScaledVector(facing, 0.14 + BALL_RADIUS).addScaledVector(up, 0.03);
    // The bounce: in front of him on the turf.
    out.copy(group.position).addScaledVector(facing, 0.62);
    out.y = BALL_RADIUS;
    return out;
  }

  return { group, setTime, contact, rig, dispose() {
    model.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); for (const t of Object.values(o.material)) if (t?.isTexture) t.dispose(); o.material.dispose(); } });
  } };
}
