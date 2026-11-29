import * as THREE from "three";

// The atelier photograph is an afternoon. The room follows the hero's phase by
// relighting that one photograph in its background shader, so no extra images
// are fetched: morning is cool and soft, evening goes golden as the desk lamp
// comes on, and night is moonlit through the arch with the lamp lighting the
// desk and a few windows lit across the lake.
const PHASES = {
  // tint, outTint, bin and paper multiply (bin and paper in linear light).
  morning: {
    exposure: 0.98, tint: [0.95, 0.985, 1.05], sunKeep: 0.72, saturation: 0.86,
    outTint: [0.93, 0.98, 1.06], outExposure: 1.04,
    skyTop: "#9cc0e4", skyBottom: "#f3dccb", skyMix: 0.55,
    lamp: 0, village: 0, haze: 0.08,
    bin: [0.97, 0.99, 1.03], paper: [0.98, 0.99, 1.02],
  },
  afternoon: {
    exposure: 1, tint: [1, 1, 1], sunKeep: 1, saturation: 1,
    outTint: [1, 1, 1], outExposure: 1,
    skyTop: "#8fb8e0", skyBottom: "#d8e6f0", skyMix: 0,
    lamp: 0, village: 0, haze: 0,
    bin: [1, 1, 1], paper: [1, 1, 1],
  },
  evening: {
    exposure: 0.8, tint: [1.12, 0.88, 0.68], sunKeep: 0.92, saturation: 1.06,
    outTint: [1.08, 0.8, 0.66], outExposure: 0.84,
    skyTop: "#42507f", skyBottom: "#f39a62", skyMix: 0.85,
    lamp: 0.5, village: 0.35, haze: 0.05,
    bin: [1.05, 0.78, 0.56], paper: [1.05, 0.86, 0.68],
  },
  night: {
    exposure: 0.36, tint: [0.66, 0.72, 0.98], sunKeep: 0.04, saturation: 0.55,
    outTint: [0.42, 0.55, 0.86], outExposure: 0.44,
    skyTop: "#060d1f", skyBottom: "#1c2b4b", skyMix: 0.95,
    lamp: 1, village: 1, haze: 0,
    bin: [0.17, 0.19, 0.28], paper: [0.42, 0.4, 0.46],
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
    vec3 c = pow(texture2D(map, uv, 2.7 * focus).rgb, vec3(1.0 / 2.2));
    vec2 p = vec2(uv.x, 1.0 - uv.y); // photograph coordinates, y down
    float L = dot(c, W);

    // Through the arch: the terrace, the lake and the sky.
    float outside = smoothstep(0.062, 0.076, p.x) * (1.0 - smoothstep(0.281, 0.293, p.x)) *
      (1.0 - smoothstep(0.82, 0.842, p.y));
    float blue = clamp((c.b - max(c.r, c.g * 0.92)) * 6.0, 0.0, 1.0);
    float sky = outside * (1.0 - smoothstep(0.13, 0.3, p.y)) * max(blue, smoothstep(0.74, 0.9, L));

    // Without the sun, the dappled patches fall back to the wall's shade.
    vec3 shade = c * min(1.0, 0.6 / max(L, 1e-3));
    vec3 room = mix(shade, c, uSunKeep);
    room = mix(vec3(dot(room, W)), room, uSaturation) * uTint * uExposure;
    vec3 view = mix(vec3(L), c, uSaturation) * uOutTint * uOutExposure;
    vec3 heavens = mix(uSkyTop, uSkyBottom, smoothstep(0.0, 0.3, p.y)) * (0.78 + 0.3 * L);
    view = mix(view, heavens, sky * uSkyMix);
    vec3 color = mix(room, view, outside);

    // The brass desk lamp: a pool on the desk, a glow up the wall, the bulb.
    vec2 wall = (p - vec2(0.745, 0.41)) * vec2(1.6, 1.0);
    vec2 desk = (p - vec2(0.765, 0.585)) * vec2(1.6, 3.4);
    vec2 bulb = (p - vec2(0.741, 0.438)) * vec2(1.6, 1.0);
    vec2 spill = (p - vec2(0.74, 0.9)) * vec2(1.6, 4.0);
    float pool = 0.75 * exp(-dot(wall, wall) / 0.028) + exp(-dot(desk, desk) / 0.018) +
      0.22 * exp(-dot(spill, spill) / 0.05);
    vec3 warm = vec3(1.0, 0.7, 0.4);
    color += uLamp * warm * (shade * pool * 1.35 + 0.9 * exp(-dot(bulb, bulb) / 0.00012));

    // Lit windows across the lake.
    float town = smoothstep(0.17, 0.2, p.x) * (1.0 - smoothstep(0.28, 0.29, p.x)) *
      smoothstep(0.29, 0.31, p.y) * (1.0 - smoothstep(0.41, 0.43, p.y));
    float sill = step(0.5, fract(sin(dot(floor(p * vec2(420.0, 300.0)), vec2(12.9898, 78.233))) * 43758.5453));
    color += uVillage * town * smoothstep(0.7, 0.88, L) * sill * vec3(1.0, 0.72, 0.38) * 0.75;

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
