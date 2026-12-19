import { test } from "node:test";
import assert from "node:assert/strict";
import { basiliskHead, enamel } from "../../app/components/intro/basilisk.js";

// Read the actual rasterizer output, without a browser or image decoder.
function renderer() {
  let frame;
  const render = basiliskHead((width, height) => ({
    getContext: () => ({
      createImageData: () => ({ data: new Uint8ClampedArray(4 * width * height) }),
      putImageData({ data }) {
        frame = { width, height, pixels: new Uint32Array(data.buffer.slice(0)) };
      },
    }),
  }));
  return (ang, gape, side = 1, hit = 1, coversNeck) => {
    render({ ang, gape, side, hit, ko: 0 }, coversNeck);
    return frame;
  };
}

test("the projecting jaw, fangs and eye respect depth and blink independently", () => {
  const draw = renderer();
  // Yellow iris and its pale catchlight (ABGR).
  const eye = (p) => p === 0xff14c0f2 || p === 0xff8af0ff;
  const fang = (p) => p === 0xffebfdff || p === 0xffb8e9ff;
  for (const side of [1, -1]) {
    const open = draw(0, 1, side);
    assert.ok(open.pixels.some(eye));
    assert.ok(open.pixels.some(fang));
    assert.ok(!draw(0, 0, side).pixels.some(fang));
    assert.ok(!draw(-Math.PI / 2, 1, side).pixels.some(eye));
    const blink = draw(0, 1, side, 0.1);
    assert.ok(!blink.pixels.some(eye));
    assert.ok(blink.pixels.some(fang));
    assert.deepEqual(draw(0, 1, side), open);
  }
});

test("the head clears the atlas edge throughout a full turn and jaw cycle", () => {
  const draw = renderer();
  for (const side of [1, -1]) {
    for (let i = -18; i <= 18; i++) {
      for (const gape of [0, 0.5, 1]) {
        const { width, height, pixels } = draw(i * Math.PI / 36, gape, side);
        let area = 0;
        for (let j = 0; j < pixels.length; j++) {
          if (!pixels[j]) continue;
          area++;
          const x = j % width, y = Math.floor(j / width);
          assert.ok(x > 0 && x < width - 1 && y > 0 && y < height - 1);
          assert.equal(pixels[j] >>> 24, 255);
        }
        assert.ok(area > 900);
      }
    }
  }
});

test("the rear shell and its outline give way only where the neck continues", () => {
  const draw = renderer();
  const coversNeck = (x, y) => Math.abs(x) <= 10 && y >= -6;
  for (const side of [-1, 1]) {
    for (const ang of [-Math.PI / 2, -1.4, -1.25]) {
      for (const gape of [0, 1]) {
        const { width, height, pixels } = draw(ang, gape, side);
        const joined = draw(ang, gape, side, 1, coversNeck).pixels;
        let revealed = 0, outline = 0;
        for (let i = 0; i < pixels.length; i++) {
          if (pixels[i] === joined[i]) continue;
          const x = i % width - width / 2, y = Math.floor(i / width) - height / 2;
          assert.ok(coversNeck(x, y));
          assert.equal(joined[i], 0);
          if (pixels[i] === enamel[0]) outline++;
          else revealed++;
        }
        assert.ok(revealed > 100 && outline > 8, `shell ${revealed}, outline ${outline}`);
        assert.deepEqual(draw(ang, gape, side).pixels, pixels);
      }
    }
  }
});
