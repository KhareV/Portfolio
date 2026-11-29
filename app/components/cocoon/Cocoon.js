// Adapted from Jaume Sanchez Elias's Codevember 2026 #20, "Cocoon".
import { FrontSide, SkinnedMesh, Mesh, BufferGeometry, BufferAttribute, DataTexture, RGBAFormat, FloatType, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createSilkMaterials } from "./silkMaterials";

const nativeRandom = Math.random;
const CAPSULES = [
  ["pelvis_01", "spine_02_03", 0.14], ["spine_02_03", "neck_01_046", 0.15],
  ["neck_01_046", "head_047", 0.09],
  ...[["upperarm_l_06", "lowerarm_l_07", "hand_l_08", "middle_02_l_013"],
      ["upperarm_r_027", "lowerarm_r_028", "hand_r_029", "middle_02_r_034"]]
    .flatMap(([a,b,c,d]) => [[a,b,0.075], [b,c,0.06], [c,d,0.05]]),
  ...[["thigh_l_048", "calf_l_049", "foot_l_051", "ball_l_052"],
      ["thigh_r_054", "calf_r_055", "foot_r_057", "ball_r_058"]]
    .flatMap(([a,b,c,d]) => [[a,b,0.09], [b,c,0.06], [c,d,0.065]]),
];
export const HATCH_SECONDS = 9; // how long the cocoon takes to break open, start to finish
export const STRAIN_SHARE = 0.22; // the first part of that: the figure pushing at the shell from inside, nothing torn yet
const BRIDGES = 16; // webs between parts of the body, at most
const WISPS = 24; // shed curls in the air, at most
const FLAKES = 320; // chips of the shell, hatching
const STRAND_POINTS = 9;
const BRIDGE_SAMPLES = 96; // places on the skin a bridge can hold on to

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _n = new Vector3();
const _t = new Vector3();
const _u = new Vector3();
const _d = new Vector3();
const _e = new Vector3();

