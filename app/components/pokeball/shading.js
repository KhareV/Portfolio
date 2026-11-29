import * as T from "three";

// Cel shading for the trainer. A three-tone ramp keeps the anime read under a
// single sun, self-shadows let the cap, arms and jacket shade one another, and
// a crisp Fresnel rim picks up the colour of whichever sky is behind him.
// Faces in this style are drawn nearly flat: a hard ramp on the low-poly
// head exposes its facets, so skin gets a gentle ramp, and face, mouth and
// skin take no cast shadow (the cap would otherwise cut across the eyes).
const PROFILES = [
  [/_(face|mouth)_/, [226, 242, 255], false],
  [/_skin_/, [204, 232, 255], false],
  [/_hair_/, [128, 196, 255], true],
];
// Clothes, and the unnamed glove layer.
const CLOTH = [null, [116, 186, 255], true];

export function celShade(model) {
  const ramps = new Map();
  const rampFor = (steps) => {
    const id = steps.join();
    if (!ramps.has(id)) {
      const ramp = new T.DataTexture(Uint8Array.from(steps), 3, 1, T.RedFormat);
      ramp.minFilter = ramp.magFilter = T.NearestFilter;
      ramp.generateMipmaps = false;
      ramp.needsUpdate = true;
      ramps.set(id, ramp);
    }
    return ramps.get(id);
  };
  const profile = (material) =>
    PROFILES.find(([pattern]) => pattern.test(material.name || "")) ?? CLOTH;
  const uniforms = {
    rimColor: { value: new T.Color(0xd6f1ff) },
    rimStrength: { value: 0.5 },
  };
  const converted = new Map();
  const convert = (source) => {
    if (converted.has(source)) return converted.get(source);
    const toon = new T.MeshToonMaterial({
      name: source.name,
      map: source.map,
      color: source.color,
      gradientMap: rampFor(profile(source)[1]),
      side: source.side,
      transparent: source.transparent,
      alphaTest: source.alphaTest,
    });
    // The gloves carry their own cut-out shader; run it before the rim.
    const prior = source.onBeforeCompile;
    toon.onBeforeCompile = (shader, renderer) => {
      prior.call(source, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader =
        "uniform vec3 rimColor;\nuniform float rimStrength;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `float facing = 1. - saturate(dot(normal, normalize(vViewPosition)));
          // A thin line on the side away from the key, like a back light. Wider
          // bands wash over the low-poly jacket and cheeks as a pale haze.
          float rimBand = smoothstep(.72, .84, facing) * smoothstep(.05, .6, normal.x);
          outgoingLight += rimColor * rimBand * rimStrength;
          #include <opaque_fragment>`,
        );
    };
    // Every wrapper has the same source text; key the program on the source shader.
    const key = prior.toString();
    toon.customProgramCacheKey = () => "cel:" + key;
    source.dispose();
    converted.set(source, toon);
    return toon;
  };
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material)
      ? o.material.map(convert)
      : convert(o.material);
    o.castShadow = true;
    o.receiveShadow = [].concat(o.material).every((m) => profile(m)[2]);
  });
  return {
    uniforms,
    dispose() {
      ramps.forEach((ramp) => ramp.dispose());
    },
  };
}
