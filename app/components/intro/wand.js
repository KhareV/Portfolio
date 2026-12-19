// A brief pitched snap and a descending, slightly detuned tail. The
// bright attack belongs on the release frame, before the impact cue.
export function wandSound(context) {
  const rate = 24000;
  const buffer = context.createBuffer(1, Math.round(0.46 * rate), rate);
  const samples = buffer.getChannelData(0);
  let phase = 0, air = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const attack = Math.min(1, t / 0.003);
    const pitch = 360 + 1110 * Math.exp(-10 * t) + 70 * Math.sin(76 * t);
    phase += (2 * Math.PI * pitch) / rate;
    const tone = Math.sin(phase) + 0.34 * Math.sin(2.013 * phase) + 0.18 * Math.sin(3 * phase);
    const noise = Math.random() * 2 - 1;
    air += (noise - air) * 0.48;
    const snap = (noise - air) * Math.exp(-33 * t);
    samples[i] = attack * (0.41 * tone * Math.exp(-10 * t) + 0.32 * snap + 0.23 * air * Math.exp(-8 * t));
  }
  return buffer;
}
