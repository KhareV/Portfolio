// The page has one scroll owner: Lenis once it starts (smooth wheel and touch),
// the browser before that or under reduced motion. Scroll-driven transitions
// talk to it here instead of writing window.scrollTo underneath a running
// Lenis animation, which Lenis would overwrite on its next frame.

let lenis = null;
const listeners = new Set();

export function setScrollOwner(instance) {
  lenis = instance;
  listeners.forEach((listener) => listener(lenis));
}

/** Calls `listener(lenisOrNull)` now and whenever the owner changes. */
export function onScrollOwner(listener) {
  listeners.add(listener);
  listener(lenis);
  return () => listeners.delete(listener);
}

/** Jump without animation, keeping Lenis's internal position in sync. */
export function jumpTo(y) {
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo({ top: y, behavior: "instant" });
}

// A hash navigation (a nav click, a deep link, back/forward) is travelling to
// its target. Scroll gates along the way stand aside: the visitor asked to go
// past them.
let navigating = false;
export function setNavigating(on) {
  navigating = on;
}
export const isNavigating = () => navigating;
