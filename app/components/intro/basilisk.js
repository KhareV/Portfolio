// Render the head on the same integer grid as the swept body. The cheek,
// brow, teeth and lips turn together, even when the hinge faces away.
const { abs, min, max, round, floor, ceil, sin, cos } = Math;
const size = 104, center = size / 2;
const eye = 1, fang = 2, shell = 3;
const rgba = (hex) =>
  (0xff000000 | ((hex & 255) << 16) | (hex & 0xff00) | (hex >> 16)) >>> 0;

// "Bright, poisonous green" (Chamber of Secrets, ch. 17). Teal-black in
// the shadow, venom green in the half-light, yellow-green on the crowns.
export const enamel = [
  0x040a0a, 0x0a1814, 0x112b1f, 0x183f24, 0x205428, 0x2b6b2a,
  0x3a842e, 0x529c35, 0x74b545, 0xa3cf6c, 0xdcefb0,
].map(rgba);
const palette = enamel.concat([
  0x190e18, 0x381523, 0x632430, 0x9d4140, 0xe57351, 0xffaa69,
  0x9d705d, 0xefbd87, 0xffe9b8, 0xfffdeb, 0xf2c014, 0xfff08a,
].map(rgba));

// Small overlapping scales in staggered rows, as on the original boss.
// Each scale has a raised lit crown and falls into the gap under the next
// row. The relief is centred on 5.8, so the head shell and the swept body
// read the same skin, and the lighting carries the form, not the pattern.
const hash = (a, b) => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// One continuous map from the snout through the hinge to the tail.
// The jaw projects its own vertices into this same skin in bind pose.
export const hingeColumn = 48;
export const skinMap = new Uint8Array(256 * 64);
for (let y = 0; y < 64; y++) {
  const side = (y - 31.5) / 32;
  const around = Math.asin(side) * 2.7 + 0.5;
  const row = floor(around);
  const w = around - row;
  for (let x = 0; x < 256; x++) {
    const distance = x - hingeColumn;
    // Scales shrink a little towards the tail and bow back across the belly.
    const pitch = 5 - 1.4 * max(0, min(1, (distance - 90) / 110));
    const along = distance / pitch + (row & 1) * 0.5 + 0.3 * side * side;
    const plate = floor(along);
    const u = along - plate;
    const jitter = hash(plate, row) - 0.5;
    // Rounded scales overlap like fish scales. The corners between them
    // fall into a dark seam, and a glint sits on the leading upper edge.
    const du = (u - 0.5) * 2, dw = (w - 0.5) * 2;
    const inside = du * du * 1.2 + dw * dw * 1.1;
    const glint = max(0, 1 - (du + 0.15) ** 2 / 0.42 - (dw + 0.3) ** 2 / 0.2);
    let shade = inside > 1
      ? 2.1 + 0.6 * jitter
      : 5.5 + 3.6 * glint - 1.4 * max(0, dw) ** 2 - 0.8 * max(0, inside - 0.6) + 0.8 * jitter;
    // The plates tighten towards the tip. Lose the fine bevel first,
    // so the last few pixels read as a taper even on a fast turn.
    const tail = max(0, min(1, (distance - 142) / 56));
    skinMap[(y << 8) + x] = max(0, min(10, round(shade + tail * (5.4 - shade) * 0.6)));
  }
}