export class Cocoon {
  constructor(root) {
    this.root = root;
    const bodies = [];
    this.floss = root.getObjectByName("SilkFloss");
    root.traverse(object => {
      if (object.isSkinnedMesh && object !== this.floss) bodies.push(object);
    });
    // All eight primitives share one bind pose. Draw their silk as one surface.
    const parts = bodies.map(body => {
      const part = new BufferGeometry();
      for (const key of ["position", "normal", "skinIndex", "skinWeight"]) {
        part.setAttribute(key, body.geometry.getAttribute(key));
      }
      part.setAttribute("aSmooth", body.geometry.getAttribute("_silknormal"));
      part.setAttribute("aWhen", body.geometry.getAttribute("_hatch"));
      part.setIndex(body.geometry.index);
      body.skeleton = bodies[0].skeleton;
      body.material.shadowSide = FrontSide;
      body.castShadow = body.receiveShadow = true;
      body.frustumCulled = false;
      return part;
    });
    const geometry = mergeGeometries(parts);
    geometry.computeBoundingBox();
    const height = geometry.boundingBox.max.y;
    this.uniforms = {
      uHeight: { value: height }, uCover: { value: 0 }, uHatch: { value: 0 },
      uThick: { value: 0.02 }, uStrain: { value: 0 }, uLag: { value: null },
      uLamp: { value: new Vector3() },
    };
    Object.assign(this, createSilkMaterials(this.uniforms));
    this.skin = new SkinnedMesh(geometry, this.silkMaterial);
    this.skin.bind(bodies[0].skeleton, bodies[0].bindMatrix);
    this.skin.frustumCulled = false;
    this.skin.receiveShadow = true;
    root.add(this.skin);
    this.floss.material.dispose();
    this.floss.material = this.flossMaterial;
    this.floss.skeleton = this.skin.skeleton;
    this.floss.frustumCulled = false;
    this.floss.receiveShadow = true;
    const bones = this.skin.skeleton.bones;
    this.bones = bones;
    this.follow = new Float32Array(bones.length * 6); // position, velocity
    this.followReady = false;
    this.lag = new DataTexture(new Float32Array(bones.length * 4), bones.length, 1, RGBAFormat, FloatType);
    this.uniforms.uLag.value = this.lag;
    this.root.updateMatrixWorld(true);

    // The ribbons, with nothing in them yet: two vertices a step. uv is across and along; aFibre is opacity, the
    // kind (-1 a web, -2 a wisp), 0.
    const size = (BRIDGES + WISPS) * STRAND_POINTS * 2;
    const uvs = new Float32Array(size * 2), looks = new Float32Array(size * 3), indices = [];
    for (let v = 0; v < size; v++) {
      const i = (v >> 1) % STRAND_POINTS;
      uvs[v * 2] = v & 1;
      uvs[v * 2 + 1] = i / (STRAND_POINTS - 1);
      looks[v * 3 + 1] = v < BRIDGES * STRAND_POINTS * 2 ? -1 : -2;
      if (!(v & 1) && i < STRAND_POINTS - 1) indices.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
    const strandGeometry = new BufferGeometry();
    strandGeometry.setAttribute("position", new BufferAttribute(new Float32Array(size * 3), 3));
    strandGeometry.setAttribute("normal", new BufferAttribute(new Float32Array(size * 3), 3));
    strandGeometry.setAttribute("uv", new BufferAttribute(uvs, 2));
    strandGeometry.setAttribute("aFibre", new BufferAttribute(looks, 3));
    strandGeometry.setIndex(indices);
    this.strands = new Mesh(strandGeometry, this.strandMaterial);
    this.strands.frustumCulled = false;
    this.root.add(this.strands);

    // Places on the skin for webs to hold on to and wisps to come off: where each rests, where it is now and was a
    // frame ago, its nearest neighbour (a web's other corner), and whether a web holds on to it.
    const pos = this.skin.geometry.attributes.position;
    const samples = Math.min(BRIDGE_SAMPLES, pos.count);
    this.samples = new Int32Array(samples);
    this.sampleRest = new Float32Array(samples * 3);
    this.sampleAt = new Float32Array(samples * 3);
    this.sampleWas = new Float32Array(samples * 3);
    this.sampleNear = new Int32Array(samples);
    this.sampleBusy = new Uint8Array(samples);
    for (let i = 0; i < samples; i++) {
      this.samples[i] = Math.floor((i * pos.count) / samples);
      this.sampleRest.set([pos.getX(this.samples[i]), pos.getY(this.samples[i]), pos.getZ(this.samples[i])], i * 3);
    }
    for (let i = 0; i < samples; i++) {
      let least = Infinity;
      for (let j = 0; j < samples; j++) {
        const d = (this.sampleRest[i * 3] - this.sampleRest[j * 3]) ** 2 + (this.sampleRest[i * 3 + 1] - this.sampleRest[j * 3 + 1]) ** 2 + (this.sampleRest[i * 3 + 2] - this.sampleRest[j * 3 + 2]) ** 2;
        if (d > 0.0004 && d < least) (least = d), (this.sampleNear[i] = j);
      }
    }
    this.samplesReady = false;
    this.bridges = []; // { slot, i, j, i2, j2, length (when made), alpha, gone }
    this.freeSlots = Array.from({ length: BRIDGES }, (_, i) => i);
    this.scanFrom = 0;
    this.shed = 0; // wisps thrown off this frame

    // The wisps: each a fixed curl (a wander of a few centimetres), where it is, how it moves, its age and its span
    // (0: not in use), and how far round it has turned.
    this.wispShape = new Float32Array(WISPS * STRAND_POINTS * 3);
    for (let w = 0; w < WISPS; w++) {
      _a.set(0, 0, 0);
      _t.set(nativeRandom() - 0.5, nativeRandom() - 0.5, nativeRandom() - 0.5).normalize();
      for (let i = 0; i < STRAND_POINTS; i++) {
        _a.toArray(this.wispShape, (w * STRAND_POINTS + i) * 3);
        _t.add(_n.set(nativeRandom() - 0.5, nativeRandom() - 0.5, nativeRandom() - 0.5).multiplyScalar(1.3)).normalize();
        _a.addScaledVector(_t, 0.008 + 0.008 * nativeRandom());
      }
    }
    this.wispAt = new Float32Array(WISPS * 3);
    this.wispMove = new Float32Array(WISPS * 3);
    this.wispAge = new Float32Array(WISPS);
    this.wispSpan = new Float32Array(WISPS);
    this.wispTurn = new Float32Array(WISPS);

    // The chips: where on the skin each comes from and when (with its patch), and while it is in the air its place
    // on its spiral (angle, distance out, height), where that is going (distance out, turns, sink), its age and span
    // (0: not in the air), and its size.
    const flakeFrom = (this.flakeFrom = new Int32Array(FLAKES));
    this.flakeWhen = new Float32Array(FLAKES);
    // (Spread by area, not by vertex, or most would come off the hands and feet, where the mesh is finest: each
    // vertex counts for the triangles round it.)
    const share = new Float32Array(pos.count), index = this.skin.geometry.index;
    for (let t = 0; t < index.count; t += 3) {
      _a.fromBufferAttribute(pos, index.getX(t));
      _b.fromBufferAttribute(pos, index.getX(t + 1));
      _c.fromBufferAttribute(pos, index.getX(t + 2));
      const area = _b.sub(_a).cross(_c.sub(_a)).length();
      for (let k = 0; k < 3; k++) share[index.getX(t + k)] += area;
    }
    let whole = 0;
    for (let v = 0; v < pos.count; v++) whole += share[v];
    for (let i = 0, v = 0, passed = share[0]; i < FLAKES; i++) {
      while (passed < ((i + 0.5) * whole) / FLAKES && v < pos.count - 1) passed += share[++v];
      flakeFrom[i] = v;
      this.flakeWhen[i] = geometry.attributes.aWhen.getX(flakeFrom[i]) + 0.012 * nativeRandom();
    }
    this.flakeAt = new Float32Array(FLAKES * 3);
    this.flakeKnock = new Float32Array(FLAKES * 3); // a velocity the body gave it, fading in the air
    this.flakeMove = new Float32Array(FLAKES * 3);
    this.flakeAge = new Float32Array(FLAKES);
    this.flakeSpan = new Float32Array(FLAKES);
    this.flakeSize = new Float32Array(FLAKES);
    this.flakeSeed = new Float32Array(FLAKES);
    this.flakeCentre = new Vector3(); // what the spirals wind round: where the figure stood as it began to hatch
    this.hatchWas = 0;
    const flakeUvs = new Float32Array(FLAKES * 8), flakeLooks = new Float32Array(FLAKES * 8), flakeIndex = [];
    for (let i = 0; i < FLAKES; i++) {
      flakeUvs.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8);
      this.flakeSeed[i] = nativeRandom();
      for (let k = 0; k < 4; k++) flakeLooks[(i * 4 + k) * 2 + 1] = this.flakeSeed[i];
      flakeIndex.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    }
    const flakeGeometry = new BufferGeometry();
    flakeGeometry.setAttribute("position", new BufferAttribute(new Float32Array(FLAKES * 12), 3));
    flakeGeometry.setAttribute("normal", new BufferAttribute(new Float32Array(FLAKES * 12), 3));
    flakeGeometry.setAttribute("uv", new BufferAttribute(flakeUvs, 2));
    flakeGeometry.setAttribute("aLook", new BufferAttribute(flakeLooks, 2));
    flakeGeometry.setIndex(flakeIndex);
    this.flakes = new Mesh(flakeGeometry, this.flakeMaterial);
    this.flakes.frustumCulled = false;
    this.flakes.receiveShadow = true;
    this.flakes.visible = false;
    this.root.add(this.flakes);

  }

