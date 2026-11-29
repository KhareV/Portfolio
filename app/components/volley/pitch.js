import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// Night match: mown turf and markings, one shadow-casting spotlight with its
// beam and dust, a tiered bowl with a crowd that flashes on every touch,
// floodlight glare, and Portugal-red and green rim light. All procedural.

const additive = (m) => Object.assign(m, { transparent: true, depthWrite: false, blending: T.AdditiveBlending });

function turfTexture(anisotropy) {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const x = c.getContext("2d");
  // Two mowing bands per tile; blades as fine noise.
  for (let band = 0; band < 2; band++) {
    x.fillStyle = band ? "#24481f" : "#2c5626";
    x.fillRect(0, band * 512, 1024, 512);
  }
  const img = x.getImageData(0, 0, 1024, 1024), d = img.data;
  let seed = 7;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const n = (seed % 1000) / 1000 - 0.5;
    const streak = Math.sin((i / 4) % 1024 * 0.9 + (seed % 13)) * 4;
    d[i] += n * 16 + streak * .6; d[i + 1] += n * 22 + streak * .6; d[i + 2] += n * 12;
  }
  x.putImageData(img, 0, 0);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(5, 5);
  t.anisotropy = anisotropy;
  return t;
}

const standVertex = /* glsl */ `varying vec2 vUv; varying vec3 vWorld; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const standFragment = /* glsl */ `
  uniform float time, flash, power; uniform vec3 tint;
  varying vec2 vUv; varying vec3 vWorld;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main(){
    float v = vUv.y;
    // Tiers: alternating bands of seats, a dark concourse, the roof edge.
    float tier = fract(v * 7.);
    float seats = smoothstep(.02, .12, tier) * (1. - smoothstep(.82, .9, tier)) * step(v, .82);
    vec2 cell = floor(vec2(vUv.x * 2600., v * 420.));
    float h = hash(cell);
    vec3 shirt = h < .45 ? vec3(.75, .08, .1) : h < .7 ? vec3(.06, .45, .2) : h < .85 ? vec3(.9) : vec3(.25, .25, .3);
    float lit = (.03 + .16 * (1. - v)) * seats;
    vec3 col = shirt * lit * (.55 + .45 * hash(cell + 3.));
    // Phone lights and camera flashes: a constant shimmer, bursts on touches.
    float spark = step(.99955, hash(cell + floor(time * 2.))) * seats;
    float burst = step(1. - .0026 * flash, hash(cell * 1.7 + floor(time * 9.))) * seats;
    col += vec3(1., .97, .9) * (spark * .7 + burst * 1.8);
    // Floodlight banks along the rim.
    float rim = smoothstep(.86, .875, v) * (1. - smoothstep(.9, .915, v));
    float banks = step(.5, fract(vUv.x * 12.)) * step(fract(vUv.x * 12.), .78);
    col += tint * rim * banks * 2.6;
    col += tint * .05 * (1. - smoothstep(.6, 1., v));
    gl_FragColor = vec4(col * power, 1.);
  }`;

const coneFragment = /* glsl */ `
  uniform float power; uniform vec3 tint;
  varying vec2 vUv; varying vec3 vNormalV; varying vec3 vView;
  void main(){
    float facing = pow(abs(dot(normalize(vNormalV), normalize(vView))), 1.6);
    float along = smoothstep(0., .25, vUv.y) * (1. - smoothstep(.85, 1., vUv.y));
    gl_FragColor = vec4(tint * facing * along * .09 * power, 1.);
  }`;
const coneVertex = /* glsl */ `varying vec2 vUv; varying vec3 vNormalV; varying vec3 vView; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vNormalV = normalMatrix * normal; vView = -mv.xyz; gl_Position = projectionMatrix * mv; }`;

const moteVertex = /* glsl */ `
  uniform float time, scale; attribute float seed; varying float vA;
  void main(){
    vec3 p = position + vec3(sin(time * .3 + seed * 20.), sin(time * .21 + seed * 7.) * .6, cos(time * .26 + seed * 11.)) * .25;
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    // Lit only inside the beam.
    float r = length(p.xz) / mix(.35, 3.4, clamp((9.6 - p.y) / 9.6, 0., 1.));
    vA = (1. - smoothstep(.6, 1., r)) * (.4 + .6 * fract(seed * 91.7));
    gl_PointSize = clamp((.6 + seed) * scale / -mv.z, 1., 4.);
    gl_Position = projectionMatrix * mv;
  }`;
const moteFragment = /* glsl */ `uniform float power; varying float vA; void main(){ vec2 c = gl_PointCoord - .5; gl_FragColor = vec4(vec3(1., .96, .86) * exp(-dot(c, c) * 16.) * vA * power, 1.); }`;

const glareFragment = /* glsl */ `
  uniform float power; uniform vec3 tint; varying vec2 vUv;
  void main(){
    vec2 c = (vUv - .5) * 2.;
    float core = exp(-dot(c, c) * 9.);
    float streak = exp(-c.y * c.y * 260.) * exp(-abs(c.x) * 2.2);
    float star = exp(-c.x * c.x * 300.) * exp(-abs(c.y) * 3.5) * .5;
    gl_FragColor = vec4(tint * (core + streak * .7 + star) * power, 1.);
  }`;
const spriteVertex = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * mv; }`;

