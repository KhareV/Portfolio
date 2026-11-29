// Adaptive resolution for scroll-driven WebGL scenes.
//
// After each draw, time the very next animation frame. If drawing the scene
// delays that frame on most samples, lower the render scale one step (never
// below `floor`, never back up during the visit): a softer image instead of a
// stutter on weaker GPUs. Measuring the frame after a draw, rather than the gap
// between draws, keeps slow or intermittent scrolling from looking like a slow
// GPU.
export function createFrameGovernor(onScale, { floor = 0.6, step = 0.8, window: size = 60 } = {}) {
  let scale = 1;
  let frames = 0;
  let slow = 0;
  let budget = 1000 / 60;
  let probe = 0;

  function record(dt) {
    if (!(dt > 0) || dt > 250) return; // tab hidden or a one-off stall
    // Learn the display's own interval (60, 90, 120 Hz) from the fastest frames.
    if (dt < budget * 0.9) budget = Math.max(dt, 1000 / 240);
    frames++;
    if (dt > budget * 1.45) slow++;
    if (frames < size) return;
    if (slow > size * 0.6 && scale > floor) {
      scale = Math.max(floor, scale * step);
      onScale(scale);
    }
    frames = slow = 0;
  }

  return {
    get scale() {
      return scale;
    },
    /** Call from the frame in which the scene was drawn. */
    tick() {
      if (probe || typeof requestAnimationFrame === "undefined") return;
      const drawn = Number(document.timeline?.currentTime ?? performance.now());
      probe = requestAnimationFrame((next) => {
        probe = 0;
        record(next - drawn);
      });
    },
    dispose() {
      if (probe) cancelAnimationFrame(probe);
      probe = 0;
    },
  };
}