  update(dt, realDt, cover) {
    this.root.updateMatrixWorld(true);
    this.updateCapsules(realDt);
    this.skin.visible = cover > 0 && this.uniforms.uHatch.value < 0.84;
    this.floss.visible = cover > 0.1 && this.skin.visible;
    this.sway(realDt);
    this.bridge(dt, realDt, cover);
    this.drift(realDt);
    if (this.uniforms.uHatch.value > 0 || this.flakes.visible || this.hatchWas) this.flake(realDt);
    const attributes = this.strands.geometry.attributes;
    this.strands.visible = this.bridges.length > 0 || this.wispSpan.some(span => span > 0);
    if (this.strands.visible) {
      attributes.position.needsUpdate = attributes.normal.needsUpdate = attributes.aFibre.needsUpdate = true;
    }
  }

  // Where each capsule's ends are now, and how fast they moved over the last step (real time).
  updateCapsules(dt) {
    if (!this.capsules) {
      const named = (name) => this.bones.find((bone) => bone.name === name);
      this.capsules = CAPSULES.map(([from, to, radius]) => ({ from: named(from), to: named(to), radius, a: new Vector3(), b: new Vector3(), va: new Vector3(), vb: new Vector3(), ready: false }));
    }
    for (const c of this.capsules) {
      _u.setFromMatrixPosition(c.from.matrixWorld);
      _d.setFromMatrixPosition(c.to.matrixWorld);
      if (c.ready && dt > 0) c.va.subVectors(_u, c.a).divideScalar(dt), c.vb.subVectors(_d, c.b).divideScalar(dt);
      else if (!c.ready || dt > 0) c.va.set(0, 0, 0), c.vb.set(0, 0, 0);
      c.a.copy(_u);
      c.b.copy(_d);
      c.ready = true;
    }
  }

