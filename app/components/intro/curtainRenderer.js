// Renderer for the intro's loading screen: the braided greeting ribbon and the
// falling snow, drawn on one 2D canvas. It normally runs in a worker
// (curtainWorker.js) on an OffscreenCanvas, so the main thread can parse
// models, compile shaders and upload textures without the loading screen
// skipping a frame; browsers without OffscreenCanvas run it on the page.
//
// The ribbon is a canvas port of React Bits' <TextLoop /> (wave shape, `cross`
// braid, edge fade): the same path geometry, the same `textLength` spacing,
// the same shadow of the top band on the lower one. The bands and shadows
// never move, so they are drawn once per size; each frame only places the
// glyphs (pre-rasterised bitmaps from greetingGlyphs.js) along the curves.
//
// No DOM access: everything it needs arrives in `init` / `resize`.

const VIEW_W = 1200;
const VIEW_H = 520;
const CX = VIEW_W / 2;
const CY = VIEW_H / 2;
const EDGE_PAD = 6;
const FADE_STEPS = 8;
const SAMPLES_PER_SEGMENT = 240;

export const RIBBON = {
  curviness: 58,
  ribbonWidth: 124,
  tilt: -5,
  crossAngle: 18,
  speed: 70, // viewBox units per second along the curve
  edgeFade: 0.38,
  fontSize: 76,
  letterSpacing: 2,
  ribbonColor: "#3d44c4",
  crossColor: "#f5f4fb",
  textColor: "#ffffff",
  crossTextColor: "#120f17",
  // the ribbon's place on screen (CSS px): centred, 45% down, >= 1100px wide
  minWidth: 1100,
  centerY: 0.45,
  // soft shadow of the whole ribbon on the sky
  dropShadow: { y: 22, blur: 30, color: "rgba(38, 36, 96, 0.26)" },
  // entrance: rise and fade in
  enter: { duration: 1.6, rise: 28 },
};

const SNOW_LAYERS = [
  // area per flake (px²), radius, fall speed (px/s), sway, opacity
  {
    density: 5200,
    radius: [0.6, 1.4],
    speed: [14, 26],
    sway: [6, 14],
    alpha: 0.55,
  },
  {
    density: 15000,
    radius: [1.5, 2.6],
    speed: [30, 52],
    sway: [12, 24],
    alpha: 0.8,
  },
  {
    density: 62000,
    radius: [3.2, 5.6],
    speed: [62, 96],
    sway: [20, 38],
    alpha: 0.92,
  },
];

const smootherstep = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const wrap = (v, length) => ((v % length) + length) % length;
const between = ([min, max]) => min + Math.random() * (max - min);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

const makeCanvas = (width, height) => {
  const w = Math.max(1, Math.ceil(width));
  const h = Math.max(1, Math.ceil(height));
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
};

// ---------- ribbon geometry (TextLoop's wave path, as quadratic segments) ----------

const waveAmplitude = (flip) => {
  const room = Math.max(20, CY - RIBBON.ribbonWidth / 2 - EDGE_PAD);
  return Math.min(Math.max(0, RIBBON.curviness) * 2.2, room * 2) * flip;
};

// "M -320 CY Q -160 CY-a 0 CY T 320 CY T 640 CY T 960 CY T 1280 CY T 1520 CY"
const waveSegments = (flip) => {
  const a = waveAmplitude(flip);
  const ends = [0, 320, 640, 960, 1280, VIEW_W + 320];
  const segments = [];
  let start = [-320, CY];
  let control = [-160, CY - a];
  for (const x of ends) {
    const end = [x, CY];
    segments.push([start, control, end]);
    control = [2 * end[0] - control[0], 2 * end[1] - control[1]];
    start = end;
  }
  return segments;
};

