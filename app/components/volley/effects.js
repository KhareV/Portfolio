import * as T from "three";

// Deterministic effects: every one is a function of match time, so scrolling
// backwards replays them exactly.

const additive = (m) => Object.assign(m, { transparent: true, depthWrite: false, blending: T.AdditiveBlending });

// Turf flecks thrown up by the bounce, the plant, the strike and the landing.
const fleckVertex = /* glsl */ `
  uniform float time, scale;
  attribute vec3 origin; attribute vec3 velocity; attribute float born;
  varying float vA;
  void main(){
    float age = time - born;
    vec3 p = origin + velocity * age + vec3(0., -4.9, 0.) * age * age;
    p.y = max(p.y, .01);
    vA = step(0., age) * (1. - smoothstep(.35, .8, age));
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    gl_PointSize = clamp(scale / -mv.z, 1., 5.) * vA;
    gl_Position = projectionMatrix * mv;
  }`;
const fleckFragment = /* glsl */ `varying float vA; void main(){ vec2 c = gl_PointCoord - .5; if (dot(c, c) > .25) discard; gl_FragColor = vec4(vec3(.22, .42, .16), vA); }`;

export function createFlecks(events) {
  const per = 36, n = events.length * per;
  const origin = new Float32Array(n * 3), velocity = new Float32Array(n * 3), born = new Float32Array(n);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) % 10000) / 10000;
  events.forEach((e, k) => {
    for (let i = 0; i < per; i++) {
      const j = k * per + i, a = rnd() * 6.283, s = (0.4 + rnd() * 1.4) * e.power;
      origin.set([e.at.x + Math.cos(a) * 0.08, 0.02, e.at.z + Math.sin(a) * 0.08], j * 3);
      velocity.set([Math.cos(a) * s + (e.push?.x || 0), (1.2 + rnd() * 2.2) * e.power, Math.sin(a) * s + (e.push?.z || 0)], j * 3);
      born[j] = e.t + rnd() * 0.04;
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("origin", new T.BufferAttribute(origin, 3));
  g.setAttribute("velocity", new T.BufferAttribute(velocity, 3));
  g.setAttribute("born", new T.BufferAttribute(born, 1));
  const points = new T.Points(g, new T.ShaderMaterial({ uniforms: { time: { value: 0 }, scale: { value: 40 } }, vertexShader: fleckVertex, fragmentShader: fleckFragment, transparent: true, depthWrite: false }));
  points.frustumCulled = false;
  return points;
}

// A shockwave across the turf at the strike.
const ringFragment = /* glsl */ `
  uniform float age; varying vec2 vUv;
  void main(){
    float r = length(vUv - .5) * 2.;
    float ring = exp(-pow((r - age) * 14., 2.)) * (1. - age);
    gl_FragColor = vec4(vec3(1., .97, .9) * ring * .55, 1.);
  }`;
const flatVertex = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export function createShockwave() {
  const m = new T.Mesh(new T.PlaneGeometry(1, 1), additive(new T.ShaderMaterial({ uniforms: { age: { value: 0 } }, vertexShader: flatVertex, fragmentShader: ringFragment })));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.01; m.visible = false;
  return m;
}

// The strike flare and the ball's streak: camera-facing.
const billboard = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * mv; }`;
const flareFragment = /* glsl */ `
  uniform float power; varying vec2 vUv;
  void main(){
    vec2 c = (vUv - .5) * 2.;
    float core = exp(-dot(c, c) * 14.);
    float streak = exp(-c.y * c.y * 500.) * exp(-abs(c.x) * 2.);
    gl_FragColor = vec4(vec3(1., .96, .9) * (core * 1.4 + streak) * power, 1.);
  }`;
export function createFlare() {
  const m = new T.Mesh(new T.PlaneGeometry(1, 1), additive(new T.ShaderMaterial({ uniforms: { power: { value: 0 } }, vertexShader: billboard, fragmentShader: flareFragment })));
  m.frustumCulled = false; m.renderOrder = 9;
  return m;
}
const trailFragment = /* glsl */ `
  uniform float power; varying vec2 vUv;
  void main(){
    float y = (vUv.y - .5) * 2.;
    float a = exp(-y * y * 6.) * pow(vUv.x, 1.6);
    gl_FragColor = vec4(vec3(1., .97, .92) * a * power, 1.);
  }`;
export function createTrail() {
  const m = new T.Mesh(new T.PlaneGeometry(1, 1), additive(new T.ShaderMaterial({ uniforms: { power: { value: 0 } }, vertexShader: flatVertex, fragmentShader: trailFragment, side: T.DoubleSide })));
  m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 8;
  const axis = new T.Vector3(), view = new T.Vector3(), side = new T.Vector3(), normal = new T.Vector3(), mid = new T.Vector3(), basis = new T.Matrix4();
  return Object.assign(m, {
    /** A ribbon from `tail` to `head`, turned to face the camera. */
    stretch(tail, head, width, camera) {
      axis.subVectors(head, tail);
      const len = axis.length();
      m.visible = len > 1e-3;
      if (!m.visible) return;
      axis.divideScalar(len);
      mid.addVectors(head, tail).multiplyScalar(0.5);
      view.subVectors(camera.position, mid).normalize();
      side.crossVectors(axis, view).normalize();
      normal.crossVectors(side, axis);
      basis.makeBasis(axis.clone().multiplyScalar(len), side.clone().multiplyScalar(width), normal).setPosition(mid);
      m.matrix.copy(basis); m.matrixWorldNeedsUpdate = true;
    },
  });
}

// The hit on the glass: ripple refraction, cracks that flash and heal, a flash.
const impactFragment = /* glsl */ `
  uniform sampler2D scene; uniform vec2 center; uniform float aspect, age, crack, flash, dim;
  varying vec2 vUv;
  float hash(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
  void main(){
    vec2 d = vUv - center; d.x *= aspect;
    float r = length(d);
    vec2 dir = d / max(r, 1e-4);
    float ring = age * 1.5;
    float wave = exp(-pow((r - ring) * 8., 2.)) * (1. - age) + exp(-pow((r - ring * .55) * 10., 2.)) * (1. - age) * .5;
    float a = atan(d.y, d.x);
    float k = 15.;
    float seg = floor((a + 3.14159) / 6.28318 * k);
    float axis = (seg + .5 + (hash(seg) - .5) * .7) / k * 6.28318 - 3.14159;
    float bend = sin(r * 22. + seg * 3.) * .035 + sin(r * 61. + seg) * .012;
    float off = abs(sin(a - axis - bend)) * r;
    float reach = (.12 + hash(seg + 5.) * .55) * crack;
    float line = (1. - smoothstep(.0008, .0026, off)) * step(.045, r) * (1. - smoothstep(reach * .7, reach, r));
    vec2 uv = vUv - dir / vec2(aspect, 1.) * wave * .03 + vec2(line * .004);
    vec3 col = texture2D(scene, uv).rgb * dim;
    col += vec3(.9, .96, 1.) * line * (.55 + .45 * crack);
    col += vec3(.85, .9, 1.) * wave * .06;
    col += vec3(1.) * flash * exp(-r * 3.);
    gl_FragColor = vec4(col, 1.);
    #include <colorspace_fragment>
  }`;
export function createImpactPass(renderer) {
  const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 });
  target.texture.colorSpace = T.LinearSRGBColorSpace;
  const material = new T.ShaderMaterial({
    uniforms: { scene: { value: target.texture }, center: { value: new T.Vector2(0.5, 0.5) }, aspect: { value: 1 }, age: { value: 0 }, crack: { value: 0 }, flash: { value: 0 }, dim: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: impactFragment, depthTest: false, depthWrite: false,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new T.Scene(); scene.add(quad);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const size = new T.Vector2();
  return {
    uniforms: material.uniforms,
    render(pitchScene, pitchCamera) {
      renderer.getDrawingBufferSize(size);
      if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
      renderer.setRenderTarget(target);
      renderer.render(pitchScene, pitchCamera);
      renderer.setRenderTarget(null);
      material.uniforms.aspect.value = size.x / size.y;
      renderer.render(scene, camera);
    },
    dispose() { target.dispose(); material.dispose(); quad.geometry.dispose(); },
  };
}
