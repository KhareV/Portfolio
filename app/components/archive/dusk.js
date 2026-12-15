import * as T from "three";
import { bakeEnvironment } from "../../lib/pmrem";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";

gsap.registerPlugin(CustomEase);

// "Last Light": Selected Work → Let's Talk. One paused GSAP timeline maps the
// bridge progress q (0–1) onto every value the scene reads, so any scroll
// position, in either direction, resolves to one complete frame.

const smooth = (a, b, v) => T.MathUtils.smoothstep(v, a, b);
const mix = T.MathUtils.lerp;
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// Light that adds to whatever is underneath without changing the canvas alpha:
// on the black veil it reads as glow, over the revealed page as light on it.
function additive(material) {
  material.transparent = true;
  material.depthWrite = false;
  material.blending = T.CustomBlending;
  material.blendEquation = T.AddEquation;
  material.blendSrc = T.OneFactor;
  material.blendDst = T.OneFactor;
  material.blendSrcAlpha = T.ZeroFactor;
  material.blendDstAlpha = T.OneFactor;
  return material;
}

const fullscreen = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy * 2., 0., 1.); }`;

// The room around the desk. Premultiplied output: amber dusk, the low sun through
// closing blinds, the lamp's pool, the screen's spill, then night. Below the
// arriving Let's Talk section the veil lifts as the page is revealed.
const roomFragment = /* glsl */ `
  uniform vec2 res, lampAt, glowAt;
  uniform float dusk, blinds, dark, lamp, glow, cut, reveal, feather;
  varying vec2 vUv;
  void main(){
    vec2 px = vec2(vUv.x, 1. - vUv.y) * res;
    vec2 p = px / res.y;
    float aT = dusk * .2 * (1. - dark);
    float a = 1. - (1. - aT) * (1. - dark);
    vec3 rgb = vec3(.6, .29, .1) * aT * (1. - dark) + vec3(.008, .009, .015) * dark;
    // Slats of low sun raking across the wall from the upper left.
    vec2 s = mat2(.94, .34, -.34, .94) * (p - vec2(.2, .1));
    float open = 1. - blinds;
    float f = abs(fract(s.y / .11) - .5);
    float w = .3 * open + .015;
    float stripe = 1. - smoothstep(w - .06, w + .06, f);
    float window = exp(-pow(length((p - vec2(.42 * res.x / res.y, .34)) * vec2(.42, 1.1)), 2.) * 2.4);
    float sun = stripe * window * smoothstep(0., .5, dusk) * (1. - smoothstep(.75, 1., blinds)) * (1. - dark);
    rgb += vec3(1., .62, .3) * sun * .13;
    vec2 l = (px - lampAt) / res.y * vec2(1., 2.4);
    rgb += vec3(1., .7, .38) * exp(-dot(l, l) * 6.) * lamp * (.12 + .3 * dusk);
    vec2 g = (px - glowAt) / res.y * vec2(.75, 2.);
    rgb += vec3(.3, .95, .48) * exp(-dot(g, g) * 5.) * glow * .16;
    float lifted = mix(1., 1. - reveal, smoothstep(cut, cut + feather + 1., px.y));
    // Keep the output a valid premultiplied colour (alpha >= every channel). The
    // lamp pool and the sun slats carry more light than the veil's coverage, and
    // compositors disagree about such pixels: Chrome adds them per raster tile
    // (hard-edged patches on the desk), WebKit wraps them to cyan.
    vec3 light = rgb * lifted;
    gl_FragColor = vec4(light, max(a * lifted, max(light.r, max(light.g, light.b))));
  }`;

const beamFragment = /* glsl */ `
  uniform float power, head;
  varying vec2 vUv;
  void main(){
    float y = (vUv.y - .5) * 2.;
    float core = exp(-y * y * 220.);
    float halo = exp(-y * y * 9.) * .22;
    float along = smoothstep(0., .08, vUv.x) * mix(.55, 1., pow(vUv.x, 3.)) + head * exp(-(1. - vUv.x) * 40.) * .6;
    gl_FragColor = vec4(vec3(.96, .98, 1.) * (core + halo) * along * power, 1.);
  }`;

const glowFragment = /* glsl */ `
  uniform float power; uniform vec3 tint;
  varying vec2 vUv;
  void main(){
    vec2 c = (vUv - .5) * 2.;
    float d = dot(c, c);
    float g = exp(-d * 18.) * 1.4 + exp(-d * 3.5) * .3;
    gl_FragColor = vec4(tint * g * power * (1. - smoothstep(.85, 1., d)), 1.);
  }`;

const dustVertex = /* glsl */ `
  uniform vec3 from, to; uniform float beam, glow, time, scale;
  attribute float seed;
  varying float vLight; varying float vGreen;
  void main(){
    vec3 p = position + vec3(sin(time * .21 + seed * 9.), cos(time * .17 + seed * 5.), sin(time * .13 + seed * 3.)) * .12;
    vec3 ab = to - from; float t = clamp(dot(p - from, ab) / max(dot(ab, ab), 1e-4), 0., 1.);
    float d = length(p - (from + ab * t));
    float onBeam = exp(-d * d * 9.) * beam;
    float screen = exp(-dot(p.xy, p.xy) * .45) * smoothstep(-.1, .4, p.z) * (1. - smoothstep(2.2, 3.6, p.z)) * glow;
    vLight = (onBeam + screen) * (.45 + .55 * sin(time * 2.3 + seed * 40.) * sin(time * 1.1 + seed * 17.));
    vGreen = screen / max(onBeam + screen, 1e-3);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp((1.4 + seed * 2.2) * scale / -mv.z, 1., 7.);
  }`;
const dustFragment = /* glsl */ `
  varying float vLight; varying float vGreen;
  void main(){
    vec2 c = gl_PointCoord - .5;
    float a = exp(-dot(c, c) * 18.) * clamp(vLight, 0., 1.4);
    gl_FragColor = vec4(mix(vec3(1., .97, .9), vec3(.55, 1., .62), vGreen) * a, 1.);
  }`;

// Eight lanes: a soft halo above red, the six bands, a halo below violet. The
// colour is one continuous spectrum across the lanes, white-hot where it leaves
// the glass, with light shimmering along it.
const fanFragment = /* glsl */ `
  uniform float power, tail, time, halo;
  varying vec2 vUv; varying float vLane;
  vec3 spectrum(float t){
    t = clamp(t, 0., 1.);
    vec3 c = vec3(1., .1, .14);
    c = mix(c, vec3(1., .42, .04), smoothstep(.04, .22, t));
    c = mix(c, vec3(1., .88, .12), smoothstep(.2, .38, t));
    c = mix(c, vec3(.18, 1., .38), smoothstep(.38, .56, t));
    c = mix(c, vec3(.08, .6, 1.), smoothstep(.56, .74, t));
    c = mix(c, vec3(.48, .16, 1.), smoothstep(.74, .94, t));
    return c;
  }
  void main(){
    float t = (vLane - 1. + vUv.y) / 6.;
    float inside = smoothstep(-.03, .05, t) * smoothstep(1.03, .95, t);
    float out_ = max(-t, t - 1.);
    float glow = pow(smoothstep(1. / 6., 0., out_), 2.2) * .55;
    float body = max(inside, glow * halo);
    float streak = .92 + .08 * sin(vUv.x * 26. - time * 2.2 + t * 5.);
    float fall = mix(1.5, .55, pow(vUv.x, .65));
    vec3 col = mix(vec3(1.), spectrum(t), smoothstep(0., .16, vUv.x));
    float end = 1. - tail * smoothstep(.55, 1., vUv.x) * .92;
    gl_FragColor = vec4(col * body * streak * fall * end * power, 1.);
  }`;
const fanVertex = /* glsl */ `
  attribute float lane; varying vec2 vUv; varying float vLane;
  void main(){ vUv = uv; vLane = lane; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

// An anamorphic streak where the beam meets the glass.
const flareFragment = /* glsl */ `
  uniform float power; uniform vec3 tint;
  varying vec2 vUv;
  void main(){
    vec2 c = (vUv - .5) * 2.;
    float streak = exp(-c.y * c.y * 140.) * exp(-abs(c.x) * 3.4);
    float core = exp(-dot(c * vec2(7., 1.), c * vec2(7., 1.)) * 2.6);
    gl_FragColor = vec4(tint * (streak * .8 + core) * power, 1.);
  }`;
const quadVertex = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

// The river: a face rising from red water, far behind the prism, faint.
const riverFragment = /* glsl */ `
  uniform sampler2D map; uniform vec2 res; uniform float power, zoom, rise, time, aspect;
  varying vec2 vUv;
  void main(){
    vec2 p = (vUv - .5) * vec2(res.x / res.y, 1.);
    vec2 uv = p / (vec2(aspect, 1.) * 1.08 * zoom) + vec2(.5, .5 - rise);
    uv.y = 1. - uv.y;
    vec2 c = (uv - vec2(.5, .53)) * vec2(1., 2.7);
    float r = length(c);
    float water = smoothstep(.48, .56, uv.y);
    uv += (c / max(r, 1e-3)) * sin(r * 46. - time * 1.3) * .0045 * water * smoothstep(.04, .2, r);
    vec3 col = texture2D(map, uv).rgb;
    float mask = smoothstep(0., .22, uv.x) * smoothstep(1., .78, uv.x) * smoothstep(0., .22, uv.y) * smoothstep(1., .7, uv.y);
    col = pow(col, vec3(1.15)) * mask;
    gl_FragColor = vec4(col * power, 1.);
  }`;

const innerFragment = /* glsl */ `
  uniform float lit;
  varying vec3 vN; varying vec3 vV;
  void main(){
    float fr = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.5);
    vec3 spectral = .5 + .5 * cos(6.283 * (fr * 1.4 + vec3(0., .33, .67)));
    gl_FragColor = vec4(mix(vec3(1.), spectral, .45) * fr * lit * .45, 1.);
  }`;
const innerVertex = /* glsl */ `
  varying vec3 vN; varying vec3 vV;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    vN = normalMatrix * normal; vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;

// The six bands of the spectrum, two per contact field.
export const SPECTRUM = ["#ff5a4e", "#ff9f43", "#ffe066", "#5ee38f", "#4aa8ff", "#9b6bff"];

async function studioEnvironment(renderer) {
  const room = new T.Scene();
  const strip = (w, h, x, y, z, ry, c) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(6), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); m.rotation.z += ry; room.add(m);
  };
  strip(9, 1.2, 0, 6, 1, 0, "#ffffff");
  strip(1, 7, -6, 1, 2, 0, "#e8f2ff");
  strip(1.2, 6, 6, 0, -1, 0, "#ffe3c4");
  strip(4, .4, 2, -3, 5, .4, "#ffffff");
  try {
    return await bakeEnvironment(renderer, room, 0.01);
  } finally {
    room.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  }
}

function terminalScreen() {
  const canvas = document.createElement("canvas");
  canvas.width = 900; canvas.height = 600;
  const ctx = canvas.getContext("2d");
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const lines = [
    { text: "> new_project.txt", size: 62, y: 250 },
    { text: "> who\u2019s building it?", size: 62, y: 340 },
    { text: "> let\u2019s talk?", size: 150, y: 560 },
  ];
  const total = lines.reduce((n, l) => n + l.text.length, 0);
  const noise = "\u2593\u2592\u2591<>/\\_-=+*#";
  let shown = -1, blink = null;
  function draw(typed, cursor) {
    const count = Math.round(typed * total);
    if (count === shown && cursor === blink) return;
    shown = count; blink = cursor;
    ctx.setTransform(.75, 0, 0, .75, 0, 0);
    const bg = ctx.createRadialGradient(600, 400, 60, 600, 400, 760);
    bg.addColorStop(0, "#08160c"); bg.addColorStop(1, "#020604");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1200, 800);
    ctx.textBaseline = "alphabetic";
    ctx.font = "34px VT323, ui-monospace, monospace";
    ctx.fillStyle = "#3f8a52";
    ctx.fillText("VK STUDIO  \u00b7  A:\\NEW", 90, 120);
    ctx.fillText("1.44 MB FREE", 900, 120);
    ctx.fillRect(90, 140, 1020, 2);
    let left = count, cx = 0, cy = 0, size = 62;
    ctx.shadowColor = "#7dff9a"; ctx.shadowBlur = 18; ctx.fillStyle = "#9cffae";
    for (const line of lines) {
      if (left <= 0) break;
      const visible = line.text.slice(0, left);
      ctx.font = `${line.size}px VT323, ui-monospace, monospace`;
      ctx.fillText(visible, 90, line.y);
      let width = ctx.measureText(visible).width;
      if (left < line.text.length) {
        // Two scrambled glyphs run ahead of the typed text.
        ctx.globalAlpha = .55;
        for (let k = 0; k < 2 && left + k < line.text.length; k++) {
          const glyph = noise[(count * 7 + k * 13) % noise.length];
          ctx.fillText(glyph, 90 + width, line.y);
          width += ctx.measureText(glyph).width;
        }
        ctx.globalAlpha = 1;
      }
      cx = 90 + width; cy = line.y; size = line.size;
      left -= line.text.length;
    }
    if (cursor && count > 0) ctx.fillRect(cx + 6, cy - size * .72, size * .42, size * .78);
    ctx.shadowBlur = 0;
    texture.needsUpdate = true;
  }
  draw(0, false);
  return { texture, draw, dispose: () => texture.dispose() };
}

function synth() {
  const track = document.querySelector("audio[data-portfolio-soundtrack]");
  let ac = null;
  const enabled = () => track && !track.paused && !track.muted;
  function context() {
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C(); }
    if (ac.state === "suspended") ac.resume().catch(() => {});
    return ac;
  }
  function noise(c, seconds) {
    const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buffer; return src;
  }
  function env(c, peak, attack, decay, at) {
    const g = c.createGain(); g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(1e-4, at + attack + decay);
    g.connect(c.destination); return g;
  }
  const voices = {
    click(c, t) {
      const n = noise(c, .05), f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 2400; f.Q.value = 3;
      n.connect(f).connect(env(c, .22, .002, .045, t)); n.start(t);
    },
    off(c, t) {
      const thump = c.createOscillator(); thump.frequency.setValueAtTime(92, t); thump.frequency.exponentialRampToValueAtTime(38, t + .4);
      thump.connect(env(c, .32, .004, .5, t)); thump.start(t); thump.stop(t + .6);
      const whine = c.createOscillator(); whine.frequency.setValueAtTime(15600, t); whine.frequency.exponentialRampToValueAtTime(2400, t + .9);
      whine.connect(env(c, .012, .01, .9, t)); whine.start(t); whine.stop(t + 1);
      const crackle = noise(c, .35), hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 3000;
      crackle.connect(hp).connect(env(c, .05, .005, .3, t)); crackle.start(t);
    },
    shimmer(c, t) {
      [1046.5, 1318.5, 1568, 2093, 2637].forEach((hz, i) => {
        const o = c.createOscillator(); o.type = "sine"; o.frequency.value = hz;
        o.connect(env(c, .028, .02, 1.8, t + i * .06)); o.start(t + i * .06); o.stop(t + i * .06 + 2);
      });
    },
  };
  return {
    play(name) {
      if (!enabled()) return;
      const c = context(); if (!c) return;
      voices[name](c, c.currentTime + .01);
    },
    dispose() { ac?.close().catch(() => {}); },
  };
}

// The choreography. Values are read back from `S` after tl.progress(q).
function choreography() {
  const S = {
    dusk: 0, copy: 1, rack: 1, term: 0, typed: 0, push: 0, blinds: 0, lamp: 1, dark: 0, glow: 0,
    power: 1, ghost: 0, dot: 1, spark: 0, dive: 0, launch: 0, lit: 0, fan: 0, converge: 0, land: 0,
    bands: 1, write: 0, reveal: 0, talk: 0, prism: 1, river: 0, climb: 0,
  };
  const C = { px: 0, py: 0, pz: 1.6, tx: 0, ty: 0, tz: 0, fov: 34 };
  const flicker = CustomEase.create("lampFlicker", "M0,0 L0.16,0.7 L0.24,0.18 L0.38,0.86 L0.46,0.52 L0.58,1 L1,1");
  const collapse = CustomEase.create("tubeCollapse", "M0,0 C0.38,0 0.62,0.18 0.78,0.6 0.88,0.86 0.94,1 1,1");
  const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.inOut" } });
  const at = (target, from, to, start, end, ease) =>
    tl.fromTo(target, from, { ...to, duration: end - start, ease: ease || "power2.inOut", immediateRender: false }, start);
  at(S, { dusk: 0 }, { dusk: 1 }, 0, .26, "sine.inOut");
  at(S, { copy: 1 }, { copy: 0 }, .02, .1, "power1.in");
  at(S, { rack: 1 }, { rack: 0 }, .1, .16, "power1.in");
  at(S, { push: 0 }, { push: 1 }, .06, .4);
  at(S, { term: 0 }, { term: 1 }, .15, .21, "sine.inOut");
  at(S, { typed: 0 }, { typed: 1 }, .18, .32, "none");
  at(S, { glow: 0 }, { glow: 1 }, .2, .36, "sine.inOut");
  at(S, { blinds: 0 }, { blinds: 1 }, .26, .34, "power1.inOut");
  at(S, { lamp: 1 }, { lamp: 0 }, .345, .362, flicker);
  at(S, { dark: 0 }, { dark: .56 }, .24, .37, "sine.inOut");
  at(S, { dark: .56 }, { dark: 1 }, .37, .5, "power1.inOut");
  at(S, { power: 1 }, { power: .5 }, .4, .445, collapse);
  at(S, { power: .5 }, { power: 0 }, .445, .5, "power2.in");
  at(S, { glow: 1 }, { glow: 0 }, .4, .48, "power1.out");
  at(S, { ghost: 0 }, { ghost: .5 }, .44, .46, "none");
  at(S, { ghost: .5 }, { ghost: 0 }, .46, .56, "power1.out");
  at(S, { dot: 1 }, { dot: 0 }, .525, .545, "none");
  at(S, { spark: 0 }, { spark: 1 }, .515, .54, "none");
  at(S, { dive: 0 }, { dive: 1 }, .5, .565, "power2.in");
  at(S, { launch: 0 }, { launch: 1 }, .56, .665, "power1.inOut");
  at(S, { lit: 0 }, { lit: 1 }, .645, .69, "power2.out");
  at(S, { fan: 0 }, { fan: 1 }, .66, .745, "power2.out");
  at(S, { converge: 0 }, { converge: 1 }, .76, .95, "sine.inOut");
  at(S, { land: 0 }, { land: 1 }, .86, .92, "power2.in");
  at(S, { bands: 1 }, { bands: 0 }, .83, .96, "sine.inOut");
  at(S, { write: 0 }, { write: 1 }, .85, .985, "none");
  at(S, { reveal: 0 }, { reveal: 1 }, .79, 1, "sine.inOut");
  at(S, { talk: 0 }, { talk: 1 }, .81, .96, "sine.inOut");
  at(S, { prism: 1 }, { prism: 0 }, .82, .885, "power1.in");
  at(S, { river: 0 }, { river: 1 }, .57, .66, "sine.inOut");
  at(S, { river: 1 }, { river: 0 }, .78, .86, "sine.inOut");
  at(S, { climb: 0 }, { climb: 1 }, .56, .86, "none");
  // Camera keyframes in the void's frame (origin: the dot; units: CRT units).
  const P = { x: 6.05, y: -.6, z: -6.6 };
  const keys = [
    [.565, { px: 0, py: 0, pz: 1.6, tx: 0, ty: 0, tz: 0, fov: 34 }],
    [.62, { px: -1.1, py: .9, pz: 3.3, tx: 2.6, ty: -.3, tz: -3, fov: 36 }],
    [.7, { px: 2.3, py: 1.1, pz: 1.8, tx: P.x + .8, ty: P.y, tz: P.z, fov: 34 }],
    [.78, { px: P.x - 2.1, py: P.y + 1, pz: P.z + 5.6, tx: P.x + 1.6, ty: P.y - .2, tz: P.z, fov: 34 }],
    [.92, { px: P.x + .3, py: P.y + .4, pz: P.z + 18, tx: P.x + .3, ty: P.y - 6.4, tz: P.z, fov: 30 }],
  ];
  for (let i = 1; i < keys.length; i++) at(C, keys[i - 1][1], keys[i][1], keys[i - 1][0], keys[i][0], "sine.inOut");
  tl.set({}, {}, 1);
  return { tl, S, C, P };
}

export async function createDusk({ renderer, scene, crt, glass, small, lampModel }) {
  const { tl, S, C, P } = choreography();
  const u = glass.uniforms;
  const terminal = terminalScreen();
  try {
    const face = new FontFace("VT323", "url(/dusk/vt323.woff2)");
    document.fonts.add(await face.load());
  } catch { /* The terminal falls back to the system monospace. */ }
  terminal.draw(0, false);
  u.terminal.value = terminal.texture;
  const sound = synth();
  const studio = await studioEnvironment(renderer);

  // Room veil, drawn first so the desk objects sit on top of it.
  const room = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
    uniforms: Object.fromEntries(Object.entries({ res: new T.Vector2(1, 1), lampAt: new T.Vector2(), glowAt: new T.Vector2(),
      dusk: 0, blinds: 0, dark: 0, lamp: 0, glow: 0, cut: 1e5, reveal: 0, feather: 0 }).map(([k, v]) => [k, { value: v }])),
    vertexShader: fullscreen, fragmentShader: roomFragment, depthTest: false, depthWrite: false,
    // Opaque pass, drawn first (renderOrder), so the desk objects cover it;
    // premultiplied "over" blending onto the transparent canvas.
    blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor,
  }));
  room.frustumCulled = false; room.renderOrder = -100; room.visible = false;
  scene.add(room);
  const R = room.material.uniforms;

  // Lamp: behind the monitor's left shoulder, in the monitor's own frame.
  let lamp = null, lampMaterial = null;
  const lampLight = new T.PointLight("#ffbe72", 0, 1, 0);
  const glowLight = new T.PointLight("#8cf7a0", 0, 1, 0);
  crt.body.add(lampLight, glowLight);
  lampLight.position.set(-3.05, .95, -1.25);
  glowLight.position.set(0, .4, 1.7);
  if (lampModel && !small) {
    lamp = new T.Group();
    const model = lampModel.scene;
    model.traverse(o => {
      if (!o.isMesh) return;
      o.material = lampMaterial ||= o.material.clone();
    });
    lampMaterial.emissive = new T.Color("#ffd9a0");
    const box = new T.Box3().setFromObject(model);
    const k = 3.45 / (box.max.y - box.min.y);
    model.scale.setScalar(k);
    model.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k);
    lamp.add(model);
    lamp.position.set(-3.4, -2.12, -1.7);
    lamp.rotation.y = .62;
    crt.body.add(lamp);
  }

  // The void: origin at the dead tube's dot, axes of the monitor, CRT units.
  const frame = new T.Group();
  frame.matrixAutoUpdate = false;
  scene.add(frame);
  const voidGroup = new T.Group(); frame.add(voidGroup); voidGroup.visible = false;
  const B = v3(P.x, P.y, P.z).normalize();
  const prismAt = v3(P.x, P.y, P.z);
  const entry = prismAt.clone().addScaledVector(B, -.72);
  const exit = prismAt.clone().add(v3(.5, -.12, .12));
  const split = entry.clone().lerp(exit, .42);

  const dot = new T.Mesh(new T.PlaneGeometry(1, 1), additive(new T.ShaderMaterial({ uniforms: { power: { value: 0 }, tint: { value: new T.Color(1, .99, .96) } }, vertexShader: `varying vec2 vUv; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * mv; }`, fragmentShader: glowFragment })));
  dot.frustumCulled = false;
  const head = dot.clone(); head.material = dot.material.clone();
  const beam = new T.Mesh(new T.PlaneGeometry(1, 1), additive(new T.ShaderMaterial({ uniforms: { power: { value: 0 }, head: { value: 1 } }, vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: beamFragment })));
  beam.frustumCulled = false; beam.matrixAutoUpdate = false;
  const inside = beam.clone(); inside.material = beam.material.clone(); inside.matrixAutoUpdate = false;
  voidGroup.add(beam, inside, head);
  frame.add(dot);

  const shape = new T.Shape();
  const side = 2.2, hgt = side * Math.sqrt(3) / 2;
  shape.moveTo(-side / 2, -hgt / 3); shape.lineTo(side / 2, -hgt / 3); shape.lineTo(0, hgt * 2 / 3); shape.closePath();
  const prismGeometry = new T.ExtrudeGeometry(shape, { depth: 1.5, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 3 });
  prismGeometry.center();
  const glassMaterial = new T.MeshPhysicalMaterial({ color: "#ffffff", metalness: 0, roughness: .03, transparent: true, opacity: .1,
    envMap: studio.texture, envMapIntensity: 3, clearcoat: 1, clearcoatRoughness: .02, iridescence: .06, iridescenceIOR: 1.3,
    specularIntensity: 1, ior: 1.52, depthWrite: false });
  const prism = new T.Group();
  const prismMesh = new T.Mesh(prismGeometry, glassMaterial);
  const innerMaterial = additive(new T.ShaderMaterial({ uniforms: { lit: { value: 0 } }, vertexShader: innerVertex, fragmentShader: innerFragment, side: T.BackSide }));
  const prismInner = new T.Mesh(prismGeometry, innerMaterial);
  prismInner.scale.setScalar(.985);
  const edges = new T.LineSegments(new T.EdgesGeometry(prismGeometry, 25), additive(new T.LineBasicMaterial({ color: new T.Color(.55, .6, .66) })));
  prism.add(prismInner, prismMesh, edges);
  prism.position.copy(prismAt);
  voidGroup.add(prism);

  const dustCount = small ? 260 : 560;
  const dustPositions = new Float32Array(dustCount * 3), seeds = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    const near = i < dustCount * .3;
    dustPositions[i * 3] = near ? (Math.random() - .5) * 4 : -1 + Math.random() * 10;
    dustPositions[i * 3 + 1] = near ? (Math.random() - .5) * 2.6 : -2.4 + Math.random() * 4;
    dustPositions[i * 3 + 2] = near ? Math.random() * 3.4 : -8.5 + Math.random() * 11;
    seeds[i] = Math.random();
  }
  const dustGeometry = new T.BufferGeometry();
  dustGeometry.setAttribute("position", new T.BufferAttribute(dustPositions, 3));
  dustGeometry.setAttribute("seed", new T.BufferAttribute(seeds, 1));
  const dust = new T.Points(dustGeometry, additive(new T.ShaderMaterial({
    uniforms: { from: { value: v3() }, to: { value: v3() }, beam: { value: 0 }, glow: { value: 0 }, time: { value: 0 }, scale: { value: 1 } },
    vertexShader: dustVertex, fragmentShader: dustFragment })));
  dust.frustumCulled = false; dust.visible = false;
  frame.add(dust);

  // Screen-space spectrum: pixels, y down.
  const overlay = new T.Scene();
  const ortho = new T.OrthographicCamera(0, 1, 0, -1, -1, 1);
  const fanGeometry = new T.BufferGeometry();
  const LANES = 8;
  const fanPos = new Float32Array(LANES * 4 * 3), fanUv = new Float32Array(LANES * 4 * 2), fanLane = new Float32Array(LANES * 4), fanIndex = [];
  for (let i = 0; i < LANES; i++) {
    for (let k = 0; k < 4; k++) { fanLane[i * 4 + k] = i; fanUv.set([k >> 1, k & 1], (i * 4 + k) * 2); }
    const o = i * 4; fanIndex.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
  }
  fanGeometry.setAttribute("position", new T.BufferAttribute(fanPos, 3).setUsage(T.DynamicDrawUsage));
  fanGeometry.setAttribute("uv", new T.BufferAttribute(fanUv, 2));
  fanGeometry.setAttribute("lane", new T.BufferAttribute(fanLane, 1));
  fanGeometry.setIndex(fanIndex);
  const fan = new T.Mesh(fanGeometry, additive(new T.ShaderMaterial({ uniforms: { power: { value: 0 }, tail: { value: 0 }, time: { value: 0 }, halo: { value: 1 } }, vertexShader: fanVertex, fragmentShader: fanFragment, side: T.DoubleSide })));
  fan.frustumCulled = false;
  overlay.add(fan);
  const flare = (tint) => {
    const m = new T.Mesh(new T.PlaneGeometry(1, 1), additive(new T.ShaderMaterial({ uniforms: { power: { value: 0 }, tint: { value: new T.Color(tint) } }, vertexShader: quadVertex, fragmentShader: flareFragment })));
    m.frustumCulled = false; overlay.add(m); return m;
  };
  const flareIn = flare("#cfe4ff"), flareOut = flare("#fff2e6");
  renderer.compile(overlay, ortho);

  // The river plate sits behind the void, added to its darkness.
  const river = new T.Mesh(new T.PlaneGeometry(1, 1), additive(new T.ShaderMaterial({
    uniforms: { map: { value: null }, res: { value: new T.Vector2(1, 1) }, power: { value: 0 }, zoom: { value: 1 }, rise: { value: 0 }, time: { value: 0 }, aspect: { value: 820 / 784 } },
    vertexShader: fullscreen, fragmentShader: riverFragment, depthTest: false })));
  river.frustumCulled = false; river.renderOrder = -50; river.visible = false;
  river.material.transparent = false;
  scene.add(river);
  let disposed = false;
  new T.TextureLoader().loadAsync("/dusk/river.webp").then(t => {
    if (disposed) return t.dispose();
    t.colorSpace = T.SRGBColorSpace;
    river.material.uniforms.map.value = t;
    renderer.initTexture(t);
  }).catch(() => {});

  const local = v3(), world = v3(), tmp = v3(), side2 = v3(), normal = v3(), camLocal = v3(), basis = new T.Matrix4(), inverse = new T.Matrix4();
  const xAxis = v3(), yAxis = v3(), zAxis = v3();
  let lastQ = 0, unit = 1;

  function ribbon(mesh, a, b, width, cam) {
    const axis = tmp.subVectors(b, a), len = axis.length();
    if (len < 1e-4) { mesh.visible = false; return; }
    mesh.visible = true;
    axis.divideScalar(len);
    const view = world.copy(cam).sub(local.addVectors(a, b).multiplyScalar(.5)).normalize();
    side2.crossVectors(axis, view).normalize();
    normal.crossVectors(side2, axis);
    basis.makeBasis(axis.clone().multiplyScalar(len), side2.clone().multiplyScalar(width), normal);
    basis.setPosition(local);
    mesh.matrix.copy(basis);
    mesh.matrixWorldNeedsUpdate = true;
  }
  function screenPoint(p, camera, w, h, out) {
    out.copy(p).applyMatrix4(frame.matrixWorld).project(camera);
    return out.set((out.x * .5 + .5) * w, (.5 - out.y * .5) * h, out.z);
  }

  return {
    S, C,
    compileVoid(camera) {
      return renderer.compileAsync(frame, camera, scene);
    },
    /** Positions the void frame on the tube's dot. */
    anchor(origin, quaternion, scale) {
      unit = scale;
      frame.matrix.compose(origin, quaternion, new T.Vector3(scale, scale, scale));
      frame.matrixWorldNeedsUpdate = true;
      frame.updateMatrixWorld(true);
      inverse.copy(frame.matrixWorld).invert();
      xAxis.set(1, 0, 0).applyQuaternion(quaternion); yAxis.set(0, 1, 0).applyQuaternion(quaternion); zAxis.set(0, 0, 1).applyQuaternion(quaternion);
    },
    seek(q) {
      tl.progress(q);
      // Sound only on the way forward through each threshold.
      if (q > lastQ) {
        if (lastQ < .35 && q >= .35 && q - lastQ < .05) sound.play("click");
        if (lastQ < .405 && q >= .405 && q - lastQ < .05) sound.play("off");
        if (lastQ < .655 && q >= .655 && q - lastQ < .05) sound.play("shimmer");
      }
      lastQ = q;
    },
    /** Applies the state to the room veil, the monitor and its lights. */
    room({ w, h, q, ambient, lampAt, glowAt, cut, time, f }) {
      room.visible = q > 0 && q < 1;
      R.res.value.set(w, h);
      R.dusk.value = S.dusk; R.blinds.value = S.blinds; R.dark.value = S.dark; R.lamp.value = lamp ? S.lamp : 0;
      R.glow.value = S.glow * S.term; R.cut.value = cut; R.reveal.value = S.reveal; R.feather.value = h * .45 * (1 - S.reveal);
      if (lampAt) R.lampAt.value.copy(lampAt);
      if (glowAt) R.glowAt.value.copy(glowAt);
      if (lampMaterial) lampMaterial.emissiveIntensity = 2.4 * S.lamp;
      lampLight.intensity = lamp ? 2.2 * S.lamp : 0;
      lampLight.distance = 7 * unit;
      glowLight.intensity = 1.5 * S.glow * S.term * S.power;
      glowLight.distance = 6 * unit;
      u.term.value = S.term; u.power.value = S.power; u.ghost.value = S.ghost; u.fade.value = S.dot; u.ambient.value = ambient;
      terminal.draw(S.typed, S.typed > 0 && S.power > .5 && (time * 1.9) % 1 < .55);
      dust.visible = q > .2 && q < .97;
      const d = dust.material.uniforms;
      d.glow.value = S.glow * S.term * (1 - S.dark * .4) * S.power; d.time.value = time; d.scale.value = f * unit * .008;
    },
    /** The void after the monitor has gone dark. */
    void({ camera, w, h, time, fields }) {
      const q = lastQ;
      const inVoid = q >= .56 && q < 1;
      voidGroup.visible = inVoid;
      dot.visible = q > .5 && q < .97;
      dot.material.uniforms.power.value = (S.spark * (1 - S.launch * .55)) * S.prism;
      dot.scale.setScalar(.55 * mix(1, .3, S.dive));
      camLocal.copy(camera.position).applyMatrix4(inverse);
      const headAt = local.set(0, 0, 0).lerp(entry, Math.min(1, S.launch * 1.02)).clone();
      ribbon(beam, v3(0, 0, 0), headAt, .42, camLocal);
      beam.material.uniforms.power.value = S.launch > 0 ? S.prism : 0;
      beam.material.uniforms.head.value = 1 - S.lit;
      head.position.copy(headAt); head.scale.setScalar(.7);
      head.material.uniforms.power.value = S.launch > 0 ? (1 - S.lit * .7) * S.prism : 0;
      ribbon(inside, entry, split, .3, camLocal);
      inside.material.uniforms.power.value = S.lit * S.prism;
      innerMaterial.uniforms.lit.value = (.3 + 1.4 * S.lit) * S.prism;
      glassMaterial.opacity = .1 * S.prism;
      edges.material.color.setRGB(.85 * S.prism, .9 * S.prism, 1. * S.prism);
      prism.rotation.set(.05 * Math.sin(time * .3), -.35 + lastQ * .9 + Math.sin(time * .2) * .04, .02);
      const dm = dust.material.uniforms;
      dm.from.value.set(0, 0, 0); dm.to.value.copy(S.lit > 0 ? exit : headAt); dm.beam.value = S.launch > 0 ? S.prism : 0;
      // Flares where the beam meets the glass, and the river far behind.
      ortho.right = w; ortho.bottom = -h; ortho.updateProjectionMatrix();
      const pin = screenPoint(entry, camera, w, h, v3()), pout = screenPoint(split, camera, w, h, v3());
      const hit = S.lit * (1 + .8 * Math.exp(-Math.pow((q - .655) / .012, 2)));
      flareIn.position.set(pin.x, -pin.y, 0); flareIn.scale.set(w * .62, h * .09, 1);
      flareIn.material.uniforms.power.value = (S.launch > .9 ? .55 * hit : 0) * S.prism;
      flareOut.position.set(pout.x, -pout.y, 0); flareOut.scale.set(w * .45, h * .07, 1);
      flareOut.material.uniforms.power.value = .45 * S.lit * S.fan * S.prism;
      const rv = river.material.uniforms;
      river.visible = S.river > 0 && inVoid;
      rv.res.value.set(w, h); rv.time.value = time; rv.power.value = .44 * S.river;
      rv.zoom.value = mix(1.14, 1, S.climb); rv.rise.value = mix(-.07, .05, S.climb);
      const flares = flareIn.material.uniforms.power.value > 0 || flareOut.material.uniforms.power.value > 0;
      // Spectrum fan, in pixels.
      const visible = S.fan > 0 && S.bands > 0;
      fan.visible = visible;
      if (!visible) return flares;
      const o = screenPoint(split, camera, w, h, v3());
      const spread = h * .095 * S.fan;
      // As the room gives way to the page the fan swings down across it and
      // fades; the rules are written by the page itself.
      const swing = S.converge * .62, cs = Math.cos(swing), sn = Math.sin(swing);
      const turn = (x, y) => [o.x + (x - o.x) * cs - (y - o.y) * sn, o.y + (x - o.x) * sn + (y - o.y) * cs];
      const reach = w + 120 + S.converge * h * .6;
      for (let lane = 0; lane < LANES; lane++) {
        const band = lane - 1;
        const [ax, ay] = turn(o.x + reach, o.y + (band - 3) * spread * (1 + S.converge * .5) + h * .06 * S.fan);
        const [bx, by] = turn(o.x + reach, o.y + (band - 2) * spread * (1 + S.converge * .5) + h * .06 * S.fan);
        fanPos.set([o.x, -(o.y + (band - 3) * 1.6), 0, o.x, -(o.y + (band - 2) * 1.6), 0, ax, -ay, 0, bx, -by, 0], lane * 12);
      }
      fanGeometry.attributes.position.needsUpdate = true;
      fan.material.uniforms.power.value = 1.15 * S.bands;
      fan.material.uniforms.time.value = time;
      fan.material.uniforms.halo.value = 1;
      // Mid-swing the far ends hang in the air: keep them soft until they land.
      fan.material.uniforms.tail.value = S.converge * .8;
      return true;
    },
    renderOverlay() {
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(overlay, ortho);
      renderer.autoClear = auto;
    },
    get frameMatrix() { return frame.matrixWorld; },
    axes: { x: xAxis, y: yAxis, z: zAxis },
    lamp,
    lampAnchor: v3(-3.05, .7, -1.25),
    dispose() {
      disposed = true;
      tl.kill(); sound.dispose(); terminal.dispose(); studio.dispose();
      for (const o of [room, dot, head, beam, inside, prismMesh, prismInner, edges, dust, fan, flareIn, flareOut, river]) { o.geometry?.dispose(); o.material?.dispose(); }
      river.material.uniforms.map.value?.dispose();
      lamp?.traverse(o => { if (o.isMesh) { o.geometry.dispose(); } });
      if (lampMaterial) { Object.values(lampMaterial).forEach(t => t?.isTexture && t.dispose()); lampMaterial.dispose(); }
    },
  };
}