// Local coordinates are distance along the snout, lateral offset and
// height. A section runs from the crown down to the lip on each side.
// Each longitudinal strip receives its own ramp of native palette indices.
function model() {
  const vertices = [], triangles = [];
  const vertex = (x, y, z, jaw = 1) => {
    vertices.push({ x, y, z, jaw, tooth: false, u: 0, v: 0, depth: 0 });
    return vertices.at(-1);
  };
  const tri = (a, b, c, color, part = 0) => triangles.push({ a, b, c, color, part });
  const quad = (a, b, c, d, color, part) => {
    tri(a, b, c, color, part);
    tri(a, c, d, color, part);
  };
  function loft(rings, bands, part) {
    for (let i = 1; i < rings.length; i++) {
      const a = rings[i - 1], b = rings[i];
      for (let j = 1; j < a.length; j++) {
        const color = bands[j - 1];
        quad(a[j - 1], b[j - 1], b[j], a[j], Array.isArray(color) ? color[i - 1] : color, part);
      }
    }
  }
  // Paired arcs along the cheek keep the narrow dark stripes legible at
  // grazing angles. The lower arc rolls under the mandible at the chin.
  const sections = [
    // along, half-width, crown, lip, chin
    [-7, 6, 7, -2, -6],
    [-3, 11, 10, -2, -8],
    [3, 14, 12, -1, -8.5],
    [10, 14.4, 11, 0, -8.4],
    [16, 12.8, 10, -0.5, -8],
    [22, 10.4, 9, -1.4, -7.3],
    [29, 9.4, 7.6, -1, -5.8],
    [35, 8.6, 6.4, -0.5, -5.5],
    [38.5, 7.6, 5.2, 0, -4.9],
    [40.6, 5.6, 3.9, 0.3, -3.9],
    [41.4, 0, 2.9, 0.4, -3.1],
  ];
  for (const side of [-1, 1]) {
    const pt = (x, y, z, j) => vertex(x, side * y, z, j);
    const upper = [], lower = [];
    for (const [x, w, h, lip, base] of sections) {
      const p = (y, t) => pt(x, y * w, lip + (h - lip) * t);
      const q = (y, t) => pt(x, y * w, base + (lip - base) * t, -1);
      upper.push([
        p(0, 1), p(0.22, 0.96), p(0.4, 0.87), p(0.59, 0.83),
        p(0.74, 0.7), p(0.9, 0.59), p(0.96, 0.45), p(1, 0.32),
        p(1.01, 0.23), p(0.99, 0.09), p(0.96, 0), p(0, 0.01),
      ]);
      lower.push([
        q(0, 1), q(0.62, 0.98), q(0.84, 1), q(0.95, 0.9), q(0.98, 0.7),
        q(0.96, 0.44), q(0.89, 0.24), q(0.62, 0.05), q(0, 0),
      ]);
    }
    loft(upper, [
      [4, 6, 7, 6, 7, 6, 7, 8, 7, 6], [3, 4, 5, 4, 5, 4, 5, 6, 5, 4],
      [4, 6, 6, 7, 6, 5, 7, 7, 5, 4], 4, 3, 2,
      [4, 5, 6, 5, 4, 4, 5, 6, 5, 4], 3, 5, 1, 12,
    ], shell);
    loft(lower, [12, 14, 11, 0, 5, 4, 2, 1], shell);

    for (const row of [upper[0], lower[0]]) {
      for (let j = 1; j < row.length - 1; j++) tri(row[0], row[j], row[j + 1], j % 3 ? 3 : 4, shell);
    }

    // The book gives a "great blunt head": no swept crest, only a
    // continuous heavy brow over the eye.
    const blade = (rows) => {
      const rings = rows.map(([x, w, z, span, rise]) => [
        pt(x, w - span, z), pt(x, w - 0.4 * span, z + rise * 0.8),
        pt(x, w, z + rise), pt(x, w + span * 0.8, z + rise * 0.48),
        pt(x, w + span, z), pt(x, w, z - rise * 0.48), pt(x, w - span, z),
      ]);
      loft(rings, [2, 8, [5, 6, 7, 6, 5, 4], 4, 1, 2]);
      for (let i = 1; i < rows.length - 1; i++) {
        const [x, w, z, span, rise] = rows[i];
        const high = pt(x, w, z + rise + 0.1);
        const low = pt(x + 0.8, w + span * 0.75, z + rise * 0.52);
        tri(high, low, pt(x + 2.4, w, z + rise), i % 2 ? 8 : 9);
        tri(low, pt(x + 1.7, w + span * 0.92, z), pt(x + 1, w, z + rise), 3);
      }
    };
    blade([[-12, 14, 9, 0, 0], [-4, 14, 7.3, 2.1, 2.1], [3, 14, 7.1, 2.2, 2.5], [14, 12.5, 4, 0, 0]]);

    // "Great yellow eyes" with a black slit. Only the near eye is visible
    // in profile. Both are occluded by the skull when viewed from behind.
    const lid = [
      pt(11, 14.3, 6.6), pt(16, 13.65, 6.8), pt(22, 11.3, 5.9),
      pt(27, 9.65, 4.5), pt(22, 11.6, 2.4), pt(16, 13.7, 2.8),
    ];
    const iris = pt(19.5, 13, 4.7);
    for (let j = 0; j < lid.length; j++) tri(lid[j], lid[(j + 1) % lid.length], iris, 0);
    // The iris fills the socket to within a fifth of its rim, so it stays
    // inside the skull's silhouette from every angle.
    const rim = [[11, 14.3, 6.6], [16, 13.65, 6.8], [22, 11.3, 5.9], [27, 9.65, 4.5], [22, 11.6, 2.4], [16, 13.7, 2.8]]
      .map(([x, y, z]) => pt(x * 0.8 + 19.5 * 0.2, y * 0.8 + 13 * 0.2 + 0.12, z * 0.8 + 4.7 * 0.2));
    const pupil = pt(19.5, 13.12, 4.7);
    for (let j = 0; j < rim.length; j++) tri(rim[j], rim[(j + 1) % rim.length], pupil, 21, eye);
    tri(pt(13.6, 14.05, 6), pt(16.6, 13.7, 6.1), pt(14.4, 13.95, 5), 22, eye);
    quad(pt(31, 9, 4.7), pt(35, 8.3, 4.5), pt(36, 7.8, 2.2), pt(33, 8.7, 3.1), 0);
    tri(pt(30, 9, 5.3), pt(35, 8.3, 4.8), pt(32, 9, 4.6), 8);
    // A slit divides the yellow iris from its small catchlight.
    tri(pt(19, 13.28, 6.1), pt(20.3, 12.98, 5.6), pt(19.4, 13.2, 3), 0);
    // Overlapping cheek plates turn out from under the socket and
    // curl around the hinge. Keep the groove below the bevel in shade.
    const cheek = [
      [-5, 12, 6], [0, 14.5, 5], [5, 15.5, 5.5], [10, 15.3, 5.4],
      [16, 13.9, 2.9], [21, 12.2, 1.5], [26, 10.6, 1.3], [32, 9, 1.5], [37, 6.7, 1.4],
    ];
    loft(cheek.map(([x,y,z]) => [
      pt(x,y-1,z+0.9), pt(x,y,z), pt(x,y+0.2,z-1.3), pt(x,y-0.2,z-2.1),
    ]), [1, [5, 7, 6, 5, 4, 6, 6, 4], 3]);
    const flange = [
      [-7, 11, 3.6], [-3, 13.7, 1.8], [2, 15.4, 1.4],
      [8, 15.3, 1.5], [14, 14.2, 0.5], [20, 12.1, -0.5],
    ];
    loft(flange.map(([x,y,z]) => [
      pt(x,y-0.6,z+1.2), pt(x,y+0.3,z), pt(x,y,z-1), pt(x,y-0.8,z-1.6)
    ]), [2, [4, 5, 7, 6, 4], 1]);
    // Three overlapping shields on the lower jaw. Anchor the rear
    // corner to the hinge and sweep the bevel toward the chin.
    const jaw = [
      [-2, 13.1, -3.5], [6, 14.9, -3.4], [12, 14.5, -3],
      [18, 12.4, -3.2], [24, 10.4, -3.8], [30, 9.1, -3.5], [36, 7.1, -2.7],
    ];
    loft(jaw.map(([x, y, z]) => [
      pt(x - 1, y, z + 1, -1), pt(x, y, z, -1),
      pt(x + 1, y - 0.6, z - 1.4, -1), pt(x + 1, y - 1.5, z - 2, -1),
    ]), [[4, 6, 7, 6, 4, 5], [3, 5, 5, 4, 3, 3], 1]);
    // Dark corners and an inner gum line surround the fangs.
    for (const j of [-1, 1]) {
      const gum = [[10, 9, 0], [19, 10, -1], [26, 8.7, -1], [32, 7.2, -0.5], [38, 4, 0]];
      loft(gum.map(([x, y, z]) => [
        pt(x, y, z, j), pt(x, y - 0.5, z - j * 1.4, j), pt(x, y - 2, z - j * 1.8, j),
      ]), [[11, 13, 14, 13], 12], fang);
    }
    // Palatal curtain and tongue. The membrane stretches between the two
    // bones while the teeth turn with the upper jaw.
    quad(pt(5, 9, 0), pt(21, 7.5, -1), pt(19, 7.5, -1, -1), pt(5, 9, 0, -1), 13);
    quad(pt(9, 0, -0.4), pt(30, 0, -1), pt(30, 0, -1, -1), pt(9, 0, -0.4, -1), 11);
    tri(pt(15, 0, 0, -1), pt(24, 2, 0, -1), pt(35, 0, 0.45, -1), 14);
    tri(pt(24, 0, 0.1, -1), pt(29, 1, 0.4, -1), pt(34, 0, 0.6, -1), 15);
    for (const [x, w, length, radius] of [[21, 9, 5.6, 1.6], [26, 8.1, 7.2, 1.75], [32, 6.9, 12.5, 2.4]]) {
      const tip = pt(x - length * 0.5, w - 1.3, -length);
      const tooth = (u, v, t) => pt(x + u * radius, w + v * radius, -t * length);
      const root = [tooth(-1, 0, 0), tooth(0, 1, 0), tooth(1, 0, 0), tooth(0, -1, 0)];
      const bend = [tooth(-1, 0, 0.57), tooth(-0.4, 0.55, 0.57),
        tooth(0.1, 0, 0.57), tooth(-0.4, -0.55, 0.57)];
      for (const p of [tip, ...bend]) p.tooth = true;
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        quad(root[i], root[j], bend[j], bend[i], [18, 20, 19, 17][i], fang);
        tri(bend[i], bend[j], tip, [17, 19, 19, 18][i], fang);
      }
    }
  }
  // Overlapping keels taper into a narrow bridge on the muzzle.
  for (const [x, h, span] of [[2, 12.4, 3], [9, 11.6, 3], [16, 10.4, 2.5],
    [23, 9.2, 2.1], [30, 7.5, 1.6], [35, 6.2, 1.2]]) {
    const crest = vertex(x, 0, h + 1.1);
    const rear = vertex(x - 3.6, 0, h + 0.36);
    const nose = vertex(x + 3.5, 0, h - 0.7);
    for (const side of [-1, 1]) {
      const wing = vertex(x - 1.6, side * span, h + 0.2);
      tri(wing, rear, crest, 4);
      tri(wing, crest, nose, side < 0 ? 8 : 6);
      tri(wing, crest, vertex(x + 1.4, 0, h + 0.6), 9);
    }
  }
  // The broad scales between the crests narrow towards the nose.
  // Bake skin coordinates once. The scales travel with the opened jaw.
  for (const p of vertices) {
    p.column = hingeColumn + 2 - p.x;
    p.row = 31.5 + 31.5 * p.y / max(7, 14 - max(0, p.x - 11) * 0.27);
  }
  return { vertices, triangles };
}

