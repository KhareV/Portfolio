// Keep the solver in unit coordinates. The scene fits each sheet to its own page.
export async function loadFoldPath(signal) {
  const response = await fetch("/paper/fold-v1.bin", { signal });
  if (!response.ok) throw new Error("Could not load the paper fold");
  const data = await response.arrayBuffer();
  const [vertices, indexCount, frameCount] = new Uint32Array(data, 0, 3);
  const uvs = new Float32Array(data, 12, vertices * 2);
  const indices = new Uint16Array(data, 12 + uvs.byteLength, indexCount);
  const frames = new Int16Array(data, 12 + uvs.byteLength + indices.byteLength);
  const samples = Array.from({ length: frameCount }, (_, frame) => {
    const size = vertices * 3;
    return Float32Array.from(frames.subarray(frame * size, (frame + 1) * size),
      value => value / 16384);
  });
  return { indices, uvs, samples };
}