  // Pushes p out of the body to margin beyond its capsules. Returns how deep it was (0 if clear); normal and velocity,
  // if given, get the push's direction and the body's velocity there.
  pushOut(p, margin = 0, normal = null, velocity = null) {
    let deepest = 0;
    for (const c of this.capsules ?? []) {
      _t.subVectors(c.b, c.a);
      const t = Math.min(1, Math.max(0, _t.dot(_e.subVectors(p, c.a)) / Math.max(_t.lengthSq(), 1e-9)));
      _e.copy(c.a).addScaledVector(_t, t);
      const away = _e.subVectors(p, _e), d = away.length(), reach = c.radius + margin;
      if (d >= reach) continue;
      if (d > 1e-6) away.divideScalar(d);
      else away.set(0, 1, 0);
      p.addScaledVector(away, reach - d);
      if (reach - d > deepest) {
        deepest = reach - d;
        normal?.copy(away);
        velocity?.copy(c.va).lerp(c.vb, t);
      }
    }
    return deepest;
  }

  // How far the silk has got at a rest height (as coverAt in the shaders).
  coverAt(y, cover) {
    return Math.min(1, Math.max(0, cover * 1.6 - 0.6 * Math.min(1, Math.max(0, y / this.uniforms.uHeight.value))));
  }

  // Each bone's follower: pulled to the bone, damped lightly enough to swing past it and back. What the fuzz gets is
  // how far behind it is, no more than a hand's width.
  sway(dt) {
    const h = Math.min(dt, 1 / 30), follow = this.follow, lag = this.lag.image.data;
    this.bones.forEach((bone, b) => {
      const e = bone.matrixWorld.elements;
      let length = 0;
      for (let a = 0; a < 3; a++) {
        const at = b * 6 + a, to = e[12 + a];
        if (!this.followReady) (follow[at] = to), (follow[at + 3] = 0);
        follow[at + 3] += ((to - follow[at]) * 90 - follow[at + 3] * 7) * h;
        follow[at] += follow[at + 3] * h;
        length += (follow[at] - to) ** 2;
      }
      const keep = Math.min(1, 0.07 / (Math.sqrt(length) || 1));
      for (let a = 0; a < 3; a++) {
        const at = b * 6 + a, to = e[12 + a];
        follow[at] = to + (follow[at] - to) * keep;
        lag[b * 4 + a] = follow[at] - to;
      }
    });
    this.followReady = true;
    this.lag.needsUpdate = true;
  }

  // One step along a ribbon: its two edges there (world), the way it runs, and how solid it is.
  ribbon(slot, i, a, b, t, opacity) {
    const attributes = this.strands.geometry.attributes;
    const v = (slot * STRAND_POINTS + i) * 2;
    a.toArray(attributes.position.array, v * 3);
    b.toArray(attributes.position.array, v * 3 + 3);
    _n.subVectors(b, a).cross(t).normalize();
    _n.toArray(attributes.normal.array, v * 3);
    _n.toArray(attributes.normal.array, v * 3 + 3);
    attributes.aFibre.array[v * 3] = attributes.aFibre.array[v * 3 + 3] = opacity;
  }

