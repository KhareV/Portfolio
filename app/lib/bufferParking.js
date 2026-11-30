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
// The scene must call `restore()` immediately before rendering (a no-op when
// not parked). Resizing the renderer while parked (three.js setSize) simply
// un-parks it.

const DEFAULT_MARGIN = "200% 0px";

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

  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        if (restore()) onRestore?.();
      } else {
        park();
      }
    },
    { rootMargin: margin },
  );
  observer.observe(region);

  return {
    restore,
    dispose() {
      observer.disconnect();
      restore();
    },
  };
}
