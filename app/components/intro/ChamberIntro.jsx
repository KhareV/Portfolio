"use client";

import { useEffect, useRef } from "react";
import "./ChamberIntro.css";

export default function ChamberIntro({ enabled, onReveal, onComplete }) {
  const host = useRef(null);

  useEffect(() => {
    if (!enabled) return;
    const root = host.current;
    const page = document.getElementById("top");
    if (document.documentElement.dataset.intro !== "play" || location.hash || window.scrollY > 0) {
      onComplete();
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    const previousInert = page.inert;
    page.inert = true;
    let fade;
    let finished = false;
    const finish = () => {
      if (finished || signal.aborted) return;
      finished = true;
      if (!location.hash) {
        page.inert = false;
        page.focus({ preventScroll: true });
      }
      onComplete();
    };
    function skip() {
      if (finished || fade) return;
      root.inert = true;
      onReveal();
      delete page.dataset.lcd;
      root.dataset.phase = "leaving";
      fade = window.setTimeout(finish, 370);
    }

    window.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Escape") skip();
      },
      { signal },
    );
    window.addEventListener("hashchange", finish, { signal });

    // Time only visible loading. Background tabs can suspend decoding.
    let remaining = 20000,
      since,
      timeout;
    function watch() {
      clearTimeout(timeout);
      if (document.visibilityState === "hidden") {
        if (since != null) remaining -= performance.now() - since;
        since = null;
      } else {
        since = performance.now();
        timeout = setTimeout(finish, remaining);
      }
    }
    watch();
    document.addEventListener("visibilitychange", watch, { signal });
    import("./player")
      .then(({ mountChamber }) => {
        if (!signal.aborted) return mountChamber(root, page, signal, onReveal, finish);
      })
      .catch((error) => {
        if (!signal.aborted) {
          console.warn("Chamber intro unavailable", error);
          finish();
        }
      })
      .finally(() => {
        clearTimeout(timeout);
        document.removeEventListener("visibilitychange", watch);
      });

    return () => {
      controller.abort();
      clearTimeout(timeout);
      clearTimeout(fade);
      page.inert = previousInert;
      delete page.dataset.lcd;
      page.style.removeProperty("--chamber-opacity");
      page.style.removeProperty("--chamber-view");
    };
  }, [enabled, onReveal, onComplete]);

  return (
    <section
      className="chamber"
      data-phase="loading"
      aria-label="Chamber Encore. Scroll or use the arrow keys to insert the cartridge. Press Start or Enter on the title screen. Press X or click the screen to defeat each snake before the gate. Space toggles automatic motion. M toggles sound. Escape enters the portfolio."
      ref={host}
    >
      <div id="stage">
        <canvas id="case" aria-hidden="true" />
        <canvas id="device" aria-hidden="true" />
        <div id="lcd">
          <canvas
            id="game"
            aria-live="polite"
            width="240"
            height="160"
            role="img"
            aria-label="Harry Potter and the Basilisk"
          />
          <div id="chamber-avatar" aria-hidden="true" />
          <canvas id="chamber-face" width="96" height="96" aria-hidden="true" hidden />
          <canvas id="chamber-art" width="480" height="320" aria-hidden="true" />
          <button id="chamber-start" type="button" aria-label="Press Start" hidden>
            <canvas id="prompt" width="480" height="320" aria-hidden="true" />
          </button>
          <canvas id="wordmark" role="img" aria-label="Game Boy Advance SP" />
        </div>
        <div className="chamber-scroll" aria-hidden="true">
          Scroll
          <svg width="22" height="28" viewBox="0 0 22 28" fill="none">
            <path
              d="M11 2v23m-8-8 8 8 8-8"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <div className="chamber-load" role="status" aria-label="Loading intro" />
      </div>
    </section>
  );
}