  // The webs, and what the skin's own speed sets off. A web is made where two places on the wound skin that rest
  // well apart come within a hand and a half of each other, between them and their neighbours; it stretches, thins and necks
  // as they part, hangs slack if they close, and tears past arm's length. A place moving fast throws off a wisp.
  bridge(dt, realDt, cover) {
    const at = this.sampleAt, was = this.sampleWas, rest = this.sampleRest, busy = this.sampleBusy, near = this.sampleNear, count = this.samples.length;
    const world = this.skin.matrixWorld;
    was.set(at);
    for (let i = 0; i < count; i++) this.skin.getVertexPosition(this.samples[i], _c).applyMatrix4(world).toArray(at, i * 3);
    const wound = (i) => this.coverAt(rest[i * 3 + 1], cover) > 0.5;
    const apart2 = (of, i, j) => (of[i * 3] - of[j * 3]) ** 2 + (of[i * 3 + 1] - of[j * 3 + 1]) ** 2 + (of[i * 3 + 2] - of[j * 3 + 2]) ** 2;

    this.shed = 0;
    const hatching = this.uniforms.uHatch.value > 0;
    // (Straining, nothing has torn yet.)
    const breaking = this.uniforms.uHatch.value > STRAIN_SHARE;
    if (this.samplesReady && dt > 0 && realDt > 0) {
      for (let i = 0; i < count; i++) {
        if (!wound(i)) continue;
        const moved = Math.sqrt((at[i * 3] - was[i * 3]) ** 2 + (at[i * 3 + 1] - was[i * 3 + 1]) ** 2 + (at[i * 3 + 2] - was[i * 3 + 2]) ** 2);
        // As seen: slow in a cocoon that holds the body still, whatever the clip's own pace.
        const speed = moved / realDt;
        // (Breaking open throws them off everywhere, whatever the speed.)
        if (this.shed > 1 || nativeRandom() > (breaking ? 0.03 : hatching ? 0 : (speed - 1.6) * realDt * 0.6)) continue;
        const w = this.wispSpan.indexOf(0);
        if (w < 0) continue;
        for (let a = 0; a < 3; a++) {
          this.wispAt[w * 3 + a] = at[i * 3 + a];
          this.wispMove[w * 3 + a] = ((at[i * 3 + a] - was[i * 3 + a]) / realDt) * 0.5 + (breaking ? nativeRandom() - 0.5 : 0);
        }
        this.wispAge[w] = 0;
        this.wispSpan[w] = 1.2 + 1.2 * nativeRandom();
        this.wispTurn[w] = nativeRandom() * 6.28;
        this.shed++;
      }
    }
    this.samplesReady = true;

    const ease = 1 - Math.exp(-realDt * 6);
    for (let n = this.bridges.length - 1; n >= 0; n--) {
      const br = this.bridges[n];
      const d = Math.sqrt(apart2(at, br.i, br.j));
      if (d > 0.4 || !wound(br.i) || !wound(br.j) || hatching) br.gone = true;
      br.alpha += ((br.gone ? 0 : 1) - br.alpha) * ease;
      if (this.uniforms.uHatch.value > 0.4) br.alpha = 0; // faded out with the cocoon by now
      const done = br.gone && br.alpha < 0.02;
      // Its two ends: each the middle of two places and half the way between them. Along it the middle hangs by
      // the slack and the width necks in, the more the further it is pulled.
      const slack = d < br.length ? 0.5 * Math.sqrt(br.length * br.length - d * d) : 0;
      const neck = 0.2 + 0.6 * Math.min(1, d / 0.25);
      const opacity = done ? 0 : br.alpha * Math.max(0.6, Math.min(1, br.length / d));
      _t.fromArray(at, br.j * 3).sub(_a.fromArray(at, br.i * 3)).normalize();
      for (let i = 0; i < STRAND_POINTS; i++) {
        const s = i / (STRAND_POINTS - 1), bow = Math.sin(Math.PI * s);
        _a.fromArray(at, br.i * 3).lerp(_d.fromArray(at, br.j * 3), s);
        _b.fromArray(at, br.i2 * 3).lerp(_d.fromArray(at, br.j2 * 3), s);
        _c.addVectors(_a, _b).multiplyScalar(0.5);
        _c.y -= slack * bow;
        _e.subVectors(_b, _a).multiplyScalar(0.8 * (1 - neck * bow));
        this.ribbon(br.slot, i, _a.subVectors(_c, _e), _b.addVectors(_c, _e), _t, opacity);
      }
      if (done) {
        busy[br.i] = busy[br.j] = 0;
        this.freeSlots.push(br.slot);
        this.bridges.splice(n, 1);
      }
    }
    // A few places looked at each frame, each against all the others.
    for (let q = 0, made = 0; q < 12 && made < 4 && this.freeSlots.length && !hatching; q++) {
      const i = this.scanFrom++ % count;
      if (busy[i] || !wound(i)) continue;
      for (let j = 0; j < count; j++) {
        if (j === i || busy[j] || apart2(at, i, j) > 0.0196 || apart2(rest, i, j) < 0.04 || !wound(j)) continue;
        busy[i] = busy[j] = 1;
        // The neighbours as the web's other two corners; if pairing them would cross the sheet over itself, it comes
        // to a point at this end instead.
        let i2 = near[i], j2 = near[j];
        if (apart2(at, i, j2) + apart2(at, i2, j) < apart2(at, i, j) + apart2(at, i2, j2)) i2 = i;
        this.bridges.push({ slot: this.freeSlots.pop(), i, j, i2, j2, length: Math.sqrt(apart2(at, i, j)), alpha: 0, gone: false });
        made++;
        break;
      }
    }
  }