const PHASE_TINT = { morning: "#e4efff", afternoon: "#f4f2ea", evening: "#ffe2bd", night: "#f6f0e2" };

export function createPitch(renderer, { phase = "night", small = false } = {}) {
  const scene = new T.Scene();
  scene.background = new T.Color("#04060b");
  scene.fog = new T.FogExp2("#05080e", 0.028);
  const pmrem = new T.PMREMGenerator(renderer), room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  scene.environment = env.texture; scene.environmentIntensity = 0.22;
  room.dispose(); pmrem.dispose();
  const tint = new T.Color(PHASE_TINT[phase] || PHASE_TINT.night);

  const turfMap = turfTexture(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const turf = new T.Mesh(new T.PlaneGeometry(90, 90), new T.MeshStandardMaterial({ map: turfMap, roughness: 0.94, metalness: 0, color: "#8fa58a" }));
  turf.rotation.x = -Math.PI / 2; turf.receiveShadow = true;
  scene.add(turf);
  // Kick-off spot, centre circle and halfway line under his feet.
  const chalk = new T.MeshStandardMaterial({ color: "#e9eee4", roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
  const circle = new T.Mesh(new T.RingGeometry(9.09, 9.21, 160), chalk);
  const spot = new T.Mesh(new T.CircleGeometry(0.12, 32), chalk);
  const line = new T.Mesh(new T.PlaneGeometry(90, 0.12), chalk);
  for (const m of [circle, spot, line]) { m.rotation.x = -Math.PI / 2; m.position.y = 0.004; m.receiveShadow = true; scene.add(m); }
  line.position.z = -0.6;

  // Light: the spotlight on him, cool front fill, red and green rims, night sky.
  const hemi = new T.HemisphereLight("#3c4b6c", "#060a06", 0.2);
  const spot1 = new T.SpotLight(tint.clone(), 0, 34, 0.38, 0.6, 0);
  spot1.position.set(1.2, 10, 3.4); spot1.target.position.set(0, 0, 0);
  spot1.castShadow = true;
  spot1.shadow.mapSize.setScalar(small ? 512 : 1024);
  spot1.shadow.camera.near = 5; spot1.shadow.camera.far = 16;
  spot1.shadow.bias = -0.00025; spot1.shadow.normalBias = 0.025; spot1.shadow.radius = 3;
  const fill = new T.DirectionalLight("#cfd9ff", 0.28); fill.position.set(0.5, 3, 8);
  const rimRed = new T.DirectionalLight("#ff2238", 1.9); rimRed.position.set(-5, 2.4, -5);
  const rimGreen = new T.DirectionalLight("#19c46d", 1.4); rimGreen.position.set(5, 2.2, -5);
  scene.add(hemi, spot1, spot1.target, fill, rimRed, rimGreen);

  // The beam itself, and the dust it catches.
  const cone = new T.Mesh(new T.CylinderGeometry(0.32, 3.5, 9.6, 48, 1, true),
    additive(new T.ShaderMaterial({ uniforms: { power: { value: 0 }, tint: { value: tint } }, vertexShader: coneVertex, fragmentShader: coneFragment, side: T.DoubleSide })));
  cone.position.set(spot1.position.x * 0.5, 4.8, spot1.position.z * 0.5);
  cone.lookAt(spot1.position); cone.rotateX(Math.PI / 2);
  cone.renderOrder = 5;
  scene.add(cone);
  const motes = small ? 160 : 420, mp = new Float32Array(motes * 3), ms = new Float32Array(motes);
  for (let i = 0; i < motes; i++) {
    const y = Math.random() * 8.5, r = Math.sqrt(Math.random()) * (0.3 + 3.1 * (1 - y / 9.6)), a = Math.random() * 6.283;
    mp.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); ms[i] = Math.random();
  }
  const moteGeometry = new T.BufferGeometry();
  moteGeometry.setAttribute("position", new T.BufferAttribute(mp, 3));
  moteGeometry.setAttribute("seed", new T.BufferAttribute(ms, 1));
  const dust = new T.Points(moteGeometry, additive(new T.ShaderMaterial({ uniforms: { time: { value: 0 }, scale: { value: 300 }, power: { value: 0 } }, vertexShader: moteVertex, fragmentShader: moteFragment })));
  dust.frustumCulled = false;
  scene.add(dust);

  // The bowl.
  const stands = new T.Mesh(new T.CylinderGeometry(36, 30, 22, small ? 64 : 128, 1, true),
    new T.ShaderMaterial({ uniforms: { time: { value: 0 }, flash: { value: 0 }, power: { value: 0 }, tint: { value: tint } }, vertexShader: standVertex, fragmentShader: standFragment, side: T.BackSide, fog: false }));
  stands.position.y = 10.4;
  scene.add(stands);
  const glares = [];
  for (const a of [0.62, 1.32, 1.82, 2.52, 3.9, 5.4]) {
    const g = new T.Mesh(new T.PlaneGeometry(1, 1), additive(new T.ShaderMaterial({ uniforms: { power: { value: 0 }, tint: { value: tint } }, vertexShader: spriteVertex, fragmentShader: glareFragment })));
    g.position.set(Math.sin(a) * 33, 20.5, -Math.cos(a) * 33); g.scale.set(14, 7, 1); g.frustumCulled = false; g.renderOrder = 6;
    glares.push(g); scene.add(g);
  }

  return {
    scene, spot: spot1, turf,
    /** lights 0–1 (floodlights striking), flash 0–1 (crowd bursts), time in s. */
    update({ lights, flash, time, dim = 1, focal = 1000 }) {
      const k = lights * dim;
      spot1.intensity = 9 * k;
      fill.intensity = 0.28 * k; rimRed.intensity = 1.6 * k; rimGreen.intensity = 1.3 * k;
      hemi.intensity = 0.2 * (0.4 + 0.6 * k);
      cone.material.uniforms.power.value = k;
      dust.material.uniforms.power.value = k; dust.material.uniforms.time.value = time; dust.material.uniforms.scale.value = focal * 0.02;
      const s = stands.material.uniforms; s.time.value = time; s.flash.value = flash; s.power.value = 0.2 + 0.8 * k;
      for (const g of glares) g.material.uniforms.power.value = 0.8 * k;
    },
    dispose() {
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
      turfMap.dispose(); env.dispose();
    },
  };
}
