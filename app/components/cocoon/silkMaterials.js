// Silk band and felt shading adapted from Codevember 2026 #20.
import { DoubleSide, MeshStandardMaterial } from "three";

const lampPars = /* glsl */ `
uniform vec3 uLamp; // the lamp, in the world
uniform float uCover;
uniform float uHeight;
uniform float uHatch; // 0, or how far the cocoon has broken open, to 1
// How far the silk has got at a height: feet first, the head last.
float coverAt(float y) {
  return clamp(uCover * 1.6 - 0.6 * clamp(y / uHeight, 0.0, 1.0), 0.0, 1.0);
}
`;

// Where the silk is: how far inside a band a rest-pose point is (none there at 0 or less), and the first set of
// bands' turn count there. After lampPars and noisePars.
const bandPars = /* glsl */ `
float bandInside(vec3 p, out float turn1) {
  float angle = atan(p.z, p.x) / 6.2831853;
  float out_ = length(p.xz);
  float wander = noise3(p * 3.0);
  turn1 = p.y * 9.0 + angle + out_ * 4.0 + wander * 0.6;
  float turn2 = p.y * 6.0 - 2.0 * angle - out_ * 3.0 + wander * 0.9 + 0.37;
  float width = coverAt(p.y) * 1.3 * (0.8 + 0.4 * noise3(p * 7.0 + 3.0));
  return max(width - abs(fract(turn1) - 0.5) * 2.0, 0.8 * width - abs(fract(turn2) - 0.5) * 2.0);
}
`;

const noisePars = /* glsl */ `
float hash31(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i), hash31(i + vec3(1, 0, 0)), f.x), mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x), mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x), f.y),
    f.z
  );
}
`;

// The nearest of a scatter of points, one per unit cell: the way to it (xyz) and its distance squared (w).
const cellPars = /* glsl */ `
vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
vec4 cells(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  vec4 best = vec4(0.0, 0.0, 0.0, 8.0);
  for (int z = -1; z <= 1; z++)
    for (int y = -1; y <= 1; y++)
      for (int xx = -1; xx <= 1; xx++) {
        vec3 g = vec3(float(xx), float(y), float(z));
        vec3 r = g + hash33(i + g) - f;
        float d = dot(r, r);
        if (d < best.w) best = vec4(r, d);
      }
  return best;
}
`;

function material(parameters, uniforms, vertexPars, vertex, fragmentPars, fragment, lighting = "") {
  const result = new MeshStandardMaterial(parameters);
  result.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = vertexPars + "\n" + shader.vertexShader.replace("#include <begin_vertex>", vertex);
    shader.fragmentShader = fragmentPars + "\n" + shader.fragmentShader
      .replace("#include <color_fragment>", fragment)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + lighting);
  };
  result.customProgramCacheKey = () => vertexPars;
  return result;
}

