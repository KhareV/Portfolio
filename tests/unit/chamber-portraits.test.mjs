import { test } from "node:test";
import assert from "node:assert/strict";
import { blinkTimes, cast, eyePose, lipPose, voiced } from "../../app/components/intro/portraits.js";
import { createFaces } from "../../app/components/intro/sharpFaces.js";
import { dialogue, playbackTime, sceneTime } from "../../app/components/intro/dialogue.js";

const performances = dialogue.flatMap(({ speaker, end, cues }) =>
  cues.map(([start, key], i) => ({ start, end: cues[i + 1]?.[0] ?? end, speaker, key })),
);
const speakers = cast.map((_, kind) =>
  performances.filter(({ speaker }) => speaker === kind).map(({ key }) => key),
);

test("dialogue stays ordered and playback seeks preserve the fight and walk home", () => {
  const keys = new Set();
  let last = 0;
  for (const { start, end, speaker, rows, cues } of dialogue) {
    assert.ok(start >= last && end > start && cast[speaker]);
    assert.ok(rows.length <= 5 && rows.length > 0 && rows.every(Boolean));
    assert.equal(cues[0][0], start);
    last = end;
  }
  for (const { start, end, key } of performances) {
    assert.ok(!keys.has(key), key);
    assert.ok(blinkTimes[key] > 0 && blinkTimes[key] < end - start, key);
    keys.add(key);
  }
  for (let frame = 0; frame <= 140 * 60; frame++) {
    const t = frame / 60;
    assert.ok(Math.abs(sceneTime(playbackTime(t)) - t) < 1e-9);
  }
  assert.equal(sceneTime(117.88), 77.88);
  assert.equal(sceneTime(185), 135);
});

test("each line moves the eyes as well as the mouth", () => {
  for (const { start, end, key: line } of performances) {
    const eyes = new Set(), mouths = new Set();
    for (let frame = 0; frame < (end - start) * 60; frame++) {
      eyes.add(eyePose(line, frame / 60));
      mouths.add(lipPose(line, frame / 60));
    }
    assert.ok(eyes.has("closed") && eyes.has("half"), `${line} blinks`);
    assert.ok(eyes.size >= 4, `${line} only shows ${[...eyes]}`);
    assert.ok(mouths.size >= 3, line);
    for (const pose of mouths) {
      assert.ok(voiced(pose) || ["still", "pressed", "breath", "tense", "smirk", "smile"].includes(pose),
        `Unknown mouth pose ${pose} in ${line}`);
    }
  }
});

