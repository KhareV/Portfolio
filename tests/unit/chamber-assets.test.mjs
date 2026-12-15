import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { meshes } from "../../app/components/intro/assets.js";

test("the packed Chamber model reconstructs every original vertex and index", async (t) => {
  t.mock.method(globalThis, "fetch", async (path) => {
    const bytes = await readFile(new URL("../../public" + path, import.meta.url));
    return new Response(bytes);
  });
  const parts = await meshes();
  const hash = createHash("sha256");
  for (const [, vertices, indices] of parts) {
    // The renderer uses byte lengths to compute 16-bit triangle counts.
    assert.ok(vertices instanceof Uint8Array && indices instanceof Uint8Array);
    assert.equal(vertices.length % 16, 0);
    assert.equal(indices.length % 6, 0);
    hash.update(vertices).update(indices);
  }
  // SHA-256 of the uncompressed geometry before delta packing.
  assert.equal(
    hash.digest("hex"),
    "1d642a7d0be346f28116913f947edce7a6b5dfb6472ed643c8a0e78abecc541f",
  );
});
