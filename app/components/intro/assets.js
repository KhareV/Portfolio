// Byte offsets in the uncompressed Game Boy and cartridge geometry.
const parts = [
  // material, byte offset, vertex bytes, index bytes
  [0, 0, 175664, 114708],
  [1, 290372, 162496, 80424],
  [6, 533292, 64, 12],
  [2, 533368, 768, 240],
  [4, 534376, 301936, 199152],
  [7, 1035464, 528, 240],
  [8, 1036232, 9536, 6168],
  [5, 1051936, 52080, 34812],
];

async function source(name, signal) {
  const response = await fetch("/chamber/" + name, { signal });
  if (!response.ok) throw new Error("Could not load " + name);
  return response;
}

export async function meshes(signal) {
  const response = await source("device-v2.bin", signal);
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  const data = new Uint8Array(await new Response(stream).arrayBuffer());
  const [, end, vertices, indices] = parts.at(-1);
  if (data.length !== end + vertices + indices) throw new Error("Incomplete Chamber geometry");
  // Each attribute stores 16-bit deltas, low bytes followed by high bytes,
  // so gzip can share runs across adjacent vertices. Reassemble the exact
  // interleaved shorts expected by the shaders and the triangle indices.
  function unpack(offset, size, stride) {
    const shorts = new Uint16Array(size / 2);
    const count = shorts.length / stride;
    for (let lane = 0; lane < stride; lane++) {
      let value = 0;
      const start = offset + 2 * count * lane;
      for (let i = 0; i < count; i++) {
        value += data[start + i] | (data[start + count + i] << 8);
        shorts[i * stride + lane] = value;
      }
    }
    return new Uint8Array(shorts.buffer);
  }
  return parts.map(([id, offset, v, i]) => [id, unpack(offset, v, 8), unpack(offset + v, i, 1)]);
}

export async function images(names, signal, { bitmap = false } = {}) {
  const entries = await Promise.all(
    names.map(async (name) => {
      const response = await source(name, signal);
      const blob = await response.blob();
      const key = name.split(".")[0];
      // Opaque console textures need only one upload. Decode to a bitmap
      // so WebGL doesn't have to rasterize a large JPEG at upload time.
      if (bitmap && typeof createImageBitmap === "function") {
        try {
          return [key, await createImageBitmap(blob)];
        } catch {
          signal.throwIfAborted();
          // The HTML image decoder can still handle unsupported bitmap formats.
        }
      }
      const url = URL.createObjectURL(blob);
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        return [key, image];
      } finally {
        URL.revokeObjectURL(url);
      }
    }),
  );
  return Object.fromEntries(entries);
}

export function sounds(context, signal) {
  return Promise.all(
    // The score is the owner's Gringott Dungeon recording. It has no matching
    // percussion loop, so that slot stays empty.
    ["gringott-dungeon.mp3", null, "effects.mp3", "steps.pcm"].map(async (name) => {
      if (!name) return null;
      // A missing effect must not silence the other tracks.
      try {
        const bytes = await (await source(name, signal)).arrayBuffer();
        return name.endsWith(".pcm") ? new Uint8Array(bytes) : await context.decodeAudioData(bytes);
      } catch (error) {
        if (!signal.aborted) console.warn("Could not load Chamber audio", name, error);
        return null;
      }
    }),
  );
}