test("Harry, Ron and Ginny close their lips between syllables and blink inside each line", () => {
  const open = (pose) => pose === "open" || pose === "round" || pose === "shout";
  for (const { start, end, speaker: kind, key: line } of performances) {
    if (kind === 1) continue;
    const length = end - start;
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

test("all dialogue lines paint opaque frames using the speaker's palette", () => {
  for (const [kind, group] of Object.entries(speakers)) {
    const { base, background, palette } = cast[kind];
    // Harry and Ron are resampled to 96px; Tom and Ginny are drawn on 48px.
    assert.equal(96 % base.length, 0, "each portrait fills the 96px canvas in whole blocks");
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
  [[48, 49, 8, 2], [66, 51, 7, 3]],
  [[40, 38, 20, 7], [62, 38, 10, 6]],
  [[38, 40, 20, 10], [62, 42, 12, 8]],
  [[40, 44, 14, 5], [60, 44, 11, 5]],
];

test("a blink closes both eyes even when mouth and effects are changing", () => {
  const whites = [["M", "S", "Q"], ["u", "q"], ["w", "x", "y"], ["a", "D"]];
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

test("Ron holds his gaze through the reunion and shuts both eyes in the hug", () => {
  const at = (t, box) => region(faces(3, "reunion", t).pixels, box);
  const iris = pack(cast[3].palette.e);
  for (const [x, y, w, h] of eyes[3]) {
    // Look below the lash line so a raised lid can't stand in for a pupil.
    const box = [x, y + 2, w, h - 2];
    for (const t of [0.1, 0.6, 1, 1.4, 1.8, 2.1]) {
      assert.ok(at(t, box).filter((pixel) => pixel === iris).length >= 4, `iris at ${t}`);
    }
    assert.deepEqual(at(1, box), at(2.1, box));
    assert.deepEqual(at(2.4, box), at(blinkTimes.reunion, box));
  }
  const brow = [60, 39, 11, 5];
  assert.deepEqual(at(0.1, brow), at(2.1, brow));
  assert.notDeepEqual(at(2.1, brow), at(2.4, brow));
});

test("Ron closes his lips for both consonants in Blimey when he sees Ginny", () => {
  const mouth = (t) => region(faces(3, "reunion", t).pixels, [49, 61, 15, 7]);
  assert.equal(lipPose("reunion", 0.58), "pressed");
  assert.deepEqual(mouth(0.58), mouth(0.82));
  assert.notDeepEqual(mouth(0.58), mouth(0.71));
  assert.notDeepEqual(mouth(0.82), mouth(0.95));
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

test("Harry's head sits centred in the portrait frame", () => {
  let left = 96, right = -1;
  for (const row of cast[0].base.slice(0, 80)) {
    const first = row.search(/[^.]/), last = row.length - 1 - [...row].reverse().join("").search(/[^.]/);
    if (first >= 0) { left = Math.min(left, first); right = Math.max(right, last); }
  }
  assert.ok(Math.abs(left - (95 - right)) <= 1, `margins ${left} and ${95 - right}`);
});

test("Harry's poses only touch his eyes, brows and mouth", () => {
  const { base, background, palette } = cast[0];
  const colors = { ".": background, ...palette };
  // Keep the scar and both upper rims outside the brow and eyelid patches.
  const moving = [
    [44, 41, 13, 3], [67, 44, 8, 3],
    [48, 47, 8, 6], [66, 50, 8, 5],
    [39, 70, 30, 17],
  ];
  const inside = (x, y) => moving.some(([l, t, w, h]) => x >= l && x < l + w && y >= t && y < t + h);
  const seen = new Set();
  for (const line of speakers[0]) {
    for (let frame = 0; frame < 210; frame++) {
      const { key, pixels } = faces(0, line, frame / 60);
      if (seen.has(key)) continue;
      seen.add(key);
      for (let i = 0; i < pixels.length; i++) {
        const x = i % 96, y = Math.floor(i / 96);
        if (!inside(x, y)) assert.equal(pixels[i], pack(colors[base[y][x]]), `${line} ${x},${y}`);
      }
    }
  }
  assert.ok(seen.size >= 30, `only ${seen.size} distinct Harry frames`);
});

function checkGaze(kind, restLine, raisedLine) {
  const hidden = ["b", "q", "u"].map((key) => pack(cast[kind].palette[key]));
  const [near, far] = pupilCenters(kind, restLine, 0);
  for (const line of speakers[kind]) {
    for (let frame = 0; frame < 240; frame++) {
      const age = frame / 60;
      const pose = eyePose(line, age);
      if (pose === "closed" || pose === "half") {
        const { pixels } = faces(kind, line, age);
        for (const box of eyes[kind]) {
          assert.ok(region(pixels, box).every((pixel) => !hidden.includes(pixel)), line);
        }
        continue;
      }
      const [left, right] = pupilCenters(kind, line, age);
      for (const axis of [0, 1]) {
        const drift = (left[axis] - near[axis]) - (right[axis] - far[axis]);
        assert.ok(Math.abs(drift) <= 0.5, `${line} at ${age}s, ${pose}`);
      }
    }
  }
  const upward = pupilCenters(kind, raisedLine, 0.4);
  for (const [i, point] of [near, far].entries()) assert.ok(point[1] - upward[i][1] > 1);
}

test("Tom's eyes track together through turns, dips and blinks", () => {
  checkGaze(1, "introduction", "command");
});

test("Harry's irises slide the same way in both eyes", () => {
  const iris = new Set(["a", "b", "c"].map((k) => pack(cast[0].palette[k])));
  const centre = (pixels, [x, y, w, h]) => {
    let sx = 0, n = 0;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (iris.has(pixels[j * 96 + i])) { sx += i; n++; }
    assert.ok(n, "iris visible");
    return sx / n;
  };
  const at = (line, age) => eyes[0].map((box) => centre(faces(0, line, age).pixels, box));
  const [near0, far0] = at("gate", 0);
  let checked = 0;
  for (const line of speakers[0]) {
    for (let frame = 0; frame < 240; frame++) {
      const pose = eyePose(line, frame / 60);
      if (pose !== "turn" && pose !== "glance") continue;
      const [near, far] = at(line, frame / 60);
      assert.ok(near < near0 - 0.5 && far < far0 - 0.5, `${line} ${pose}`);
      assert.ok(Math.abs((near - near0) - (far - far0)) <= 1, `${line} ${pose}`);
      checked++;
    }
  }
  assert.ok(checked > 0, "a glance appears in Harry's lines");
});

test("Harry keeps his eyes on Ginny and saves the small smile for the end", () => {
  const brow = (line, t) => region(faces(0, line, t).pixels, [44, 40, 13, 5]);
  for (let frame = 0; frame < 174; frame++) {
    const age = frame / 60;
    assert.ok(["down", "dip", "half", "closed"].includes(eyePose("rescue", age)));
    assert.notEqual(lipPose("rescue", age), "smile");
    if (age < 2.8) assert.notEqual(lipPose("comfort", age), "smile");
  }
  assert.deepEqual(brow("rescue", 0.2), brow("challenge", 0.2));
  assert.notDeepEqual(brow("challenge", 0.2), brow("challenge", 1.8));
  assert.notDeepEqual(brow("comfort", 2.9), brow("challenge", 1.8));
  assert.equal(lipPose("comfort", 2.9), "smile");
  assert.equal(eyePose("comfort", 2.9), "soft");
});

test("Harry's lips follow the syllables, his jaw drops on open vowels, and a seek restores him", () => {
  const lips = [53, 70, 14, 4], chin = [39, 75, 30, 10];
  const crop = (line, time, box) => region(faces(0, line, time).pixels, box).join();
  const shapes = new Set();
  for (let frame = 0; frame < 171; frame++) shapes.add(crop("gate", frame / 60, lips));
  assert.ok(shapes.size >= 6, `${shapes.size} mouth shapes in the gate line`);
  const still = crop("gate", 0, chin);
  for (let frame = 0; frame < 171; frame++) {
    const age = frame / 60, pose = lipPose("gate", age);
    const dropped = crop("gate", age, chin) !== still;
    assert.equal(dropped, ["open", "round", "teeth", "shout"].includes(pose), `${pose} at ${age}`);
  }
  const rest = faces(0, "gate", 0).pixels.slice();
  faces(0, "gate", 2.1);
  assert.deepEqual(faces(0, "gate", 0).pixels, rest);
});

test("Tom's brow, lips and chin move independently and reset on a seek", () => {
  const crop = (time, box) => region(faces(1, "introduction", time).pixels, box);
  const brow = [40, 33, 34, 5], lips = [49, 56, 16, 8], chin = [40, 64, 24, 10];
  const rest = faces(1, "introduction", 0).pixels.slice();
  // He raises a brow during the first vowel of “alive”, before his jaw rises.
  assert.notDeepEqual(crop(0.7, brow), crop(0.76, brow));
  assert.deepEqual(crop(0.7, lips), crop(0.76, lips));
  assert.deepEqual(crop(0.7, chin), crop(0.76, chin));
  assert.notDeepEqual(crop(0, chin), crop(0.7, chin));
  assert.deepEqual(crop(0, chin), crop(0.85, chin));
  assert.notDeepEqual(crop(0, lips), crop(3.7, lips));
  assert.deepEqual(faces(1, "introduction", 0).pixels, rest);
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
