// Synthesised foley for the Volley. It plays only while the site's soundtrack
// is on, and only when the scroll moves forward through an event.
export function createVolleySound() {
  const track = document.querySelector("audio[data-portfolio-soundtrack]");
  let ac = null;
  const enabled = () => track && !track.paused && !track.muted;
  function context() {
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C(); }
    if (ac.state === "suspended") ac.resume().catch(() => {});
    return ac;
  }
  function noise(c, seconds) {
    const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buffer; return src;
  }
  function env(c, peak, attack, decay, at) {
    const g = c.createGain(); g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(1e-4, at + attack + decay);
    g.connect(c.destination); return g;
  }
  function filtered(c, type, hz, q, seconds) {
    const n = noise(c, seconds), f = c.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; n.connect(f); return [n, f];
  }
  const voices = {
    // A crumpled-paper tap.
    tap(c, t, strength = 1) {
      const [n, f] = filtered(c, "bandpass", 1900 + Math.random() * 500, 1.4, 0.08);
      f.connect(env(c, 0.2 * strength, 0.002, 0.07, t)); n.start(t);
      const thud = c.createOscillator(); thud.frequency.setValueAtTime(150, t); thud.frequency.exponentialRampToValueAtTime(70, t + 0.08);
      thud.connect(env(c, 0.12 * strength, 0.002, 0.09, t)); thud.start(t); thud.stop(t + 0.12);
    },
    thwack(c, t) {
      const [n, f] = filtered(c, "lowpass", 2600, 0.7, 0.25);
      f.connect(env(c, 0.45, 0.002, 0.2, t)); n.start(t);
      const boom = c.createOscillator(); boom.frequency.setValueAtTime(120, t); boom.frequency.exponentialRampToValueAtTime(42, t + 0.25);
      boom.connect(env(c, 0.4, 0.003, 0.3, t)); boom.start(t); boom.stop(t + 0.35);
      const [w, wf] = filtered(c, "bandpass", 900, 0.8, 0.6);
      wf.frequency.setValueAtTime(400, t + 0.05); wf.frequency.exponentialRampToValueAtTime(3200, t + 0.55);
      wf.connect(env(c, 0.09, 0.08, 0.45, t + 0.03)); w.start(t + 0.03);
    },
    glass(c, t) {
      const thump = c.createOscillator(); thump.frequency.setValueAtTime(90, t); thump.frequency.exponentialRampToValueAtTime(40, t + 0.2);
      thump.connect(env(c, 0.4, 0.002, 0.25, t)); thump.start(t); thump.stop(t + 0.3);
      [3400, 5200, 7100].forEach((hz, i) => {
        const o = c.createOscillator(); o.type = "triangle"; o.frequency.value = hz;
        o.connect(env(c, 0.03, 0.001, 0.25 + i * 0.1, t + i * 0.012)); o.start(t + i * 0.012); o.stop(t + 0.6);
      });
    },
    crowd(c, t) {
      const [n, f] = filtered(c, "bandpass", 700, 0.5, 3.2);
      const g = c.createGain(); g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.5); g.gain.linearRampToValueAtTime(0.11, t + 1.6); g.gain.exponentialRampToValueAtTime(1e-4, t + 3);
      f.connect(g).connect(c.destination); n.start(t);
    },
  };
  return {
    play(name, strength) {
      if (!enabled()) return;
      const c = context(); if (!c) return;
      voices[name](c, c.currentTime + 0.01, strength);
    },
    dispose() { ac?.close().catch(() => {}); },
  };
}
