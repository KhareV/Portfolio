// Frees a WebGL canvas's drawing buffer while its scene is far off-screen.
//
// A full-viewport, antialiased canvas at 2x DPR holds 150-230 MB of GPU
// memory for its colour, depth and multisample buffers, whether or not it is
// ever drawn again. The site's large scenes stay alive once built (so coming
// back to them is instant); parking shrinks their canvas to 1x1 while they are
// far away, which releases those buffers and nothing else: geometry, textures
// and compiled shaders all stay. Before the scene draws again `restore()` puts
// the canvas back to its size in the same frame, so no frame is ever shown
// from a parked buffer.
//
// Parking waits for a pause in scrolling (see QUIET_MS below).
//
// The scene must call `restore()` immediately before rendering (a no-op when
// not parked). Resizing the renderer while parked (three.js setSize) simply
// un-parks it.

const DEFAULT_MARGIN = "200% 0px";

// Shrinking a large canvas makes the browser release (and later reallocate)
// its buffers synchronously: 10-40 ms on the main thread in Chrome traces. Only
// memory depends on when that happens, so it waits until scrolling has paused,
// or until it has been deferred this long.
const QUIET_MS = 300;
const MAX_DEFER_MS = 8000;
let lastScroll = -Infinity;
let watchingScroll = false;
const watchScroll = () => {
  if (watchingScroll || typeof window === "undefined") return;
  watchingScroll = true;
  window.addEventListener(
    "scroll",
    () => {
      lastScroll = performance.now();
    },
    { passive: true, capture: true },
  );
};

/**
 * @param {HTMLCanvasElement} canvas the scene's WebGL canvas
 * @param {Element} region the element whose distance from the viewport counts
 * @param {{ margin?: string, onRestore?: () => void }} [options]
 *   onRestore: called when the scene comes back within `margin`, to draw a
 *   frame while it is still off-screen
 */
export function createBufferParking(canvas, region, options = {}) {
  const { margin = DEFAULT_MARGIN, onRestore } = options;
  let parked = null;

  const park = () => {
    if (parked || canvas.width <= 1 || canvas.height <= 1) return;
    parked = { width: canvas.width, height: canvas.height };
    canvas.width = 1;
    canvas.height = 1;
  };

  const restore = () => {
    if (!parked) return false;
    const { width, height } = parked;
    parked = null;
    // Untouched since it was parked (a resize would already have sized it).
    if (canvas.width === 1 && canvas.height === 1) {
      canvas.width = width;
      canvas.height = height;
    }
    return true;
  };

  if (typeof IntersectionObserver === "undefined") {
    return { restore, dispose() {} };
  }

  watchScroll();
  let far = false;
  let farSince = 0;
  let timer = 0;
  const parkWhenQuiet = () => {
    timer = 0;
    if (!far) return;
    const now = performance.now();
    if (now - lastScroll < QUIET_MS && now - farSince < MAX_DEFER_MS) {
      timer = setTimeout(parkWhenQuiet, QUIET_MS);
      return;
    }
    park();
  };

  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        far = false;
        clearTimeout(timer);
        timer = 0;
        if (restore()) onRestore?.();
      } else if (!far) {
        far = true;
        farSince = performance.now();
        if (!timer) timer = setTimeout(parkWhenQuiet, QUIET_MS);
      }
    },
    { rootMargin: margin },
  );
  observer.observe(region);

  return {
    restore,
    dispose() {
      far = false;
      clearTimeout(timer);
      observer.disconnect();
      restore();
    },
  };
}