export function basiliskHead(make) {
  const { vertices, triangles } = model();
  const canvas = make(size, size), ctx = canvas.getContext("2d");
  const image = ctx.createImageData(size, size);
  const pixels = new Uint32Array(image.data.buffer);
  const depth = new Float32Array(size * size);
  const join = new Uint8Array(size * size);
  function triangle({ a, b, c, color, part }, blink) {
    const bx = b.u - a.u, by = b.v - a.v, cx = c.u - a.u, cy = c.v - a.v;
    const area = bx * cy - by * cx;
    if (abs(area) < 0.001) return;
    const x0 = ceil(min(a.u, b.u, c.u)), x1 = floor(max(a.u, b.u, c.u));
    const y0 = ceil(min(a.v, b.v, c.v)), y1 = floor(max(a.v, b.v, c.v));
    const ink = palette[part === eye && blink ? 1 : color];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const m = ((x - a.u) * cy - (y - a.v) * cx) / area;
        const n = (bx * (y - a.v) - by * (x - a.u)) / area;
        if (m < -1e-6 || n < -1e-6 || m + n > 1.000001) continue;
        const i = x + y * size;
        const z = a.depth + m * (b.depth - a.depth) + n * (c.depth - a.depth);
        if (depth[i] > z) continue;
        depth[i] = z;
        pixels[i] = ink;
        if (part === shell && a.jaw === 1 && color >= 3 && color <= 8) {
          const column = round(a.column + m * (b.column - a.column) + n * (c.column - a.column));
          const row = round(a.row + m * (b.row - a.row) + n * (c.row - a.row));
          if (row >= 0 && row < 64) {
            const plate = skinMap[(row << 8) + column];
            // Smooth plates on the snout and brow, scales only where the
            // shell runs back into the neck.
            const crown = min(1, max(0, (column - 22) / 22)) ** 2;
            const amount = (color >= 5 ? 0.16 : 0.05) + 0.7 * crown;
            pixels[i] = enamel[max(0, min(10, round(color + amount * (plate - 5.3))))];
          }
        }
        // Only the shell behind the first full-width ring can give way
        // to scales. The crests, cheek ridges and teeth remain in front.
        join[i] = part === shell && a.x + m * (b.x - a.x) + n * (c.x - a.x) < 3;
      }
    }
  }
  return (f, coversNeck) => {
    const dx = f.side * cos(f.ang), dy = sin(f.ang);
    const open = f.gape;
    const upper = 0.24 * open, lower = -0.36 * open;
    const cu = cos(upper), su = sin(upper), cl = cos(lower), sl = sin(lower);
    for (const p of vertices) {
      const c = p.jaw === 1 ? cu : cl, s = p.jaw === 1 ? su : sl;
      const h = p.tooth ? p.z * min(1, open * 1.5) : p.z;
      const x = (p.x - 6) * c - h * s + 6, z = (p.x - 6) * s + h * c;
      const along = x * dy + p.y * dx;
      p.u = center + x * dx - p.y * dy;
      p.v = center + x * dy / 1.44 + p.y * dx * 0.46 - z;
      p.depth = along + z * (0.46 + 0.235 * dy * dy);
    }
    pixels.fill(0);
    depth.fill(-Infinity);
    const blink = f.ko > 0.4 || (f.hit > 0.04 && f.hit < 0.17);
    for (const face of triangles) {
      if (face.part === fang && open < 0.12) continue;
      triangle(face, blink);
    }
    // Reveal the actual moving neck beneath the rear of the shell.
    // Outline only exposed edges, never the seam between the two layers.
    for (let i = size; i < depth.length - size; i++) {
      if (pixels[i] && !join[i]) continue;
      if (!pixels[i] && depth[i - 1] === -Infinity && depth[i + 1] === -Infinity &&
          depth[i - size] === -Infinity && depth[i + size] === -Infinity) continue;
      if (coversNeck?.(i % size - center, floor(i / size) - center)) pixels[i] = 0;
      else if (!pixels[i]) pixels[i] = enamel[0];
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  };
}
