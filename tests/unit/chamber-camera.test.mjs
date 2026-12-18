import { test } from "node:test";
import assert from "node:assert/strict";
import { createStory } from "../../app/components/intro/story.js";
import { integerScale, devicePixels, snap } from "../../app/components/intro/pixelGrid.js";

// Run the story without a browser: every canvas call is a no-op, which is
// enough to drive its motion tracks and the baked camera.
function stubCanvas(width, height) {
  const ctx = new Proxy(
    {},
    {
      get(target, key) {
        if (key in target) return target[key];
        if (key === "getImageData" || key === "createImageData")
          return (...a) => {
            const [w, h] = a.length > 2 ? a.slice(2) : a;
            return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h };
          };
        if (/^create(Linear|Radial)Gradient$|^createPattern$/.test(key)) return () => ({ addColorStop() {} });
        if (key === "measureText") return () => ({ width: 4 });
        return () => {};
      },
      set(target, key, value) {
        target[key] = value;
        return true;
      },
    },
  );
  return { width, height, getContext: () => ctx };
}
const { max, min, round, sign } = Math;
const clamp = (x, a = 0, b = 1) => max(a, min(b, x)),
  u = (x, a, b) => clamp((x - a) / (b - a)),
  smooth = (x) => x * x * (3 - 2 * x),
  S = (x, a, b) => smooth(u(x, a, b)),
  mix = (a, b, t) => a + (b - a) * t,
  R = (x, y = 0) => {
    let k = Math.imul(x, 1720413743) ^ Math.imul(y, 1597334677);
    k = Math.imul(k ^ (k >>> 16), 0x45d9f3b);
    return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
  };
function story() {
  const A = new Proxy({}, { get: (t, k) => (t[k] ??= stubCanvas(192, 120)) });
  return createStory(stubCanvas(240, 160).getContext(), A, stubCanvas, { clamp, S, u, mix, R, smooth });
}
const { probe, bakeAhead } = story();

// Count A-B-A pixel flicks: a 1 px move undone within 0.12 s.
function flicks(series) {
  let n = 0,
    dir = 0,
    at = -9;
  for (let i = 1; i < series.length; i++) {
    const d = series[i][1] - series[i - 1][1];
    if (!d) continue;
    if (dir && sign(d) !== dir && series[i][0] - at < 0.12) n++;
    dir = sign(d);
    at = series[i][0];
  }
  return n;
}

for (const hz of [60, 120, 144]) {
  test(`at ${hz} Hz the hero holds still against the room and the room never flicks`, () => {
    let hero = 0,
      room = 0,
      jumps = [];
    for (const i of [0, 1]) {
      const screen = [],
        cam = [];
      let last;
      for (let f = 20 * hz; f <= 130 * hz; f++) {
        const t = f / hz,
          c = probe.camera(t),
          h = round(probe.hero(t)[i]);
        screen.push([t, h - c[i]]);
        cam.push([t, c[i]]);
        if (last !== undefined && Math.abs(c[i] - last) > 1) jumps.push(t);
        last = c[i];
      }
      hero += flicks(screen);
      room += flicks(cam);
    }
    // Before the baked camera: 891 / 1556 / 1673 hero flicks.
    assert.ok(hero <= 30, `hero flicks: ${hero}`);
    assert.equal(room, 0);
    // The only multi-pixel moves are the deliberate cut into the hall.
    assert.ok(jumps.every((t) => t > 42.5 && t < 43.1), jumps.join(" "));
  });
}

test("the camera is a pure function of time, whichever way it is scrubbed", () => {
  const fresh = story();
  const times = Array.from({ length: 400 }, (_, i) => 20 + ((i * 7919) % 110000) / 1000);
  // Read the fresh story out of order, before and while its track is baked.
  const scattered = times.map((t) => fresh.probe.camera(t));
  while (!bakeAhead(500));
  assert.deepEqual(scattered, times.map((t) => probe.camera(t)));
});

test("the baked camera keeps the authored framing within two pixels", () => {
  for (let f = 20 * 60; f <= 130 * 60; f++) {
    const t = f / 60;
    if (t > 42.5 && t < 43.1) continue;
    const c = probe.camera(t),
      free = probe.framing(t);
    for (const i of [0, 1]) assert.ok(Math.abs(c[i] - free[i]) <= 2, `${t}: ${c} vs ${free}`);
  }
});

test("the LCD maps each game pixel to a whole number of device pixels", () => {
  for (const ratio of [1, 1.25, 1.5, 2, 2.625, 3]) {
    for (const ideal of [0.9, 1.04, 2.5, 2.88, 3.375, 4.1]) {
      const scale = integerScale(ideal, ratio);
      const px = devicePixels(scale, ratio);
      assert.ok(scale <= ideal + 1e-9);
      assert.ok(Math.abs(px - round(px)) < 1e-9, `${ideal} @ ${ratio}: ${px}`);
      // Never more than one device pixel per game pixel smaller than ideal.
      assert.ok(devicePixels(ideal, ratio) - px < 1);
    }
  }
  // Below one device pixel per game pixel there is no whole step to take.
  assert.equal(integerScale(0.3, 1), 0.3);
  assert.equal(snap(10.26, 2), 10.5);
  assert.equal(snap(10.2, 3), 31 / 3);
});
