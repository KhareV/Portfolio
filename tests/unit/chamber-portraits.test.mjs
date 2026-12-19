import { test } from "node:test";
import assert from "node:assert/strict";
import { blinkTimes, cast, eyePose, lipPose, voiced } from "../../app/components/intro/portraits.js";
import { createFaces } from "../../app/components/intro/sharpFaces.js";

const speakers = {
  0: ["gate", "rescue", "challenge", "comfort"],
  1: ["introduction", "bargain", "command", "panic"],
  2: ["confession"],
};

test("each line moves the eyes as well as the mouth", () => {
  for (const line of Object.values(speakers).flat()) {
    const eyes = new Set(), mouths = new Set();
    for (let frame = 0; frame < 150; frame++) {
      eyes.add(eyePose(line, frame / 60));
      mouths.add(lipPose(line, frame / 60));
    }
    assert.ok(eyes.has("closed") && eyes.has("half"), `${line} blinks`);
    assert.ok(eyes.size >= 4, `${line} only shows ${[...eyes]}`);
    assert.ok(mouths.size >= 3, line);
  }
});

test("Harry and Ginny close their lips between syllables and blink inside each line", () => {
  const open = (pose) => pose === "open" || pose === "round" || pose === "shout";
  const lengths = { gate: 2.85, rescue: 2.9, challenge: 3.4, confession: 2.6, comfort: 3.05 };
  for (const [line, length] of Object.entries(lengths)) {
    assert.ok(blinkTimes[line] > 0.2 && blinkTimes[line] < length - 0.2, line);
    // A painted mouth that never closes reads as a frozen gape.
    let since = 0, previous = "still", flaps = 0;
    for (let frame = 0; frame < length * 60; frame++) {
      const pose = lipPose(line, frame / 60);
      since = open(pose) ? since + 1 : 0;
      assert.ok(since <= 18, `${line} holds its mouth open at ${frame / 60}s`);
      if (open(pose) && !open(previous)) flaps++;
      previous = pose;
    }
    assert.ok(flaps >= 5, line);
    assert.ok(voiced(lipPose(line, 0.1)), line);
  }
});

const faces = createFaces({
  R: (x, y) => ((x * y) % 11) / 10,
  S: (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a))),
});

const pack = (hex) => Buffer.from(hex.slice(1) + "ff", "hex").readUInt32LE();

test("all nine lines paint opaque frames using the speaker's palette", () => {
  for (const [kind, group] of Object.entries(speakers)) {
    const { base, background, palette } = cast[kind];
    for (const row of base) {
      assert.equal(row.length, base.length);
      for (const c of row) assert.ok(c === "." || palette[c], c);
    }
    const allowed = new Set([background, ...Object.values(palette)].map(pack));
    if (kind === "2") {
      allowed.add(pack("#fff8e6"));
      allowed.add(pack("#cfe6e8"));
    }
    for (const line of group) {
      const keys = new Set();
      for (let frame = 0; frame < 240; frame++) {
        const { key, pixels } = faces(Number(kind), line, frame / 60);
        if (keys.has(key)) continue;
        keys.add(key);
        assert.equal(pixels.length, 96 * 96);
        assert.ok(pixels.every((v) => allowed.has(v)), line);
      }
      assert.ok(keys.size >= 8, `${line} has ${keys.size} distinct frames`);
    }
  }
});

function region(pixels, [x, y, w, h]) {
  const rows = [];
  for (let j = y; j < y + h; j++) rows.push(...pixels.subarray(j * 96 + x, j * 96 + x + w));
  return rows;
}

const eyes = [
  [[38, 46, 18, 10], [68, 48, 12, 8]],
  [[42, 42, 18, 10], [66, 43, 12, 8]],
  [[38, 40, 20, 10], [62, 42, 12, 8]],
];

test("a blink closes both eyes even when mouth and effects are changing", () => {
  const whites = [["p", "q"], ["u", "q"], ["w", "x", "y"]];
  for (const [kind, pair] of eyes.entries()) {
    const light = whites[kind].map((c) => pack(cast[kind].palette[c]));
    for (const line of speakers[kind]) {
      const at = blinkTimes[line];
      for (const box of pair) {
        const visible = (t) => region(faces(kind, line, t).pixels, box).some((v) => light.includes(v));
        assert.ok(visible(at - 0.15), line);
        assert.ok(!visible(at), line);
        assert.ok(visible(at + 0.15), line);
      }
    }
  }
});

function pupilCenters(kind, line, age) {
  const pupil = pack(cast[kind].palette.b);
  const { pixels } = faces(kind, line, age);
  return eyes[kind].map((box) => {
    const width = box[2];
    let x = 0, y = 0, count = 0;
    region(pixels, box).forEach((color, i) => {
      if (color !== pupil) return;
      count++;
      x += i % width;
      y += Math.floor(i / width);
    });
    assert.ok(count, line);
    return [x / count, y / count];
  });
}

for (const [kind, name, rest, glance, downward] of [
  [0, "Harry", ["gate", 0], ["gate", 0.96], ["rescue", 0.6]],
  [1, "Tom", ["introduction", 0], ["command", 0], ["introduction", 1.1]],
]) {
  test(`${name}'s pupils move together on the glance and the downward look`, () => {
    const forward = pupilCenters(kind, ...rest);
    for (const [axis, pose] of [glance, downward].entries()) {
      const next = pupilCenters(kind, ...pose);
      const shifts = forward.map((point, i) => next[i][axis] - point[axis]);
      assert.ok(shifts.every((d) => axis ? d > 1 : d < -1));
      assert.ok(Math.abs(shifts[0] - shifts[1]) <= 1);
    }
  });
}

test("Harry's rims and bridge stay fixed on every glance and blink", () => {
  const rest = faces(0, "gate", 0).pixels;
  for (const line of speakers[0]) {
    for (let frame = 0; frame < 210; frame++) {
      const { pixels } = faces(0, line, frame / 60);
      for (let y = 40; y < 64; y++) {
        for (let x = 30; x < 86; x++) {
          if (eyes[0].some(([left, top, w, h]) =>
            x >= left && x < left + w && y >= top && y < top + h)) continue;
          const i = y * 96 + x;
          assert.equal(pixels[i], rest[i], line);
        }
      }
    }
  }
});

test("the tear and the diary dissolve reset on a backward seek", () => {
  for (const [kind, line] of [[1, "panic"], [2, "confession"]]) {
    const start = faces(kind, line, 0).pixels.slice();
    const end = faces(kind, line, 2.46).pixels;
    const color = pack(kind === 2 ? "#fff8e6" : cast[kind].background);
    const count = (pixels) => pixels.filter((c) => c === color).length;
    assert.ok(count(end) > count(start));
    assert.deepEqual(faces(kind, line, 0).pixels, start);
  }
});
