import * as THREE from "three";
import { endpaperFragment } from "./endpaper";

// One square of paper. Its four corners become the beak, tail and two wing
// tips. Each row describes a crease crossing the beak-to-tail diagonal.
// Positions are [length, height, half-span], reflected for the other wing.
const creases = [
  { at: 0,    keel: [-.64, .22, 0],    ridge: [-.64, .22, 0],    edge: [-.64, .22, 0] },
  { at: .12,  keel: [-.48, .32, 0],    ridge: [-.48, .37, .014], edge: [-.45, .365, .019] },
  { at: .34,  keel: [-.19, -.105, 0],  ridge: [-.15, .022, .05], edge: [-.105, .074, .085] },
  { at: .5,   keel: [-.015, -.18, 0],  ridge: [.025, .14, .09],  edge: [.22, .45, .75] },
  { at: .67,  keel: [.19, -.08, 0],    ridge: [.18, .036, .06],  edge: [.22, .077, .12] },
  { at: 1,    keel: [.66, .245, 0],    ridge: [.66, .245, 0],    edge: [.66, .245, 0] },
];

export function createPaperCrane(image, endpaper, daylight) {
  const texture = new THREE.Texture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  const uv = [], folded = [], wings = [], inlay = [];
  function vertex(row, band, side, panel) {
    const { at, keel, ridge, edge } = creases[row];
    const point = [keel, ridge, edge][band];
    const across = Math.min(at, 1 - at) * [0, .22, 1][band] * side;
    uv.push(at + across, at - across);
    folded.push(point[0], point[1], point[2] * side);
    wings.push(row === 3 && band === 2 ? side : 0);
    inlay.push(panel);
  }
  for (const side of [-1, 1]) {
    for (let row = 0; row < creases.length - 1; row++) {
      for (let band = 0; band < 2; band++) {
        const panel = band === 1 && (row === 2 || row === 3) ? (row === 2 ? 1 : .78) : 0;
        const corners = [[row, band], [row + 1, band], [row + 1, band + 1], [row, band + 1]];
        // Winding is counterclockwise when the sheet opens flat.
        const order = side < 0 ? [0, 1, 2, 0, 2, 3] : [2, 1, 0, 3, 2, 0];
        for (const i of order) vertex(...corners[i], side, panel);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(folded, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("wing", new THREE.Float32BufferAttribute(wings, 1));
  geometry.setAttribute("inlay", new THREE.Float32BufferAttribute(inlay, 1));
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      printMap: { value: texture }, endpaper: { value: endpaper }, roomLight: { value: daylight.paper },
      backCrop: { value: new THREE.Vector2(1, 1) },
      opening: { value: 0 }, stroke: { value: 0 },
    },
    vertexShader: `
      uniform float opening, stroke;
      attribute float wing, inlay;
      varying vec2 sheetUv;
      varying vec3 viewPoint;
      varying float panel;
      void main() {
        sheetUv = uv;
        panel = inlay;
        vec3 p = position;
        // Rotate the tips around the shoulder crease on each downstroke.
        float angle = stroke * wing;
        vec2 span = p.yz - vec2(.14, wing * .09);
        p.yz = vec2(.14, wing * .09) + mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * span;
        // The keel opens before the wing tips, like pulling a pleat flat.
        float delay = .12 * abs(uv.x - uv.y);
        float unfolded = smoothstep(delay, .88 + delay, opening);
        p = mix(p, vec3(uv - .5, 0.), unfolded);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        viewPoint = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float opening;
      uniform sampler2D printMap;
      uniform vec3 roomLight;
      varying vec2 sheetUv;
      varying vec3 viewPoint;
      varying float panel;
      ${endpaperFragment}
      // Staggered rows of overlapping gilt scallops printed on the wings.
      float waves(vec2 uv) {
        vec2 p = uv * 15.;
        float row = floor(p.y);
        vec2 arc = vec2(fract(p.x + .5 * mod(row, 2.)) - .5, fract(p.y) * .53);
        float band = length(arc) * 9.;
        float aa = max(fwidth(band), .035);
        return (1. - smoothstep(.035, .035 + aa, abs(fract(band + .5) - .5)))
          * (1. - smoothstep(.49, .52, length(arc))) * (1. - smoothstep(.25, .6, aa));
      }
      void main() {
        vec3 n = normalize(cross(dFdx(viewPoint), dFdy(viewPoint)));
        vec3 light = normalize(vec3(-.65, .58, .48));
        float diffuse = .65 + .45 * dot(n, light);
        float glint = pow(max(dot(n, normalize(light - normalize(viewPoint))), 0.), 9.);
        vec3 ivory = vec3(.89, .76, .55);
        vec3 blue = mix(vec3(.025, .10, .15), vec3(.058, .22, .25), glint);
        float pattern = waves(sheetUv);
        vec3 folded = mix(ivory, blue, panel);
        folded = mix(folded, vec3(.98, .62, .25), pattern * panel * .85);
        folded = (folded * diffuse + vec3(.72, .52, .29) * glint * .55) * mix(roomLight, vec3(1.), .24);
        vec3 print = gl_FrontFacing ? texture2D(printMap, sheetUv).rgb : printedBack(sheetUv, n, viewPoint, roomLight);
        gl_FragColor = vec4(mix(folded, print, smoothstep(.25, 1., opening)), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const sheet = new THREE.Mesh(geometry, material);
  sheet.frustumCulled = false;
  return { sheet, texture, uniforms: material.uniforms };
}
