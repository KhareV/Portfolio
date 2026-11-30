import * as THREE from "three";
import { endpaperFragment } from "./endpaper";

// Cross-sections of one square along its beak-to-tail diagonal. Each station
// gives the keel, shoulder and outer edge in [length, height, half-span].
// Alternating high and low stations fan the trailing edge into six pleats.
const creases = [
  [0,    [-.72, .238, 0], [-.72, .238, 0],    [-.72, .238, 0]],
  [.085, [-.545, .345, 0],[-.53, .388, .012], [-.51, .376, .022]],
  [.14,  [-.465, .284, 0],[-.47, .366, .024], [-.45, .34, .032]],
  [.32,  [-.235,-.070, 0],[-.182,.072, .044], [-.16, .092, .078]],
  [.40,  [-.15, -.142, 0],[-.107,.100, .066], [-.092,.215, .39]],
  [.50,  [-.045,-.195, 0],[-.028,.148, .087], [.105, .435, .87]],
  [.526, [0,    -.187, 0],[.006, .121, .090], [.139, .316, .72]],
  [.55,  [.045, -.165, 0],[.044, .139, .085], [.236, .352, .74]],
  [.573, [.079, -.142, 0],[.082, .102, .080], [.236, .229, .57]],
  [.60,  [.124, -.114, 0],[.125, .113, .074], [.321, .263, .60]],
  [.625, [.157, -.090, 0],[.159, .077, .068], [.301, .162, .42]],
  [.65,  [.19,  -.064, 0],[.19,  .081, .060], [.354, .166, .43]],
  [.70,  [.24,  -.027, 0],[.238, .041, .053], [.264, .064, .105]],
  [.82,  [.42,   .092, 0],[.42,  .145, .035], [.426, .131, .045]],
  [1,    [.71,   .295, 0],[.71,  .295, 0],    [.71,  .295, 0]],
];
const bands = [0, .16, .55, 1];

