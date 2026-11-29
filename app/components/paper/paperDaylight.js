import * as THREE from "three";

// Grade the window, paper lantern and room separately in photograph coordinates.
const PHASES = {
  // tint, outTint, bin and paper multiply (bin and paper in linear light).
  morning: {
    exposure: 0.98, tint: [0.95, 0.985, 1.05], sunKeep: 0.72, saturation: 0.86,
    outTint: [0.93, 0.98, 1.06], outExposure: 1.04,
    skyTop: "#9cc0e4", skyBottom: "#f3dccb", skyMix: 0.55,
    lamp: 0, village: 0, haze: 0.08,
    bin: [0.64, 0.51, 0.38], paper: [0.98, 0.99, 1.02],
  },
  afternoon: {
    exposure: 1, tint: [1, 1, 1], sunKeep: 1, saturation: 1,
    outTint: [1, 1, 1], outExposure: 1,
    skyTop: "#8fb8e0", skyBottom: "#d8e6f0", skyMix: 0,
    lamp: 0, village: 0, haze: 0,
    bin: [0.66, 0.48, 0.30], paper: [1, 1, 1],
  },
  evening: {
    exposure: 0.8, tint: [1.12, 0.88, 0.68], sunKeep: 0.92, saturation: 1.06,
    outTint: [1.08, 0.8, 0.66], outExposure: 0.84,
    skyTop: "#42507f", skyBottom: "#f39a62", skyMix: 0.85,
    lamp: 0.5, village: 0.35, haze: 0.05,
    bin: [0.77, 0.48, 0.26], paper: [1.05, 0.86, 0.68],
  },
  night: {
    exposure: 0.55, tint: [0.69, 0.81, 1.04], sunKeep: 0.04, saturation: 0.55,
    outTint: [0.57, 0.77, 1.15], outExposure: 0.57,
    skyTop: "#060d1f", skyBottom: "#1c2b4b", skyMix: 0.95,
    lamp: 1, village: 1, haze: 0,
    bin: [0.21, 0.19, 0.17], paper: [0.42, 0.4, 0.46],
  },
};

const NAMES = ["exposure", "sunKeep", "saturation", "outExposure", "skyMix", "lamp", "village", "haze"];
const COLORS = ["tint", "outTint", "skyTop", "skyBottom", "bin", "paper"];
const FADE_MS = 1400; // the hero's own cross-fade

function preset(name) {
  const source = PHASES[name] ?? PHASES.afternoon;
  const grade = {};
  for (const key of NAMES) grade[key] = source[key];
  for (const key of COLORS) {
    const value = source[key];
    // Multipliers are used as given; sky colours are display colours, as the
    // grade works in display space.
    grade[key] = Array.isArray(value) ? new THREE.Color().setRGB(...value) : new THREE.Color(value).convertLinearToSRGB();
  }
  return grade;
}

