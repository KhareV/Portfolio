import { characterFrames, stepDistance } from "./actors.js";

// Procedural pixel art, motion tracks and audio cues from Chamber Encore.
// All scene state is scoped to one playback and released with the intro.
export function createStory(ctx, A, make, math) {
  const { PI, cos, sin, abs, hypot, round, floor, min, max, atan2 } = Math;
  const { mix, clamp, S, R, u, smooth } = math;
  const cues = [];
  const blend = (p, q, t) => p.map((v, i) => mix(v, q[i], t));
  let c = ctx,
    T = 0,
    hero,
    cam,
    body = [],
    actors = [];
  const rect = (x, y, w, h, col) => {
      c.fillStyle = col;
      c.fillRect(round(x), round(y), round(w), round(h));
    },
    dot = (x, y, col) => rect(x, y, 1, 1, col);
  function poly(col, ...pts) {
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
    c.fillStyle = col;
    c.fill();
  }
  function ellipse(x, y, a, b, col) {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, a, b, 0, 0, PI * 2);
    c.fill();
  }
  function line(col, w, ...pts) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.stroke();
  }
  function sprite(im, x, y, w = im.width, h = im.height) {
    c.drawImage(im, round(x), round(y), w, h);
  }
  function at(x, y, f) {
    c.save();
    c.translate(round(x), round(y));
    f();
    c.restore();
  }
  function layer(w, h, f, options) {
    let canvas = make(w, h),
      prev = c;
    c = canvas.getContext("2d", options);
    c.imageSmoothingQuality = "high";
    f();
    c = prev;
    return canvas;
  }
  function pixels(im, f) {
    let a = im.getContext("2d"),
      b = a.getImageData(0, 0, im.width, im.height),
      v = b.data;
    for (let i = 0; i < v.length; i += 4) f(v, i, (i / 4) % im.width, floor(i / 4 / im.width));
    a.putImageData(b, 0, 0);
  }
  function prepare() {
    ctx.imageSmoothingEnabled = false;
    A.snake = A.jaw;
    caveInit();
    buildSnake();
    let rawJaw = A.jaw;
    // This layer is also composited during play. A readback-only canvas
    // rounds translucent edge pixels differently in WebKit.
    A.jaw = layer(192, 120, () => c.drawImage(rawJaw, 0, 0));
    pixels(A.jaw, (v, i, x, y) => {
      let col = floor(x / 64),
        u = x % 64,
        h = y % 60;
      if (!v[i + 3]) return;
      if (v[i + 2] > v[i] + 4) {
        const lum = v[i] * 0.25 + v[i + 1] * 0.55 + v[i + 2] * 0.2;
        const ramp = [
          [10, 16, 29],
          [18, 30, 47],
          [27, 47, 68],
          [37, 63, 85],
          [47, 80, 104],
          [61, 103, 128],
          [77, 127, 151],
          [98, 151, 175],
          [129, 184, 200],
          [160, 211, 219],
          [203, 237, 237],
          [227, 251, 245],
        ];
        v.set(ramp[clamp(round((lum - 8) / 21.5), 0, 11)], i);
      }
      if (col < 2) {
        let along = u - (col ? 9 : 10) + (h - 20) * (col ? 0.4 : 0.04);
        let edge = S(along, -6, 6);
        v[i + 3] = round(v[i + 3] * edge);
      } else {
        v[i + 3] = round(v[i + 3] * S(h + abs(u - 21) * 0.21, 1, 12));
      }
    });
    buildMotion();
    makeEffects();
    makeHud();
  }
  const ink = "#08060c";
  const frameFor = characterFrames(make);
  function drawActor([x, y], kind, view, flip, mode, frame, alpha, measure) {
    const speaking = view >= 0 && words.some(([start, end, speaker, , sub]) =>
      speaker === kind && T >= start && T < end && speechFrame(T - start, sub));
    const { source, tip } = frameFor(kind, view, mode, frame, speaking);
    if (!measure)
      at(x, y, () => {
        c.globalAlpha *= alpha;
        if (flip) c.scale(-1, 1);
        c.drawImage(...source);
      });
    const point = [round(x) + (flip ? -tip[0] - 1 : tip[0]), round(y) + tip[1]];
    if (!measure && kind === 0 && mode !== "cast" && T < 113) {
      // A tiny pilot light, separate from the charging and impact effects.
      const [tx, ty] = point;
      rect(tx - 1, ty - 1, 3, 3, "#ff8126aa");
      rect(tx - 1, ty, 3, 1, "#ffc14a");
      rect(tx, ty - 1, 1, 3, "#ffc14a");
      dot(tx, ty, "#fff7cf");
      if (sin(T * 13) > 0) dot(tx - 2, ty - 2, "#ffdf70");
    }
    return point;
  }
  function duelPose(p, aim, mode, weight, measure = false) {
    const slope = (aim[1] - p[1] + 26) / max(40, abs(aim[0] - p[0]));
    const view = mode === "cast" ? clamp(round(3.45 * slope), -1, 1) : 0;
    const frame = round(weight * (mode === "jump" ? 17 : 7));
    return drawActor(p, 0, view, aim[0] < p[0], mode, frame, 1, measure);
  }
  function person(
    x, y, dir, mode = "idle", phase = 0, kind = 0, aim = 0, bend = 0, alpha = 1, measure = false,
  ) {
    const facing = (round((dir * 4) / PI) + 8) % 8,
      flip = facing >= 3 && facing <= 5,
      view = [0, 1, 2, 1, 0, -1, -2, -1][facing];
    let frame;
    if (mode === "walk" || mode === "jog" || mode === "run") {
      // Twelve held cels per stride. Land on phases 6 and 18 in either direction.
      frame = ((round((phase * 6) / PI) % 12 + 12) % 12) * 2;
    } else if (mode === "cast") frame = round(aim * 7);
    else if (mode === "reach") frame = clamp(round(bend * 8), 1, 6);
    else {
      const blink = abs(((T + kind) % 3.83) - 1.6) < 0.055;
      frame = Number(sin(3.2 * T + kind) > 0.35) + 2 * Number(blink);
    }
    return drawActor([x, y], kind, view, flip, mode, frame, alpha, measure);
  }
  const tex = new Uint32Array(256 * 40),
    hotTex = new Uint32Array(256 * 40);
  function buildSnake() {
    const pal = [
      [10, 16, 29],
      [18, 30, 47],
      [27, 47, 68],
      [37, 63, 85],
      [47, 80, 104],
      [61, 103, 128],
      [77, 127, 151],
      [98, 151, 175],
      [129, 184, 200],
      [160, 211, 219],
      [203, 237, 237],
      [227, 251, 245],
    ];
    for (let y = 0; y < 40; y++)
      for (let x = 0; x < 256; x++) {
        const v = (y - 19.5) / 20,
          a = Math.asin(v) * 3.15,
          row = floor(a),
          q = a - row;
        let u = x / 7.35 + 0.5 * (row & 1) + 0.45 * v * v + 0.39 * abs(q - 0.5) * 2;
        const n = floor(u),
          p = u - n,
          seed = R(n + 77, row);
        let shade = 2 + 4.75 * (1 - abs(v) ** 1.8) - 0.7 * abs(v) + 1.05 * seed;
        shade += p < 0.15 ? -3.45 : p < 0.26 ? 1.72 : p > 0.85 ? -1.4 : 0;
        shade += q < 0.105 ? -2.75 : q < 0.32 ? 1.43 : q > 0.8 ? -1.48 : 0;
        if (p > 0.23 && p < 0.52 && q > 0.23 && q < 0.47) shade += seed > 0.35 ? 1.8 : 0.5;
        if (abs(v) > 0.92) shade = 0.18;
        else if (abs(v) > 0.87) shade = 1.6;
        const [r, g, b] = pal[clamp(round(shade), 0, pal.length - 1)],
          i = 256 * y + x;
        tex[i] = (255 << 24) | (b << 16) | (g << 8) | r;
        hotTex[i] =
          (255 << 24) |
          (round(b * 0.43 + 43) << 16) |
          (round(g * 0.56 + 73) << 8) |
          min(255, r + 118);
      }
  }
  // The room is 1.44 times deeper in floor space than on the display.
  // Store one uninterrupted track, including the part behind the arch.
  const trail = [[0, -400, 0]],
    pace = [[60, 0]];
  function bez(t, ax, ay, bx, by, x, y) {
    const [x0, y0] = trail.at(-1);
    for (let i = 1; i <= 160; i++) {
      let k = i / 160,
        j = 1 - k,
        X = x0 * j ** 3 + 3 * ax * k * j * j + 3 * bx * k * k * j + x * k ** 3,
        Y = y0 * j ** 3 + 3 * ay * k * j * j + 3 * by * k * k * j + y * k ** 3;
      let [a, b, s] = trail.at(-1);
      trail.push([X, Y, s + hypot(X - a, (Y - b) * 1.44)]);
    }
    pace.push([t, trail.at(-1)[2]]);
  }
  bez(69.1, 0, -300, 0, -202, 0, -109);
  bez(70.42, 0, -85, 0, -53, 31, -44);
  bez(71.64, 59, -36, 91, -32, 91, 6);
  function pass(t, sgn, dip, high) {
    const x = sgn;
    bez(t, 91 * x, 55, 49 * x, 63, 8, 58);
    bez(t + 2.26, -38 * x, 52, -80 * x, high ? 29 : 38, -80 * x, 4);
    bez(t + 4.42, -80 * x, -41, -46 * x, -53, 8, dip ? 1 : -42);
    if (dip) {
      bez(t + 6.64, 57 * x, 50, 91 * x, 50, 91 * x, 2);
      bez(t + 8.79, 91 * x, -54, 41 * x, -48, 0, -45);
      bez(t + 11, -57 * x, -41, -91 * x, -50, -91 * x, 6);
    } else bez(t + 6.55, 51 * x, -33, 91 * x, -53, 91 * x, 6);
  }
  pass(73.5, 1, false, true);
  pass(82.1, 1, true, false);
  pass(95.6, -1, false, false);
  pass(104.4, -1, true, true);

  const sampleAt = (s) => {
    let a = 0,
      b = trail.length - 1;
    while (b - a > 1) {
      let j = (a + b) >> 1;
      if (trail[j][2] < s) a = j;
      else b = j;
    }
    let p = trail[a],
      q = trail[b],
      k = u(s, p[2], q[2]);
    return [mix(p[0], q[0], k), mix(p[1], q[1], k)];
  };
  function rail(t) {
    t = min(t, 111.93) + 0.51 * S(t, 111.93, 112.92);
    let i = 1;
    while (i < pace.length - 1 && pace[i][0] < t) i++;
    const a = pace[i - 1],
      b = pace[i],
      pr = pace[i - 2] || a,
      n = pace[i + 1] || b;
    let h = b[0] - a[0],
      k = u(t, a[0], b[0]);
    const v = (p, q) => (q[1] - p[1]) / (q[0] - p[0]);
    let k0 = v(pr, b),
      k1 = v(a, n);
    let s = mix(a[1], b[1], smooth(k)) + k * (1 - k) * h * (k0 * (1 - k) - k1 * k);
    let bt = nearEvent(bites, t),
      hit = nearEvent(impactTimes, t);
    return (
      s +
      S(t, 70, 72) *
        (1 - S(t, 111.94, 112.45)) *
        (2.3 * sin(2.73 * t) +
          2 * sin(t * 1.97) +
          8 * (S(bt, -0.35, 0.04) - S(bt, 0.04, 0.75)) -
          4 * (S(bt, -0.98, -0.4) - S(bt, -0.4, -0.09)) -
          3 * (S(hit, 0, 0.21) - S(hit, 0.21, 0.9)))
    );
  }
  function bodyPoint(s, t, l) {
    let a = sampleAt(s - 5),
      b = sampleAt(s + 5),
      p = sampleAt(s);
    const angle = atan2((b[1] - a[1]) * 1.44, b[0] - a[0]);
    const k = S(p[1], -90, -50) * (1 - S(t, 112, 113.1));
    const wig =
      k *
      (2.7 * sin(s * 0.043 - t * 1.03) +
        1.15 * cos(s * 0.061 - t * 1.57) +
        4 * S(l, 126, 205) * sin(s * 0.061 - t * 1.77));
    return [p[0] - sin(angle) * wig, p[1] + (cos(angle) * wig) / 1.44];
  }
  function coil(t, f = action(t)) {
    const out = [],
      u = bodyPoint(f.s - 1, t, 1),
      v = bodyPoint(f.s + 1, t, 0);
    for (let j = 0; j <= 128; j++) {
      let l = j * 1.56,
        p = bodyPoint(f.s - l, t, l);
      if (p[1] < -90 && j > 2) break;
      let r =
        (12.65 + 3.6 * S(l, 0, 49) - 2.35 * S(l, 77, 130)) * (1 - 0.97 * S(l, 121, 202)) + 0.26;
      let lift = mix(f.lift, 3.1, S(l, 0, 42)) * (1 - S(l, 125, 202));
      let dx = f.side * cos(f.ang),
        dy = sin(f.ang) / 1.44;
      let k = S(l, 57, 0),
        step = l * (1 - S(l, 0, 35));
      // Smooth displacement goes to zero at the shoulders. Its derivative
      // leaves the head exactly along the projected spine.

      p[0] += (f.ax + dx * 2) * k + step * ((v[0] - u[0]) * 0.5 - dx);
      p[1] += (f.ay + dy * 2) * k + step * ((v[1] - u[1]) * 0.5 - dy);

      out.push([...p, r, l, lift]);
    }
    return out;
  }

  const coverage = new Float32Array(38400),
    segment = new Float32Array(38400),
    bands = [];
  function band(i) {
    if (!bands[i]) {
      let buf = make(240, 160),
        g = buf.getContext("2d"),
        im = g.createImageData(240, 160);
      bands[i] = { buf, g, im, v: new Uint32Array(im.data.buffer) };
    }
    let b = bands[i];
    b.v.fill(0);
    return b;
  }
  const rgba = new Uint32Array(38400),
    depth = new Float32Array(38400);
  function drawSnake(points, f, alpha = 1) {
    if (points.length < 2) return;
    let { x, y, lift: h } = f;
    let ox = 120 - cam[0],
      oy = 80 - cam[1],
      lo = 160,
      hi = 0,
      xmin = 240,
      xmax = 0;
    rgba.fill(0);
    coverage.fill(2);
    const impactOffset = 154;
    c.save();
    c.globalAlpha = alpha * 0.32;
    c.fillStyle = "#1b3030";
    c.beginPath();
    for (let n = points.length - 1; n >= 0; n--) {
      let [X, Y, r, l] = points[n];
      if (n % 3 === 0 && Y > -72) {
        c.moveTo(X + r + 1, Y);
        c.ellipse(X + 1, Y + 1, r * 0.97, r * 0.61, 0, 0, 2 * PI);
      }
      let P = points[max(0, n - 2)],
        Q = points[min(points.length - 1, n + 2)],
        vx = P[0] - Q[0],
        vy = (P[1] - P[4] - Q[1] + Q[4]) * 1.44,
        inv = 1 / (hypot(vx, vy) || 1);
      vx *= inv;
      vy *= inv;
      let z = Y + oy - points[n][4],
        X0 = X + ox;
      // Rasterize an elliptical sweep. The center depth picks the visible scale at
      // bends. A rounded cap closes the outer edge even at the fastest turns.
      let source = tex;
      let ri = 1 / r,
        rs = r * r;
      let x1 = max(0, Math.ceil(X0 - r)),
        x2 = min(239, floor(X0 + r));
      let y1 = max(0, Math.ceil(z - r * 0.695)),
        y2 = min(159, floor(z + r * 0.695));
      for (let yy = y1; yy <= y2; yy++) {
        if (yy < oy - 85) continue;
        let dy = (yy - z) * 1.44,
          dy2 = dy * dy;
        for (let xx = x1; xx <= x2; xx++) {
          let dx = xx - X0,
            dSq = dx * dx + dy2;
          if (dSq > rs) continue;
          let i = 240 * yy + xx,
            w = dx * vx + dy * vy,
            edge = dSq / rs;
          if (coverage[i] <= edge) continue;
          let tx = clamp(round(l - w), 0, 255),
            v = (-dx * vy + dy * vx) * ri;
          let ty = clamp(round(19.5 + v * 19.5), 0, 39);
          let col = source[tx + (ty << 8)];
          if (
            f.hit > 0 &&
            f.hit < 0.47 &&
            abs(l - impactOffset + f.hit * 325) < 11 &&
            R(tx, ty) > 0.64
          )
            col = hotTex[tx + (ty << 8)];
          if (edge > 0.9) col = 0xff1c110a;
          else if (edge > 0.78) col = 0xff392616;
          else if (abs(w) > 3 && edge > 0.6) col = 0xff553f25;
          rgba[i] = col;
          depth[i] = Y;
          segment[i] = l;
          coverage[i] = edge;
          if (yy < lo) lo = yy;
          if (yy > hi) hi = yy;
          if (xx < xmin) xmin = xx;
          if (xx > xmax) xmax = xx;
        }
      }
    }

    c.fill();
    c.restore();
    // Split only where an actual actor intersects the projected silhouette.
    let levels = [
      ...new Set(actors.map((z) => z[0]).filter((v) => v + oy >= lo - 18 && v + oy <= hi + 22)),
    ].sort((a, b) => a - b);
    let layers = Array.from({ length: levels.length + 1 }, (_, i) => band(i)),
      used = 0;
    for (let y = lo; y <= hi; y++)
      for (let i = y * 240 + xmin; i <= y * 240 + xmax; i++) {
        if (!rgba[i]) continue;
        let k = 0;
        while (k < levels.length && depth[i] >= levels[k]) k++;
        layers[k].v[i] = rgba[i];
        used |= 1 << k;
      }
    layers.forEach(({ g, im, buf }, i) => {
      if (!(used & (1 << i))) return;
      g.putImageData(im, 0, 0, xmin, lo, xmax - xmin + 1, hi - lo + 1);
      let sort = i < levels.length ? levels[i] - 0.001 : levels.length ? levels.at(-1) + 0.001 : y;
      queue(sort, () => {
        c.globalAlpha = alpha;
        c.drawImage(
          buf,
          xmin,
          lo,
          xmax - xmin + 1,
          hi - lo + 1,
          xmin - ox,
          lo - oy,
          xmax - xmin + 1,
          hi - lo + 1,
        );
        c.globalAlpha = 1;
      });
    });
    const { side, hit, ang, st, ko } = f;
    let xx = x + side * 19 * cos(ang),
      yy = y + sin(ang) * 12 + 3;
    c.save();
    c.globalAlpha = alpha;
    ellipse(xx, yy, 21 - 8 * abs(sin(ang)), 7 + 6 * abs(sin(ang)), "#07121a48");
    ellipse(xx, yy, 13, 4, "#07121a47");
    c.restore();
    queue((levels.find((v) => v > y + sin(ang) * 12) ?? (levels.at(-1) ?? y) + 1) - 0.0003, () =>
      at(x, y - h, () => {
        c.globalAlpha = alpha;
        if (T < 71.2) {
          c.globalAlpha *= S(T, 69.32, 69.58);
          let roof = -85 - y + h;
          c.beginPath();
          c.moveTo(-128, roof + 26);
          c.lineTo(-21, roof + 26);
          c.quadraticCurveTo(0, roof - 22, 21, roof + 26);
          c.lineTo(128, roof + 26);
          c.lineTo(128, 200);
          c.lineTo(-128, 200);
          c.closePath();
          c.clip();
        }
        // A dorsal plate, articulated mandible and recessed eyes share one world
        // orientation. Project each vertex to floor space before applying height.
        const D = side * cos(ang),
          E = sin(ang),
          open = f.gape * (0.31 + 0.69 * S(E, -0.86, 0.29)),
          wide = 0.84,
          stretch = 1.34;
        const point = (s, v, z) => [s * D - v * E, (s * E + v * D) / 1.44 - z];
        const plate = (col, rings) => poly(col, ...rings.flatMap((v) => point(...v)));
        const stripe = (col, w, ...vs) => line(col, w, ...vs.flatMap((v) => point(...v)));
        const jawZ = (q) => -0.6 - (open * 5.5 * q) / 37;
        const chin = [
          [3, 0],
          [9, -9],
          [23, -8],
          [33, -5],
          [37, 0],
          [33, 5],
          [23, 8],
          [9, 9],
        ];
        let rim = (scale, z) => chin.map(([s, v]) => [s * scale, v * scale, jawZ(s) + z]);
        plate("#0a121e", rim(1, -2.1));
        plate("#31465f", rim(0.99, -0.7));
        plate("#83adbb", rim(0.97, 0.35));
        plate("#131526", rim(0.94, 1.2));
        if (open > 0.04) {
          plate("#5b2633", rim(0.915, 1.65));
          plate("#210e1b", rim(0.84, 2.25));
          stripe(
            "#a94c41",
            1.7,
            [22, 0, jawZ(22) + 2.5],
            [31, 0, jawZ(31) + 2],
            [35, 0, jawZ(35) + 1.5],
          );
          for (let q of [-1, 1]) {
            plate("#1f1622", [
              [6, q * 7, 0],
              [18, q * 6, jawZ(18) + 1],
              [27, q * 4, 3 + 5 * open],
              [12, q * 7, 6],
            ]);
            stripe("#8e4d43", 1, [16, q * 5, 1], [21, q * 5, 4 + open * 3]);
          }
        }
        const top = (s) => 3.45 + open * (s - 3) * 0.195;
        for (let i = 0; i < 4; i++) {
          let w = i === 0 ? 1 : 0.98;
          plate(
            ["#0c111b", "#193043", "#335470", "#527b8b"][i],
            chin.map(([s, v]) => [s * w, v * w, top(s) - 3.8 + i * 0.95]),
          );
        }
        for (let k of [-1, 1]) {
          if (open > 0.12 && D * k > -0.63) {
            for (let a of [26, 32]) {
              let v = (a === 26 ? 6 : 4) * k,
                z = top(a) - 2,
                deep = (a === 26 ? 4 : 7) * open;
              plate("#ffe3b2", [
                [a - 2, v, z],
                [a + 1.5, v, z],
                [a - 1, v, z - deep],
              ]);
              stripe("#fffcea", 0.95, [a, v, z], [a - 1, v, z - deep * 0.82]);
            }
          }
        }
        c.save();
        c.transform(
          E * wide,
          (-D * wide) / 1.44,
          D * stretch,
          (E / 1.44 - 0.195 * open) * stretch,
          0,
          -top(0),
        );
        c.drawImage(A.jaw, 128, 0, 42, 38, -21, -10, 42, 38);
        c.restore();
        for (let k of [-1, 1]) {
          let s = 15,
            lat = k * 6.7,
            z = top(s) + 0.1;
          let [ex, ey] = point(s, lat, z);
          if (ko > 0.4 || (hit > 0.41 && hit < 0.58))
            stripe("#102136", 2, [s - 3, lat, z], [s + 3, lat, z]);
          else {
            ellipse(ex, ey, 2.4, 1.65, "#21141a");
            rect(ex - 1, ey - 1, 3, 2, "#e88315");
            dot(ex, ey, "#291302");
            dot(ex - 1, ey - 1, "#ffff95");
          }
        }
        if (open > 0.47 && st > -0.25 && st < 0.01) {
          let [mx, my] = point(35, 0, 2);
          ellipse(mx, my, 3, 2, "#7b962d");
          dot(mx, my - 1, "#eff79c");
        }
      }),
    );
  }

  function shadowAt(p, r = 10) {
    const cx = round(p[0]), cy = round(p[1]) - 1;
    for (let y = -3; y <= 3; y++) {
      const half = floor(r * Math.sqrt(1 - (y / 3.5) ** 2));
      for (let x = -half; x <= half; x++)
        if (!((x + y) & 1)) dot(cx + x, cy + y, "#07070dba");
    }
  }
  function makeEffects() {
    const marks = [
      ["...1...", "...2...", "..232..", "1234321", "..232..", "...2...", "...1..."],
      [
        "....1....",
        "....2....",
        ".1.232...",
        "..233321.",
        ".1234432.",
        "..233321.",
        "..1232.1.",
        "...12....",
        "....1....",
      ],
      [
        "......1.....",
        "..1..12.....",
        "...1122.....",
        "...22231..1.",
        ".1223333221.",
        "..2344432...",
        "..1234433211",
        "..1223321...",
        ".21.222.1...",
        "....12...1..",
        "....1.......",
      ],
      [
        ".........1....",
        "........12....",
        "..1....122....",
        "...21.12321...",
        "...12223322...",
        "111223344321..",
        "..12234444321.",
        "...12344433221",
        "...122333211..",
        "..11.23221....",
        ".1...122..1...",
        ".....12....1..",
        ".....1........",
      ],
    ];
    A.fx = [
      ["#a52e26", "#f16c38", "#ffb880", "#fff5dc"],
      ["#db7b17", "#fab719", "#ffe96b", "#fffcea"],
    ].map((colors) =>
      marks.map((rows) =>
        layer(rows[0].length, rows.length, () =>
          rows.forEach((r, y) =>
            [...r].forEach((v, x) => {
              if (v !== ".") dot(x, y, colors[v - 1]);
            }),
          ),
        ),
      ),
    );
    A.dialog = new Map();
  }
  function spark(x, y, r, fire = true) {
    let i = r < 3 ? 0 : r < 6 ? 1 : 2 + (floor(T * 13) % 2),
      im = A.fx[+fire][i];
    let w = max(3, round(r * 1.78));
    sprite(im, x - w / 2, y - w / 2, w, w);
  }

  function box(x, y, w, h, col = "#161520") {
    for (let [i, f] of ["#1a171a", "#fffceb", "#8e887d", col].entries()) {
      c.fillStyle = f;
      c.beginPath();
      c.roundRect(x + i, y + i, w - 2 * i, h - 2 * i, 4 - i * 0.6);
      c.fill();
    }
  }
  // Each symbol is painted at its native pixel size. Only the rim casts a shadow.
  function stamp(x, y, rows, colors) {
    for (let j = 0; j < rows.length; j++)
      for (let i = 0; i < rows[j].length; i++) {
        let v = colors[rows[j][i]];
        if (v) dot(x + i, y + j, v);
      }
  }
  function jewel(x, y, w, h) {
    const panel = (k, light, dark, fill) => {
      let a = x + k,
        b = y + k,
        d = w - 2 * k,
        e = h - 2 * k;
      rect(a + 2, b, d - 4, 1, light);
      rect(a + 2, b + e - 1, d - 4, 1, dark);
      rect(a + 1, b + 1, d - 2, e - 2, fill);
      rect(a, b + 2, 1, e - 4, light);
      rect(a + d - 1, b + 2, 1, e - 4, dark);
      dot(a + 1, b + 1, light);
      dot(a + d - 2, b + 1, light);
      dot(a + 1, b + e - 2, dark);
      dot(a + d - 2, b + e - 2, dark);
    };
    panel(0, "#100e19", "#0d0a11", "#110f16");
    panel(1, "#fff8d9", "#736964", "#d3b684");
    panel(2, "#786344", "#f1ddb0", "#302c3b");
    panel(3, "#161523", "#443847", "#1c1a2c");
    rect(x + 4, y + 4, w - 8, 4, "#252338");
    rect(x + 3, y + 1, 4, 1, "#fffdf2");
  }
  const maxHealth = 5;
  function makeHud() {
    const skin = {
      w: "#fff4d3",
      t: "#ac5943",
      s: "#e8905d",
      l: "#ffc489",
      r: "#8d2428",
      y: "#ffc453",
      a: "#641c24",
    };
    // One LCD pixel per cell. The face and the meter float on the scene.
    const portrait = [
      ".......iiiiiii...ii...",
      ".....iiihhhhhhiiihiii.",
      "...iiihhHhhhhhhhhhhi..",
      "..iihhHHHHhhhhhHhhhii.",
      ".iihhHHhhhhhhhhhhhhhi.",
      ".ihhHHhhhhhhshtlhhhhi.",
      "iihHhhhhhhhtlhllshhhii",
      "ihhhhhhhihiLsrtLLshi..",
      "ihhhhhhiitshLrrlLthii.",
      "ihhhhhiitmmmtLlmmiih..",
      ".ihhhiitiiiiittiiiit..",
      ".ihttiitLwwiitihwiLi..",
      ".ihlssitLwgitltigwli..",
      "..itsmitlsstllttllti..",
      "...immstiiitllstiiit..",
      "....iitsslllsstllst...",
      "......itsslllllllt....",
      ".....iittssstttlsi....",
      "....iaaymtsslllsi.....",
      "...iaaryymttssmi......",
      "..iiaaaaryimmii.......",
      ".....iiiiii...........",
    ];
    const face = {
      i: "#100c15", h: "#201b29", H: "#393041", m: "#693637",
      t: "#a65740", s: "#de8859", l: "#ffc38b", L: "#ffe1ae",
      w: "#fffae0", g: "#39826d", r: "#af3226", a: "#691a24", y: "#eb9b41",
    };
    A.spells = [0, 1].map((fire) =>
      layer(43, 21, () => {
        jewel(0, 0, 21, 21);
        jewel(22, 0, 21, 21);
        if (fire) {
          stamp(
            5,
            3,
            [
              "...yyyyy...",
              "...tssst...",
              "..whhhhhl..",
              "...lhhhu...",
              "...lhhhu...",
              "..whhhhhu..",
              ".whhhhuhhu.",
              "lhbbwwbbbhh",
              "lwdbbbbbbdh",
              "lwdbbybbbdh",
              "lhdbbbbvvdh",
              "lhvvbbvvvdh",
              ".hhvdddddh.",
              "..ulllllu..",
            ],
            {
              ...skin,
              b: "#7871fc",
              v: "#5742ba",
              d: "#322574",
              h: "#393963",
              u: "#a7b4ed",
              l: "#ccdfff",
            },
          );
          stamp(
            26,
            3,
            [
              "......t......",
              "......rt.....",
              ".....trr.....",
              "....trsr..t..",
              "...trsyyr.rr.",
              "..trsyyysrrr.",
              ".rrsyyyysrsr.",
              ".rsyywyysyysr",
              "rsyywwyywyyyr",
              "rsywwwwwwwysr",
              "rsywwwwwwyysr",
              ".rsywwwwyysr.",
              "..rrsyyyssr..",
              "....rrrrr....",
            ],
            { r: "#ae3014", s: "#f46717", y: "#ffbc10", w: "#fff3ac", t: "#ed861f" },
          );
        } else {
          stamp(
            4,
            4,
            [
              "..........w..",
              ".........wyw.",
              "........sw...",
              ".......sy....",
              "......sy.....",
              ".....sy......",
              "....sy.......",
              "...sy........",
              "..yu.........",
              ".ty..........",
              "sy...........",
              "t............",
            ],
            { ...skin, u: "#765134" },
          );
          stamp(
            26,
            4,
            [
              "........ll...",
              ".......lst...",
              "......lst.ll.",
              ".....lst.ls..",
              "....llslls...",
              "...lllsst..ls",
              "..llsllsslls.",
              "..lsllsssst..",
              ".tssssssst...",
              ".stsssstt....",
              "rrstttt......",
              "yrrt.........",
              "ayy..........",
            ],
            skin,
          );
        }
      }),
    );
    // Each charge has a pale keyline and a one-pixel cast shadow.
    const charge = [
      ".............ii..",
      "............iwwi.",
      "...........iwhhwi",
      "..........iwhhrwi",
      ".........iwhhrdwi",
      "....ii...iwhrrwi.",
      "...iwwi.iwhrrdwi.",
      "..iwhhwiwhrrdwi..",
      "..iwhrwhhrrdwi...",
      ".iwhrrhhrrdwi....",
      ".iwrdrrrrdwi.....",
      "iwrwwdrrdwi......",
      "iwwiiwddwi.......",
      "iwi..iwwi........",
      ".i....ii.........",
    ];
    const full = { i: "#180f19", w: "#fff1cf", h: "#e35532", r: "#b4301f", d: "#75202a" };
    const empty = { i: "#110f19", w: "#8e8074", h: "#51403f", r: "#332831", d: "#231b29" };
    A.health = Array.from({ length: maxHealth + 1 }, (_, hp) =>
      layer(98, 22, () => {
        stamp(0, 0, portrait, face);
        for (let i = 0; i < maxHealth; i++) {
          const x = 22 + i * 14;
          stamp(x, 4, charge, { i: full.i, w: full.i });
          stamp(x, 3, charge, i < hp ? full : empty);
        }
      }),
    );
  }
  function hud(boss, hp, q, fire = true) {
    sprite(A.health[hp], 2, 1);
    sprite(A.spells[+fire], 195, 1);
    jewel(224, 24, 13, 53);
    let n = round(45 * q);
    for (let i = 0; i < 5; i++)
      rect(228 + i, 73 - n, 1, n, ["#a4331a", "#ed611b", "#ffe38d", "#ffb121", "#eb5011"][i]);
    for (let j of [39, 50, 61]) {
      dot(226, j, "#ffdda1");
      dot(234, j, "#ffdda1");
    }
    if (boss >= 0) {
      jewel(5, 145, 83, 12);
      for (let [i, col] of ["#d6eda0", "#a8d76a", "#79ae4b", "#42753a"].entries())
        rect(9, 149 + i, round(75 * boss), 1, col);
    }
  }

  const route = [
    [0, -9, 520],
    [20, -9, 520],
    [20.85, -55, 490],
    [21.55, -65, 466],
    [22.25, -56, 446],
    [22.8, -32, 431],
    [24.4, -32, 431],
    [25.85, 40, 408],
    [26.55, 54, 388],
    [27.18, 42, 361],
    [28.45, -40, 336],
    [29.12, -67, 319],
    [29.9, -65, 297],
    [31.3, -65, 297],
    [32.15, -17, 274],
    [33.2, 28, 257],
    [33.85, 39, 230],
    [34.46, 16, 212],
    [35.23, 1, 192],
    [36, 0, 161],
    [37, 0, 144],
    [40.8, 0, 144],
    [42.54, 0, 91],
    [43.18, 0, 90],
    [45, -44, 62],
    [47, -48, 55],
    [50, -48, 55],
    [51, -30, 59],
    [53, -30, 59],
    [55, -11, 36],
    [57, -11, 36],
    [59, -45, 23],
    [61, -45, 23],
    [63, -26, 50],
    [65, -26, 50],
    [67, 1, 12],
    [113, -6, 52],
    [114.9, -64, 62],
    [116, -64, 62],
    [118, -26, 31],
    [120, -48, 52],
    [123, -48, 52],
    [125, -36, 58],
    [126, -36, 58],
    [128, 0, 86],
    [130, 0, 95],
    [155, 0, 95],
  ];

  const shots = [
    [23.9, 0],
    [30.85, 0],
    [78.6, 1],
    [82.95, 1],
    [87.36, 0],
    [92.5, 1],
    [97.64, 1],
    [102.94, 1],
    [107.37, 0],
    [111.49, 1],
  ];
  const spit = [76.12, 80.42, 85.53, 90.05, 94.46, 100.1, 104.65],
    rocks = [79.6, 90.6, 99, 105.1, 109.2];
  const gin = [-80, 64],
    book = [-50, 32],
    tom = [
      [48, -50, 32],
      [50, -50, 32],
      [52, 5, 12],
      [54, 5, 12],
      [57, 32, 32],
      [59.2, 32, 32],
      [62, 7, 10],
      [64, 7, 10],
      [66, 19, 9],
      [114, 19, 9],
      [116, -50, 32],
    ],
    girl = [
      [0, ...gin],
      [123.8, ...gin],
      [125.1, -61, 59],
      [126.4, -61, 59],
      [128.6, -21, 83],
      [130, -20, 95],
    ];
  const words = [
    [37.6, 40.45, 0, "Open...", "Let me through."],
    [46.8, 49.7, 0, "Ginny! Can you hear me?"],
    [50.45, 54.3, 1, "She told my diary everything.", "Even how to bring you here."],
    [55, 58.4, 0, "Tom Riddle?", "Get away from her!"],
    [59, 62.3, 1, "Her strength is mine now.", "Listen, Harry."],
    [62.6, 65.8, 1, "The Chamber is open.", "The Basilisk can hear you."],
    [114.7, 117.2, 1, "The ink... it’s fading!"],
    [120.7, 123.3, 2, "Harry? Is it really over?"],
    [123.6, 126.65, 0, "It’s over, Ginny.", "Let’s get you home."],
  ];
  // Hermite splines round moving corners without adding a pause at every marker.
  const tracks = new Map();
  function raw(track, t, i) {
    const a = track[i - 1],
      b = track[i],
      l = b[0] - a[0],
      s = u(t, a[0], b[0]),
      p = track[i - 2] || a,
      n = track[i + 1] || b;
    if (a[1] === b[1] && a[2] === b[2]) return [a[1], a[2]];
    const rate = (v, w, j) => (w[j] - v[j]) / (w[0] - v[0] || 1);
    return [1, 2].map((j) => {
      const tangent = (a, b) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b));
      let v = rate(a, b, j),
        m = tangent(rate(p, a, j), v),
        d = tangent(v, rate(b, n, j));
      return mix(a[j], b[j], smooth(s)) + l * s * (1 - s) * (m * (1 - s) - d * s);
    });
  }
  function buildMotion() {
    for (let track of [route, tom, girl]) {
      // The camera only samples story time through 130s. Once a track
      // ends it holds its last pose. Keep double precision for stride cues.
      const end = Math.ceil(min(130, track.at(-1)[0]) * 60);
      const list = new Float64Array((end + 1) * 3);
      let last = raw(track, 0, 1), r = 0, span = 1;
      for (let i = 0; i <= end; i++) {
        const t = i / 60;
        while (span < track.length - 1 && track[span][0] < t) span++;
        const p = raw(track, t, span);
        r += hypot(p[0] - last[0], 1.65 * (p[1] - last[1]));
        list[3 * i] = p[0];
        list[3 * i + 1] = p[1];
        list[3 * i + 2] = r;
        last = p;
      }
      tracks.set(track, list);
    }
    choreograph();
  }
  function point(track, t, j) {
    const a = tracks.get(track);
    const i = clamp(t * 60, 0, a.length / 3 - 1);
    const n = floor(i);
    const offset = 3 * n + j;
    return i === n ? a[offset] : mix(a[offset], a[offset + 3], i - n);
  }
  function path(track, t) {
    return [point(track, t, 0), point(track, t, 1)];
  }
  function stride(track, t) {
    return point(track, t, 2);
  }
  function gait(
    track,
    t,
    aimAt,
    prep = 0,
    arm = 0,
    kneel = 0,
    kind = 0,
    alpha = 1,
    measure = false,
  ) {
    let p = path(track, t),
      a = path(track, t - 0.18),
      b = path(track, t + 0.23),
      speed = (stride(track, t + 0.09) - stride(track, t - 0.09)) / 0.18;
    let dir = atan2((b[1] - a[1]) * 1.65, b[0] - a[0]),
      aim = atan2((aimAt[1] - p[1]) * 1.45, aimAt[0] - p[0]);
    let moving = speed > 4;
    if (track === route && t >= 69 && t < 71.55 && moving) {
      let backwards = cos(dir - aim) < -0.4;
      if (backwards)
        return person(
          ...p,
          dir + PI,
          "walk",
          (-stride(track, t) * PI) / stepDistance,
          kind,
          arm,
          kneel,
          alpha,
          measure,
        );
    }
    // Let a trailing step settle before turning toward the dialogue partner.
    if (!moving && !prep && kneel < 0.08) {
      let prev = path(track, t - 0.38),
        prior = atan2(1.65 * (p[1] - prev[1]), p[0] - prev[0]);
      let w = S(stride(track, t) - stride(track, t - 0.38), 0.05, 1.9);
      aim += w * atan2(sin(prior - aim), cos(prior - aim));
    }
    if (!moving || prep || kneel > 0.18) dir = aim;

    let pose = "idle";
    if (prep) pose = "cast";
    else if (moving) pose = speed > 48 ? "run" : speed > 32 ? "jog" : "walk";
    else if (kneel > 0.08) pose = "reach";
    return person(...p, dir, pose, (stride(track, t) * PI) / stepDistance, kind, arm, kneel, alpha, measure);
  }
  function follow(t) {
    let [x, y] = path(route, t);
    if (t < 42.82) {
      let v = S(t, 35, 37);
      return [
        clamp(x * 0.7, -39, 39),
        mix(y - 12 - 10 * S(t, 21.5, 20), 123, v) - 22 * S(t, 40.65, 42.65),
      ];
    }
    let fx = clamp(x * 0.59 - 4, -29, 29),
      fy = clamp(y * 0.43 - 10, -34, 27);
    if (t >= 69 && t < 116) {
      let a = battleCamera(t),
        v = S(t, 69, 71.9) * S(t, 116, 112);
      fx = mix(fx, a[0], v);
      fy = mix(fy, a[1], v);
    }
    let talk = S(t, 43.5, 45.8) * S(t, 66.76, 65.15);
    fx = mix(fx, -22, talk);
    fy = mix(fy, 46 - 6 * S(t, 49.5, 52), talk);
    let look = S(t, 65.84, 68.45) * S(t, 73.6, 69.25);
    fx = mix(fx, 0, look);
    fy = mix(fy, -56, look);
    const cutaway = S(t, 112.18, 114.58);
    fx = mix(fx, -28, cutaway);
    fy = mix(fy, 43, cutaway);
    let rescue = S(t, 116.3, 119.94);
    return [mix(fx, clamp(x + 3, -29, 29), rescue), mix(fy, y - 12, rescue)];
  }

  // The free framing, before it is snapped to the 240 × 160 grid.
  function framing(t) {
    const a = follow(t - 0.19),
      b = follow(t),
      d = follow(t + 0.19);
    const out = [0, 1].map((i) => (a[i] + 2 * b[i] + d[i]) * 0.25);
    // During the fight the framing follows the serpent's head, which
    // wobbles by less than a pixel. A wider binomial window keeps that
    // wobble from flipping the whole room between two pixels.
    const wide = S(t, 68, 69.5) * S(t, 117, 115.5);
    if (wide > 0) {
      const e = follow(t - 0.38),
        g = follow(t + 0.38);
      for (const i of [0, 1])
        out[i] = mix(out[i], (e[i] + 4 * a[i] + 6 * b[i] + 4 * d[i] + g[i]) / 16, wide);
    }
    return t < 42.82
      ? [clamp(out[0], -39, 39), clamp(out[1], 65, 499)]
      : [clamp(out[0], -29, 29), clamp(out[1], -56, 102)];
  }
  // Rounding the hero and the framing separately made the hero shake a
  // pixel against the room whenever the two snapped on different frames.
  // Bake one whole-pixel camera per 60 Hz tick instead: it moves at most a
  // pixel per tick unless the framing cuts, prefers to step together with
  // the hero, and resists turning straight back. Each time maps to one
  // stored value, so scrubbing either way shows the same frame.
  const camRate = 60,
    camFrom = 20,
    camTo = 130,
    camTicks = (camTo - camFrom) * camRate + 1,
    camTrack = new Int16Array(camTicks * 2),
    // Marks steps taken together with the hero, per axis.
    camWithHero = new Uint8Array(camTicks * 2);
  let baked = 0,
    camState;
  function bakeCamera(end = camTicks) {
    end = min(end, camTicks);
    for (; baked < end; baked++) {
      const s = camFrom + baked / camRate,
        target = framing(s),
        now = path(route, s).map(round),
        before = path(route, s - 1 / camRate).map(round);
      camState ??= { cam: target.map(round), dir: [0, 0], at: [-9, -9] };
      const { cam, dir, at } = camState;
      for (const i of [0, 1]) {
        const d = target[i] - cam[i],
          sign = d > 0 ? 1 : -1,
          far = abs(d);
        const withHero = now[i] - before[i] === sign;
        let move = 0;
        if (far >= 2.5) move = sign * floor(far - 0.5);
        else {
          const turning = dir[i] && sign !== dir[i] && s - at[i] < 0.2;
          if (far > (turning ? 1.25 : withHero ? 0.4 : 1.2)) move = sign;
        }
        if (move) {
          cam[i] += move;
          dir[i] = sign;
          at[i] = s;
        }
        camTrack[baked * 2 + i] = cam[i];
        camWithHero[baked * 2 + i] = move === sign && withHero ? 1 : 0;
      }
    }
    return baked === camTicks;
  }
  function camera(t) {
    const x = (clamp(t, camFrom, camTo) - camFrom) * camRate,
      k = Math.ceil(x - 1e-7);
    if (k >= baked) bakeCamera(k + 1);
    if (k === 0) return [camTrack[0], camTrack[1]];
    let hero, step;
    return [0, 1].map((i) => {
      const was = camTrack[(k - 1) * 2 + i],
        next = camTrack[k * 2 + i];
      if (was === next) return next;
      // A step shared with the hero lands on the hero's own frame at any
      // refresh rate. Others switch halfway between ticks.
      if (!camWithHero[k * 2 + i]) return x - (k - 1) >= 0.5 ? next : was;
      hero ??= path(route, t);
      step ??= path(route, camFrom + k / camRate);
      return round(hero[i]) === round(step[i]) ? next : was;
    });
  }
  const events = shots.map(([s, fire], i) => ({
    s,
    fire,
    hit: s + 0.44,
    boss: i >= 2,
    mark: i === 0 ? [4, 410] : [-39, 276],
  }));
  const bossEvents = events.filter((e) => e.boss);
  const wounds = [90.05, 100.1].map((t) => t + 1.25);
  const shifts = pace.slice(4, -1).filter((_, i) => i % 2 === 0 && _[0] < 111);
  const bites = [73.5, 86.56, 95.6, 108.58];
  const leaps = bites.map((t) => t + 0.025);
  const airHalfTime = 0.21, leapHalfTime = 0.36;
  function nearEvent(list, t) {
    let e = list[0];
    for (let q of list) if (abs(q - t) < abs(e - t)) e = q;
    return t - e;
  }
  function pulse(x, a, b, c, d) {
    return S(x, a, b) * S(x, d, c);
  }
  const impactTimes = bossEvents.map((e) => e.hit);
  function action(t) {
    const st = nearEvent(spit, t),
      bt = nearEvent(bites, t),
      hit = nearEvent(impactTimes, t),
      ko = S(t, 111.93, 113.3);
    const wind = pulse(bt, -0.9, -0.42, -0.32, -0.06),
      snap = pulse(bt, -0.33, -0.02, 0.07, 0.44),
      sp = pulse(st, -0.82, -0.18, 0.055, 0.79),
      hurt = pulse(hit, 0, 0.11, 0.15, 0.61);
    let s = rail(t) - 33,
      [x, y] = bodyPoint(s, t, 0);
    const lift =
      3 +
      1.9 * wind +
      1.55 * sp +
      0.92 * hurt +
      4.5 * pulse(t, 69.2, 69.88, 70.4, 71.52) -
      1.5 * ko;
    const heading = (r, k) => {
      let p = bodyPoint(r - 18, k, 18),
        q = bodyPoint(r + 24, k, 0);
      return atan2(1.44 * (q[1] - p[1]), q[0] - p[0]);
    };
    const turn = (a, b) => atan2(sin(b - a), cos(b - a));
    let neck = heading(s, t);
    const windup = pulse(st, -1.23, -0.12, 0.085, 1.14);
    let motion = neck;
    for (let dt of [-0.36, -0.18, 0.18, 0.36]) {
      let k = t + dt;
      motion += turn(neck, heading(rail(k) - 33, k)) * (abs(dt) > 0.25 ? 0.115 : 0.23);
    }
    let theta = motion;
    if (windup > 0) {
      const target = path(route, t - st + 0.23),
        base = rail(t - st) - 33;
      const [px, py] = bodyPoint(base, t - st, 0),
        rel = turn(heading(base, t - st), atan2(1.44 * (target[1] - py - 5), target[0] - px));
      const demand = turn(motion, atan2(1.44 * (target[1] - y - 5), target[0] - x));
      let d = rel + turn(rel, demand);
      theta += clamp(d, -1.04, 1.04) * windup;
    }
    const ax = 12 * (cos(theta) - cos(neck)),
      ay = (12 / 1.44) * (sin(theta) - sin(neck));
    x += ax;
    y += ay;
    let side = cos(theta) < 0 ? -1 : 1,
      ang = atan2(sin(theta), abs(cos(theta)));
    let hd = ang < -0.7 || ang > 1.09 ? 2 : abs(ang) > 0.48 ? 1 : 0;
    const ref = [0.038, 0.36, PI / 2][hd];
    let vx = 38 * cos(ang),
      vy = 26 * sin(ang),
      rot = atan2(vy, vx) - ref,
      stretch = hypot(vx, vy) / [44, 36.1, 26][hd];
    let gape = max(
      pulse(t, 69.82, 70.2, 70.94, 71.44),
      pulse(bt, -0.48, -0.2, 0.02, 0.164),
      pulse(st, -0.39, -0.13, 0.05, 0.33),
      pulse(t, 111.93, 112.16, 112.56, 112.99),
    );
    const jaw = round(gape * 3),
      mouth = [x + side * vx * 0.94, y - lift + vy * 0.94 - 1.8],
      skull = [x + side * vx * 0.51, y - lift + vy * 0.51 - 4];
    return {
      x,
      y,
      s,
      ax,
      ay,
      lift,
      gape,
      side,
      hd,
      rot,
      stretch,
      ref,
      jaw,
      ang,
      skull,
      mouth,
      snap,
      sp,
      wind,
      hurt,
      hit,
      bt,
      st,
      ko,
    };
  }
  const chaseTrack = [
    [69.0, 1.0, 12.0],
    [69.2, -5.37, 10.55],
    [69.4, -10.99, 9.9],
    [69.6, -15.78, 9.96],
    [69.8, -19.69, 10.63],
    [70.0, -22.63, 11.83],
    [70.2, -24.57, 13.42],
    [70.4, -25.59, 15.19],
    [70.6, -25.81, 16.91],
    [70.8, -25.31, 18.43],
    [71.0, -24.14, 19.72],
    [71.2, -22.33, 20.78],
    [71.4, -19.96, 21.69],
    [71.6, -17.08, 22.56],
    [71.8, -13.84, 23.52],
    [72.0, -10.48, 24.69],
    [72.2, -7.19, 26.32],
    [72.4, -4.0, 29.0],
    [72.6, -0.91, 33.39],
    [72.8, 1.28, 38.7],
    [73.0, 1.01, 42.73],
    [73.2, -2.5, 43.51],
    [73.4, -6.72, 40.24],
    [73.6, -8.39, 32.47],
    [73.8, -6.35, 21.68],
    [74.0, -1.55, 11.23],
    [74.2, 4.88, 3.77],
    [74.4, 11.4, -1.25],
    [74.6, 16.43, -5.14],
    [74.8, 19.4, -8.44],
    [75.0, 20.8, -10.87],
    [75.2, 21.11, -12.25],
    [75.4, 20.61, -12.87],
    [75.6, 19.56, -13.15],
    [75.8, 17.91, -12.97],
    [76.0, 15.39, -11.74],
    [76.2, 11.76, -8.99],
    [76.4, 7.12, -4.71],
    [76.6, 1.63, 0.92],
    [76.8, -4.0, 7.33],
    [77.0, -8.57, 13.52],
    [77.2, -11.16, 18.65],
    [77.4, -12.15, 22.45],
    [77.6, -12.24, 24.84],
    [77.8, -11.93, 26.0],
    [78.0, -11.56, 26.4],
    [78.2, -11.34, 26.49],
    [78.4, -11.23, 26.5],
    [78.6, -11.11, 26.59],
    [78.8, -11.07, 26.65],
    [79.0, -11.39, 26.29],
    [79.2, -12.27, 25.15],
    [79.4, -13.45, 23.25],
    [79.6, -14.56, 20.69],
    [79.8, -15.57, 17.83],
    [80.0, -16.77, 15.34],
    [80.2, -18.25, 13.63],
    [80.4, -19.22, 12.27],
    [80.6, -18.65, 10.6],
    [80.8, -15.51, 8.03],
    [81.0, -8.77, 4.07],
    [81.2, 1.69, -1.33],
    [81.4, 12.43, -6.47],
    [81.6, 19.22, -9.25],
    [81.8, 21.17, -9.4],
    [82.0, 20.63, -8.38],
    [82.2, 19.72, -7.49],
    [82.4, 18.92, -6.9],
    [82.6, 18.27, -6.52],
    [82.8, 17.85, -6.28],
    [83.0, 17.73, -6.18],
    [83.2, 17.8, -6.14],
    [83.4, 17.34, -5.98],
    [83.6, 15.48, -5.47],
    [83.8, 11.75, -4.79],
    [84.0, 6.07, -4.54],
    [84.2, -1.22, -5.01],
    [84.4, -8.18, -5.23],
    [84.6, -12.52, -3.92],
    [84.8, -13.12, -0.47],
    [85.0, -10.05, 5.12],
    [85.2, -3.72, 12.34],
    [85.4, 4.1, 18.76],
    [85.6, 11.06, 21.66],
    [85.8, 12.61, 21.79],
    [86.0, 6.68, 22.21],
    [86.2, -5.94, 24.41],
    [86.4, -18.71, 26.56],
    [86.6, -24.82, 26.54],
    [86.8, -23.17, 24.25],
    [87.0, -18.29, 21.5],
    [87.2, -14.75, 19.96],
    [87.4, -14.24, 19.57],
    [87.6, -14.73, 19.51],
    [87.8, -15.43, 19.28],
    [88.0, -17.29, 18.11],
    [88.2, -20.82, 15.46],
    [88.4, -24.82, 11.8],
    [88.6, -27.66, 7.81],
    [88.8, -28.49, 4.12],
    [89.0, -27.24, 1.2],
    [89.2, -24.02, -0.63],
    [89.4, -19.44, -1.71],
    [89.6, -14.27, -2.55],
    [89.8, -9.75, -3.33],
    [90.0, -7.55, -3.88],
    [90.2, -8.63, -4.04],
    [90.4, -11.03, -3.75],
    [90.6, -12.1, -2.97],
    [90.8, -11.04, -1.86],
    [91.0, -8.88, -0.73],
    [91.2, -6.61, 0.12],
    [91.4, -4.76, 0.64],
    [91.6, -3.75, 0.82],
    [91.8, -3.58, 0.76],
    [92.0, -3.84, 0.62],
    [92.2, -4.15, 0.52],
    [92.4, -4.35, 0.45],
    [92.6, -4.36, 0.34],
    [92.8, -4.47, 0.51],
    [93.0, -5.33, 1.59],
    [93.2, -7.39, 4.01],
    [93.4, -10.15, 7.2],
    [93.6, -12.85, 10.36],
    [93.8, -14.93, 13.21],
    [94.0, -16.01, 16.01],
    [94.2, -15.7, 19.09],
    [94.4, -13.53, 23.06],
    [94.6, -9.03, 28.51],
    [94.8, -2.22, 34.89],
    [95.0, 6.37, 40.39],
    [95.2, 15.85, 43.38],
    [95.4, 23.89, 43.08],
    [95.6, 27.91, 38.94],
    [95.8, 27.53, 32.03],
    [96.0, 24.58, 24.97],
    [96.2, 20.83, 20.0],
    [96.4, 17.49, 17.46],
    [96.6, 15.6, 17.17],
    [96.8, 15.24, 18.42],
    [97.0, 15.53, 19.93],
    [97.2, 15.73, 20.7],
    [97.4, 15.79, 20.9],
    [97.6, 15.82, 20.99],
    [97.8, 15.92, 21.09],
    [98.0, 16.13, 20.99],
    [98.2, 16.53, 20.53],
    [98.4, 17.12, 19.83],
    [98.6, 17.91, 19.09],
    [98.8, 18.47, 18.44],
    [99.0, 18.01, 17.98],
    [99.2, 16.02, 17.75],
    [99.4, 13.31, 17.78],
    [99.6, 10.97, 18.03],
    [99.8, 9.56, 18.45],
    [100.0, 9.13, 18.97],
    [100.2, 9.56, 19.45],
    [100.4, 10.19, 19.62],
    [100.6, 10.22, 19.18],
    [100.8, 9.3, 17.99],
    [101.0, 7.5, 16.12],
    [101.2, 5.19, 13.7],
    [101.4, 3.78, 10.99],
    [101.6, 4.9, 8.31],
    [101.8, 8.35, 5.99],
    [102.0, 12.12, 4.37],
    [102.2, 14.57, 3.67],
    [102.4, 15.79, 3.55],
    [102.6, 16.34, 3.56],
    [102.8, 16.57, 3.51],
    [103.0, 16.67, 3.48],
    [103.2, 16.61, 3.44],
    [103.4, 15.61, 2.93],
    [103.6, 12.71, 1.35],
    [103.8, 8.12, -1.19],
    [104.0, 3.21, -3.93],
    [104.2, -0.79, -6.19],
    [104.4, -3.22, -7.54],
    [104.6, -3.6, -7.66],
    [104.8, -1.66, -6.38],
    [105.0, 2.67, -3.69],
    [105.2, 9.25, 0.3],
    [105.4, 16.95, 4.87],
    [105.6, 24.46, 9.2],
    [105.8, 30.92, 12.65],
    [106.0, 35.91, 14.81],
    [106.2, 39.2, 15.44],
    [106.4, 41.04, 15.11],
    [106.6, 41.85, 14.56],
    [106.8, 42.05, 14.19],
    [107.0, 42.15, 14.09],
    [107.2, 42.42, 14.24],
    [107.4, 42.37, 14.13],
    [107.6, 41.25, 13.22],
    [107.8, 38.11, 11.72],
    [108.0, 35.21, 11.63],
    [108.2, 31.53, 14.52],
    [108.4, 28.42, 19.91],
    [108.6, 29.22, 27.43],
    [108.8, 32.69, 35.4],
    [109.0, 33.24, 41.0],
    [109.2, 28.55, 42.83],
    [109.4, 22.28, 41.87],
    [109.6, 13.58, 38.17],
    [109.8, 6.13, 33.5],
    [110.0, 6.29, 30.1],
    [110.2, 17.86, 29.59],
    [110.4, 34.05, 30.99],
    [110.6, 45.72, 32.69],
    [110.8, 50.09, 33.93],
    [111.0, 50.76, 34.8],
    [111.2, 50.88, 35.41],
    [111.4, 50.77, 35.86],
    [111.6, 50.03, 36.28],
    [111.8, 48.28, 36.77],
    [112.0, 45.12, 37.46],
  ];
  route.splice(
    0,
    route.length,
    ...route.filter((p) => p[0] < 69),
    ...chaseTrack,
    ...route.filter((p) => p[0] >= 113),
  );
  function battleCamera(t) {
    const f = action(t),
      p = path(route, t),
      e = bossEvents.find((e) => abs(t - e.hit) < 1.6);
    const target = e ? blend(f.skull, e.mark, 0.68 * S(abs(t - e.hit), 1.6, 0.4)) : f.skull;
    let cx = 0.24 * p[0] + 0.17 * target[0],
      cy = 0.29 * p[1] + 0.19 * target[1] - 6;
    let head = f.skull,
      low = min(head[1] - 13, f.mouth[1] - 7, f.y - 15),
      high = max(head[1] + 11, f.mouth[1] + 6);
    let fy = clamp(cy, high - 58, min(low + 57, p[1] + 15));
    return [
      clamp(
        clamp(cx, max(head[0] + 16, f.mouth[0] + 6) - 99, min(head[0] - 15, f.mouth[0] - 6) + 116),
        -22,
        22,
      ),
      clamp(fy, -30, 18),
    ];
  }
  function fighters(t, f, beat, age, fire, mark, q) {
    let hop = nearEvent(leaps, t),
      air = u(hop, -airHalfTime, airHalfTime),
      jump = 4 * air * (1 - air),
      leaping = abs(hop) < leapHalfTime;
    let hurt = nearEvent(wounds, t),
      stun = pulse(hurt, 0, 0.08, 0.16, 0.44),
      x = hero[0],
      y = hero[1];
    let pre = !!beat && age >= -0.57 && age < 0.415,
      flash = age >= -0.09 && age <= 0.15;
    let p = path(route, t - 0.14),
      d = path(route, t + 0.14),
      sign = d[0] > p[0] ? 1 : -1;
    queue(y, () => {
      shadowAt(hero, 10 - jump * 3);
      if ((leaping && abs(hop) > 0.18 && abs(hop) < 0.29) || stun > 0.2) {
        for (let i = 0; i < 7; i++) {
          let r = R(i, 10);
          rect(
            x - sign * (4 + 17 * r),
            y + R(i, 7) * 4 - sin(i + T * 18) * 2,
            2,
            1,
            i % 2 ? "#708271" : "#c0cdb1",
          );
        }
      }
      c.save();
      let brace = pulse(f.bt, -0.7, -0.46, -0.38, -0.17),
        wand;
      const dodge = abs(f.bt) < 1 ? action(t - f.bt).skull : f.skull;
      if (stun > 0.05) {
        if (floor(t * 20) % 2) c.globalAlpha = 0.72;
        wand = duelPose(hero, f.skull, "hurt", stun);
      } else if (leaping) {
        c.translate(0, -round(11 * jump));
        wand = duelPose(hero, dodge, "jump", u(hop, -leapHalfTime, leapHalfTime));
      } else if (pre) {
        wand = duelPose(hero, mark, "cast", S(age, -0.245, -0.01) * S(age, 0.395, 0.14));
      } else if (brace > 0.05) {
        wand = duelPose(hero, dodge, "brace", brace);
      } else wand = gait(route, t, mark);
      if (pre && age < 0 && stun < 0.05 && !leaping) {
        spark(...wand, 2 + q * 4, fire);
        for (let i = 0; i < 4; i++) {
          let a = i * 1.57 + t * 6,
            r = 2 + 8 * (1 - q);
          dot(wand[0] + cos(a) * r, wand[1] + sin(a) * r, fire ? "#ffe599" : "#bce3ff");
        }
      }
      if (flash && beat) {
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = 0.46 * S(abs(age), 0.15, 0);
        sprite(A.shine, wand[0] - 17, wand[1] - 17, 34, 34);
      }
      c.restore();
      if (hurt >= 0 && hurt < 0.41) {
        scatter([x, y - 17], hurt / 0.41, ["#b4bd53", "#e1e880", "#e9a34e"], 13);
      }
    });
    if (f.bt > 0 && f.bt < 0.36) {
      let pos = action(t - f.bt).mouth;
      scatter([pos[0], pos[1] + 5], f.bt / 0.36, ["#d4d5b2", "#acb796", "#707967"], 11);
    }
  }
  function venom(t) {
    for (let v of volleys) {
      let f = t - v.s;
      if (f < 0 || f > 3.1) continue;
      let k = clamp(f / 1.25);
      for (let [i, end] of v.targets.entries()) {
        let a = v.origin,
          connect = v.hit && i === 0,
          ground = mix(v.ground, end[1], k);
        let pos = (u) => [
          mix(a[0], end[0], u) + v.dx * u * (1 - u) ** 3,
          mix(a[1], end[1] - (connect ? 19 : 0), u) + v.dy * u * (1 - u) ** 3 - sin(u * PI) * 8,
        ];
        if (k < 1) {
          let p = pos(k),
            b = pos(clamp(k - 0.054));
          ellipse(p[0], ground, 4, 2, "#19231e6b");
          queue(ground + (connect ? 8 : 0), () => {
            line("#576124", 2, ...b, ...p);
            ellipse(...p, 3.6, 3.4, "#26341d");
            ellipse(p[0], p[1] - 0.6, 2.7, 2, "#98b52d");
            dot(p[0] - 1, p[1] - 2, "#ecff91");
          });
        } else {
          const r = S(f, 3.1, 2.04) * (connect ? S(f, 1.25, 1.54) : 1);
          ellipse(...end, 8 * r, 3 * r, "#445120ad");
          ellipse(end[0] - 1, end[1] - 1, 5 * r, 1.4 * r, "#87963f90");
          if (!connect) scatter(end, (f - 1.25) * 2, acid, 9);
        }
      }
    }
  }
  function spellFx(t, beat, age, fire) {
    let p = beat.mark;
    if (age < 0.44) {
      const start = beat.boss
        ? duelPose(path(route, beat.s), p, "cast", 1, true)
        : gait(route, beat.s, p, true, 1, 0.62, 0, 1, true);
      let k = age / 0.44,
        head = blend(start, p, k);
      for (let i = 1; i <= 4; i++) {
        let b = blend(start, p, clamp(k - 0.042 * i));
        rect(
          b[0],
          b[1] + sin(t * 36 + i) * 1.2,
          i > 2 ? 1 : 2,
          i > 2 ? 1 : 2,
          fire ? amber[i % 4] : "#c5edf3",
        );
      }
      spark(...head, fire ? 9 : 7, fire);
    } else {
      let k = (age - 0.44) / 0.74;
      if (beat.boss) {
        let a = action(t);
        p = beat.flank ? coil(t, a)[beat.flank] || a.skull : a.skull;
        p = [p[0], p[1] - (p[4] || 0)];
      }
      let tone = fire ? amber : ["#effbff", "#90dfea", "#528ac5"];
      scatter(p, k * 1.54, tone, 22);
      if (k < 0.48) {
        c.save();
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = 0.85 * (1 - k / 0.48);
        sprite(A.shine, p[0] - 18, p[1] - 18, 36, 36);
        c.restore();
        spark(...p, max(3, 14 * (1 - k * 2)), fire);
        for (let j = 0; j < 6; j++) {
          let a = (j * PI) / 3 - 0.3,
            r = 4 + k * 30;
          line(
            tone[j % 3],
            1.25,
            p[0] + cos(a) * r,
            p[1] + sin(a) * r,
            p[0] + cos(a) * (r + 6),
            p[1] + sin(a) * (r + 6),
          );
        }
      }
    }
  }
  const volleys = [];
  function choreograph() {
    for (let e of bossEvents) {
      let f = action(e.hit);
      e.flank = 99;
      let p = e.flank ? coil(e.hit, f)[e.flank] : null;
      e.mark = p ? [p[0], p[1] - p[4]] : f.skull;
    }
    for (let s of spit) {
      let f = action(s),
        hit = wounds.includes(s + 1.25),
        dest = path(route, s + (hit ? 1.25 : 0.28));
      let targets = [dest];
      volleys.push({
        s,
        hit,
        origin: f.mouth,
        ground: f.y,
        targets,
        dx: 0.81 * (f.mouth[0] - f.x),
        dy: 0.81 * (f.mouth[1] - f.y),
      });
    }
  }
  function encounter(t) {
    const spell = events.find((e) => t >= e.s - 1.1 && t < e.hit + 0.74);
    let last = events[0],
      sum = 0;
    for (let event of events) {
      if (t >= event.s - 1.1) last = event;
      if (event.boss && t >= event.hit) sum++;
    }
    let drop = wounds.filter((v) => t >= v).length;
    return {
      spell,
      fire: last.fire,
      power: clamp(sum / bossEvents.length),
      stamina: clamp(maxHealth - drop, 0, maxHealth),
      reaction: wounds.some((v) => t >= v && t < v + 0.18),
    };
  }

  // Hand-set bitmap lettering prevents platform-dependent font substitutions.
  const letterRows = {
    A: [14, 17, 17, 31, 17, 17, 17],
    B: [30, 17, 17, 30, 17, 17, 30],
    C: [14, 17, 16, 16, 16, 17, 14],
    D: [30, 17, 17, 17, 17, 17, 30],
    E: [31, 16, 16, 30, 16, 16, 31],
    F: [31, 16, 16, 30, 16, 16, 16],
    G: [14, 17, 16, 23, 17, 17, 15],
    H: [17, 17, 17, 31, 17, 17, 17],
    I: [7, 2, 2, 2, 2, 2, 7],
    J: [7, 2, 2, 2, 2, 18, 12],
    K: [17, 18, 20, 24, 20, 18, 17],
    L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17],
    N: [17, 25, 21, 19, 17, 17, 17],
    O: [14, 17, 17, 17, 17, 17, 14],
    P: [30, 17, 17, 30, 16, 16, 16],
    Q: [14, 17, 17, 17, 21, 18, 13],
    R: [30, 17, 17, 30, 20, 18, 17],
    S: [15, 16, 16, 14, 1, 1, 30],
    T: [31, 4, 4, 4, 4, 4, 4],
    U: [17, 17, 17, 17, 17, 17, 14],
    V: [17, 17, 17, 17, 17, 10, 4],
    W: [17, 17, 17, 21, 21, 21, 10],
    X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 10, 4, 4, 4, 4],
    Z: [31, 1, 2, 4, 8, 16, 31],
    a: [0, 0, 14, 1, 15, 17, 15],
    b: [16, 16, 30, 17, 17, 17, 30],
    c: [0, 0, 15, 16, 16, 16, 15],
    d: [1, 1, 15, 17, 17, 17, 15],
    e: [0, 0, 14, 17, 31, 16, 15],
    f: [3, 4, 4, 15, 4, 4, 4],
    g: [0, 0, 15, 17, 17, 17, 15, 1, 14],
    h: [16, 16, 30, 17, 17, 17, 17],
    i: [2, 0, 6, 2, 2, 2, 7],
    j: [1, 0, 3, 1, 1, 1, 1, 1, 6],
    k: [8, 8, 9, 10, 12, 10, 9],
    l: [6, 2, 2, 2, 2, 2, 7],
    m: [0, 0, 26, 21, 21, 21, 21],
    n: [0, 0, 30, 17, 17, 17, 17],
    o: [0, 0, 14, 17, 17, 17, 14],
    p: [0, 0, 30, 17, 17, 17, 30, 16, 16],
    q: [0, 0, 15, 17, 17, 17, 15, 1, 1],
    r: [0, 0, 11, 12, 8, 8, 8],
    s: [0, 0, 15, 16, 14, 1, 30],
    t: [4, 4, 15, 4, 4, 4, 3],
    u: [0, 0, 17, 17, 17, 17, 15],
    v: [0, 0, 17, 17, 17, 10, 4],
    w: [0, 0, 17, 17, 21, 21, 10],
    x: [0, 0, 17, 10, 4, 10, 17],
    y: [0, 0, 17, 17, 17, 17, 15, 1, 14],
    z: [0, 0, 31, 2, 4, 8, 31],
    "’": [1, 1, 2],
    ".": [0, 0, 0, 0, 0, 0, 1],
    ",": [0, 0, 0, 0, 0, 0, 1, 1, 2],
    "!": [1, 1, 1, 1, 1, 0, 1],
    "?": [14, 17, 1, 2, 4, 0, 4],
  };
  function lettering(str, y, tone, left = 51, spacing = 1, weight = 1) {
    for (let shade of [1, 0]) {
      let x = left;
      for (let ch of str) {
        const rows = letterRows[ch];
        if (!rows) {
          x += 3 + spacing;
          continue;
        }
        const w = 32 - Math.clz32(max(...rows));
        for (let j = 0; j < rows.length; j++)
          for (let i = 0; i < w; i++)
            if (rows[j] & (1 << (w - 1 - i)))
              rect(x + i + shade, y + j + shade, weight, 1, shade ? "#060712" : tone);
        x += w + spacing + weight - 1 + (w === 1 ? 1 : 0);
      }
    }
  }

  function paintSpeech(k, str, sub) {
    box(8, 107, 224, 49, "#171420ed");
    for (let j = 111; j < 153; j += 2)
      for (let i = 12 + ((j >> 1) % 2); i < 229; i += 2) dot(i, j, "#c7b49822");
    rect(13, 113, 34, 34, "#b4a48c");
    lettering(["Harry", "Tom Riddle", "Ginny"][k], 113, "#ffd379");
    lettering(str, 125, "#fff9e5");
    if (sub) lettering(sub, 137, "#fff9e5");
  }

  function speechFrame(age, sub) {
    return age < (sub ? 2.36 : 1.56) && sin(age * 23 + sin(age * 5) * 2) > 0.06;
  }
  function speech(k, str, sub) {
    if (!A.dialog.has(str))
      A.dialog.set(
        str,
        layer(240, 160, () => paintSpeech(k, str, sub)),
      );
    sprite(A.dialog.get(str), 0, 0);
    {
      let age = T - words.find((a) => a[3] === str)[0],
        blink = abs(age - 1.37) < 0.062,
        phrase = speechFrame(age, sub);
      c.drawImage(
        A.friends,
        (blink ? 1 : phrase ? 2 : T > 114 && k === 1 ? 3 : 0) * 32,
        ((k + 2) % 3) * 32,
        32,
        32,
        14,
        114,
        32,
        32,
      );
    }
    if (floor(T * 3) % 2) poly("#fbe9bc", 219, 147, 225, 147, 222, 150);
  }
  function prop(id, x, y, flip = 0, alpha = 1) {
    let im = A[id];
    if (abs(cam[0] - x) > 132 + im.width / 2 || cam[1] - y > 93 || y - cam[1] > 92 + im.height)
      return;
    at(x, y, () => {
      c.globalAlpha = alpha;
      if (flip) c.scale(-1, 1);
      ellipse(2, -5, im.width * 0.52, im.width * 0.18, "#17171848");
      sprite(im, -im.width / 2, -im.height);
      if (id === 6) {
        let t = floor(T * 9);
        for (let i = 0; i < 4; i++) dot(-4 + R(t, i) * 8, -39 - R(i, t) * 7, "#ffce35");
        poly("#ffe67b", -3, -31, 1 + 2 * sin(t), -36 - R(4, t) * 6, 3, -31);
      }
    });
  }
  function queue(y, f) {
    actors.push([y, f]);
  }
  function hearth(x, y, t, size = 1) {
    let z = floor(t * 11),
      pulse = 0.73 + 0.14 * sin(9 * t + x) + 0.1 * sin(t * 17 - y),
      img = A.shine;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = pulse * 0.5;
    let w = round(38 * size);
    sprite(img, x - w / 2, y - w / 2, w, w);
    c.restore();
    for (let i = -1; i <= 1; i++) {
      let h = round((3 + R(z + i, x) * 6) * size),
        j = x + i * 2;
      poly("#ff8a1a", j - 2, y + 1, j + R(z + i, y) * 3 - 1.5, y - h, j + 2, y + 1);
      poly("#fff5aa", j - 1, y + 1, j, y - h * 0.61, j + 1, y + 1);
    }
    for (let j = 0; j < 3; j++) {
      let k = (t * 13 + j * 5 + x + 154) % 15;
      dot(x + sin(j + x + k * 0.25) * 3, y - 4 - k, k < 9 ? "#ffcf52" : "#d77022");
    }
  }
  function cascade(x, y, h, w, t) {
    for (let j = 0; j < 9; j++) {
      let v = (t * (22 + 12 * R(x, j)) + R(j, y) * h) % h;
      rect(x + (R(j, 3) - 0.5) * w, y - h + v, 1, 2 + R(j, 4) * 3, "#d1ffe772");
    }
    let z = floor(t * 12);
    for (let j = 0; j < 10; j++) dot(x + (R(z, j) - 0.5) * (w + 5), y - 4 * R(j, z), "#e5fff2bc");
    for (let j = 0; j < 3; j++) {
      let d = (t * 1.4 + j / 3) % 1;
      c.globalAlpha = 0.65 * (1 - d);
      rect(x - 3 - j * 2, y + d * 4, 5 + j * 4, 1, "#83d6b8");
    }
    c.globalAlpha = 1;
  }
  function wet(x, y, r, t) {
    let a = (t * 0.7 + R(x, y) * 5) % 4;
    if (a < 1.3) {
      let v = round(a * r);
      for (let sign of [-1, 1]) rect(x + sign * v - 1, y, 3, 1, "#95d8c698");
      rect(x - v / 2, y + v * 0.33, v, 1, "#93dcc173");
    }
    if (a > 3.68) rect(x, y - 100 * (4 - a), 1, 3, "#b9eee3b0");
  }
  function glints(t) {
    for (let [x, y, approach] of A.reflections) {
      if (approach !== t < 42.82) continue;
      if (abs(x - cam[0]) > 120 || abs(y - cam[1]) > 80) continue;
      let p = sin(t * 3 + 0.7 * y + x * 0.55);
      if (p > 0.65) rect(x + sin(t * 2 + y) * 1.5, y, 1 + 3 * R(y, x), 1, "#9adfc473");
      else if (p < -0.69) rect(x, y, 3, 1, "#041b2299");
    }
  }
  function caveInit() {
    A.shine = layer(48, 48, () => {
      let g = c.createRadialGradient(24, 24, 1, 24, 24, 24);
      g.addColorStop(0, "#ffab42af");
      g.addColorStop(0.48, "#fa67084a");
      g.addColorStop(1, "#ff6d0000");
      rect(0, 0, 48, 48, g);
    });
    A.reflections = [];
    for (let [a, x0, y0] of [
      [A.passage, -160, -16],
      [A.sanctum, -150, -137],
    ]) {
      let z = layer(a.width, a.height, () => sprite(a, 0, 0), { willReadFrequently: true })
        .getContext("2d")
        .getImageData(0, 0, a.width, a.height).data;
      for (let y = 0; y < a.height; y += 2)
        for (let x = 0; x < a.width; x += 2) {
          let j = 4 * (x + y * a.width);
          if (
            z[j + 1] > z[j] + 28 &&
            z[j + 2] > z[j] + 17 &&
            z[j] < 52 &&
            z[j + 1] < 136 &&
            R(x, y) < 0.12
          )
            A.reflections.push([x + x0, y + y0, a === A.passage]);
        }
    }
  }
  function rescue(t, g) {
    if (t >= 120.55) {
      shadowAt(g);
      if (t < 123.81) person(...g, 0, "idle", 0, 2);
      else gait(girl, t, hero, 0, 0, 0, 2);
      return;
    }
    const prone = 1 - S(t, 117.48, 119.24);
    shadowAt([g[0] - 13 * prone, g[1]], 9 + 11 * prone);
    const frame = t < 116.8 ? (sin(2.48 * t) > 0 ? -1 : 0) : round(u(t, 116.8, 120.55) * 48);
    drawActor(g, 2, 0, false, "rise", frame, 1, false);
  }
  function architecture(t) {
    let [x, y] = cam;
    function put(i, X, Y, flip = 0, a = 1) {
      if (abs(X - x) < 165 && Y - y < 175 && y - Y < 90) queue(Y, () => prop(i, X, Y, flip, a));
    }
    if (t < 42.82) {
      sprite(A.passage, -160, -16);
      glints(t);
      for (let [u, v] of [
        [-37, 92],
        [37, 92],
        [-81, 328],
        [-81, 478],
        [77, 386],
        [-50, 254],
        [49, 201],
      ])
        if (abs(y - v) < 97) hearth(u, v, t);
      for (let [u, v, h, w] of [
        [-119, 123, 55, 10],
        [119, 123, 60, 9],
        [-83, 126, 19, 6],
        [83, 126, 24, 6],
        [114, 520, 58, 9],
        [121, 379, 32, 5],
        [-122, 357, 53, 8],
        [116, 240, 51, 10],
      ])
        if (y - v < 89 && v - y < 85 + h) cascade(u, v, h, w, t);
      for (let [u, v] of [
        [-74, 142],
        [90, 145],
        [-104, 279],
        [53, 301],
        [97, 455],
        [-51, 375],
        [-119, 525],
        [38, 504],
      ])
        wet(u, v, 6, t);
      if (t < 41.2 && y < 205) {
        let r = S(t, 39.3, 40.97),
          offset = round(20 * r);
        c.save();
        c.beginPath();
        c.moveTo(-19, 112);
        c.lineTo(-19, 65);
        c.quadraticCurveTo(-19, 51, 0, 43);
        c.quadraticCurveTo(19, 51, 19, 65);
        c.lineTo(19, 112);
        c.closePath();
        c.clip();
        for (let side of [-1, 1]) {
          c.save();
          c.scale(side, 1);
          c.translate(offset, 0);
          c.beginPath();
          c.rect(0, 40, 21, 73);
          c.clip();
          rect(0, 40, 21, 73, "#15201e");
          for (let j = 0; j < 9; j++) {
            let v = 42 + j * 8;
            rect(1, v + 1, 18, 7, j % 2 ? "#3a5044" : "#435449");
            rect(1, v + 1, 18, 1, "#71816b");
            for (let k = 0; k < 25; k++)
              dot(1 + R(k, j) * 17, v + 2 + R(j, k) * 5, k % 2 ? "#0c201a49" : "#86967b52");
          }
          c.globalAlpha = 0.78;
          sprite(A["2"], 1, 51, 18, 57);
          c.globalAlpha = 1;
          rect(0, 43, 2, 69, "#19241f");
          rect(1, 44, 1, 66, "#95895d");
          rect(17, 46, 2, 65, "#192620");
          for (let a of [57, 103]) {
            rect(0, a, 19, 4, "#1b2420");
            rect(1, a + 1, 17, 1, "#938465");
            rect(1, a + 2, 17, 1, "#49412e");
            for (let x of [3, 15]) dot(x, a + 1, "#d4bb7c");
          }
          c.beginPath();
          c.arc(0, 82, 10, 0, 2 * PI);
          c.fillStyle = "#19241f";
          c.fill();
          c.lineWidth = 2;
          c.strokeStyle = "#766043";
          c.stroke();
          for (let [j, line] of [
            "......xx..",
            "....xxxx..",
            "..xxx.....",
            ".xxxxx....",
            ".xx..xx...",
            ".....xx...",
            "....xxx...",
            "..xxxx....",
            "..xx......",
            "..xxxx....",
            "....xxx...",
            ".....xx...",
            "...xxx....",
            ".xxx......",
          ].entries())
            for (let i = 0; i < line.length; i++)
              if (line[i] === "x") dot(i, 75 + j, j % 3 ? "#b09b67" : "#d2c087");
          dot(2, 78, "#261811");
          rect(0, 70, 1, 24, "#131e1c");
          c.restore();
        }
        c.restore();
        if (r > 0.01 && r < 0.99) scatter([0, 108], r, ["#b7b794", "#939170", "#908669"], 13);
      }
      if (t < 24.5) {
        put(8, 4, 415, 0, 1 - S(t, 24.34, 24.5));
        put(8, 11, 410, 1, 1 - S(t, 24.34, 24.5));
      }
      if (t < 31.45) {
        put(8, -39, 282, 1, 1 - S(t, 31.26, 31.45));
        put(8, -49, 285, 0, 1 - S(t, 31.26, 31.45));
      }
      return;
    }
    sprite(A.sanctum, -150, -137);
    glints(t);
    for (let e of [-1, 1]) {
      hearth(e * 50, -71, t, 0.77);
      hearth(e * 83, -71, t, 0.77);
      cascade(e * 124, -58, 47, 7, t);
      wet(e * 125, -48, 5, t);
      wet(e * 133, 1, 5, t);
      put(8, 114 * e, 103, e > 0);
      queue(141, () =>
        at(e * 89, 141, () => {
          c.scale(0.82, 0.82);
          prop(2, 0, 0, e > 0);
        }),
      );
      put(6, 64 * e, 137);
    }
    if (t >= 66 && t < 69.1) {
      let a = S(t, 66, 67) * S(t, 69.1, 68.35);
      c.globalAlpha = a;
      for (let e of [-1, 1]) {
        rect(e * 6 - 2, -81, 4, 1, "#bb9a39");
        dot(e * 6, -81, "#fff3a0");
      }
      c.globalAlpha = 1;
    }

    if (y < 182) {
      let alive = 1 - S(t, 115, 117);
      at(...book, () => {
        ellipse(1, 1, 10, 4, "#190e1833");
        poly(ink, -8, -1, -1, -5, 8, 0, 1, 4);
        line("#c2a27b", 1, -8, 0, 1, 5, 8, 1);
        dot(1, -1, "#ffb342");
        if (t > 113)
          for (let i = 0; i < 16; i++)
            dot(7 * sin(i * 5 + T), -((t * 14 + i * 7) % 32) * alive, "#241820");
      });
      let g = path(girl, t);
      queue(g[1], () => rescue(t, g));
      let p = path(tom, t),
        alpha =
          S(t, 49, 50.55) * (1 - S(t, 64.9, 66.3)) + S(t, 113.5, 114.9) * (1 - S(t, 116.5, 117.7));
      if (alpha > 0)
        queue(p[1], () => {
          gait(tom, t, hero, 0, 0, 0, 1, alpha * (0.96 + 0.035 * sin(t * 5)));
          for (let i = 0; i < 8; i++)
            dot(p[0] - 10 + R(i, floor(t * 4)) * 20, p[1] - ((i * 6 + t * 22) % 38), "#fdffd372");
        });
    }
  }
  function scatter(p, age, col, qty = 12) {
    if (age < 0 || age > 1) return;
    for (let i = 0; i < qty; i++) {
      let a = i * 2.4,
        r = age * (7 + 20 * R(i, 8));
      rect(
        p[0] + cos(a) * r,
        p[1] + sin(a) * r * 0.6 - sin(age * PI) * 9,
        age < 0.36 ? 2 : 1,
        age < 0.36 ? 2 : 1,
        col[i % col.length],
      );
    }
  }
  const amber = ["#ffab16", "#fffbb9", "#f3731e", "#f8da49"],
    acid = ["#487823", "#8cb43e", "#334621"];
  function hazards(t) {
    for (let s of rocks) {
      if (t < s || t > s + 3) continue;
      let H = path(route, s);
      for (let i = 0; i < 6; i++) {
        let age = t - s - i * 0.16;
        if (age < 0 || age > 2) continue;
        let x = H[0] + (R(i, s * 10) - 0.5) * 131,
          y = H[1] + (R(i + 51, s * 10) - 0.5) * 77;
        ellipse(x, y, 7 * min(1, age * 2), 3, "#2016195c");
        if (age < 1) {
          let Y = y - 97 + age * age * 97;
          poly("#383429", x - 6, Y, x - 3, Y - 7, x + 4, Y - 6, x + 6, Y - 1, x + 1, Y + 3);
          poly("#9c957c", x - 5, Y, x - 3, Y - 6, x + 3, Y - 6, x, Y);
        } else scatter([x, y], age - 1, ["#3b3028", "#a5987b", "#504738"], 8);
      }
    }
  }
  function render(t) {
    T = t;
    actors = [];
    hero = path(route, t);
    let fight = t >= 68 && t <= 117,
      foe = fight ? action(t) : null;
    body = fight ? coil(t, foe) : [];
    let state = encounter(t),
      beat = state.spell,
      s = beat?.s ?? -5,
      age = t - s,
      fire = !!state.fire,
      power = state.power;
    let q = S(age, -1.1, -0.1) * S(age, 0.29, 0);
    let focus = foe?.skull || [0, -92],
      mark =
        t < 26
          ? [4, 410]
          : t < 35
            ? [-39, 276]
            : t < 45
              ? [0, 95]
              : t < 49
                ? gin
                : t < 65
                  ? path(tom, t)
                  : t > 126
                    ? [0, 137]
                    : t > 113
                      ? gin
                      : focus;
    if (beat) mark = beat.mark;
    cam = camera(t);
    if (foe) {
      let k = max(
        foe.hurt * 0.38,
        foe.snap * 0.21,
        state.reaction ? 0.6 : 0,
        ...rocks.map((x) => pulse(t - x, 0.96, 1, 1.12, 1.59)),
      );
      if (k > 0) {
        cam[0] += round(1.4 * k * sin(t * 59));
        cam[1] += round(1.1 * k * cos(t * 51));
      }
    }
    at(120 - cam[0], 80 - cam[1], () => {
      architecture(t);
      if (fight) venom(t);
      if (fight && t < 113.6) fighters(t, foe, beat, age, fire, mark, q);
      else {
        let wand;
        queue(hero[1], () => {
          shadowAt(hero);
          if (state.reaction) scatter(hero, 0.4, amber, 5);
          let bend =
            0.62 * S(age, -1, -0.4) * S(age, 0.66, 0.15) +
            0.72 * S(t, 45.8, 47) * S(t, 49.5, 48) +
            0.05 * S(t, 119.6, 120.6) * S(t, 122.4, 121.7);
          wand = gait(
            route,
            t,
            mark,
            !!beat && age < 0.41 && t >= s - 0.42,
            S(age, -0.21, 0.02) * S(age, 0.42, 0.17),
            bend,
          );
          if (age < 0 && beat) spark(...wand, 2 + q * 4, fire);
        });
      }
      if (body.length > 2) {
        if (t < 73) scatter([0, -70], (t - 68.9) * 0.68, ["#998466", "#53493a"], 23);
        drawSnake(body, foe, S(t, 68.55, 69.52) * S(t, 116.5, 113.18));
      }

      if (t > 68 && t < 74) {
        queue(foe.y + 99, () => {
          let v = c.createLinearGradient(0, -86, 0, -64);
          v.addColorStop(0, "#07110f");
          v.addColorStop(0.25, "#07110fe3");
          v.addColorStop(1, "#07110f00");
          c.globalAlpha = S(t, 68.4, 69) * S(t, 73.6, 72);
          rect(-16, -86, 32, 22, v);
          c.globalAlpha = 1;
        });
      }
      actors.sort((a, b) => a[0] - b[0]).forEach((z) => z[1]());

      hazards(t);
      if (beat && beat.boss && age < 0) {
        let pt = body[beat.flank];
        if (pt) {
          let a = pt[0],
            b = pt[1] - pt[4],
            v = S(age, -0.75, -0.21);
          c.save();
          c.globalAlpha = v * (0.6 + 0.31 * cos(t * 18));
          c.globalCompositeOperation = "lighter";
          rect(a - 3, b, 7, 1, "#cca255");
          rect(a, b - 3, 1, 7, "#fad77d");
          rect(a - 1, b - 1, 3, 3, "#ffe8af");
          c.restore();
        }
      }
      if (beat && age >= 0) spellFx(t, beat, age, fire);
      if (t > 111.9 && t < 117) {
        for (let i = 0; i < 12; i++) {
          let p = body.find((p) => p[3] > i * 14);
          if (p) scatter([p[0], p[1] - p[4]], t - 112 - i * 0.32, amber, 14);
        }
      }
    });
    let shade = S(t, 41.9, 42.73) * S(t, 43.65, 42.9);
    if (shade > 0) {
      c.globalAlpha = shade;
      rect(0, 0, 240, 160, "#020909");
      c.globalAlpha = 1;
    }
    let saying = words.find(([a, b]) => t >= a && t < b);
    if (saying) speech(...saying.slice(2));
    else if (t < 118 && (t < 66 || t > 71.7)) {
      c.globalAlpha = (1 - shade) * S(t, 66, 65.5) + S(t, 71.7, 72.15) * S(t, 118, 117.65);
      hud(t >= 72.1 && t < 113.6 ? 1 - power : -1, state.stamina, q, fire);
      c.globalAlpha = 1;
    }
  }
  function planSound() {
    const cue = (t, name, v = 0.45, rate = 1, priority = 2, pan = 0) =>
      cues.push({ t, name, v, rate, priority, pan });
    for (let q of [
      [0.16, "rustle", 0.31],
      [2.93, "turn", 0.31],
      [7.58, "slide", 0.39, 0.66],
      [10.12, "slot", 0.72],
      [11.43, "click", 0.44],
      [11.85, "chime", 0.32],
      [14.02, "turn", 0.21, 0.71],
      [19.96, "drop", 0.15],
      [38.96, "seal", 0.43],
      [41.1, "rock", 0.37],
      [42.77, "turn", 0.23, 0.74],
      [48.6, "rustle", 0.24],
      [49.27, "turn", 0.21, 0.69],
      [64.88, "turn", 0.32, 0.8],
      [67.35, "seal", 0.46],
      [69.2, "roar", 0.66],
      [111.96, "roar", 0.55, 0.83],
      [113.86, "clear", 0.26],
      [116.7, "rustle", 0.25],
      [118.3, "rustle", 0.24, 0.7],
      [119.46, "rustle", 0.064, 1.25],
      [120.45, "rustle", 0.17],
      [129.95, "turn", 0.25, 0.61],
      [138.05, "chime", 0.23, 0.75],
      [148.7, "turn", 0.21, 0.5],
      [154.18, "clear", 0.24],
    ])
      cue(...q);
    for (let [i, e] of events.entries()) {
      let p = path(route, e.s)[0] / 170;
      cue(e.s - 0.61, "charge", 0.135, 1.38, 2, p);
      cue(e.s, e.fire ? "cast" : "ice", 0.51, 0.94 + R(i, 22) * 0.16, 5, p);
      cue(
        e.hit,
        e.boss ? "hit" : "rock",
        e.boss ? 0.54 : 0.68,
        0.86 + R(i, 8) * 0.24,
        5,
        clamp(e.mark[0] / 170, -0.7, 0.7),
      );
    }
    for (let s of spit) {
      cue(s, "poison", 0.43, 0.94, 4, action(s).mouth[0] / 190);
      cue(s + 1.25, "splash", 0.32, 1.02, 3, path(route, s + 1.25)[0] / 170);
    }
    for (let s of wounds) cue(s, "hit", 0.46, 1.43, 5);
    for (let s of shifts) cue(s[0] + 0.28, "rustle", 0.27, 0.54, 2);
    for (let s of bites) {
      let p = path(route, s)[0] / 170;
      cue(s - 0.83, "hiss", 0.32, 1.09, 3, -p);
      cue(s - 0.31, "turn", 0.31, 2.05, 3);
      cue(s + 0.012, "bite", 0.74, 1, 5, p);
    }
    for (const [sample, time] of leaps.entries()) {
      const t = time + airHalfTime;
      cues.push({ t, name: "step", sample, v: 0.092, rate: 0.86, priority: 2, pan: path(route, t)[0] / 210 });
    }
    for (let s of rocks) {
      cue(s, "turn", 0.22, 1.08);
      cue(s + 1, "rock", 0.54, 0.9 + R(1, s) * 0.2, 4);
      cue(s + 1.34, "rock", 0.21, 1.38, 2, -0.32);
      cue(s + 1.77, "rock", 0.14, 1.62, 2, 0.38);
    }
    for (let [t, , i] of words) cue(t, "voice", 0.088, [1, 0.68, 1.4][i], 1);
    for (let s = 20.32; s < 130; s += 4.27)
      cue(s, "drop", 0.085, 0.76 + R(4, s) * 0.5, 0, 0.8 * sin(s));
    // Match the stride phase drawn by gait(). Each planted shoe has its own quiet sample.
    const contacts = [];
    for (const p of [route, girl]) {
      let last = -1,
        previous = floor(stride(p, 20) / stepDistance + 0.5);
      for (let frame = 1201; frame < 7800; frame++) {
        const t = frame / 60,
          phase = floor(stride(p, t) / stepDistance + 0.5);
        if (phase === previous) continue;
        previous = phase;
        const speed = (stride(p, t + 0.1) - stride(p, t - 0.1)) * 5;
        if (speed < 7 || t - last < 0.181) continue;
        if (p === girl && t < 123.83) continue;
        if (p === route && t >= 68 && t < 113.6) {
          if (
            abs(nearEvent(leaps, t)) < leapHalfTime ||
            events.some((x) => t > x.s - 0.64 && t < x.s + 0.47)
          )
            continue;
          if (
            wounds.some((w) => t > w && t < w + 0.43) ||
            bites.some((w) => t > w - 0.9 && t < w - 0.2)
          )
            continue;
        }
        let run = S(speed, 35, 85);
        let v = (0.052 + 0.019 * run) * (0.91 + 0.15 * R(frame, 21)) * (p === girl ? 0.72 : 1);
        const sample = ((phase & 1) * 4 + floor(R(frame, 17) * 4)) % 8;
        contacts.push({
          t,
          name: "step",
          v,
          rate: 0.96 + 0.06 * R(frame, 12) + 0.038 * run,
          priority: 1,
          pan: path(p, t)[0] / 210,
          sample,
        });
        last = t;
      }
    }
    contacts.sort((a, b) => a.t - b.t);
    let prevContact = -1;
    for (const q of contacts) {
      if (q.t - prevContact < 0.174) continue;
      cues.push(q);
      prevContact = q.t;
    }
    cues.sort((a, b) => a.t - b.t);
  }

  prepare();
  planSound();
  // Bake the camera a slice at a time before the story needs it. Returns
  // true once the whole track is ready.
  const bakeAhead = (ticks) => bakeCamera(baked + ticks);
  // Only the timing of each line leaves the story, for the music duck.
  const lines = words.map(([start, end]) => [start, end]);
  return { render, cues, bakeAhead, speech: lines, probe: { camera, framing, hero: (t) => path(route, t) } };
}