const wavePathData = (flip) => {
  const a = waveAmplitude(flip);
  return `M -320 ${CY} Q -160 ${CY - a} 0 ${CY} T 320 ${CY} T 640 ${CY} T 960 ${CY} T 1280 ${CY} T ${VIEW_W + 320} ${CY}`;
};

// Arc-length table: positions and tangents at evenly spaced samples.
const buildCurve = (flip) => {
  const xs = [];
  const ys = [];
  for (const [[x0, y0], [cx, cy], [x1, y1]] of waveSegments(flip)) {
    for (let i = xs.length ? 1 : 0; i <= SAMPLES_PER_SEGMENT; i += 1) {
      const t = i / SAMPLES_PER_SEGMENT;
      const u = 1 - t;
      xs.push(u * u * x0 + 2 * u * t * cx + t * t * x1);
      ys.push(u * u * y0 + 2 * u * t * cy + t * t * y1);
    }
  }
  const lengths = new Float64Array(xs.length);
  for (let i = 1; i < xs.length; i += 1) {
    lengths[i] =
      lengths[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]);
  }
  return {
    xs: Float64Array.from(xs),
    ys: Float64Array.from(ys),
    lengths,
    length: lengths[lengths.length - 1],
    path: wavePathData(flip),
  };
};

const pointAt = (curve, s, out) => {
  const { xs, ys, lengths } = curve;
  let lo = 0;
  let hi = lengths.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (lengths[mid] <= s) lo = mid;
    else hi = mid;
  }
  const span = lengths[hi] - lengths[lo] || 1;
  const t = (s - lengths[lo]) / span;
  out.x = xs[lo] + (xs[hi] - xs[lo]) * t;
  out.y = ys[lo] + (ys[hi] - ys[lo]) * t;
  out.angle = Math.atan2(ys[hi] - ys[lo], xs[hi] - xs[lo]);
  return out;
};

const buildFadeStops = (edgeFade) => {
  const width = Math.min(1, Math.max(0, edgeFade)) * 0.3;
  if (width <= 0) return [];
  const stops = [];
  for (let i = 0; i <= FADE_STEPS; i += 1) {
    const t = i / FADE_STEPS;
    stops.push([t * width, smootherstep(t)]);
  }
  for (let i = FADE_STEPS; i >= 0; i -= 1) {
    const t = i / FADE_STEPS;
    stops.push([1 - t * width, smootherstep(t)]);
  }
  return stops;
};

// ---------- renderer ----------

/**
 * @param {HTMLCanvasElement|OffscreenCanvas} canvas full-screen target
 * @param {{ onFirstFrame?: () => void, requestFrame?: Function, cancelFrame?: Function }} hooks
 */