export const daylightFragment = /* glsl */ `
  uniform sampler2D map;
  uniform float focus;
  uniform vec2 repeat;
  uniform vec2 offset;
  uniform float uExposure, uSunKeep, uSaturation, uOutExposure, uSkyMix, uLamp, uVillage, uHaze;
  uniform vec3 uTint, uOutTint, uSkyTop, uSkyBottom;
  varying vec2 vUv;
  const vec3 W = vec3(0.2126, 0.7152, 0.0722);
  void main() {
    vec2 uv = vUv * repeat + offset;
    vec2 p = vec2(uv.x, 1. - uv.y);
    vec2 windowPos = (p - vec2(.282, .395)) * vec2(1.60, 1.);
    float radius = length(windowPos);
    float outside = 1. - smoothstep(.333, .345, radius);

    // The far shore moves a few pixels behind the timber frame during the bank.
    // Taper the offset inside the opening so the jamb stays registered.
    float depth = 1. - smoothstep(.24, .338, radius);
    vec2 shoreUv = uv + vec2(.008, -.0025) * depth * focus;
    vec3 c = pow(texture2D(map, shoreUv, 1.65 * focus).rgb, vec3(1. / 2.2));
    float luma = dot(c, W);
    vec3 shade = c * min(1., .62 / max(luma, .001));
    vec3 room = mix(shade, c, uSunKeep);
    room = mix(vec3(dot(room, W)), room, uSaturation) * uTint * uExposure;
    vec3 view = mix(vec3(luma), c, uSaturation) * uOutTint * uOutExposure;
    float sky = (1. - smoothstep(.26, .38, p.y)) * smoothstep(.41, .77, luma);
    vec3 heavens = mix(uSkyTop, uSkyBottom, smoothstep(.06, .37, p.y));
    view = mix(view, heavens * (.70 + .36 * luma), sky * uSkyMix);

    // A small moon and its broken reflection on the far side of the lake.
    vec2 skyPoint = vec2(shoreUv.x, 1. - shoreUv.y);
    vec2 moon = (skyPoint - vec2(.386, .225)) * vec2(1.60, 1.);
    float d = length(moon);
    float disc = 1. - smoothstep(.013, .014 + fwidth(d), d);
    view += vec3(.87, .86, .77) * (disc + .11 * exp(-d * 35.)) * uVillage;
    float water = smoothstep(.571, .60, p.y) * (1. - smoothstep(.67, .75, p.y));
    float ripple = .5 + .5 * sin(p.y * 740. + sin(p.x * 140.) * 1.7 + focus * 3.);
    view += vec3(.59, .70, .73) * exp(-abs(p.x - .377) * 74.) * ripple * water * uVillage * .29;
    vec3 color = mix(room, view, outside);

    // Preserve the photographed ribbing and place the warm spill behind the lantern.
    vec2 lantern = (p - vec2(.889, .484)) / vec2(.037, .071);
    float shell = 1. - smoothstep(.85, 1.08, length(lantern));
    vec2 pool = (p - vec2(.877, .52)) / vec2(.18, .21);
    color += uLamp * vec3(1., .70, .40) * (.82 * shell * c.r + .25 * exp(-dot(pool, pool)) * (.18 + c.r));
    color = mix(color, vec3(dot(color, W) * 0.6 + 0.4), uHaze);
    float edge = smoothstep(.19, .74, length(vUv - .5));
    color *= 1. - focus * (.07 + .20 * edge);
    gl_FragColor = vec4(pow(max(color, 0.0), vec3(2.2)), 1.0);
    #include <colorspace_fragment>
  }`;

// Shared grade uniforms, eased from one phase to the next.
export function createDaylight(initialPhase) {
  let shown = preset(initialPhase);
  let from = null, to = null, startedAt = 0, phase = initialPhase;
  const uniforms = {
    uExposure: { value: 1 }, uSunKeep: { value: 1 }, uSaturation: { value: 1 }, uOutExposure: { value: 1 },
    uSkyMix: { value: 0 }, uLamp: { value: 0 }, uVillage: { value: 0 }, uHaze: { value: 0 },
    uTint: { value: new THREE.Color() }, uOutTint: { value: new THREE.Color() },
    uSkyTop: { value: new THREE.Color() }, uSkyBottom: { value: new THREE.Color() },
  };
  const bin = new THREE.Color(), paper = new THREE.Color();
  function apply() {
    for (const key of NAMES) uniforms[`u${key[0].toUpperCase()}${key.slice(1)}`].value = shown[key];
    uniforms.uTint.value.copy(shown.tint);
    uniforms.uOutTint.value.copy(shown.outTint);
    uniforms.uSkyTop.value.copy(shown.skyTop);
    uniforms.uSkyBottom.value.copy(shown.skyBottom);
    bin.copy(shown.bin);
    paper.copy(shown.paper);
  }
  apply();
  return {
    uniforms, bin, paper,
    get phase() { return phase; },
    /** Starts easing to a phase; `instant` when nobody can see the room. */
    set(next, instant) {
      if (!next || next === phase) return false;
      phase = next;
      to = preset(next);
      if (instant) {
        shown = to;
        from = to = null;
        apply();
        return true;
      }
      from = { ...shown };
      for (const key of COLORS) from[key] = shown[key].clone();
      shown = { ...shown };
      for (const key of COLORS) shown[key] = shown[key].clone();
      startedAt = performance.now();
      return true;
    },
    /** Advances an ease in progress; true while still easing. */
    step(now) {
      if (!to) return false;
      const t = Math.min(1, (now - startedAt) / FADE_MS);
      const k = t * t * (3 - 2 * t);
      for (const key of NAMES) shown[key] = THREE.MathUtils.lerp(from[key], to[key], k);
      for (const key of COLORS) shown[key].lerpColors(from[key], to[key], k);
      apply();
      if (t >= 1) from = to = null;
      return t < 1;
    },
  };
}
