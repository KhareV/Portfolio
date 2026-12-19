import { pathSnakes, drawPatrol, release, impact } from "./pathSnakes.js";
import { rockfall, rockImpacts, rockShake } from "./rockfall.js";
import { castFrame } from "./casting.js";
import { basiliskHead, enamel, hingeColumn, skinMap } from "./basilisk.js";
import { airHalfTime, characterFrames, figureScale, jumpHeight, leapHalfTime, stepDistance } from "./fightCast.js";

// Procedural pixel art, motion tracks and audio cues from Chamber Encore.
// All scene state is scoped to one playback and released with the intro.
export function createStory(ctx, A, make, math) {
  const { PI, cos, sin, abs, hypot, round, floor, min, max, atan2 } = Math;
  const { mix, clamp, S, R, u, smooth } = math;
  const cues = [];
  const blend = (p, q, t) => p.map((v, i) => mix(v, q[i], t));
  let c = ctx,
    T = 0,
    sickness = 0,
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
    c.imageSmoothingEnabled = false;
    f();
    c = prev;
    return canvas;
  }
  function prepare() {
    ctx.imageSmoothingEnabled = false;
    caveInit();
    buildMotion();
    makeEffects();
    makeHud();
  }
  const drawHead = basiliskHead(make);
  // Measurements and playback share immutable poses, including the wand tip.
  const frameFor = characterFrames(make);
  function drawActor([x, y], kind, view, flip, mode, frame, alpha, measure) {
    const speaking = view >= 0 && words.some(([start, end, speaker, , sub]) =>
      speaker === kind && T >= start && T < end && speechFrame(T - start, sub));
    const { source, tip } = frameFor(kind, view, mode, frame, speaking);
    if (!measure)
      at(x, y, () => {
        c.globalAlpha *= alpha;
        if (flip) c.scale(-1, 1);
        if (!kind && sickness) {
          if (sickness < 1) c.drawImage(...source);
          c.globalAlpha *= sickness;
          c.drawImage(...frameFor(kind, view, mode, frame, speaking, true).source);
        } else c.drawImage(...source);
      });
    const point = [round(x) + (flip ? -tip[0] - 1 : tip[0]), round(y) + tip[1]];
    if (!measure && kind === 0 && !/^(cast|flick)/.test(mode) && T < 113) {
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
  // Pick the line of action once, at release. Crossing an angle threshold
  // during the follow-through must not flip the stance or redirect the wand.
  function castPose(p, beat, age, measure = false) {
    const { view, flip, degrees, boss } = beat;
    return drawActor(p, 0, view, flip, boss ? "castAt" : "flickAt", castFrame(age), 1, measure, degrees);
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
      const line = words.find(([a, b, speaker]) => speaker === kind && T >= a && T < b);
      const blink = line ? dialogueBlink(T - line[0]) : abs(((T + kind) % 3.83) - 1.6) < 0.055;
      frame = Number(sin(3.2 * T + kind) > 0.35) + 2 * Number(blink);
    }
    return drawActor([x, y], kind, view, flip, mode, frame, alpha, measure);
  }
  // Fire keeps the value ramp of the scales: ember in the seams, amber on
  // the crowns and a pale yellow glint.
  const hot = enamel.map((color) => {
    const r = color & 255, g = (color >> 8) & 255, b = (color >> 16) & 255;
    const lum = 0.3 * r + 0.59 * g + 0.11 * b;
    return (255 << 24) | (round(min(255, lum * 0.62)) << 16) |
      (round(min(255, lum * 1.02 + 6)) << 8) | round(min(255, lum * 1.3 + 46));
  });
  // Frost lifts the same ramp towards white, so the scales stay legible.
  const cold = enamel.map((color) => {
    const r = color & 255, g = (color >> 8) & 255, b = (color >> 16) & 255;
    const lum = 0.3 * r + 0.59 * g + 0.11 * b;
    return (255 << 24) | (round(min(255, lum * 0.8 + 110)) << 16) |
      (round(min(255, lum * 0.92 + 70)) << 8) | round(min(255, lum * 0.85 + 48));
  });
  const neckLength = 32;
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
  const spacing = 1.56, targetPlate = 99, impactDistance = spacing * targetPlate;
  const shockSpeed = 260;
  function coil(t, f = action(t)) {
    const out = [];
    const dx = f.side * cos(f.ang), dy = sin(f.ang);
    let x = f.x + 2 * dx, y = f.y + 2 * dy / 1.44 - f.lift;
    let angle = atan2(-dy, -dx);
    for (let j = 0; j <= 128; j++) {
      const l = j * spacing;
      let r =
        (13.8 + 4.3 * S(l, 0, 46) - 2.45 * S(l, 77, 130)) * (1 - 0.81 * S(l, 123, 208));
      let lift = mix(f.lift, 3.1, S(l, 0, 42)) * (1 - S(l, 125, 202));
      // Compression travels down the neck after the strike. Both
      // ends stay pinned to the authored jaw and body trajectory.
      const neck = S(l, 0, 19) * S(l, 68, 28);
      const tighten = pulse(f.bt - l / 220, -0.55, -0.24, -0.12, 0.14);
      const recoil = pulse(f.bt - l / 220, 0, 0.15, 0.21, 0.5);
      lift += neck * (3.4 * tighten - 1.55 * recoil + 1.6 * f.sp);
      r += neck * (1.2 * tighten + 0.9 * f.sp - 0.45 * recoil);
      // A pulse begins at the struck plate and travels in both directions.
      const shock = pulse(f.hit - abs(impactDistance - l) / shockSpeed, 0, 0.09, 0.14, 0.38);
      lift += shock * 2.1 * S(l, 0, 32);
      r += shock * 0.72;
      if (j) {
        // March backwards from the jaw, steering towards a point a few
        // plates ahead along the guide. Each link has fixed projected
        // length. Limit curvature so the inside of a bend cannot fold.
        const look = 12 + 8 * f.sp * S(l, 72, 5);
        const guide = bodyPoint(f.s - l - look, t, l + look);
        const bearing = atan2((guide[1] - lift - y) * 1.44, guide[0] - x);
        const delta = atan2(sin(bearing - angle), cos(bearing - angle));
        const limit = spacing / (r + 4);
        angle += clamp(delta * 0.28, -limit, limit);
        x += spacing * cos(angle);
        y += spacing * sin(angle) / 1.44;
      }
      if (y + lift < -90 && j > 2) break;
      out.push([x, y + lift, r, l, lift]);
    }
    return out;
  }

  const coverage = new Float32Array(38400),
    surface = new Uint16Array(38400),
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
  const depth = new Float32Array(38400);
  const light = new Int8Array(38400);
  function drawSnake(points, f, fire, alpha = 1) {
    if (points.length < 2) return;
    let { x, y, lift: h } = f;
    let ox = 120 - cam[0],
      oy = 80 - cam[1],
      lo = 160,
      hi = 0,
      xmin = 240,
      xmax = 0;
    coverage.fill(2);
    const headDepth = y + sin(f.ang) * 12;
    const wave = f.hit * shockSpeed;
    const flash = f.hit > 0 && f.hit < 0.47 ? (fire ? hot : cold) : null;
    c.save();
    c.globalAlpha = alpha * 0.39;
    c.fillStyle = "#0d2024";
    c.beginPath();
    for (let n = points.length - 1; n >= 0; n--) {
      let [X, Y, r, l] = points[n];
      if (n % 3 === 0 && Y > -72) {
        const shadow = r * (1 - min(0.18, points[n][4] * 0.015));
        c.moveTo(X + shadow + 1, Y + 1);
        c.ellipse(X + 1, Y + 1, shadow, shadow * 0.68, 0, 0, 2 * PI);
      }
      let P = points[max(0, n - 2)],
        Q = points[min(points.length - 1, n + 2)],
        vx = P[0] - Q[0],
        vy = (P[1] - P[4] - Q[1] + Q[4]) * 1.44,
        inv = 1 / (hypot(vx, vy) || 1);
      vx *= inv;
      vy *= inv;
      // The key light stays above the coil on screen through both turns.
      const slope = vx * 1.62 - vy * 0.77;
      // The hinge sorts with the skull when an actor crosses the neck.
      const layerDepth = l < neckLength ? mix(headDepth, Y, S(l, 14, neckLength)) : Y;
      let z = Y + oy - points[n][4],
        X0 = X + ox;
      // Rasterize an elliptical sweep. The center depth picks the visible scale at
      // bends. A rounded cap closes the outer edge even at the fastest turns.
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
          let tx = round(l - w) + hingeColumn,
            v = (-dx * vy + dy * vx) * ri;
          let ty = clamp(round(31.5 + v * 31.5), 0, 63);
          // At the hinge the skin continues under the swept brow.
          // Shade across the neck instead of darkening a circular end cap.
          if (n === 0 && w > 0) edge = v * v + 0.35 * (w * ri) ** 2;
          // A single broad reflection crosses the back. Let the belly
          // fall into cool shadow and tuck the neck under the brow.
          const shade = 0.55 - 3.28 * edge - slope * v;
          // Sixteenths of a palette step, so the cylinder ramp stays smooth.
          light[i] = round(16 * (shade - max(0, 1 - (tx - hingeColumn) / 14) * 0.4));
          // Keep the nearest sample only. Resolving the lighting here
          // would shade each pixel repeatedly on overlapping bends.
          surface[i] = tx + (ty << 8);
          depth[i] = layerDepth;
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
        const edge = coverage[i];
        if (edge > 1) continue;
        const index = surface[i];
        const tx = (index & 255) - hingeColumn;
        // The form comes from the light across the coil. The scales ride
        // on top, strongest in the half-light and faint in the belly shadow.
        const form = 6.4 + light[i] * 0.07;
        const relief = 0.36 + 0.34 * clamp((form - 1.5) / 5);
        const value = clamp(round(form + relief * (skinMap[index] - 5.8)), 1, 10);
        let color = enamel[value];
        if (edge > 0.9) color = enamel[1];
        else if (edge > 0.8) color = enamel[min(5, value)];
        else if (flash) {
          // The whole scale heats in the core of the wave, only the glints
          // catch it at the edges, so the pattern survives the flash.
          const front = abs(abs(tx - impactDistance) - wave);
          if (front < 4 || (front < 8 && value > 6)) color = flash[value];
        }
        let k = 0;
        while (k < levels.length && depth[i] >= levels[k]) k++;
        layers[k].v[i] = color;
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
    const { side, ang, st } = f;
    let xx = x + side * 19 * cos(ang),
      yy = y + sin(ang) * 12 + 3;
    c.save();
    c.globalAlpha = alpha;
    c.translate(xx, yy);
    c.rotate(atan2(sin(ang) / 1.44, side * cos(ang)));
    const length = 23 - 6 * abs(sin(ang));
    ellipse(0, 0, length, 9, "#07121a42");
    ellipse(0, 0, length - 2, 6, "#07121a40");
    c.restore();
    queue((levels.find((v) => v > headDepth) ?? (levels.at(-1) ?? y) + 1) - 0.0003, () =>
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
        const hx = round(x) + ox, hy = round(y - h) + oy;
        const head = drawHead(f, (u, v) => {
          const px = hx + u, py = hy + v;
          if (px < 0 || px >= 240 || py < 0 || py >= 160) return false;
          const index = py * 240 + px;
          return coverage[index] <= 1 && (surface[index] & 255) < hingeColumn + neckLength;
        });
        c.drawImage(head, -head.width / 2, -head.height / 2);
        // A double flick just before the jaw opens for a strike.
        const taste = pulse(f.bt, -1.16, -1.05, -1, -0.88) + pulse(f.bt, -0.88, -0.76, -0.72, -0.58);
        if (taste > 0 && !f.ko && f.gape < 0.1) {
          const mx = f.mouth[0] - round(x), my = f.mouth[1] - round(y - h);
          const dx = f.side * cos(f.ang), dy = sin(f.ang);
          const tx = mx + 10 * taste * dx, ty = my + 10 * taste * dy;
          line("#742038", 1.5, mx, my, tx, ty);
          for (const side of [-1, 1])
            line("#db5655", 1, tx, ty, tx + taste * (4 * dx - side * 2 * dy), ty + taste * (4 * dy + side * 2 * dx));
        }
        // Keep the slime visible through the turn, even on a rear view.
        if (st > -0.4 && st < 0) {
          const build = S(st, -0.4, -0.03);
          const mx = f.mouth[0] - round(x), my = f.mouth[1] - round(y - h);
          c.save();
          c.globalAlpha *= build;
          c.globalCompositeOperation = "lighter";
          sprite(A.venomLight, mx - 10, my - 10, 20, 20);
          c.restore();
          slime(mx, my, build * 0.74, PI / 2);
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
    const fxSets = [
      ["#a52e26", "#f16c38", "#ffb880", "#fff5dc"],
      ["#db7b17", "#fab719", "#ffe96b", "#fffcea"],
      ["#3670a4", "#72bfdb", "#b6f1fa", "#f1ffff"],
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
    A.fx = fxSets.slice(0, 2);
    // Spells cast at the Basilisk: blue ice, amber fire.
    A.fxBoss = [fxSets[2], fxSets[1]];
    A.dialog = new Map();
  }
  function bossSpark(x, y, r, fire = true) {
    let i = r < 3 ? 0 : r < 6 ? 1 : 2 + (floor(T * 13) % 2),
      im = A.fxBoss[+fire][i];
    let w = max(3, round(r * 1.78));
    sprite(im, x - w / 2, y - w / 2, w, w);
  }
  function spark(x, y, r, fire = true) {
    let i = r < 3 ? 0 : r < 6 ? 1 : 2 + (floor(T * 13) % 2),
      im = A.fx[+fire][i];
    let w = max(3, round(r * 1.78));
    sprite(im, x - w / 2, y - w / 2, w, w);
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
  const maxHealth = 10;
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
      ".ihttiitLwwiitiiwwLi..",
      ".ihlssitLwgitltigwli..",
      "..itsmitlsgtllttglti..",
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
      w: "#fffae0", g: "#206050", r: "#af3226", a: "#691a24", y: "#eb9b41",
    };
    const sick = { ...face, m: "#394324", t: "#607533", s: "#9cb940", l: "#c9e565", L: "#e8f69a" };
    A.faces = [face, sick].flatMap((tones) => [tones, { ...tones, w: tones.t, g: tones.m }]).map((palette) =>
      layer(22, 22, () => stamp(0, 0, portrait, palette)),
    );
    A.spells = [0, 1].map((fire) =>
      layer(43, 21, () => {
        jewel(0, 0, 21, 21);
        jewel(22, 0, 21, 21);
        for (const left of [3, 25])
          for (let y = 3; y < 18; y++)
            for (let x = left + (y & 1); x < left + 15; x += 2) dot(x, y, "#aea4ca32");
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
    const full = { i: "#180f19", w: "#fff1cf", h: "#f66e37", r: "#ca3922", d: "#85202a" };
    const empty = { i: "#110f19", w: "#d3c7b3", h: "#615356", r: "#332831", d: "#231b29" };
    A.health = [empty, full].map((palette) =>
      layer(17, 16, () => {
        stamp(0, 1, charge, { i: full.i, w: full.i });
        stamp(0, 0, charge, palette);
      }),
    );
  }
  const chargeColors = [
    ["#34649f", "#75bfee", "#edfaff", "#a2d8ff", "#618bdd"],
    ["#a4331a", "#ed611b", "#ffe38d", "#ffb121", "#eb5011"],
  ];
  // The LCD gauge and the growing spell share the same 45 charge steps.
  function wandCharge([x, y], q, fire) {
    if (q <= 0) return;
    const colors = chargeColors[+fire];
    const radius = 1 + round(8 * q);
    const glow = 3 * radius;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha *= 0.7 * q;
    sprite(fire ? A.shine : A.frost, x - glow, y - glow, glow * 2, glow * 2);
    c.restore();
    for (let i = 0; i < 10; i++) {
      const angle = i * PI / 5 + T * 5;
      const r = radius + (i % 2) * q * 2;
      dot(x + cos(angle) * r, y + sin(angle) * r, colors[i % 4 + 1]);
    }
    bossSpark(x, y, radius, fire);
  }
  function hud(boss, hp, q, fire = true) {
    const blink = +(T % 4.7 < 0.105 || coughAt(nearEvent(wounds, T)) > 0.5);
    sprite(A.faces[blink], 1, 0);
    if (sickness) {
      c.save();
      c.globalAlpha *= sickness;
      sprite(A.faces[2 + blink], 1, 0);
      c.restore();
    }
    for (let i = 0; i < maxHealth; i++) sprite(A.health[+(i < hp)], 21 + i * 14, 3);
    sprite(A.spells[+fire], 195, 1);
    if (passage.active?.age === null) {
      jewel(53, 138, 134, 18);
      lettering("X or click to cast", 143, "#ffe6a8", 61, 1);
      for (const { index, age } of passage.snakes) {
        const x = 159 + index * 8;
        const color = age === null ? "#88c9da" : "#514958";
        rect(x, 145, 5, 3, color);
        rect(x + 1, 144, 3, 5, color);
        if (age === null) dot(x + 1, 145, "#efffff");
      }
    }
    jewel(224, 24, 13, 53);
    let n = round(45 * q);
    for (let i = 0; i < 5; i++) rect(228 + i, 73 - n, 1, n, chargeColors[+fire][i]);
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
    [52, -34, 51],
    [53, -34, 51],
    [55, -16, 40],
    [61.5, -16, 40],
    [63, -26, 50],
    [65, -26, 50],
    [67, 1, 12],
    [113, -6, 52],
    [114.9, -48, 59],
    [117.8, -48, 59],
    [119.2, -61, 62],
    [126.65, -61, 62],
    [128, 10, 86],
    [130, 12, 95],
    [155, 12, 95],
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
  const spit = [76.12, 80.42, 85.53, 90.05, 94.46, 100.1, 104.65];
  const gin = [-80, 64],
    book = [-95, 22],
    tom = [
      // The memory materialises facing Harry and holds his gaze as he speaks.
      [48, 12, 16],
      [66.3, 12, 16],
      [113, 19, 9],
      [113.5, -10, 26],
      [117.8, -10, 26],
    ],
    girl = [
      [0, ...gin],
      [126.8, ...gin],
      [128.6, -14, 83],
      [130, -12, 95],
    ];
  const words = [
    [37.6, 40.45, 0, "Open...", "Come on, open!"],
    [46.8, 49.7, 0, "Ginny, it’s Harry.", "Squeeze my hand."],
    [50.45, 54.3, 1, "She wrote to me, Harry.", "I wrote back."],
    [55, 58.4, 0, "She’s barely breathing!", "What did you do to her?"],
    [59, 62.3, 1, "I lent her an ear.", "She lent me her life."],
    [62.6, 65.8, 1, "Basilisk...", "Leave the girl. Take him."],
    [114.7, 117.2, 1, "No! Not the diary!", "Potter, stop!"],
    [120.7, 123.3, 2, "I threw it away, Harry.", "I swear I did."],
    [123.6, 126.65, 0, "I know. I found it.", "Come on. I’ve got you."],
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
    // Keep a speaking face visible as the actor settles after a turn.
    if (!moving && t > 45 && words.some(([a, b, k]) => t >= a && t < b && kind === k))
      dir = aimAt[0] < p[0] ? PI * 0.75 : PI * 0.25;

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
    fy = mix(fy, 46 - 6 * S(t, 48.85, 50.35), talk);
    let look = S(t, 65.84, 68.45) * S(t, 73.6, 69.25);
    fx = mix(fx, 0, look);
    fy = mix(fy, -56, look);
    const cutaway = S(t, 112.18, 114.58);
    fx = mix(fx, -28, cutaway);
    fy = mix(fy, 43, cutaway);
    let rescue = S(t, 117.72, 119.94);
    return [mix(fx, clamp(x + 3, -29, 29) * S(t, 129.8, 126), rescue), mix(fy, y - 12, rescue)];
  }

  function camera(t) {
    const a = follow(t - 0.19),
      b = follow(t),
      d = follow(t + 0.19);
    let [x, y] = [0, 1].map((i) => round((a[i] + 2 * b[i] + d[i]) * 0.25));
    return t < 42.82
      ? [clamp(x, -39, 39), clamp(y, 65, 499)]
      : [clamp(x, -29, 29), clamp(y, -56, 102)];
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
    // The low passes approach from below the player. Aim the bite
    // upstage and carry the neck through the leap before recovering.
    const reach = pulse(bt, -0.47, -0.04, 0.025, 0.47) * S(y, 16, 43);
    const lift =
      3 + 3 * reach +
      4.2 * wind +
      4.3 * sp +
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
    theta -= 0.26 * cos(theta) * reach;
    const ax = 12 * (cos(theta) - cos(neck)) + 4 * cos(theta) * reach,
      ay = (12 / 1.44) * (sin(theta) - sin(neck)) - 2 * reach;
    x += ax;
    y += ay;
    // The two diagonal passes cross behind the player. Reach downstage
    // into the takeoff lane and sweep past the feet before rejoining the
    // rail. Use the scheduled mark, independent of scrub direction.
    // Start the turn before the heavier coil loads up behind the neck.
    const dive = pulse(bt, -0.98, -0.015, 0.045, 0.57);
    const direction = abs(t - bites[1]) < 1 ? 1 : abs(t - bites[3]) < 1 ? -1 : 0;
    if (dive && direction) {
      const [tx, ty] = path(route, t - bt);
      const bearing = PI / 2 - direction * (0.57 - 0.38 * S(bt, 0.02, -0.22));
      theta += turn(theta, bearing) * dive;
      x = mix(x, tx + direction * (-13 + 18 * Math.tanh(6 * bt)), dive);
      y = mix(y, ty - 13 + 24 * bt, dive);
    }
    let side = cos(theta) < 0 ? -1 : 1,
      ang = atan2(sin(theta), abs(cos(theta)));
    const vx = 38 * cos(ang),
      vy = 26 * sin(ang);
    let gape = max(
      pulse(t, 69.82, 70.2, 70.94, 71.44),
      pulse(bt, -0.48, -0.2, 0.02, 0.164),
      pulse(st, -0.39, -0.13, 0.05, 0.33),
      pulse(t, 111.93, 112.16, 112.56, 112.99),
    );
    const mouth = [x + side * vx * 0.94, y - lift + vy * 0.94 - 1.8],
      skull = [x + side * vx * 0.51, y - lift + vy * 0.51 - 4];
    return {
      x,
      y,
      s,
      lift,
      gape,
      side,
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
  function coughAt(age) {
    return max(pulse(age, 0.29, 0.4, 0.44, 0.6), pulse(age, 0.64, 0.74, 0.79, 0.96));
  }
  function fighters(t, f, beat, age, fire, mark, q) {
    let hop = nearEvent(leaps, t),
      height = jumpHeight(hop),
      leaping = abs(hop) < leapHalfTime;
    let hurt = nearEvent(wounds, t),
      stun = pulse(hurt, 0, 0.08, 0.16, 0.31),
      cough = coughAt(hurt),
      x = hero[0],
      y = hero[1];
    let pre = !!beat && age >= -0.57 && age < 0.415,
      flash = age >= -0.09 && age <= 0.15;
    let p = path(route, t - 0.14),
      d = path(route, t + 0.14),
      sign = d[0] > p[0] ? 1 : -1;
    // The foot shadow stays on the paving when the head passes underneath.
    shadowAt(hero, 10 - (height * 3) / 11);
    queue(y, () => {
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
      // Face the approaching head through the entire leap. Tracking its
      // current position turned the figure around in midair.
      const dodge = leaping || brace ? action(t - f.bt - 0.2).skull : f.skull;
      if (stun > 0.05) {
        if (floor(t * 20) % 2) c.globalAlpha = 0.72;
        wand = duelPose(hero, f.skull, "hurt", stun);
      } else if (leaping) {
        c.translate(0, -round(height));
        wand = duelPose(hero, dodge, "jump", u(hop, -leapHalfTime, leapHalfTime));
      } else if (pre) {
        wand = castPose(hero, beat, age);
      } else if (cough > 0.04) {
        const side = action(t - hurt).skull[0] < x ? -1 : 1;
        wand = drawActor(hero, 0, 0, side < 0, "cough", round(7 * cough), 1, false);
        const breath = hurt < 0.62 ? hurt - 0.37 : hurt - 0.71;
        if (breath > 0) {
          for (let i = 0; i < 5; i++) {
            const dx = 11 + breath * (28 + i * 6);
            dot(x + side * dx, y - 26 + (i - 2) * (1 + breath * 5) - breath * 9,
              i % 2 ? "#ddee87" : "#a2c447");
          }
        }
      } else if (t >= 99.72 && t < 100.63) {
        // The close pass crosses overhead. Hold the look upstage
        // through release instead of turning with subpixel foot drift.
        const guard = pulse(t, 99.72, 99.97, 100.31, 100.63);
        wand = drawActor(hero, 0, t < 99.92 ? -1 : -2, false, "brace", round(7 * guard), 1, false);
      } else if (brace > 0.05) {
        wand = duelPose(hero, dodge, "brace", brace);
      } else wand = gait(route, t, mark);
      if (beat && age < 0) wandCharge(wand, q, fire);
      if (flash && beat) {
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = 0.46 * S(abs(age), 0.15, 0);
        sprite(fire ? A.shine : A.frost, wand[0] - 17, wand[1] - 17, 34, 34);
      }
      c.restore();
      if (hurt >= 0 && hurt < 0.41) {
        scatter([x, y - 17], hurt / 0.41, ["#9ec42d", "#e1ef81", "#558220"], 16);
      }
    });
    if (f.bt > 0 && f.bt < 0.36) {
      let pos = action(t - f.bt).mouth;
      scatter([pos[0], pos[1] + 5], f.bt / 0.36, ["#d4d5b2", "#acb796", "#707967"], 11);
    }
  }
  // Project the trailing slime along the flight tangent. The lower lobes
  // sag in world space, including as the projectile turns downwards.
  function slime(x, y, size, angle = 0) {
    if (size < 0.08) return;
    at(x, y, () => {
      c.scale(size, size);
      const wobble = sin(T * 22);
      c.save();
      c.rotate(angle);
      poly("#23331a", -13, -1, -7, -1.5, -4, -3.6, 1, -4, 5, -2, 6, 1, 4, 3, 0, 4, -4, 2, -8, 2);
      poly("#85ac25", -12, -0.6, -4, -2, -1, -3.5, 4, -2, 5, 0, 2, 2.6, -2, 2, -6, 1);
      poly("#d4ec48", -9, -0.6, -1, -3, 4, -1.5, 1, 0.6, -4, 0);
      ellipse(-1, -1.8, 2, 0.8, "#fcffac");
      ellipse(-6, 1, 2.8, 1.6 + wobble * 0.5, "#8aa919");
      ellipse(-15, wobble, 1.7, 0.9, "#c6e452");
      c.restore();
      ellipse(-1, 2, 1.7, 2.4 + wobble, "#779322");
      ellipse(2, 1, 1.2, 2.1 - wobble, "#c1d734");
    });
  }
  function puddle([x, y], age, fade) {
    if (!fade) return;
    at(x, y, () => {
      c.scale((0.36 + 0.64 * S(age, 0, 0.22)) * fade, fade);
      for (const [dx, dy, r] of [
        [0, 0, 10],
        [-7, -2, 5],
        [6, 2, 6],
        [-3, 3, 5],
        [10, -2, 3],
      ]) {
        ellipse(dx, dy + 0.9, r, r * 0.5, "#364823d9");
        ellipse(dx, dy, r, r * 0.48, "#89a522");
        ellipse(dx - r * 0.38, dy - 0.17 * r, r * 0.32, 0.53, "#e0eb67");
      }
      for (let j = 0; j < 4; j++) {
        const f = (age * 2 + j * 0.29) % 1;
        const r = 1.4 * sin(f * PI),
          x = j * 4 - 6;
        ellipse(x, -f * 6, r, r, "#bcd635");
        ellipse(x - 0.3, -f * 6 - 0.45, r * 0.55, r * 0.4, "#fcffad");
      }
    });
  }
  function venom(t, foe) {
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
          // Until the slime clears the jaw, draw above the projected
          // snout even on a strike directed upstage.
          const depth = ground + (connect ? 8 : 0);
          const snout = foe.y + sin(foe.ang) * 12;
          queue(f < 0.2 ? max(depth, snout + 1) : depth, () => {
            if (f > 0.1) {
              const tail = pos(clamp(k - 0.105));
              ellipse(tail[0], tail[1] + 3 + sin(f * 27), 1.35, 1.7, "#abcb34");
              ellipse(b[0], b[1] + 4, 0.8, 1.15, "#e1f363");
            }
            slime(...p, 1, atan2(p[1] - b[1], p[0] - b[0]));
          });
        } else {
          const r = S(f, 3.1, 2.04) * (connect ? S(f, 1.25, 1.54) : 1);
          puddle(end, f - 1.25, r);
          if (!connect) scatter(end, (f - 1.25) * 2, acid, 9);
        }
      }
    }
  }
  // The two spells read differently in silhouette. Draw pointing right
  // with the hot core at column 13, then turn in the native pixel grid.
  const flame = [
    ".......1..........",
    "........21.1111...",
    "...11...12233221..",
    ".....222333443321.",
    "....1122334444321.",
    "11222233344444432.",
    "....1222334444321.",
    "......11223333221.",
    ".....12221122211..",
    "....1......111....",
    "..................",
  ];
  const shard = [
    ".......2..........",
    "........3.........",
    ".........41.......",
    ".........2431.....",
    ".......123444431..",
    "....12344444444443",
    ".......112233321..",
    ".........1321.....",
    ".........31.......",
    "........2.........",
    ".......1..........",
  ];
  const fireInks = [null, "#e55318", "#ff9521", "#ffe64c", "#fffdd2"];
  const iceInks = [null, "#2964a2", "#449edd", "#8ce9ff", "#f4ffff"];
  function bolt([x, y], [x0, y0], [x1, y1], fire) {
    const length = hypot(x1 - x0, y1 - y0) || 1;
    const dx = (x1 - x0) / length, dy = (y1 - y0) / length;
    const travel = hypot(x - x0, y - y0);
    const colors = fire ? fireInks : iceInks;
    const rows = fire ? flame : shard;
    for (let j = -14; j <= 14; j++) {
      for (let i = -14; i <= 14; i++) {
        const u = round(dx * i + dy * j);
        if (u < -travel - 1) continue;
        const v = round(dx * j - dy * i);
        const color = colors[rows[5 + v]?.[13 + u]];
        if (color) dot(x + i, y + j, color);
      }
    }
    if (travel < 6) return;
    for (let n = 0; n < 5; n++) {
      const behind = 6 + (n * 7 + floor(T * 42)) % 16;
      if (behind > travel) continue;
      const side = (n % 2 ? 1 : -1) * (2 + R(n, 97) * 3);
      dot(x - behind * dx - side * dy, y - behind * dy + side * dx, colors[2 + n % 3]);
    }
  }
  // Project the travelling source onto the ground before the figures
  // are drawn. The pool follows the charge, then catches the impact.
  function spill(beat, age, fire) {
    const [x, y] = blend(beat.origin, beat.mark, S(age, 0, 0.44));
    const height = max(0, (path(route, beat.s)[1] - beat.origin[1]) * (1 - clamp(age / 0.44)));
    const strength = pulse(age, -0.32, 0, 0.46, 0.72);
    if (!strength) return;
    const w = round(28 + 22 * strength + 15 * pulse(age, 0.36, 0.47, 0.53, 0.68));
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = strength * 0.46;
    sprite(fire ? A.shine : A.frost, x - w / 2, y + height - w / 4, w, round(w / 2));
    c.restore();
  }

  function caveFx(t, beat, age, fire) {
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
  function spellFx(t, beat, age, fire) {
    let p = beat.mark;
    if (age < 0.44) {
      const start = beat.origin;
      let k = age / 0.44,
        head = blend(start, p, k);
      c.save();
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = 0.34;
      sprite(fire ? A.shine : A.frost, head[0] - 14, head[1] - 14, 28, 28);
      c.restore();
      if (beat.boss && age > 0.036) {
        bolt(head, start, p, fire);
        // A brief flare crosses the fireball as it rolls, while the
        // ice shard retains a narrow point all the way to contact.
        if (fire) {
          const r = round(3 + 4 * sin(k * PI) ** 2);
          const [x, y] = head;
          for (const sign of [-1, 1]) {
            for (let j = 1; j <= r; j++) {
              const ink = fireInks[j < 3 ? 4 : j < r - 1 ? 3 : 2];
              dot(x + sign * j, y - sign * round(j / 3), ink);
              dot(x + sign * round(j / 3), y + sign * j, ink);
            }
          }
        }
      } else bossSpark(...head, fire ? 9 : 7, fire);
    } else {
      let k = (age - 0.44) / 0.74;
      if (beat.boss) {
        const flank = body[beat.flank];
        if (flank) p = [flank[0], flank[1] - flank[4]];
      }
      let tone = fire ? amber : ["#effbff", "#90dfea", "#528ac5"];
      scatter(p, k * 1.54, tone, fire ? 17 : 10);
      if (k < 0.48) {
        c.save();
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = 0.85 * (1 - k / 0.48);
        sprite(fire ? A.shine : A.frost, p[0] - 18, p[1] - 18, 36, 36);
        c.restore();
        bossSpark(...p, max(3, 14 * (1 - k * 2)), fire);
        // Ice fractures into long needles. Cinders spread over a
        // shorter arc and fall with the fading edge of the flash.
        for (let j = 0; j < 7; j++) {
          const a = j * 2.4 + 0.38;
          const r = 3 + (18 + R(j, 5) * 20) * k;
          const length = round((fire ? 5 : 10) * (1 - k / 0.48));
          for (let i = 0; i < length; i++) {
            const d = r + i;
            const size = i < length * 0.42 ? 2 : 1;
            rect(p[0] + cos(a) * d, p[1] + sin(a) * d + (fire ? k * k * 22 : 0),
              size, size, tone[i < 2 ? 0 : j % tone.length]);
          }
        }
      }
    }
  }
  const volleys = [];
  function choreograph() {
    for (let e of bossEvents) {
      let f = action(e.hit);
      e.flank = targetPlate;
      const p = coil(e.hit, f)[e.flank];
      e.mark = p ? [p[0], p[1] - p[4]] : f.skull;
    }
    for (const beat of events) {
      const p = path(route, beat.s);
      const dx = beat.mark[0] - p[0], dy = beat.mark[1] - p[1];
      beat.flip = dx < 0;
      beat.view = beat.boss ? clamp(round(3.45 * (dy + 26) / max(40, abs(dx))), -1, 1) : 0;
      // Shoulder height varies with foreshortening. At close range the
      // wrist leads the flick, so aim from the wrist instead.
      const elevation = (beat.boss ? 19 - 1.4 * beat.view : 20) * figureScale;
      beat.degrees = round(atan2(dy + elevation, abs(dx) - 5 * figureScale) * 36 / PI) * 5;
      beat.origin = castPose(p, beat, 0, true);
      // The painted cast hold one wand pose for every target. Take the line
      // of the spell from where that wand actually ends.
      const [ox, oy] = beat.origin;
      beat.degrees = round(atan2(beat.mark[1] - oy, (beat.mark[0] - ox) * (beat.flip ? -1 : 1)) * 36 / PI) * 5;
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
        ground: f.mouth[1] + f.lift + 1.8,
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
    M: [65, 99, 85, 73, 65, 65, 65],
    N: [17, 25, 21, 19, 17, 17, 17],
    O: [14, 17, 17, 17, 17, 17, 14],
    P: [30, 17, 17, 30, 16, 16, 16],
    Q: [14, 17, 17, 17, 21, 18, 13],
    R: [30, 17, 17, 30, 20, 18, 17],
    S: [15, 16, 16, 14, 1, 1, 30],
    T: [31, 4, 4, 4, 4, 4, 4],
    U: [17, 17, 17, 17, 17, 17, 14],
    V: [17, 17, 17, 17, 17, 10, 4],
    W: [65, 65, 65, 73, 73, 73, 54],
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
    m: [0, 0, 118, 73, 73, 73, 73],
    n: [0, 0, 30, 17, 17, 17, 17],
    o: [0, 0, 14, 17, 17, 17, 14],
    p: [0, 0, 30, 17, 17, 17, 30, 16, 16],
    q: [0, 0, 15, 17, 17, 17, 15, 1, 1],
    r: [0, 0, 11, 12, 8, 8, 8],
    s: [0, 0, 15, 16, 14, 1, 30],
    t: [4, 4, 15, 4, 4, 4, 3],
    u: [0, 0, 17, 17, 17, 17, 15],
    v: [0, 0, 17, 17, 17, 10, 4],
    w: [0, 0, 65, 65, 73, 73, 54],
    x: [0, 0, 17, 10, 4, 10, 17],
    y: [0, 0, 17, 17, 17, 17, 15, 1, 14],
    z: [0, 0, 31, 2, 4, 8, 31],
    "’": [1, 1, 2],
    ".": [0, 0, 0, 0, 0, 0, 1],
    ",": [0, 0, 0, 0, 0, 0, 1, 1, 2],
    "!": [1, 1, 1, 1, 1, 0, 1],
    "?": [14, 17, 1, 2, 4, 0, 4],
  };
  function lettering(str, y, tone, left = 51, weight = 2) {
    for (let shade of [1, 0]) {
      let x = left;
      for (let ch of str) {
        const rows = letterRows[ch];
        if (!rows) {
          x += 4;
          continue;
        }
        const w = 32 - Math.clz32(max(...rows));
        for (let j = 0; j < rows.length; j++)
          for (let i = 0; i < w; i++)
            if (rows[j] & (1 << (w - 1 - i)))
              rect(x + i + shade, y + j + shade, weight, 1, shade ? "#060712" : tone);
        x += w + weight + (w === 1 ? 1 : 0);
      }
    }
  }

  function box(x, y, w, h, col = "#161520") {
    for (let [i, f] of ["#1a171a", "#fffceb", "#8e887d", col].entries()) {
      c.fillStyle = f;
      c.beginPath();
      c.roundRect(x + i, y + i, w - 2 * i, h - 2 * i, 4 - i * 0.6);
      c.fill();
    }
  }

  function dialogueBlink(age) {
    return abs(age - 1.37) < 0.062;
  }
  function speechFrame(age, sub) {
    return age < (sub ? 2.36 : 1.56) && sin(age * 23 + sin(age * 5) * 2) > 0.06;
  }
  function paintSpeech(k, str, sub) {
    box(8, 107, 224, 49, "#0b0a13cf");
    for (let j = 110; j < 153; j++)
      for (let i = 12 + (j % 2); i < 228; i += 2) dot(i, j, "#958ca538");
    rect(13, 114, 34, 34, "#b4a48c");
    lettering(["Harry", "Tom Riddle", "Ginny"][k], 113, "#ffd582");
    lettering(str, 125, "#fffaf0");
    if (sub) lettering(sub, 136, "#fffaf0");
  }

  // Portrait coordinates are local to the supplied 32px faces. Keep the
  // lids independent of the lips, including when a blink falls mid-word.
  const expressions = {
    tense: ["tllllllt", "ltmmmmfl", "lfsssslL"],
    soft:  ["tllllllt", "lmtlltml", "lfmmmmlL"],
    worried: ["tllllllt", "llsmmstl", "lfmssmlL"],
    speak: ["tllllllt", "ltmddmtl", "lfmppmlL"],
    round: ["tllllllt", "llmddmll", "lftmmtlL"],
    gasp: ["tltmmtlt", "llmddmll", "lfmppmll", ".lfmml.."],
  };
  const portraitInk = {
    d: "#3c1523", m: "#783332", p: "#df7763", s: "#e99871", t: "#ffbc85",
    f: "#ffcf99", l: "#ffd69e", L: "#ffddaf", b: "#49272a",
  };
  // Riddle holds his chin high until the fang hits the diary. His pupils
  // drop to the page first, then the ink starts eating into his outline.
  const memoryInk = {
    x: "#100e1b", h: "#211b28", l: "#3d3038", a: "#645058",
    s: "#995e50", t: "#d09270", f: "#f5ca9f", L: "#ffe5bd",
    w: "#fffbe1", i: "#50353a", m: "#763533", p: "#d97a66",
    g: "#164344", G: "#418475", v: "#adcdbe", d: "#303144",
  };
  function riddlePortrait(blink, phrase) {
    const panic = T > 114;
    const command = T >= 62.6 && !panic;
    rect(0, 0, 32, 32, "#203437");
    for (let i = 0; i < 60; i++)
      rect(R(i, 1) * 32, 2 + 3 * (i % 10), 1 + R(i, 2) * 5, 1, "#345251");
    stamp(0, 0, [
      ".............xxxxxxxxx",
      "..........xxxhhllllhhhxxx",
      ".......xxxhhllaallllhhhhxx",
      "......xhhlllllhhhhhhlllhhhx",
      "....xxhlllhhhxxxxhhhhhallhhx",
      "...xhlllhhxxxhhhhhhxxhlllhhx",
      "...xhlhhxxhhlllhhhxxxhhllhhx",
      "..xhlhhxhlllhhhxxstttxxhhxxx",
      "..xlhhhllhhhxxstfffLLLtxxxhx",
      "..xlhhlhhhxxstfffLLLLLLftxhx",
      "..xhhhhhxxsttfffffLLLLLLfxhx",
      "..xhhhhhxsttffffffLLLLLLftxx",
      "..xxhhxxsttffffffLLLLLLLftx",
      "...xhhxxsttfffffffLLLLLLftx",
      "...xhhxssttffffffftfLLLfftx",
      "...xhxstsstffffffftfLLLfftx",
      "....xstftstttffffftfLLLfftx",
      "....xstststtttfffftfLLLfft",
      ".....xstssttfffffftffLLLft",
      "......xsftstffLLLfttffLLft",
      ".......xsssttfffLfssttffft",
      ".......xxsssttffffttfffft",
      "......xxxssssttffffffffft",
      "......xxttssssttfffffffft",
      ".....xxxtttssssttfffffft",
      "....xhdxsttttsssttffffftx",
      "...xhdhxxstttttssstffftxx",
      "..xxdhlhxvstttttssstttxvhx",
      ".xxdhhlhxvwvsttttsxvvwvdhxx",
      "xxdhhhhlxvwwwvssxGGxvwdhhhdxx",
      "xdhhhhhhlxvwwwwxgGGgxvhhhhdhhxxx",
      "hhhhhhhhhxxvwwxvgGGgxhhhhhhhhhhh",
    ], memoryInk);
    stamp(10, 12, panic
      ? [".....hxx....xx..", "..hxxxtt....txxh", ".htttt.......ttx"]
      : command
        ? ["xx.............x", ".hxxxx.......xxx", "...tthxx...xxxtt"]
        : ["..xxxx........xx", ".htthxxx....xxxt", ".....ttt....tt.."], memoryInk);
    stamp(11, 15, blink
      ? ["...............", ".hxxxxxx...xxxx", "..ttttt....tttt"]
      : panic
        ? [".xxxxxxx...xxxx", "xwwwwwww..twwww", ".wwixxww...wixw", "..tiiit....tiit"]
        : [".xxxxxxx...xxxx", "..wwwxxw...wwix", "..twwixw...wwix"], memoryInk);
    stamp(15, 22, panic
      ? ["...smmms", "..mxxxxxm", "..mxpppxm", "...smmms"]
      : phrase
        ? [".smmmmm", "..mxxm.", "...pp.."]
        : command ? ["..mmmmm", "...ttt."] : ["m......m", ".mmmmmm.", "...ttt.."], memoryInk);
    if (panic) {
      for (let i = 0; i < 70 * S(T, 115, 117.2); i++) {
        const x = R(i, 6) * 30;
        rect(x, 32 - R(i, 8) * (x < 11 ? 32 : 10), 1 + (i % 3), 1, "#203437");
      }
    }
  }
  function portrait(k, age, blink, phrase) {
    if (k === 1) return riddlePortrait(blink, phrase);
    const gentle = k === 0 && T > 120;
    let mouth = "tense";
    if (gentle) mouth = "soft";
    if (k === 2) mouth = "worried";
    if (phrase) {
      if (k === 0 && age < 0.46) mouth = "gasp";
      else mouth = sin(age * 12) > 0.4 ? "round" : "speak";
    }
    c.drawImage(A.friends, blink ? 32 : 0, ((k + 2) % 3) * 32, 32, 32, 0, 0, 32, 32);
    stamp(k === 2 ? 7 : 17, 22, expressions[mouth], portraitInk);
    if (k === 2) {
      // Copper brows rise toward the bridge of the nose.
      stamp(4, 12, ["...bb....bb...", ".bbst....tsbb.", "..st......ts.."], portraitInk);
      for (const [x, y] of [[5, 20], [7, 21], [9, 20], [15, 20], [17, 21], [19, 20]])
        dot(x, y, "#bb6240");
      stamp(3, 26, ["..tt..tt", ".tffttfft", "tffftffft", "tfstftstf", "stftftfts", ".stststs"], portraitInk);
      if (!blink) {
        dot(18, 19, "#fffbe5");
        dot(18, 20 + Math.floor(age * 2), "#91cbd2");
      }
    } else {
      // A lifted inner brow when Harry calls out, relaxed after the rescue.
      if (T >= 55 && T < 59) stamp(11, 11, ["bb.............b", "..bbb........bb.", ".....bbb...bb..."], portraitInk);
      else if (!gentle) stamp(14, 11, ["...bb......", ".bbsf....b.", "btff.....sb"], portraitInk);
      stamp(19, 9, ["..m", ".m.", ".mm", "..m"], portraitInk);
      dot(13, 14, "#b9cdd4");
      dot(23, 15, "#b9cdd4");
    }
    if (blink) return;
    const iris = ["#267862", "#483345", "#8e4425"][k];
    const glint = ["#79b796", "#82645b", "#cc8149"][k];
    for (const x of k === 2 ? [6, 15] : [16, 25]) {
      const y = k === 2 ? 18 : 19;
      rect(x - 1, y - 1, 3, 1, "#211725");
      rect(x - 1, y, 2, 1, iris);
      dot(x - 1, y - 1, iris);
      dot(x - 1, y - 2, "#fffbe5");
      dot(x, y, glint);
    }
  }

  function speech(k, str, sub) {
    if (!A.dialog.has(str))
      A.dialog.set(
        str,
        layer(240, 160, () => paintSpeech(k, str, sub)),
      );
    sprite(A.dialog.get(str), 0, 0);
    const age = T - words.find((a) => a[3] === str)[0];
    at(14, 115, () => portrait(k, age, dialogueBlink(age), speechFrame(age, sub)));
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
      if (id === 6) hearth(0, -29, T + x * 0.91, 1.45);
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
      let h = round((4 + R(z + i, x) * 5 + (i === 0 ? 2 : 0)) * size),
        j = x + i * 2 + 0.9 * sin(7 * t + i);
      const wind = sin(t * 5 + i) * 2;
      poly(
        "#ff6b16",
        j - 2,
        y + 1,
        j - 2.4,
        y - h * 0.3,
        j + wind,
        y - h,
        j + 2.4,
        y - h * 0.32,
        j + 2,
        y + 1,
      );
      poly(
        "#ffc032",
        j - 2,
        y + 1,
        j - 1,
        y - h * 0.34,
        j + wind * 0.8,
        y - h * 0.75,
        j + 2,
        y + 1,
      );
    }
    ellipse(x, y - 0.9, 3.6, 1.7, "#ffef88");
    poly("#fff7bb", x - 2.4, y, x + sin(t * 6), y - 5.4 * size, x + 2.5, y);
    for (let j = 0; j < 3; j++) {
      let k = (((t * 13 + j * 5 + x + 154) % 15) + 15) % 15;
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
    // Venom and frost light for the Basilisk fight.
    const halo = (core, mid, rim) => layer(48, 48, () => {
      const g = c.createRadialGradient(24, 24, 1, 24, 24, 24);
      g.addColorStop(0, core);
      g.addColorStop(0.48, mid);
      g.addColorStop(1, rim);
      rect(0, 0, 48, 48, g);
    });
    A.venomLight = halo("#adcc4cb0", "#7a9b253b", "#6e971000");
    A.frost = halo("#abefffa8", "#478ed54a", "#3d94d800");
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
      if (t < 126.8) {
        const clasp = S(t, 120.55, 121.3) * S(t, 125.2, 123.65);
        drawActor(g, 2, 1, false, "clasp", round(8 * clasp), 1, false);
      } else gait(girl, t, hero, 0, 0, 0, 2);
      return;
    }
    const prone = 1 - S(t, 117.48, 119.24);
    shadowAt([g[0] - 13 * prone, g[1]], 9 + 11 * prone);
    const frame = t < 116.8 ? (sin(2.48 * t) > 0 ? -1 : 0) : round(u(t, 116.8, 120.55) * 48);
    drawActor(g, 2, 0, false, "rise", frame, 1, false);
  }
  const passage = pathSnakes();
  const trailSnakes = drawPatrol({ c, at, dot, rect, stamp, shadowAt, queue }, passage);
  function pathCast({ spine, age }, q) {
    const [x, y] = spine[8];
    const aim = [x, y - 2];
    if (age === null || age > 0.65) {
      person(...hero, atan2(y - hero[1], x - hero[0]), "idle");
      return;
    }
    const wand = duelPose(hero, aim, "cast", S(age, 0, release) * S(age, 0.65, impact));
    if (age < release) wandCharge(wand, q, true);
    else if (age < impact) {
      const progress = u(age, release, impact);
      const tip = blend(wand, aim, progress);
      const tail = blend(wand, aim, max(0, progress - 0.42));
      line("#ffda76", 1, ...tail, ...tip);
      spark(...tip, 5);
    }
  }

  function architecture(t) {
    let [x, y] = cam;
    function put(i, X, Y, flip = 0, a = 1) {
      if (abs(X - x) < 165 && Y - y < 175 && y - Y < 90) queue(Y, () => prop(i, X, Y, flip, a));
    }
    if (t < 42.82) {
      sprite(A.passage, -160, -16);
      trailSnakes(hero);
      const clock = passage.time;
      glints(clock);
      for (let [u, v] of [
        [-37, 92],
        [37, 92],
        [-81, 328],
        [-81, 478],
        [77, 386],
        [-50, 254],
        [49, 201],
      ])
        if (abs(y - v) < 97) hearth(u, v, clock);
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
        if (y - v < 89 && v - y < 85 + h) cascade(u, v, h, w, clock);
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
        wet(u, v, 6, clock);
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
    // The baked paving repeats at y=146. Seat the step across that join.
    if (y > 61) {
      for (const [i, tone] of [
        "#162726",
        "#708171",
        "#364c43",
        "#293b35",
        "#1c312d",
        "#152521",
      ].entries())
        rect(-124, 144 + i, 248, 1, tone);
      for (let i = -117; i <= 117; i += 26) {
        line("#152b2c", 0.85, i, 144, i + 1, 147, i + 1, 150);
        line("#a4925b", 0.6, i + 10, 147, i + 13, 145, i + 16, 147, i + 13, 149, i + 10, 147);
      }
    }
    if (t > 117) {
      c.save();
      c.globalCompositeOperation = "lighter";
      const light = S(t, 117, 124);
      for (const e of [-1, 1]) {
        c.globalAlpha = light * (0.16 + 0.02 * sin(t * 1.3 + e));
        const x = e * 30 + 2 * sin(t * 0.7);
        const beam = c.createLinearGradient(x, -61, x, 121);
        beam.addColorStop(0, "#b8e7d6");
        beam.addColorStop(1, "#80caba00");
        poly(beam, x + 15, -61, x + 27, -61, x - 3, 121, x - 46, 121);
        for (let j = 0; j < 18; j++) {
          const f = (R(j, e) + t * 0.11) % 1;
          c.globalAlpha = light * sin(f * PI) * (0.46 + 0.22 * sin(t * 4 + j));
          ellipse(e * (18 + R(j, 5) * 62) + sin(t + j) * 3, 138 - 103 * f, 0.55, 0.64, "#ffe6a1");
        }
      }
      c.restore();
    }
    glints(t);
    for (let e of [-1, 1]) {
      hearth(e * 50, -71, t, 0.77);
      hearth(e * 83, -71, t, 0.77);
      cascade(e * 124, -58, 47, 7, t);
      wet(e * 125, -48, 5, t);
      wet(e * 133, 1, 5, t);
      // Keep the approach to each statue clear on the way out.
      if (t < 116) put(8, 114 * e, 103, e > 0, S(t, 116, 113));
      c.save();
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = 0.42 + 0.06 * sin(t * 8 + e);
      sprite(A.shine, e * 64 - 52, 89, 104, 67);
      c.restore();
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
      let alive = 1 - S(t, 117.22, 117.72);
      at(...book, () => {
        ellipse(0, 1, 12, 5.2, "#17112161");
        poly("#231621", -10, -1, -2, -6, 10, -1, 10, 2, 2, 7, -10, 2);
        poly("#a57947", -9, -1, 2, 3, 9, -1, 9, 1, 2, 5.9, -9, 1.3);
        line("#ffe1a4", 0.8, -9, 0.4, 2, 5, 9, 0);
        poly("#191322", -10, -1, -2, -6.6, 10, -1.5, 2, 4.5);
        poly("#392437", -9, -1, -2, -6, 9, -1.5, 2, 3.7);
        poly("#211925", -7, -1, -2, -5, 7, -1.5, 2, 2.5);
        line("#b48b50", 0.55, -7, -1, -2, -5, 7, -1.5, 2, 2.5, -7, -1);
        line("#e7b464", 0.84, -8.5, -2.2, 2.9, 2.9);
        line("#b3392d", 1.25, -3, 3, -6, 5);
        for (const dx of [-1, 1]) {
          line("#f3c875", 0.8, 0, -2.9, dx * 2, -1.25, 0, 0.4);
        }
        ellipse(0, -1.2, 1, 0.74, "#9d3724");
        if (alive) {
          c.globalAlpha = alive * (0.64 + 0.22 * sin(5 * t));
          sprite(A.shine, -8, -9, 16, 16);
          c.globalAlpha = 1;
        }
        if (t > 115 && alive) {
          const pull = pulse(t, 115.2, 115.89, 117.36, 117.72);
          c.globalAlpha = pull;
          for (let i = 0; i < 13; i++) {
            const r = 1 - ((t * 1.8 + R(i, 12)) % 1);
            const a = t * 8 + i * 2.4;
            dot(cos(a) * 10 * r, -2 + sin(a) * 5 * r, i % 3 ? "#33213e" : "#e1ddff");
          }
          rect(-2, -2, 5, 1, "#efe1ff");
          rect(0, -3, 1, 3, "#fffcda");
        }
        if (t > 117.22) {
          c.globalAlpha = 1 - alive;
          line("#09060c", 1.5, -3, -3, 1, -1.3, -1, 0, 2, 2);
        }
      });
      let g = path(girl, t);
      queue(g[1], () => rescue(t, g));
      const p = path(tom, t);
      if (t > 113.5 && t < 117.8) queue(p[1], () => returnToDiary(t, p));
      if (t > 48.55 && t < 66.3) queue(p[1], () => {
        if (t < 51.05) revealMemory(t, p);
        if (t >= 50.4) {
          const order = S(t, 62.6, 63.33);
          drawActor(p, 1, 1, true, "command", round(8 * order), S(t, 66.3, 65.8), false);
        }
      });
    }
  }

  let emergingInk;
  function revealMemory(t, [x, y]) {
    // The clasp flashes first. Two tapered strokes follow the same arc
    // above Harry, arriving as the camera lifts to frame the memory.
    const glow = pulse(t, 48.55, 48.91, 49.04, 49.6);
    if (glow) at(book[0], book[1] - 1, () => {
      c.globalAlpha = glow;
      sprite(A.shine, -15, -15, 30, 30);
      rect(-4, 0, 9, 1, "#ffdf98");
      rect(0, -4, 1, 9, "#fffad8");
    });
    const travel = (t - 48.8) / 0.67;
    if (travel > 0 && travel < 1.8) {
      for (let i = 0; i < 104; i++) {
        const f = i / 103, lag = travel - f;
        if (lag < 0 || lag > 0.8) continue;
        const swell = sin(PI * f);
        const px = mix(book[0], x, f);
        const py = mix(book[1] - 1, y, f) - swell * (31 + 4 * sin(2 * PI * f));
        const wave = swell * sin(11 * f - 8 * travel);
        if (lag < 0.51) {
          const width = 1 + 2 * sin(PI * lag / 0.51);
          rect(px, py + wave * 3 - width / 2, 2, width, "#17132b");
          dot(px, py + wave * 3 - width / 2, lag < 0.06 ? "#fff5cb" : "#655983");
        }
        if (lag < 1 / 103) {
          const tip = py + wave * 3;
          rect(px - 2, tip, 5, 1, "#fff8cf");
          rect(px, tip - 2, 1, 5, "#fff8cf");
        }
        if (lag > 0.09 && lag < 0.58)
          dot(px, py - wave * 4, "#b5a9de");
        if (i % 3 === 0 && lag > 0.32 && lag < 0.4 + 0.4 * R(i, 8))
          dot(px, py - 16 * (lag - 0.32) * R(i, 2), i % 2 ? "#251d39" : "#eee4ff");
      }
    }

    const pool = pulse(t, 49.33, 49.62, 50, 50.96);
    if (!pool) return;
    at(x, y, () => {
      ellipse(0, 0, 16 * pool, 4 * pool, "#17132bba");
      for (let i = 0; i < 28; i++) {
        const f = (t - 49.35 - R(i, 4) * 0.68) / 0.92;
        if (f <= 0 || f >= 1) continue;
        const a = i * 2.4 + 5 * f;
        const radius = 14 * sin(PI * f);
        dot(cos(a) * radius, 3 * sin(a) - f * (26 + 22 * R(i, 9)), i % 3 ? "#302643" : "#ebddff");
      }
      if (t >= 50.4) return;
      // First draw the dark outline in ink, then let the original colours
      // settle behind a narrow silver edge. The final pixels match the idle pose.
      emergingInk ??= memoryPixels("command", 0);
      for (const { dx, dy, color, curl, band, start } of emergingInk) {
        const age = t - start;
        if (age < 0) continue;
        const tone = age < 0.04 ? "#b2a2d6" : age < 0.22 ? "#161325" :
          age < 0.265 ? (band ? "#5d527a" : "#f3ecff") : color;
        if (age >= 0.16) dot(dx, dy, tone);
        else {
          const drift = 5 * S(age, 0.16, 0);
          dot(dx + drift * cos(curl + 14 * age), dy + drift, tone);
        }
      }
    });
  }

  // Peel the outstretched cel from the shoes upwards, keeping the face
  // until the last flakes lift away. Only read the small local sprite once.
  let ink;
  function memoryPixels(mode, frame) {
    const [sheet, sx, sy, w, h, left, top] = frameFor(1, 1, mode, frame).source;
    const pixels = sheet.getContext("2d").getImageData(sx, sy, w, h).data;
    const flecks = [];
    for (let i = 0; i < w * h; i++) {
      if (!pixels[4 * i + 3]) continue;
      const dx = -1 - left - (i % w), dy = top + floor(i / w);
      // Cache the wavefront per pixel so scrubbing needs no simulation.
      const curl = R(i, 5) * 2 * PI;
      const start = mode === "command"
        ? 49.4 - dy * 0.011 + curl * 0.017 + 0.035 * sin(dx * 0.7)
        : 115.22 - dy * 0.031 + 0.22 * R(i, 7) + 0.09 * sin(dx * 0.8);
      flecks.push({ dx, dy, start, duration: mode === "panic" ? 0.77 + R(i, 4) * 0.27 : 0,
        color: `rgb(${pixels[4 * i]},${pixels[4 * i + 1]},${pixels[4 * i + 2]})`,
        curl, band: i % 4 });
    }
    return flecks;
  }
  function returnToDiary(t, [x, y]) {
    if (t < 115.15) {
      drawActor([x, y], 1, 1, true, "panic", round(8 * S(t, 114.3, 115.1)), S(t, 113.5, 114.55), false);
      return;
    }
    ink ??= memoryPixels("panic", 8);
    const palette = ["#19132b", "#393056", "#8071a0", "#dedafa"];
    // The old ink trails now carry the individual pixels. Widen the
    // stream as each grain lifts off, then pinch it down to the clasp.
    for (const { dx, dy, start, duration, color, curl, band } of ink) {
      const age = t - start;
      if (age >= duration) continue;
      if (age < 0) {
        dot(x + dx, y + dy, age > -0.055 ? palette[2 + (band & 1)] : color);
        continue;
      }
      const f = age / duration, s = f * (0.45 + 0.55 * f);
      const sweep = sin(PI * s);
      const swirl = curl + 9 * f;
      const spread = 6 * sin(PI * f) * (1 - s);
      const px = mix(x + dx, book[0], s) + spread * cos(swirl);
      const py = mix(y + dy, book[1] - 1, s) + spread * sin(swirl)
        - sweep * (9 + band * 3 + 4 * sin(5 * s + t * 3 + band));
      const tone = (band + floor(2 * curl)) % 4;
      if (band === 1 && f > 0.36) dot(px + 1, py - f, palette[0]);
      dot(px, py, palette[tone]);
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
  const hazards = rockfall({ c, layer, at, dot, rect, queue, shadowAt, S, R });
  function render(t) {
    T = t;
    sickness = pulse(nearEvent(wounds, t), 0, 0.085, 1.74, 2.65);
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
    let q = S(age, -1.1, -0.1) * S(age, 0.085, 0);
    const castAge = passage.active?.age;
    if (castAge != null && castAge < impact) {
      fire = true;
      q = pulse(castAge, 0, release, release, release + 0.085);
    }
    q = round(q * 45) / 45;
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
                  : t > 126.65
                    ? [0, 137]
                    : t > 113
                      ? path(girl, t)
                      : focus;
    if (t > 113.5 && t < 117.8) mark = blend(path(tom, t), book, S(t, 116, 117.2));
    if (beat) mark = beat.mark;
    cam = camera(t);
    if (foe) {
      const k = max(foe.hurt * 0.38, foe.snap * 0.21, state.reaction ? 0.6 : 0);
      const [dx, dy] = rockShake(t);
      cam[0] = clamp(cam[0] + dx + round(1.4 * k * sin(t * 59)), -29, 29);
      cam[1] = clamp(cam[1] + dy + round(1.1 * k * cos(t * 51)), -56, 102);
    }
    at(120 - cam[0], 80 - cam[1], () => {
      architecture(t);
      if (beat && beat.boss) spill(beat, age, fire);
      if (fight) venom(t, foe);
      if (fight && t < 113.6) fighters(t, foe, beat, age, fire, mark, q);
      else {
        let wand;
        queue(hero[1], () => {
          shadowAt(hero);
          if (t >= 55 && t <= 61.5) {
            const raise = S(t, 55, 55.68) * S(t, 61.5, 61);
            wand = drawActor(hero, 0, 0, false, "guard", round(8 * raise), 1, false);
            return;
          }
          // Hold a standing pose at the cast mark until the next input.
          const stopped = t < 36 && passage.snakes.find((snake) => snake.stop === t);
          if (stopped) return pathCast(stopped, q);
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
          if (age < 0 && beat) wandCharge(wand, q, fire);
        });
      }
      hazards(t);
      if (body.length > 2) {
        if (t < 73) scatter([0, -70], (t - 68.9) * 0.68, ["#998466", "#53493a"], 23);
        drawSnake(body, foe, fire, S(t, 68.55, 69.52) * S(t, 114.82, 113.18));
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

      if (beat && beat.boss && age < 0) {
        let pt = body[beat.flank];
        if (pt) {
          let a = pt[0],
            b = pt[1] - pt[4],
            v = S(age, -0.75, -0.21);
          c.save();
          c.globalAlpha = v * (0.6 + 0.31 * cos(t * 18));
          c.globalCompositeOperation = "lighter";
          rect(a - 3, b, 7, 1, fire ? "#cca255" : "#409ac0");
          rect(a, b - 3, 1, 7, fire ? "#fad77d" : "#8ddfff");
          rect(a - 1, b - 1, 3, 3, fire ? "#ffe8af" : "#cdf9ff");
          c.restore();
        }
      }
      if (beat && age >= 0) (beat.boss ? spellFx : caveFx)(t, beat, age, fire);
      if (t > 111.9 && t < 114.86) {
        for (let i = 0; i < 12; i++) {
          let p = body.find((p) => p[3] > i * 14);
          if (p) scatter([p[0], p[1] - p[4]], t - 112 - i * 0.165, amber, 14);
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
    // Keep the score strip out of the pauses between dialogue portraits.
    else if (t < 46.8 || (t > 71.7 && t < 114.7)) {
      c.globalAlpha = (1 - shade) * S(t, 46.8, 46.25) + S(t, 71.7, 72.15) * S(t, 114.7, 114.2);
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
      [115.28, "rustle", 0.24, 0.8, 2, 0.1],
      [116.16, "turn", 0.26, 0.76, 3, -0.18],
      [116.91, "rustle", 0.16, 1.2, 2, -0.36],
      [117.52, "slot", 0.28, 0.78, 3, -0.44],
      [118.3, "rustle", 0.24, 0.7],
      [119.46, "rustle", 0.064, 1.25],
      [120.45, "rustle", 0.17],
      [129.95, "turn", 0.25, 0.61],
      [138.05, "chime", 0.23, 0.75],
      [148.7, "turn", 0.21, 0.5],
      [154.18, "clear", 0.24],
    ])
      cue(...q);
    // Pan from the projected source. Use the continuous framing here
    // so planning the audio never forces a full camera bake at startup.
    const panAt = (x, t) => clamp((x - camera(t)[0]) / 155, -0.72, 0.72);
    const mouthPan = (t) => panAt(action(t).mouth[0], t);
    for (let [i, e] of events.entries()) {
      let p = panAt(path(route, e.s)[0], e.s);
      const windup = 0.48;
      cues.push({ t: e.s - windup, name: "charge", windup, v: 0.2, priority: 2, pan: p });
      cue(e.s, e.fire ? "cast" : "ice", 0.51, 0.94 + R(i, 22) * 0.16, 5, p);
      cue(
        e.hit,
        e.boss ? "hit" : "rock",
        e.boss ? 0.54 : 0.68,
        0.86 + R(i, 8) * 0.24,
        5,
        panAt(e.mark[0], e.hit),
      );
    }
    for (const { stop, spine } of passage.snakes) {
      cue(stop - 0.45, "hiss", 0.14, 1.55, 1, panAt(spine[0][0], stop));
    }
    for (const { s, targets } of volleys) {
      cue(s, "poison", 0.43, 0.94, 4, mouthPan(s));
      cue(s + 1.25, "splash", 0.32, 1.02, 3, panAt(targets[0][0], s + 1.25));
    }
    for (let s of wounds) cue(s, "hit", 0.46, 1.43, 5);
    for (let s of shifts) cue(s[0] + 0.28, "rustle", 0.27, 0.54, 2);
    for (let s of bites) {
      cue(s - 0.83, "hiss", 0.32, 1.09, 3, mouthPan(s - 0.22));
      cue(s - 0.31, "turn", 0.31, 2.05, 3, mouthPan(s));
      cue(s, "bite", 0.74, 1, 5, mouthPan(s));
    }
    for (const [sample, time] of leaps.entries()) {
      const t = time + airHalfTime;
      cues.push({ t, name: "step", sample, v: 0.092, rate: 0.86, priority: 2, pan: path(route, t)[0] / 210 });
    }
    for (const [hit, x, , size] of rockImpacts) {
      const pan = panAt(x, hit);
      if (size >= 1) {
        cue(hit - 1.35, "rock", 0.19, 0.67, 3, pan);
        cue(hit - 0.77, "rustle", 0.14, 0.86, 2, pan);
      }
      cue(hit, "rock", size >= 1 ? 0.54 : 0.21 * size, 2.7 - 1.55 * size, size >= 1 ? 4 : 2, pan);
    }
    for (const [start] of words) cue(start, "voice", 0.16, 1, 3);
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
        if (p === girl && t < 126.8) continue;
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
  // Only the timing of each line leaves the story, for the music duck.
  const lines = words.map(([start, end]) => [start, end]);
  return { render, passage, cues, speech: lines, probe: { camera, coil, action, events, hero: (t) => path(route, t) } };
}