  // The chips of the shell: let go as their patches go, then taken along their spirals.
  flake(dt) {
    const h = Math.min(dt, 1 / 30);
    const hatch = this.uniforms.uHatch.value;
    if (hatch < this.hatchWas) this.hatchWas = 0;
    const P = this.flakeAt, G = this.flakeMove, centre = this.flakeCentre;
    if (hatch > 0) {
      if (!this.hatchWas) centre.setFromMatrixPosition(this.bones[0].matrixWorld);
      const world = this.skin.matrixWorld;
      for (let i = 0; i < FLAKES; i++) {
        if (this.flakeWhen[i] <= this.hatchWas || this.flakeWhen[i] > hatch) continue;
        this.skin.getVertexPosition(this.flakeFrom[i], _c).applyMatrix4(world);
        P[i * 3] = Math.atan2(_c.z - centre.z, _c.x - centre.x);
        P[i * 3 + 1] = Math.hypot(_c.x - centre.x, _c.z - centre.z) + 0.03;
        P[i * 3 + 2] = _c.y;
        G[i * 3] = 0.35 + 1.1 * nativeRandom() ** 1.5;
        G[i * 3 + 1] = 1.2 + 1.6 * nativeRandom();
        G[i * 3 + 2] = 0.12 + 0.3 * nativeRandom();
        this.flakeAge[i] = 0;
        this.flakeKnock.fill(0, i * 3, i * 3 + 3);
        this.flakeSpan[i] = 3 + 3 * nativeRandom();
        this.flakeSize[i] = 0.018 + 0.03 * nativeRandom() ** 2;
      }
    }
    this.hatchWas = hatch;

    const attributes = this.flakes.geometry.attributes;
    const positions = attributes.position.array, normals = attributes.normal.array;
    let any = false;
    for (let i = 0; i < FLAKES; i++) {
      const span = this.flakeSpan[i];
      if (!span) continue;
      any = true;
      const seed = this.flakeSeed[i], size = this.flakeSize[i];
      const age = (this.flakeAge[i] += h);
      // Out to its own distance, quickly at first; round, slower the further out; down, with a first lift off the body.
      P[i * 3 + 1] += (G[i * 3] - P[i * 3 + 1]) * (1 - Math.exp(-0.9 * h));
      P[i * 3] += (G[i * 3 + 1] / (0.6 + P[i * 3 + 1])) * h;
      P[i * 3 + 2] = Math.max(0.03, P[i * 3 + 2] + (0.5 * Math.exp(-3 * age) - G[i * 3 + 2]) * h);
      // The body knocks it: once clear of where it came from, a chip inside a limb or the trunk is put back on the
      // surface and takes up the body's motion there, bouncing a little; the knock carries it, fading in the air,
      // and becomes part of its spiral (nothing pulls it back).
      const K = this.flakeKnock;
      _c.set(centre.x + Math.cos(P[i * 3]) * P[i * 3 + 1] + K[i * 3] * h, P[i * 3 + 2] + K[i * 3 + 1] * h, centre.z + Math.sin(P[i * 3]) * P[i * 3 + 1] + K[i * 3 + 2] * h);
      if (age > 0.25 && h > 0 && this.pushOut(_c, 0.015, _n, _u)) {
        _e.set(K[i * 3] - _u.x, K[i * 3 + 1] - _u.y, K[i * 3 + 2] - _u.z);
        const into = _e.dot(_n);
        if (into < 0) _e.addScaledVector(_n, -1.4 * into);
        _e.multiplyScalar(0.7).add(_u);
        _e.toArray(K, i * 3);
      }
      const fade = Math.exp(-2.5 * h);
      for (let a = 0; a < 3; a++) K[i * 3 + a] *= fade;
      P[i * 3] = Math.atan2(_c.z - centre.z, _c.x - centre.x);
      P[i * 3 + 1] = Math.hypot(_c.x - centre.x, _c.z - centre.z);
      P[i * 3 + 2] = Math.max(0.03, _c.y);
      // (A chip knocked outward keeps its new distance instead of easing back in.)
      if (K[i * 3] ** 2 + K[i * 3 + 2] ** 2 > 0.01) G[i * 3] = Math.max(G[i * 3], P[i * 3 + 1]);
      const out = P[i * 3 + 1] + 0.05 * Math.sin(age * 2.1 + seed * 30);
      const px = centre.x + Math.cos(P[i * 3]) * out, py = P[i * 3 + 2] + 0.03 * Math.sin(age * 3.3 + seed * 50), pz = centre.z + Math.sin(P[i * 3]) * out;
      // Turning over: one edge goes round the upright and rocks; the other is square to it and to an axis of its own.
      const theta = seed * 50 + age * (2 + 5 * seed), phi = 1.1 * Math.sin(age * 2.3 + seed * 20);
      _a.set(Math.cos(theta) * Math.cos(phi), Math.sin(phi), Math.sin(theta) * Math.cos(phi));
      _b.set(Math.sin(seed * 91), Math.cos(seed * 57), Math.sin(seed * 33 + age)).cross(_a).normalize();
      _n.crossVectors(_a, _b);
      // It goes by shrinking to nothing: by the end of its span, or sooner if it gets near the floor.
      const done = age >= span;
      const scale = done ? 0 : Math.min(1, age * 10) * Math.min(1, (span - age) / 1.2) * Math.min(1, py / 0.25);
      for (let k = 0; k < 4; k++) {
        const u = (k === 1 || k === 2 ? size : -size) * scale, w = (k > 1 ? size : -size) * scale, o = (i * 4 + k) * 3;
        positions[o] = px + _a.x * u + _b.x * w;
        positions[o + 1] = py + _a.y * u + _b.y * w;
        positions[o + 2] = pz + _a.z * u + _b.z * w;
        normals[o] = _n.x; normals[o + 1] = _n.y; normals[o + 2] = _n.z;
      }
      if (done) this.flakeSpan[i] = 0;
    }
    this.flakes.visible = any;
    if (any) attributes.position.needsUpdate = attributes.normal.needsUpdate = true;
  }

