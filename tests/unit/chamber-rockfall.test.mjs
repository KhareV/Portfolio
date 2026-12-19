import { test } from "node:test";
import assert from "node:assert/strict";
import { rockImpacts, rockShake } from "../../app/components/intro/rockfall.js";

test("each volley warns before free fall and shakes on impact, then settles", () => {
  const peak = (start, end) => {
    let largest = 0;
    for (let t = start; t < end; t += 1 / 60) {
      const [x, y] = rockShake(t);
      assert.ok(Number.isInteger(x) && Number.isInteger(y));
      assert.ok(Math.abs(x) <= 8 && Math.abs(y) <= 8);
      largest = Math.max(largest, Math.hypot(x, y));
    }
    return largest;
  };
  for (const [hit, , , size] of rockImpacts) {
    if (size < 1) continue;
    assert.ok(peak(hit - 1.4, hit - 1) >= 3);
    assert.ok(peak(hit, hit + 0.19) >= 4);
    assert.ok(peak(hit + 0.19, hit + 0.33) >= 1);
  }
  assert.equal(peak(82.2, 89.8), 0);
  assert.equal(peak(111.7, 117), 0);
});
