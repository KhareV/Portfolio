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

// The Chamber's audio, all served from public/chamber/. To use your own
// files, put them in that folder and change the names here. Anything the
// browser decodes works (wav, mp3, m4a/aac, flac; ogg/opus needs Safari 18.4+).
// - score, pulse: two looping beds, started together and kept in sync. Only
//   the first 72 s loop. The pulse fades in for the fight.
// - effects: one file holding every effect at the offsets listed in
//   player.js. A replacement must keep that layout, or use `replace`.
// - steps: raw 16-bit little-endian mono PCM at 24 kHz, eight 0.2 s
//   footsteps. A decodable file (e.g. steps.wav) with the same layout works too.
// - room: an optional impulse response (wav) for the reverb. Without one,
//   a stone hall is synthesised.
// - replace: individual effects by name, e.g. { roar: "my-roar.wav" }. Each
//   plays whole, from its start, in place of that region of `effects`.
export const chamberAudio = {
  score: "score.mp3",
  pulse: "pulse.mp3",
  effects: "effects.mp3",
  steps: "steps.pcm",
  room: null,
  replace: {},
};

export async function sounds(context, signal, files = chamberAudio) {
  async function load(name) {
    if (!name) return null;
    // A missing file must not silence the other tracks.
    try {
      const bytes = await (await source(name, signal)).arrayBuffer();
      return name.endsWith(".pcm") ? new Uint8Array(bytes) : await context.decodeAudioData(bytes);
    } catch (error) {
      if (!signal.aborted) console.warn("Could not load Chamber audio", name, error);
      return null;
    }
  }
  const named = Object.entries(files.replace || {});
  const [score, pulse, effects, steps, room, ...swaps] = await Promise.all(
    [files.score, files.pulse, files.effects, files.steps, files.room, ...named.map(([, f]) => f)].map(load),
  );
  const replace = {};
  named.forEach(([key], i) => {
    if (swaps[i]) replace[key] = swaps[i];
  });
  return { score, pulse, effects, steps, room, replace };
}