  // The wisps in the air: slowed by it at once, sinking slowly, turning, wandering sideways, and gone in a second or
  // two, well before the floor.
  drift(dt) {
    const at = this.wispAt, move = this.wispMove, shape = this.wispShape;
    for (let w = 0; w < WISPS; w++) {
      if (!this.wispSpan[w]) continue;
      const age = (this.wispAge[w] += dt), span = this.wispSpan[w];
      const done = age >= span;
      const slow = Math.exp(-2.5 * dt);
      move[w * 3] = move[w * 3] * slow + Math.sin(age * 1.7 + w) * 0.05 * dt;
      move[w * 3 + 1] = move[w * 3 + 1] * slow - 0.2 * dt;
      move[w * 3 + 2] = move[w * 3 + 2] * slow + Math.cos(age * 1.3 + w * 2.1) * 0.05 * dt;
      for (let a = 0; a < 3; a++) at[w * 3 + a] += move[w * 3 + a] * dt;
      this.wispTurn[w] += dt * (0.6 + (w % 5) * 0.2);
      const opacity = done ? 0 : 0.8 * Math.min(1, age * 6) * Math.min(1, (span - age) / 0.8);
      const ca = Math.cos(this.wispTurn[w]), sa = Math.sin(this.wispTurn[w]);
      const point = (i, out) => {
        const o = (w * STRAND_POINTS + Math.min(STRAND_POINTS - 1, Math.max(0, i))) * 3;
        return out.set(at[w * 3] + shape[o] * ca + shape[o + 2] * sa, at[w * 3 + 1] + shape[o + 1], at[w * 3 + 2] - shape[o] * sa + shape[o + 2] * ca);
      };
      for (let i = 0; i < STRAND_POINTS; i++) {
        point(i, _c);
        _t.subVectors(point(i + 1, _a), point(i - 1, _b)).normalize();
        _e.set(0, 1, 0).cross(_t);
        if (_e.lengthSq() < 1e-6) _e.set(1, 0, 0);
        _e.setLength(0.0009);
        this.ribbon(BRIDGES + w, i, _a.subVectors(_c, _e), _b.addVectors(_c, _e), _t, opacity);
      }
      if (done) this.wispSpan[w] = 0;
    }
  }

}