export function createSilkMaterials(uniforms) {
  const weave = lampPars + noisePars + bandPars;
  const surface = "varying vec3 vRest; varying float vWhen;";
  const silkMaterial = material(
    { color: "#eadfd2", roughness: 0.98 },
    uniforms,
    weave + surface + "attribute vec3 aSmooth; attribute float aWhen; uniform float uThick, uStrain;",
    `vRest = position; vWhen = aWhen;
     float turn;
     float lift = mix(0.12, 1.0, smoothstep(0.0, 0.35, bandInside(position, turn)));
     vec3 transformed = position + aSmooth * lift * (uThick + 0.035 * uStrain);`,
    weave + cellPars + surface + "uniform float uLampDepthScale;",
    `float turn;
     float inside = bandInside(vRest, turn);
     float tear = smoothstep(0.0, 0.3, (uHatch - vWhen) * 9.0);
     if (inside <= 0.0 || (tear > 0.0 && noise3(vRest * 45.0) < 1.3 * tear)) discard;
     // Felt crinkled at two scales: a dome over each of a scatter of points.
     vec3 bent = vRest + 0.014 * vec3(noise3(vRest * 13.0), noise3(vRest * 13.0 + 7.0), noise3(vRest * 13.0 + 13.0));
     float dome = 1.0 - min(cells(bent * 45.0).w, 1.0);
     float grain = 1.0 - min(cells(bent * 100.0 + 3.7).w, 1.0);
     float thread = 0.5 + 0.5 * sin(43.98 * turn);
     diffuseColor.rgb *= (0.74 + 0.26 * dome) * (0.92 + 0.08 * grain) * (0.9 + 0.1 * thread) *
       mix(0.8, 1.0, smoothstep(0.0, 0.2, inside));`,
    `// The relief follows the rest-pose coordinates through every dance.
     float relief = 0.0042 * dome + 0.0011 * grain;
     vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
     vec3 tx = cross(dy, normal), ty = cross(normal, dx);
     float det = dot(dx, tx);
     normal = normalize(abs(det) * normal - sign(det) * (dFdx(relief) * tx + dFdy(relief) * ty));

     vec3 lampVector = (viewMatrix * vec4(uLamp, 1.0)).xyz + vViewPosition;
     vec3 L = normalize(lampVector), V = normalize(vViewPosition);
     float facing = dot(normal, L);
     float rim = 1.0 - max(dot(normal, V), 0.0);
     vec3 transmitted = vec3(1.0);
     #if NUM_SPOT_LIGHT_SHADOWS > 0 && defined(SHADOWMAP_TYPE_PCF)
       // Estimate light travel through the body using the same shadow map
       // that lights the stage. Shadow coordinates carry perspective depth.
       vec4 sc = vSpotLightCoord[0];
       vec3 uvz = sc.xyz / sc.w;
       float nearSide = 0.0, farSide = min(0.46, sc.w * 0.7);
       for (int i = 0; i < 6; ++i) {
         float probe = 0.5 * (nearSide + farSide);
         float bias = uLampDepthScale * (1.0 / (sc.w - probe) - 1.0 / sc.w);
         float seen = texture(spotShadowMap[0], vec3(uvz.xy, uvz.z - bias));
         nearSide = mix(probe, nearSide, seen);
         farSide = mix(farSide, probe, seen);
       }
       float distanceInBody = 0.5 * (nearSide + farSide) * length(lampVector) / sc.w;
       transmitted = exp(-distanceInBody * vec3(10.0, 17.0, 24.0));
     #endif
     // Past where a hard surface would go dark the lamp still wraps round, red
     // furthest, as light that went in nearby comes back out.
     vec3 wrapBy = vec3(0.55, 0.3, 0.15);
     vec3 wrap = clamp((facing + wrapBy) / (1.0 + wrapBy), 0.0, 1.0);
     totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.86, 0.7) * max(wrap * wrap - max(facing, 0.0), 0.0) *
       3.4 / (0.4 + dot(lampVector, lampVector));
     float phase = 0.2 + 1.15 * pow(max(dot(-V, L), 0.0), 3.0) + rim * rim;
     totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.66, 0.48) * transmitted *
       phase * (1.0 - smoothstep(-0.4, 0.55, facing)) * 7.0 / (0.4 + dot(lampVector, lampVector));`
  );
  const fibreVaryings = "varying vec2 vFibre; varying vec2 vThreadUv;";
  const fibreFrag = lampPars + fibreVaryings;
  const fibreColor = `float alpha = vFibre.x;
    if (vFibre.y >= 0.0) alpha *= smoothstep(vFibre.y, vFibre.y + 0.1, coverAt(vThreadUv.x * uHeight));
    else if (vFibre.y > -1.5) alpha *= (1.0 - smoothstep(0.0, 0.4, uHatch)) *
      (0.35 + 0.65 * pow(abs(sin(vThreadUv.x * 31.0 + vThreadUv.y * 3.0)), 3.0));
    diffuseColor.a *= alpha;
    if (diffuseColor.a < 0.02) discard;`;
  const fibreLight = `vec3 ray = (viewMatrix * vec4(uLamp, 1.0)).xyz + vViewPosition;
    float forward = pow(max(dot(normalize(-vViewPosition), normalize(ray)), 0.0), 3.0);
    totalEmissiveRadiance += vec3(1.0, 0.70, 0.40) * (0.28 + 2.8 * forward) / (0.4 + dot(ray, ray));`;
  const fibres = { color: "#f3e5d2", roughness: 0.9, transparent: true, depthWrite: false };
  const flossMaterial = material(fibres, uniforms,
    fibreVaryings + "attribute vec3 _fibre; attribute vec3 _root; attribute float _hatch; uniform float uThick, uHatch; uniform highp sampler2D uLag;",
    `vThreadUv = uv; vFibre = _fibre.xy;
     vFibre.x *= 1.0 - smoothstep(-0.3, 0.2, (uHatch - _hatch) * 9.0);
     vec3 lag = texelFetch(uLag, ivec2(int(skinIndex.x), 0), 0).xyz;
     vec3 transformed = position + _root * uThick + lag * _fibre.z;`,
    fibreFrag, fibreColor, fibreLight);
  const strandMaterial = material({ ...fibres, side: DoubleSide }, uniforms, fibreVaryings + "attribute vec3 aFibre;",
    "vThreadUv = uv; vFibre = aFibre.xy; vec3 transformed = position;", fibreFrag, fibreColor, fibreLight);
  const flakePars = "varying vec2 vChipUv; varying float vSeed;";
  const flakeMaterial = material({ color: "#e2d4c8", roughness: 1, side: DoubleSide }, uniforms,
    flakePars + "attribute vec2 aLook;",
    "vChipUv = uv; vSeed = aLook.y; vec3 transformed = position;",
    flakePars + noisePars + lampPars,
    `float roughEdge = noise3(vec3(vChipUv * 3.5, vSeed * 40.0));
     if (length(vChipUv * 2.0 - 1.0) + 0.5 * (roughEdge - 0.5) > 0.85) discard;
     diffuseColor.rgb *= 0.82 + 0.18 * roughEdge;`, fibreLight);
  return { silkMaterial, flossMaterial, strandMaterial, flakeMaterial };
}
