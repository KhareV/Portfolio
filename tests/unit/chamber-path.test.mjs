import test from "node:test";
import assert from "node:assert/strict";
import { bounce, drop, impact, pickup, pathSnakes } from "../../app/components/intro/pathSnakes.js";

test("patrol tails follow the head through randomized turns without leaving the bends", () => {
  let turns = 0;
  const path = pathSnakes(() => (++turns % 7) / 7);
  const limits = [
    [33, 367, 66, 408],
    [-72, 314, -16, 352],
    [21, 221, 55, 261],
  ];
  for (const snake of path.snakes) {
    const [left, top, right, bottom] = limits[snake.index];
    const initial = turns;
    for (let frame = 0; frame < 3600; frame++) {
      const head = snake.spine[0];
      snake.move(1 / 60);
      const [x, y] = snake.spine[0];
      assert.ok(x >= left && x <= right && y >= top && y <= bottom);
      assert.equal(snake.spine.length, 32);
      if (snake.spine[0] !== head) {
        assert.equal(snake.spine[1], head);
        assert.ok(Math.abs(head[0] - x) <= 1 && Math.abs(head[1] - y) <= 1);
      }
    }
    assert.ok(turns > initial + 10);
  }
});

test("a seek cannot skip a patrol, repeat casts or revive a defeated snake", () => {
  const path = pathSnakes(() => 0.5);
  assert.equal(path.strike(), false);
  for (const snake of path.snakes) {
    assert.equal(path.advance(155, 1), snake.stop);
    assert.equal(path.advance(155, 10), snake.stop);
    assert.equal(path.strike(), true);
    assert.equal(path.strike(), false);
    assert.equal(path.advance(155, impact), snake.stop);
    assert.equal(path.active, null);
    assert.equal(snake.defeated, true);
    const frozen = snake.spine.slice();
    assert.equal(path.advance(snake.stop, drop - impact), snake.stop);
    assert.equal(snake.collected, false);
    assert.equal(path.advance(snake.stop, 3), snake.stop);
    assert.equal(snake.collected, true);
    path.advance(22, 1);
    assert.equal(snake.collected, true);
    assert.deepEqual(snake.spine, frozen);
  }
  assert.equal(path.advance(40, 1), 40);
  path.advance(20);
  assert.ok(path.snakes.every((s) => !s.collected));
  assert.equal(path.advance(40), path.snakes[0].stop);
  assert.equal(path.strike(), true);
});

test("scrolling resumes at impact while the previous loot is still in flight", () => {
  const path = pathSnakes();
  const [first, second] = path.snakes;
  path.advance(first.stop);
  path.strike();
  assert.equal(path.advance(155, impact), first.stop);
  assert.equal(path.advance(first.stop + 1, 0.1), first.stop + 1);
  assert.equal(path.advance(155, 0.3), second.stop);
  assert.equal(first.collected, false);
  path.advance(second.stop, pickup);
  assert.equal(first.collected, true);
  assert.equal(path.active, second);
});

test("drops fall back onto the stone between progressively smaller hops", () => {
  assert.deepEqual([0, 0.1, 0.2, 0.25, 0.3, 0.33, 0.36, 10].map(bounce), [0, 13, 0, 3, 0, 1, 0, 0]);
});
