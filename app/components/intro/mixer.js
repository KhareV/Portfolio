// Pure helpers for the Chamber mix. No Web Audio objects are created here,
// so the curves and the room response can be tested without a browser.

const smooth = (x) => x * x * (3 - 2 * x);
const S = (x, a, b) => smooth(Math.max(0, Math.min(1, (x - a) / (b - a))));

// Music level under dialogue: dip by about 4.5 dB, eased in just before a
// line starts and released a little after it ends.
export const SPEECH_DUCK = 0.6;
export function speechDuck(t, windows) {
  let depth = 0;
  for (const [start, end] of bridged(windows)) {
    if (t < start - 0.3 || t > end + 0.5) continue;
    depth = Math.max(depth, S(t, start - 0.3, start) * S(t, end + 0.5, end));
  }
  return 1 - (1 - SPEECH_DUCK) * depth;
}

// Treat lines less than a second apart as one exchange, so the music does
// not swell back up between them.
const merged = new WeakMap();
function bridged(windows) {
  let out = merged.get(windows);
  if (!out) {
    out = [];
    for (const [start, end] of [...windows].sort((a, b) => a[0] - b[0])) {
      const last = out.at(-1);
      if (last && start - last[1] < 1) last[1] = Math.max(last[1], end);
      else out.push([start, end]);
    }
    merged.set(windows, out);
  }
  return out;
}

// Reverb return level along the timeline. The handheld and its room stay
// close and dry. Inside the game the cavern opens into the stone hall, and
// the room recedes again as the camera pulls back out of the screen.
export function roomLevel(t) {
  return 0.05 + 0.27 * S(t, 19.5, 21) * S(t, 132, 129) + 0.08 * S(t, 42.5, 44.5) * S(t, 130, 127);
}

// A deterministic stereo impulse response for a large stone room: sparse
// early reflections, then a decorrelated noise tail that loses its highs as
// it decays. Returns [left, right] Float32Arrays.
export function stoneRoom(sampleRate, { seconds = 2.6, rt60 = 2.3, predelay = 0.018 } = {}) {
  const length = Math.round(seconds * sampleRate);
  const channels = [new Float32Array(length), new Float32Array(length)];
  // Mulberry32: the same room on every visit.
  let seed = 0x6d2b79f5;
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let k = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    k = (k + Math.imul(k ^ (k >>> 7), 61 | k)) ^ k;
    return ((k ^ (k >>> 14)) >>> 0) / 4294967296;
  };
  const reflections = [
    [0.011, 0.62, 0],
    [0.017, 0.5, 1],
    [0.023, 0.44, 0],
    [0.031, 0.38, 1],
    [0.042, 0.3, 0],
    [0.049, 0.28, 1],
    [0.061, 0.22, 0],
    [0.074, 0.18, 1],
  ];
  for (const [time, gain, side] of reflections) {
    const i = Math.round((predelay + time) * sampleRate);
    if (i < length) {
      channels[side][i] += gain;
      channels[1 - side][Math.min(length - 1, i + Math.round(0.0007 * sampleRate))] += gain * 0.55;
    }
  }
  const start = Math.round((predelay + 0.012) * sampleRate);
  const fadeIn = 0.035 * sampleRate;
  for (const data of channels) {
    let low = 0;
    for (let i = start; i < length; i++) {
      const t = (i - start) / sampleRate;
      const envelope = Math.exp((-6.907755 * t) / rt60) * Math.min(1, (i - start) / fadeIn);
      // Stone absorbs highs faster: close the low-pass as the tail decays.
      const k = 0.62 - 0.5 * Math.min(1, t / seconds);
      low += k * (random() * 2 - 1 - low);
      data[i] += low * envelope * 0.5;
    }
  }
  return channels;
}

// Seconds from now until a timeline cue at `at` should sound, given the
// current timeline position `t`. The frame being drawn reaches the screen
// about one refresh later, and the audio device adds its own output delay.
export function cueDelay(at, t, outputLatency = 0, frame = 1 / 60) {
  return Math.max(0, at - t + frame - outputLatency);
}