export function createCurtainRenderer(canvas, hooks = {}) {
  const context = canvas.getContext("2d", { alpha: true });
  const requestFrame =
    hooks.requestFrame ||
    (typeof requestAnimationFrame === "function"
      ? requestAnimationFrame
      : (callback) => setTimeout(() => callback(performance.now()), 16));
  const cancelFrame =
    hooks.cancelFrame ||
    (typeof cancelAnimationFrame === "function"
      ? cancelAnimationFrame
      : clearTimeout);

  const mainCurve = buildCurve(1);
  const crossCurve = buildCurve(-1);
  const half = RIBBON.crossAngle / 2;
  const mainAngle = ((RIBBON.tilt + half) * Math.PI) / 180;
  const crossAngle = ((RIBBON.tilt - half) * Math.PI) / 180;
  const fadeStops = buildFadeStops(RIBBON.edgeFade);
  const point = { x: 0, y: 0, angle: 0 };

  let width = 0; // CSS px
  let height = 0;
  let dpr = 1;
  let glyphs = null; // { unit: string[], advance: {char: viewBox units}, white: {char: bitmap}, ink: {...} }
  let layout = null;
  let frameId = null;
  let running = false;
  let startedAt = null;
  let last = 0;
  let travel = 0;
  let firstFrameSent = false;
  let flakes = [];
  let sprite = null;

  // Spacing exactly as SVG textLength + lengthAdjust="spacing" would give.
  const fitText = (curve) => {
    const unitWidth = glyphs.unit.reduce(
      (sum, ch) => sum + glyphs.advance[ch],
      0,
    );
    const reps =
      unitWidth > 0 ? Math.max(1, Math.round(curve.length / unitWidth)) : 1;
    const count = reps * glyphs.unit.length;
    const extra = (curve.length - reps * unitWidth) / count;
    const centers = new Float64Array(count);
    const chars = new Array(count);
    let cursor = 0;
    for (let i = 0; i < count; i += 1) {
      const ch = glyphs.unit[i % glyphs.unit.length];
      const advance = glyphs.advance[ch] + extra;
      centers[i] = cursor + advance / 2;
      chars[i] = ch;
      cursor += advance;
    }
    return { centers, chars };
  };

  const strokeBand = (ctx, curve, angle, color, scale) => {
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.translate(CX, CY);
    ctx.rotate(angle);
    ctx.translate(-CX, -CY);
    ctx.strokeStyle = color;
    ctx.lineWidth = RIBBON.ribbonWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke(new Path2D(curve.path));
    ctx.restore();
  };

  const fadeGradient = (ctx, w) => {
    const gradient = ctx.createLinearGradient(0, 0, w, 0);
    for (const [offset, opacity] of fadeStops) {
      gradient.addColorStop(offset, `rgba(255, 255, 255, ${opacity})`);
    }
    return gradient;
  };

  // Static layers for the current size.
  const buildLayout = () => {
    const ribbonWidthCss = Math.max(width, RIBBON.minWidth);
    const ribbonHeightCss = (ribbonWidthCss * VIEW_H) / VIEW_W;
    const scale = (ribbonWidthCss * dpr) / VIEW_W; // viewBox unit -> device px
    const rw = Math.ceil(ribbonWidthCss * dpr);
    const rh = Math.ceil(ribbonHeightCss * dpr);

    // Lower band.
    const lower = makeCanvas(rw, rh);
    strokeBand(
      lower.getContext("2d"),
      crossCurve,
      crossAngle,
      RIBBON.crossColor,
      scale,
    );

    // The top band's shadow on the lower band, then the top band.
    const upper = makeCanvas(rw, rh);
    const upperCtx = upper.getContext("2d");
    const sigma = Math.max(4, RIBBON.ribbonWidth * 0.11) * scale;
    const drop = Math.max(4, RIBBON.ribbonWidth * 0.08) * scale;
    const far = rw * 2; // draw the stroke off-canvas, keep only its shadow
    upperCtx.save();
    upperCtx.shadowColor = "rgba(0, 0, 0, 0.42)";
    upperCtx.shadowBlur = sigma * 2;
    upperCtx.shadowOffsetX = far;
    upperCtx.shadowOffsetY = drop;
    upperCtx.translate(-far, 0);
    upperCtx.setTransform(scale, 0, 0, scale, -far, 0);
    upperCtx.translate(CX, CY);
    upperCtx.rotate(mainAngle);
    upperCtx.translate(-CX, -CY);
    upperCtx.strokeStyle = "#000";
    upperCtx.lineWidth = RIBBON.ribbonWidth;
    upperCtx.lineCap = "round";
    upperCtx.lineJoin = "round";
    upperCtx.stroke(new Path2D(mainCurve.path));
    upperCtx.restore();
    upperCtx.globalCompositeOperation = "destination-in";
    strokeBand(upperCtx, crossCurve, crossAngle, "#000", scale);
    upperCtx.globalCompositeOperation = "source-over";
    strokeBand(upperCtx, mainCurve, mainAngle, RIBBON.ribbonColor, scale);

    // Drop shadow of the whole (faded) ribbon on the sky.
    const shadowPad = Math.ceil(
      (RIBBON.dropShadow.blur * 2 + RIBBON.dropShadow.y) * dpr,
    );
    const silhouette = makeCanvas(rw, rh);
    const silhouetteCtx = silhouette.getContext("2d");
    strokeBand(silhouetteCtx, crossCurve, crossAngle, "#000", scale);
    strokeBand(silhouetteCtx, mainCurve, mainAngle, "#000", scale);
    silhouetteCtx.globalCompositeOperation = "destination-in";
    silhouetteCtx.fillStyle = fadeGradient(silhouetteCtx, rw);
    silhouetteCtx.fillRect(0, 0, rw, rh);
    const shadow = makeCanvas(rw + shadowPad * 2, rh + shadowPad * 2);
    const shadowCtx = shadow.getContext("2d");
    const shadowFar = (rw + shadowPad * 2) * 2;
    shadowCtx.shadowColor = RIBBON.dropShadow.color;
    shadowCtx.shadowBlur = RIBBON.dropShadow.blur * dpr;
    shadowCtx.shadowOffsetX = shadowFar;
    shadowCtx.shadowOffsetY = RIBBON.dropShadow.y * dpr;
    shadowCtx.drawImage(silhouette, shadowPad - shadowFar, shadowPad);

    const ribbon = makeCanvas(rw, rh);
    const ribbonCtx = ribbon.getContext("2d");

    layout = {
      scale,
      rw,
      rh,
      x: Math.round((width * dpr - rw) / 2),
      y: Math.round(height * dpr * RIBBON.centerY - rh / 2),
      lower,
      upper,
      shadow,
      shadowPad,
      ribbon,
      ribbonCtx,
      fade: fadeGradient(ribbonCtx, rw),
      mainText: fitText(mainCurve),
      crossText: fitText(crossCurve),
    };
  };

  const drawGlyphs = (ctx, curve, text, angle, offset, bitmaps) => {
    const { scale } = layout;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const { centers, chars } = text;
    for (let i = 0; i < centers.length; i += 1) {
      const bitmap = bitmaps[chars[i]];
      if (!bitmap) continue;
      pointAt(curve, wrap(offset + centers[i], curve.length), point);
      // band rotation about the viewBox centre, then to device px
      const dx = point.x - CX;
      const dy = point.y - CY;
      const x = (CX + dx * cos - dy * sin) * scale;
      const y = (CY + dx * sin + dy * cos) * scale;
      if (x < -bitmap.width || x > layout.rw + bitmap.width) continue;
      const turn = point.angle + angle;
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      ctx.setTransform(c, s, -s, c, x, y);
      ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };

  // ---------- snow ----------

  const makeSprite = () => {
    const size = 64;
    const spriteCanvas = makeCanvas(size, size);
    const spriteCtx = spriteCanvas.getContext("2d");
    const glow = spriteCtx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    glow.addColorStop(0, "rgba(255, 255, 255, 1)");
    glow.addColorStop(0.45, "rgba(255, 255, 255, 0.85)");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    spriteCtx.fillStyle = glow;
    spriteCtx.fillRect(0, 0, size, size);
    return spriteCanvas;
  };

  const makeFlake = (layer, anywhere) => ({
    layer,
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -10 - Math.random() * height * 0.2,
    radius: between(layer.radius),
    speed: between(layer.speed),
    sway: between(layer.sway),
    swayRate: 0.4 + Math.random() * 0.9,
    phase: Math.random() * Math.PI * 2,
  });

  const fillSnow = () => {
    const area = width * height;
    const next = [];
    for (const layer of SNOW_LAYERS) {
      const count = Math.round(area / layer.density);
      const kept = flakes
        .filter((flake) => flake.layer === layer)
        .slice(0, count);
      next.push(...kept);
      for (let i = kept.length; i < count; i += 1)
        next.push(makeFlake(layer, true));
    }
    flakes = next;
  };

  const drawSnow = (dt, time) => {
    // A breeze that slowly turns, never a gale.
    const wind = Math.sin(time * 0.13) * 14 + Math.sin(time * 0.041 + 1.3) * 9;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const flake of flakes) {
      const depth = flake.radius / 3;
      flake.y += flake.speed * dt;
      flake.x +=
        (wind * (0.35 + depth) +
          Math.sin(time * flake.swayRate + flake.phase) * flake.sway) *
        dt;
      if (flake.y - flake.radius > height)
        Object.assign(flake, makeFlake(flake.layer, false));
      if (flake.x < -12) flake.x += width + 24;
      else if (flake.x > width + 12) flake.x -= width + 24;
      const size = flake.radius * 2.6;
      context.globalAlpha = flake.layer.alpha;
      context.drawImage(
        sprite,
        flake.x - size / 2,
        flake.y - size / 2,
        size,
        size,
      );
    }
    context.globalAlpha = 1;
    context.setTransform(1, 0, 0, 1, 0, 0);
  };

  // ---------- frame ----------

  const frame = (now) => {
    if (!running) return;
    frameId = requestFrame(frame);
    const seconds = now / 1000;
    if (startedAt === null) {
      startedAt = seconds;
      last = seconds;
    }
    const dt = Math.min(0.05, seconds - last);
    last = seconds;
    travel += RIBBON.speed * dt;

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);

    if (layout && glyphs) {
      const { ribbonCtx, rw, rh } = layout;
      ribbonCtx.setTransform(1, 0, 0, 1, 0, 0);
      ribbonCtx.globalCompositeOperation = "source-over";
      ribbonCtx.clearRect(0, 0, rw, rh);
      ribbonCtx.drawImage(layout.lower, 0, 0);
      drawGlyphs(
        ribbonCtx,
        crossCurve,
        layout.crossText,
        crossAngle,
        wrap(-travel, crossCurve.length),
        glyphs.ink,
      );
      ribbonCtx.drawImage(layout.upper, 0, 0);
      drawGlyphs(
        ribbonCtx,
        mainCurve,
        layout.mainText,
        mainAngle,
        wrap(travel, mainCurve.length),
        glyphs.white,
      );
      if (fadeStops.length) {
        ribbonCtx.globalCompositeOperation = "destination-in";
        ribbonCtx.fillStyle = layout.fade;
        ribbonCtx.fillRect(0, 0, rw, rh);
        ribbonCtx.globalCompositeOperation = "source-over";
      }

      const entered = easeOut(
        Math.min(1, (seconds - startedAt) / RIBBON.enter.duration),
      );
      const rise = Math.round(RIBBON.enter.rise * (1 - entered) * dpr);
      context.globalAlpha = entered;
      context.drawImage(
        layout.shadow,
        layout.x - layout.shadowPad,
        layout.y - layout.shadowPad + rise,
      );
      context.drawImage(layout.ribbon, layout.x, layout.y + rise);
      context.globalAlpha = 1;
    }

    drawSnow(dt, seconds);

    if (!firstFrameSent) {
      firstFrameSent = true;
      hooks.onFirstFrame?.();
    }
  };

  return {
    resize(next) {
      width = next.width;
      height = next.height;
      dpr = next.dpr;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      if (next.glyphs) glyphs = next.glyphs;
      if (!sprite) sprite = makeSprite();
      fillSnow();
      if (glyphs) buildLayout();
    },
    start() {
      if (running) return;
      running = true;
      frameId = requestFrame(frame);
    },
    stop() {
      running = false;
      if (frameId !== null) cancelFrame(frameId);
      frameId = null;
    },
  };
}

/** The glyph scale the renderer expects for a viewport (device px per viewBox unit). */
export const glyphScaleFor = (viewportWidth, dpr) =>
  (Math.max(viewportWidth, RIBBON.minWidth) * dpr) / VIEW_W;
