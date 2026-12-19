import { test } from "node:test";
import assert from "node:assert/strict";
import { characterFrames, footfall } from "../../app/components/intro/actors.js";

test("planted feet cancel track travel and only faster strides have a flight phase", () => {
  for (const pace of [0, 0.5, 1]) {
    const [heel] = footfall(6, pace);
    let airborne = 0;
    for (let frame = 0; frame < 24; frame++) {
      const [x, lift] = footfall(frame, pace);
      const [, otherLift] = footfall((frame + 12) % 24, pace);
      if (lift === 0) assert.equal(x + (((frame + 18) % 24) * 30) / 24, heel);
      if (lift > 0 && otherLift > 0) airborne++;
    }
    assert.deepEqual(footfall(6, pace), [heel, 0]);
    assert.deepEqual(footfall(30, pace), [heel, 0]);
    assert.equal(airborne, [0, 2, 6][pace * 2]);
  }
});

// Record the raster commands without a browser or GPU. A single overflow
// can leave stray pixels in an unrelated frame when scrubbing backwards.
function sheet(width, height) {
  let tx, ty;
  const dots = [];
  const ctx = {
    save() {},
    restore() {},
    translate(x, y) {
      tx = x;
      ty = y;
      dots.length = 0;
    },
    fillRect(x, y, w, h) {
      dots.push([x + tx, y + ty, w, h, this.fillStyle]);
    },
  };
  return { width, height, dots, getContext: () => ctx };
}

test("all directions and poses fit their atlas cells, with spells attached to the lit tip", () => {
  const get = characterFrames(sheet);
  const slots = new Set();
  function check(kind, view, mode, index) {
    const pose = get(kind, view, mode, index);
    const {
      source: [image, x, y, w, h, left, top, dw, dh],
      tip,
    } = pose;
    assert.ok(x >= 0 && y >= 0 && x + w <= image.width && y + h <= image.height);
    assert.equal(w, dw);
    assert.equal(h, dh);
    assert.ok(image.dots.length > 0);
    assert.ok(image.dots.every(([a, b, dx, dy]) => [a, b, dx, dy].every(Number.isInteger)));
    assert.ok(
      image.dots.every(([a, b, dx, dy]) => a >= x && a + dx <= x + w && b >= y && b + dy <= y + h),
      [kind, view, mode, index].join("/"),
    );
    if (mode === "cast") {
      assert.ok(
        image.dots.some(
          ([a, b, , , color]) =>
            color === "#ffcd88" && a - x + left === tip[0] && b - y + top === tip[1],
        ),
      );
    }
    slots.add(image);
    assert.equal(get(kind, view, mode, index), pose);
  }
  for (let view = -2; view <= 2; view++) {
    for (let kind = 0; kind < 3; kind++) {
      for (const mode of ["idle", "walk", "jog", "run"]) {
        for (let i = 0; i < (mode === "idle" ? 4 : 24); i++) check(kind, view, mode, i);
      }
    }
    for (let i = 0; i < 8; i++) check(0, view, "cast", i);
    for (let i = 1; i <= 6; i++) check(0, view, "reach", i);
  }
  for (const mode of ["hurt", "brace", "jump", "cough"]) {
    for (let i = 0; i < (mode === "jump" ? 18 : 8); i++) check(0, 0, mode, i);
  }
  for (let i = 0; i <= 8; i++) {
    check(0, 0, "guard", i);
    check(1, 1, "command", i);
    check(1, 1, "panic", i);
    check(2, 1, "clasp", i);
  }
  for (let i = -1; i <= 48; i++) check(2, 0, "rise", i);
  assert.ok(slots.size > 1);
});

test("speech and blinks change each face without changing the stance or wand position", () => {
  for (const kind of [0, 1, 2]) {
    for (const view of [0, 1, 2]) {
      const get = characterFrames(sheet);
      const read = (blink, talk) => {
        const {
          source: [sheet, x, y, , , left, top],
          tip,
        } = get(kind, view, "idle", blink ? 2 : 0, talk);
        const face = [],
          body = [];
        for (const [a, b, width, height, color] of sheet.dots) {
          const px = a - x + left,
            py = b - y + top;
          (py < -27 ? face : body).push([px, py, width, height, color]);
        }
        return { face, body, tip };
      };
      const resting = read(false, false);
      for (const pose of [read(true, false), read(false, true)]) {
        assert.notDeepEqual(pose.face, resting.face);
        assert.deepEqual(pose.body, resting.body);
        assert.deepEqual(pose.tip, resting.tip);
      }
    }
  }
});

test("the last recovery frame matches Ginny's standing pose on the next beat", () => {
  function render(mode, frame) {
    const {
      source: [image, x, y],
    } = characterFrames(sheet)(2, 0, mode, frame);
    return image.dots.map(([a, b, ...rest]) => [a - x, b - y, ...rest]);
  }
  assert.deepEqual(render("rise", 48), render("idle", 0));
});
