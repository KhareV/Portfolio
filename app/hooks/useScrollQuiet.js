"use client";

import { useEffect, useState } from "react";

// True once scrolling has paused for `quietMs` and the main thread is idle.
// A heavy scene can then set up (WebGL context, environment, programs) while
// the visitor reads, rather than in the middle of a scroll. Callers keep a
// distance trigger as well, for visitors who scroll without pausing.
export default function useScrollQuiet(enabled, quietMs = 400) {
  const [quiet, setQuiet] = useState(false);

  useEffect(() => {
    if (!enabled || quiet) return undefined;
    let last = performance.now();
    let timer = 0;
    let idle = 0;
    const onScroll = () => {
      last = performance.now();
    };
    const settle = () => setQuiet(true);
    const check = () => {
      const wait = quietMs - (performance.now() - last);
      if (wait > 0) {
        timer = window.setTimeout(check, wait);
      } else if ("requestIdleCallback" in window) {
        idle = window.requestIdleCallback(settle, { timeout: 500 });
      } else {
        // Safari has no requestIdleCallback.
        timer = window.setTimeout(settle, 0);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    timer = window.setTimeout(check, quietMs);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
      if (idle) window.cancelIdleCallback(idle);
    };
  }, [enabled, quiet, quietMs]);

  return quiet;
}