export function createPaperCrane(image, endpaper, washiImage, daylight) {
  const texture = new THREE.Texture(image);
  const washi = new THREE.Texture(washiImage);
  for (const map of [texture, washi]) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
  }
  const uv = [], folded = [], hinges = [], paper = [];
  function vertex(row, band, side) {
    const [at, keel, shoulder, edge] = creases[row];
    const wing = at >= .32 && at <= .70;
    let point = band === 0 ? keel : band === 1 ? shoulder : edge;
    if (band === 2) {
      point = shoulder.map((v, i) => THREE.MathUtils.lerp(v, edge[i], .48));
      point[1] += (wing ? .12 : .025) * (edge[2] - shoulder[2]);
    }
    const across = Math.min(at, 1 - at) * bands[band] * side;
    uv.push(at + across, at - across);
    folded.push(point[0], point[1], point[2] * side);
    // Signed side, span beyond the wrist, and the longitudinal shoulder.
    hinges.push(wing && band > 1 ? side : 0, band === 3 ? 1 : 0, shoulder[1], shoulder[2] * side);
    paper.push(at, bands[band], wing ? 1 : 0);
  }
  for (const side of [-1, 1]) {
    for (let row = 0; row < creases.length - 1; row++) {
      for (let band = 0; band < bands.length - 1; band++) {
        const corners = [[row, band], [row + 1, band], [row + 1, band + 1], [row, band + 1]];
        const order = side < 0 ? [0, 1, 2, 0, 2, 3] : [2, 1, 0, 3, 2, 0];
        for (const i of order) vertex(...corners[i], side);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(folded, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("hinge", new THREE.Float32BufferAttribute(hinges, 4));
  geometry.setAttribute("stock", new THREE.Float32BufferAttribute(paper, 3));
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      printMap: { value: texture }, endpaper: { value: endpaper }, washi: { value: washi },
      roomLight: { value: daylight.paper }, backCrop: { value: new THREE.Vector2(1, 1) },
      opening: { value: 0 }, stroke: { value: 0 }, wrist: { value: 0 }, bow: { value: 0 },
    },
    vertexShader: `
      uniform float opening, stroke, wrist, bow;
      attribute vec4 hinge;
      attribute vec3 stock;
      varying vec2 sheetUv, motifUv;
      varying vec3 viewPoint, paper;
      mat2 rotate(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
      void main() {
        sheetUv = uv;
        // Register the blossoms in folded wing space. The long diagonal of
        // the original square would stretch a single petal across a pleat.
        motifUv = vec2(.43 + position.x * 1.23, .10 + abs(position.z) * .86);
        if (uv.x < uv.y) motifUv.x = 1. - motifUv.x;
        paper = stock;
        vec3 p = position;
        vec2 span = p.yz - hinge.zw;
        // Fold the outer panel at the wrist before rotating the whole wing.
        vec2 elbow = span * .48;
        span = elbow + rotate(wrist * hinge.x * hinge.y) * (span - elbow);
        p.yz = hinge.zw + rotate(stroke * hinge.x) * span;
        float neck = 1. - smoothstep(.14, .34, stock.x);
        p.xy = vec2(-.19, .045) + rotate(bow * neck) * (p.xy - vec2(-.19, .045));
        float delay = .16 * abs(uv.x - uv.y);
        float unfolded = smoothstep(delay, .84 + delay, opening);
        p = mix(p, vec3(uv - .5, 0.), unfolded);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        viewPoint = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float opening;
      uniform sampler2D printMap, washi;
      uniform vec3 roomLight;
      varying vec2 sheetUv, motifUv;
      varying vec3 viewPoint, paper;
      ${endpaperFragment}
      void main() {
        vec3 n = normalize(cross(dFdx(viewPoint), dFdy(viewPoint)));
        vec3 eye = normalize(-viewPoint);
        vec3 light = normalize(vec3(-.72, .57, .42));
        float glint = pow(max(dot(n, normalize(light + eye)), 0.), 13.);
        float rim = pow(1. - max(dot(n, eye), 0.), 2.8);
        vec3 motif = texture2D(washi, motifUv).rgb;
        float gold = smoothstep(.045, .31, motif.r - motif.b);
        float wing = smoothstep(.15, .19, paper.y) * paper.z;
        float binding = 1. - smoothstep(.008, .02 + fwidth(paper.y), abs(paper.y - .20));
        vec2 margin = min(sheetUv, 1. - sheetUv);
        float edge = min(margin.x, margin.y);
        float gilt = max(binding * paper.z, 1. - smoothstep(.002, .004 + fwidth(edge), edge));
        vec3 ivory = mix(vec3(.81, .70, .54), vec3(.99, .91, .76), motif.r * .5 + paper.y * .35);
        vec3 color = mix(ivory, motif * 1.17, wing);
        // Cinnabar crown and charcoal beak, printed across the head fold.
        float cap = smoothstep(.071, .089, paper.x) * (1. - smoothstep(.125, .15, paper.x)) * smoothstep(.17, .65, paper.y);
        color = mix(color, vec3(.49, .076, .046), cap);
        color = mix(color, vec3(.12, .108, .094), 1. - smoothstep(.029, .045, paper.x));
        color = mix(color, vec3(.87, .55, .22), gilt * .84);
        color *= (.73 + .36 * dot(n, light)) * mix(roomLight, vec3(1.), .39);
        color += vec3(1., .77, .48) * (glint * (.07 + .88 * max(gilt, wing * gold)) + .08 * rim);
        vec3 print = gl_FrontFacing ? texture2D(printMap, sheetUv).rgb : printedBack(sheetUv, n, viewPoint, roomLight);
        gl_FragColor = vec4(mix(color, print, smoothstep(.30, .98, opening)), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const sheet = new THREE.Mesh(geometry, material);
  sheet.frustumCulled = false;
  return { sheet, texture, washi, uniforms: material.uniforms };
}
