import { test } from "node:test";
import assert from "node:assert/strict";
import { cueDelay, roomLevel, speechDuck, SPEECH_DUCK, stoneRoom } from "../../app/components/intro/mixer.js";

test("music dips under each line and recovers smoothly", () => {
  const lines = [
    [10, 12],
    [12.4, 14],
  ];
  assert.equal(speechDuck(5, lines), 1);
  assert.equal(speechDuck(11, lines), SPEECH_DUCK);
  assert.equal(speechDuck(12.2, lines), SPEECH_DUCK, "no lift between close lines");
  assert.equal(speechDuck(15, lines), 1);
  let last = speechDuck(13.9, lines);
  for (let t = 13.9; t < 14.6; t += 0.01) {
    const level = speechDuck(t, lines);
    assert.ok(level >= last - 1e-12 && level - last < 0.03);
    last = level;
  }
});

test("the room is dry on the console and widest in the stone hall", () => {
  const console_ = roomLevel(5),
    cavern = roomLevel(30),
    hall = roomLevel(90),
    outro = roomLevel(150);
  assert.ok(console_ < 0.06 && outro < 0.06);
  assert.ok(cavern > 0.25 && hall > cavern && hall < 0.45);
});

test("the synthetic stone room is stereo, finite, deterministic and decays", () => {
  const rate = 24000;
  const [l, r] = stoneRoom(rate);
  const [l2] = stoneRoom(rate);
  assert.deepEqual(l, l2);
  assert.equal(l.length, r.length);
  assert.ok(l.every(Number.isFinite) && r.every(Number.isFinite));
  const energy = (a, from, to) => a.slice(from, to).reduce((s, v) => s + v * v, 0);
  const tenth = Math.floor(l.length / 10);
  assert.ok(energy(l, 0, tenth) > 1000 * energy(l, 9 * tenth, l.length));
  // Decorrelated channels give the hall width.
  let dot = 0;
  for (let i = 0; i < l.length; i++) dot += l[i] * r[i];
  assert.ok(Math.abs(dot) / Math.sqrt(energy(l, 0) * energy(r, 0)) < 0.5);
});

test("cues are scheduled for the frame that shows them", () => {
  assert.equal(cueDelay(10, 10, 0, 0), 0);
  assert.ok(Math.abs(cueDelay(10.04, 10, 0.01, 1 / 60) - (0.04 + 1 / 60 - 0.01)) < 1e-12);
  // Already late: play now.
  assert.equal(cueDelay(9.9, 10, 0.02), 0);
});
