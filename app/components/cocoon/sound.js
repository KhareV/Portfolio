// Play the original Cocoon foley only while the site's soundtrack is enabled.
export function createCocoonSound(signal) {
  const soundtrack = document.querySelector("audio[data-portfolio-soundtrack]");
  let visible = false;
  const samples = new Map();

  function enabled() {
    return visible && soundtrack && !soundtrack.paused && !soundtrack.muted;
  }
  function silence() {
    for (const sample of samples.values()) sample.pause();
  }
  function update() {
    if (!enabled()) silence();
  }
  soundtrack?.addEventListener("pause", update, { signal });
  soundtrack?.addEventListener("volumechange", update, { signal });
  signal.addEventListener("abort", () => {
    silence();
    for (const sample of samples.values()) {
      sample.removeAttribute("src");
      sample.load();
    }
    samples.clear();
  }, { once: true });

  return {
    setActive(active) {
      visible = active;
      update();
    },
    play(name, volume) {
      if (!enabled()) return;
      let sample = samples.get(name);
      if (!sample) {
        sample = new Audio(`/cocoon/sounds/${name}.mp3`);
        samples.set(name, sample);
      }
      if (!sample.paused) return;
      sample.volume = volume;
      sample.currentTime = 0;
      sample.play().catch(() => {});
    },
  };
}
