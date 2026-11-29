import * as T from "three";

// A forward-kinematics layer over the trainer skeleton.
//
// The source rig's local bone axes are arbitrary, so every rotation here is
// authored in the character's REST frame: +x is the trainer's left, +y is up and
// +z is the direction he faces. A bone's delta turns it about its own joint and
// its children inherit the motion, like a hand-built FK puppet.
//
// Pose entries:
//   Bone: [rx, ry, rz]                Euler delta in the rest frame (XYZ order)
//   Bone: { aim: [x, y, z], twist }   point the bone along a direction in the
//                                     trainer frame, after its parents have moved
// Layers blend per bone with quaternion slerp, so poses mix without breaking
// the skinned mesh.

const _e = new T.Euler(),
  _a = new T.Quaternion(),
  _t = new T.Quaternion(),
  _w = new T.Quaternion(),
  _p = new T.Quaternion(),
  _target = new T.Vector3();

export function createRig(model, keyOf = (name) => name.replace(/_\d+$/, "")) {
  model.updateMatrixWorld(true);
  const modelInverse = model.getWorldQuaternion(new T.Quaternion()).invert();
  const bones = {};
  model.traverse((o) => {
    if (o.isBone) bones[keyOf(o.name)] = o;
  });
  const order = [];
  const info = new Map();
  const visit = (bone) => {
    const restWorld = bone
      .getWorldQuaternion(new T.Quaternion())
      .premultiply(modelInverse);
    const head = model.worldToLocal(bone.getWorldPosition(new T.Vector3()));
    const child = bone.children.find((c) => c.isBone);
    let dir = null;
    if (child) {
      const tail = model.worldToLocal(child.getWorldPosition(new T.Vector3()));
      if (tail.distanceTo(head) > 1e-5) dir = tail.sub(head).normalize();
    }
    const parentBone = bone.parent?.isBone ? bone.parent : null;
    info.set(bone, {
      key: Object.keys(bones).find((k) => bones[k] === bone),
      parent: parentBone,
      restWorld,
      // A top-level bone hangs from a fixed node; keep that frame.
      fixedParent: parentBone
        ? null
        : restWorld.clone().multiply(bone.quaternion.clone().invert()),
      dir,
      head,
      acc: new T.Quaternion(),
    });
    order.push(bone);
    bone.children.filter((c) => c.isBone).forEach(visit);
  };
  Object.values(bones)
    .filter((b) => !b.parent?.isBone)
    .forEach(visit);

  function resolve(spec, data, accParent, out) {
    if (!spec) return out.identity();
    if (Array.isArray(spec))
      return out.setFromEuler(_e.set(spec[0], spec[1], spec[2], "XYZ"));
    if (spec.aim && data.dir) {
      _target
        .fromArray(spec.aim)
        .normalize()
        .applyQuaternion(_a.copy(accParent).invert());
      out.setFromUnitVectors(data.dir, _target);
      if (spec.twist) out.multiply(_t.setFromAxisAngle(data.dir, spec.twist));
      return out;
    }
    return out.identity();
  }

  const qa = new T.Quaternion(),
    qb = new T.Quaternion(),
    _da = new T.Vector3(),
    _db = new T.Vector3(),
    blendSpec = { aim: [0, 0, 1], twist: 0 };
  /**
   * sample(key) -> [poseA, poseB, t]: each bone reads its own position on the
   * timeline, so bones can lead or trail one another without discontinuities.
   */
  function apply(sample) {
    for (const bone of order) {
      const data = info.get(bone);
      const parent = data.parent ? info.get(data.parent) : null;
      const accParent = parent ? parent.acc : _p.identity();
      const [a, b, t] = sample(data.key);
      const sa = a[data.key],
        sb = b[data.key],
        k = Math.min(1, t);
      if (t > 0 && b !== a && sa?.aim && sb?.aim) {
        // Aimed limbs travel along the great circle between their directions,
        // so a wide swing sweeps around the shoulder instead of cutting
        // through the body.
        _da.fromArray(sa.aim).normalize();
        _db.fromArray(sb.aim).normalize();
        const angle = _da.angleTo(_db);
        if (angle > 1e-4) {
          const s0 = Math.sin((1 - k) * angle),
            s1 = Math.sin(k * angle);
          _da.multiplyScalar(s0).addScaledVector(_db, s1).normalize();
        }
        _da.toArray(blendSpec.aim);
        blendSpec.twist = (sa.twist || 0) * (1 - k) + (sb.twist || 0) * k;
        resolve(blendSpec, data, accParent, qa);
      } else {
        resolve(sa, data, accParent, qa);
        if (t > 0 && b !== a) qa.slerp(resolve(sb, data, accParent, qb), k);
      }
      data.acc.copy(accParent).multiply(qa);
      const world = _w.copy(data.acc).multiply(data.restWorld);
      const parentWorld = parent
        ? _p.copy(parent.acc).multiply(parent.restWorld)
        : _p.copy(data.fixedParent);
      bone.quaternion.copy(parentWorld.invert().multiply(world));
    }
  }

  return { bones, apply, info };
}
