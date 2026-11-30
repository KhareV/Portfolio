"use client";

// The portfolio's preloader: a scroll-driven walk through a snowy daytime
// scene (after Andrew Woan's "Demo Emotional Experiences", MIT). It starts on
// the snow field in front of Miffy's blue house, goes in through the front
// door, out the back into the restaurant, and down the restaurant's grey
// service tunnel, whose far opening is a window onto the live home page. The
// opening grows until it fills the screen, and the intro steps aside.
//
// It works in reverse too: after the hand-off the scene stays parked (hidden,
// not drawing) behind the page, and scrolling up from the very top of the
// home page walks back out through the tunnel, the page shrinking into its
// opening, all the way to the snow field.
//
// This component is the DOM half: the overlay (server-rendered so it covers
// the first paint, with WinterCurtain as its loading screen), input, the
// scroll lock and the hand-off. The WebGL
// half (IntroCanvas) is a separate chunk loaded on mount.
import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import SceneBoundary from "../SceneBoundary";
import WinterCurtain from "./WinterCurtain";
import {
  ARRIVAL,
  DRAG_MULTIPLIER,
  MOUSE_POSITION_SENSITIVITY,
  MOUSE_ROTATION_SENSITIVITY,
  ROUTE_END,
  ROUTE_HOLD,
  ROUTE_START,
  SCROLL_SPEED,
  TOUCH_MULTIPLIER,
} from "./introRoute";
import "./WinterIntro.css";

const IntroCanvas = dynamic(() => import("./IntroCanvas"), { ssr: false });

// Session flag that suppresses the intro for the rest of a tab session (also
// read by the pre-paint script in layout.jsx). Nothing in the UI sets it; the
// section e2e specs use it to start on the home page.
export const INTRO_SKIP_KEY = "winter-intro:skipped";
const CURTAIN_FADE_MS = 900;
// Give up on a load that has stopped making progress rather than hold the
// page hostage. Only time the tab is visible counts: in a background tab the
// browser pauses the frames the scene loads in, and coming back should find
// the snow field waiting, not the home page.
const LOAD_STALL_MS = 20000;
// Longest the walk waits for the page underneath to finish mounting.
const SETTLE_WAIT_MS = 4000;
// Trackpad momentum keeps firing wheel events after the hand-off; without this
// guard it would scroll the freshly revealed home page.
const MOMENTUM_GUARD_MS = 700;

// Walking back in from the top of the home page. Only an upward gesture that
// starts at the top counts, so a fling that merely carries the page up to the
// top does not drop the visitor back into the tunnel.
const WHEEL_GESTURE_GAP_MS = 200;
const REENTRY_WHEEL_PX = 40;
const REENTRY_TOUCH_PX = 48;
const REENTRY_KEYS = { ArrowUp: -2, PageUp: -8 };
// The parked scene holds a few hundred MB of textures on the GPU: free it once
// the visitor is well down the page, rebuild it (hidden) on the way back up.
const RELEASE_BELOW_VIEWPORTS = 2.5;
const REBUILD_WITHIN_VIEWPORTS = 1.5;

// normalize-wheel's line and page heights (as used by the demo).
const LINE_HEIGHT = 40;
const PAGE_HEIGHT = 800;
const KEY_STEPS = {
  ArrowDown: 2,
  ArrowRight: 2,
  ArrowUp: -2,
  ArrowLeft: -2,
  PageDown: 8,
  " ": 8,
  PageUp: -8,
};

// setTimeout that only counts time while the page is visible.
const visibleTimeout = (callback, ms) => {
  let remaining = ms;
  let startedAt = 0;
  let timerId = null;
  const run = () => {
    if (timerId !== null || document.visibilityState !== "visible") return;
    startedAt = performance.now();
    timerId = window.setTimeout(() => {
      timerId = null;
      document.removeEventListener("visibilitychange", onVisibility);
      callback();
    }, remaining);
  };
  const pause = () => {
    if (timerId === null) return;
    window.clearTimeout(timerId);
    timerId = null;
    remaining = Math.max(0, remaining - (performance.now() - startedAt));
  };
  const onVisibility = () => {
    if (document.visibilityState === "visible") run();
    else pause();
  };
  document.addEventListener("visibilitychange", onVisibility);
  run();
  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    if (timerId !== null) window.clearTimeout(timerId);
  };
};

const shouldSkipIntro = () => {
  try {
    if (document.documentElement.dataset.intro === "skip") return true;
    if (window.location.hash.length > 1) return true;
    return window.sessionStorage.getItem(INTRO_SKIP_KEY) === "1";
  } catch {
    return false;
  }
};

const lockBodyScroll = () => {
  const { style } = document.body;
  const saved = {
    overflow: style.overflow,
    position: style.position,
    width: style.width,
    height: style.height,
    top: style.top,
    scrollY: window.scrollY,
  };
  Object.assign(style, {
    overflow: "hidden",
    position: "fixed",
    width: "100%",
    height: "100%",
    // keep the page where it was under the overlay (e.g. restored scroll)
    top: saved.scrollY ? `-${saved.scrollY}px` : style.top,
  });
  return () => {
    const { scrollY, ...inline } = saved;
    Object.assign(document.body.style, inline);
    if (scrollY) window.scrollTo(0, scrollY);
  };
};

const guardMomentum = () => {
  const until = performance.now() + MOMENTUM_GUARD_MS;
  const swallow = (event) => {
    if (performance.now() > until) {
      window.removeEventListener("wheel", swallow, { capture: true });
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  window.addEventListener("wheel", swallow, { capture: true, passive: false });
  window.setTimeout(
    () => window.removeEventListener("wheel", swallow, { capture: true }),
    MOMENTUM_GUARD_MS + 50,
  );
};

const wheelPixels = (event) => {
  if (event.deltaMode === 1) return event.deltaY * LINE_HEIGHT;
  if (event.deltaMode === 2) return event.deltaY * PAGE_HEIGHT;
  return event.deltaY;
};

const isInteractive = (target) =>
  target instanceof Element &&
  Boolean(target.closest("button, a, [role='button']"));

const isTyping = (target) =>
  target instanceof Element &&
  Boolean(target.closest("input, textarea, select, [contenteditable='true']"));

// The wheel/touch belongs to something that scrolls on its own (a chat log, a
// Lenis-exempt panel) and can still move up: leave it alone.
const scrollsOnItsOwn = (target) => {
  if (!(target instanceof Element)) return false;
  if (target.closest("[data-lenis-prevent], [data-lenis-prevent-wheel]")) {
    return true;
  }
  for (
    let node = target;
    node && node !== document.body;
    node = node.parentElement
  ) {
    if (node.scrollTop > 0) {
      const { overflowY } = window.getComputedStyle(node);
      if (overflowY === "auto" || overflowY === "scroll") return true;
    }
  }
  return false;
};

// Nothing else (a modal, another overlay) has the page right now.
const pageIsFree = () => {
  const { style } = document.body;
  if (style.position === "fixed" || style.overflow === "hidden") return false;
  const modal = document.getElementById("my-modal");
  return !(modal && modal.childElementCount > 0);
};

const isAtTop = () => window.scrollY <= 1;

const smoothstep = ([edge0, edge1], value) => {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

// Scroll moves the camera more finely through the arrival.
const scrollStep = (position, steps) =>
  steps * SCROLL_SPEED * (position >= ARRIVAL.start ? ARRIVAL.scrollFactor : 1);

// The shared state between the DOM and the WebGL halves: the scroll target
// the input writes, the smoothed progress the camera rig writes back, and the
// hand-off hooks. Mutated in place every frame, never rendered from.
const createDriver = () => {
  let revealed = false;
  let completed = false;
  let hintHidden = false;
  let lastBar = -1;
  return {
    target: ROUTE_START,
    progress: ROUTE_START,
    min: ROUTE_START,
    max: ROUTE_HOLD,
    mouse: { positionX: 0, positionY: 0, rotationX: 0, rotationY: 0 },
    listeners: { onReveal: null, onHandOff: null, onComplete: null },
    bar: null,
    hint: null,
    // the arrival: the page behind the opening, the 3D layer, the light
    page: null,
    scene: null,
    bloom: null,
    focus: { x: 0.5, y: 0.42 },
    arrivalKey: "",
    reveal() {
      if (revealed) return;
      revealed = true;
      this.listeners.onReveal?.();
    },
    // The walk reached the home page: park the scene behind it.
    handOff() {
      if (completed) return;
      completed = true;
      this.reveal();
      guardMomentum();
      this.listeners.onHandOff?.();
    },
    // Suppressed or failed: the intro is gone for this visit.
    complete() {
      if (completed) return;
      completed = true;
      this.reveal();
      guardMomentum();
      this.listeners.onComplete?.();
    },
    // Walking back in from the home page.
    resume(steps) {
      completed = false;
      this.target = Math.min(
        this.max,
        Math.max(this.min, this.progress + scrollStep(this.progress, steps)),
      );
    },
    // Back to normal: the page at full size, nothing over it.
    clearArrival() {
      this.arrivalKey = "";
      if (this.page) {
        this.page.style.transform = "";
        this.page.style.transformOrigin = "";
        this.page.style.willChange = "";
      }
      if (this.scene) this.scene.style.opacity = "";
      if (this.bloom) this.bloom.style.opacity = "0";
    },
    arrival(progress) {
      // Until just before the opening comes into view the page is hidden
      // behind the scene: leave it untouched (no scaled layer to keep).
      if (progress < ARRIVAL.pageFrom) {
        if (this.arrivalKey) this.clearArrival();
        return;
      }
      const zoom = smoothstep(ARRIVAL.zoom, progress);
      const scale =
        ARRIVAL.pageStartScale + (1 - ARRIVAL.pageStartScale) * zoom;
      const walls = 1 - smoothstep(ARRIVAL.fade, progress);
      const light =
        ARRIVAL.bloomPeak *
        Math.sin(Math.PI * smoothstep(ARRIVAL.bloom, progress));
      const fx = this.focus.x * window.innerWidth;
      const fy = this.focus.y * window.innerHeight;
      const key = `${scale.toFixed(4)}|${walls.toFixed(3)}|${light.toFixed(3)}|${fx.toFixed(1)}|${fy.toFixed(1)}`;
      if (key === this.arrivalKey) return;
      this.arrivalKey = key;
      if (this.page) {
        if (scale >= 0.9999) {
          this.page.style.transform = "";
          this.page.style.willChange = "";
        } else {
          // the page grows around the point the camera is heading for
          this.page.style.transformOrigin = "0 0";
          this.page.style.willChange = "transform";
          this.page.style.transform = `translate3d(${fx}px, ${fy}px, 0) scale(${scale}) translate3d(${-fx}px, ${-fy}px, 0)`;
        }
      }
      if (this.scene)
        this.scene.style.opacity = walls >= 0.999 ? "" : String(walls);
      if (this.bloom) {
        this.bloom.style.opacity = String(light);
        this.bloom.style.transform = `translate3d(${fx}px, ${fy}px, 0)`;
      }
    },
    frame(progress) {
      this.arrival(progress);
      const amount = Math.min(
        1,
        Math.max(0, (progress - ROUTE_START) / (ROUTE_END - ROUTE_START)),
      );
      const rounded = Math.round(amount * 1000) / 1000;
      if (rounded !== lastBar && this.bar) {
        lastBar = rounded;
        this.bar.style.transform = `scaleX(${rounded})`;
      }
      if (!hintHidden && amount > 0.015 && this.hint) {
        hintHidden = true;
        this.hint.dataset.hidden = "true";
      }
    },
  };
};

function FailOpen({ onFail }) {
  useEffect(() => {
    onFail();
  }, [onFail]);
  return null;
}

/**
 * @param {boolean} enabled   false until the client knows this visitor gets the intro
 * @param {boolean} homeReady the home page underneath is ready to be revealed
 * @param {boolean} homeSettled the page has mounted its sections; the walk may start
 * @param {() => void} onLoadingStart the loading screen is up (good time for page work)
 * @param {() => void} onReveal     the home page starts to show (hero intro may play)
 * @param {() => void} onComplete   the intro is finished and can be unmounted
 */
export default function WinterIntro({
  enabled,
  homeReady,
  homeSettled,
  onLoadingStart,
  onReveal,
  onComplete,
}) {
  // idle (server / before enabled) -> loading -> ready <-> docked; -> done
  // when suppressed or broken
  const [phase, setPhase] = useState("idle");
  // While docked: whether the scene is kept (or being rebuilt) and drawn once.
  const [sceneMounted, setSceneMounted] = useState(true);
  const [sceneReady, setSceneReady] = useState(false);
  const [loadPercent, setLoadPercent] = useState(0);
  const [driver] = useState(createDriver);
  const barRef = useRef(null);
  const hintRef = useRef(null);
  const sceneRef = useRef(null);
  const bloomRef = useRef(null);
  const phaseRef = useRef(phase);
  const onLoadingStartRef = useRef(onLoadingStart);
  useEffect(() => {
    onLoadingStartRef.current = onLoadingStart;
  }, [onLoadingStart]);

  // Wire the driver to this render's callbacks and elements. Declared first so
  // a hand-off during the same commit (suppressed on mount) already reaches
  // them.
  useEffect(() => {
    phaseRef.current = phase;
    driver.bar = barRef.current;
    driver.hint = hintRef.current;
    driver.scene = sceneRef.current;
    driver.bloom = bloomRef.current;
    driver.page = document.getElementById("top");
    driver.listeners.onReveal = onReveal;
    driver.listeners.onHandOff = () => {
      driver.clearArrival();
      phaseRef.current = "docked";
      setPhase("docked");
      onComplete?.();
    };
    driver.listeners.onComplete = () => {
      driver.clearArrival();
      phaseRef.current = "done";
      setPhase("done");
      onComplete?.();
    };
  });

  // Never leave the page transformed behind us.
  useEffect(() => () => driver.clearArrival(), [driver]);

  // The home page must be ready before the visitor may walk into it.
  useEffect(() => {
    driver.max = homeReady ? ROUTE_END : ROUTE_HOLD;
  }, [driver, homeReady]);

  useEffect(() => {
    if (!enabled) return;
    if (shouldSkipIntro()) {
      driver.complete();
      return;
    }
    if (phaseRef.current !== "idle") return;
    phaseRef.current = "loading";
    setPhase("loading");
    onLoadingStartRef.current?.();
  }, [driver, enabled]);

  const active = phase === "loading" || phase === "ready";

  // The loading screen is unmounted once it has faded out, so its snowfall
  // and ribbon stop animating behind the scene.
  const [curtainUp, setCurtainUp] = useState(true);
  useEffect(() => {
    if (phase === "idle" || phase === "loading") return undefined;
    const timerId = window.setTimeout(
      () => setCurtainUp(false),
      CURTAIN_FADE_MS,
    );
    return () => window.clearTimeout(timerId);
  }, [phase]);

  // The page underneath stays put while the intro is up.
  useEffect(() => {
    if (!active) return undefined;
    return lockBodyScroll();
  }, [active]);

  const handleFailure = useCallback(() => {
    // No WebGL, a missing chunk or model: go straight to the page (or, when it
    // breaks while parked, drop the walk back).
    if (phaseRef.current === "docked") {
      phaseRef.current = "done";
      setPhase("done");
      return;
    }
    driver.complete();
  }, [driver]);

  useEffect(() => {
    // Restarted by every bit of progress (downloads, texture streaming).
    if (phase !== "loading") return undefined;
    return visibleTimeout(handleFailure, LOAD_STALL_MS);
  }, [phase, handleFailure, loadPercent]);

  const handleReady = useCallback(() => setSceneReady(true), []);

  // The loading screen lifts once the scene is warm and the page underneath
  // has settled, so the walk starts on a quiet main thread. A page that never
  // reports settling does not hold the visitor back for long.
  const [settleWaitOver, setSettleWaitOver] = useState(false);
  useEffect(() => {
    if (phase !== "loading" || !sceneReady || homeSettled) return undefined;
    const timerId = window.setTimeout(
      () => setSettleWaitOver(true),
      SETTLE_WAIT_MS,
    );
    return () => window.clearTimeout(timerId);
  }, [phase, sceneReady, homeSettled]);

  useEffect(() => {
    if (phase !== "loading" || !sceneReady) return;
    if (!homeSettled && !settleWaitOver) return;
    phaseRef.current = "ready";
    setPhase("ready");
  }, [phase, sceneReady, homeSettled, settleWaitOver]);

  // Docked: release the scene far down the page, rebuild it near the top.
  useEffect(() => {
    if (phase !== "docked") return undefined;
    const onScroll = () => {
      const viewport = window.innerHeight;
      if (window.scrollY > viewport * RELEASE_BELOW_VIEWPORTS) {
        setSceneMounted(false);
        setSceneReady(false);
      } else if (window.scrollY < viewport * REBUILD_WITHIN_VIEWPORTS) {
        setSceneMounted(true);
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [phase]);

  // Docked and drawn: scrolling up from the top of the page walks back in.
  useEffect(() => {
    if (phase !== "docked" || !sceneReady) return undefined;

    const reenter = (steps) => {
      driver.resume(steps);
      phaseRef.current = "ready";
      setPhase("ready");
    };

    let lastWheelAt = 0;
    let gestureFromTop = false;
    let upward = 0;
    const onWheel = (event) => {
      const now = performance.now();
      if (now - lastWheelAt > WHEEL_GESTURE_GAP_MS) {
        gestureFromTop = isAtTop();
        upward = 0;
      }
      lastWheelAt = now;
      const pixels = wheelPixels(event);
      if (pixels >= 0) {
        upward = 0;
        return;
      }
      if (
        !gestureFromTop ||
        !isAtTop() ||
        !pageIsFree() ||
        scrollsOnItsOwn(event.target)
      ) {
        return;
      }
      upward -= pixels;
      if (upward < REENTRY_WHEEL_PX) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      reenter(-Math.min(upward / 100, 1));
    };

    const onKeyDown = (event) => {
      const steps = REENTRY_KEYS[event.key];
      if (!steps || event.altKey || event.ctrlKey || event.metaKey) return;
      if (!isAtTop() || !pageIsFree() || isTyping(event.target)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      reenter(steps);
    };

    let touchStartY = null;
    const onTouchStart = (event) => {
      touchStartY =
        isAtTop() && pageIsFree() && !scrollsOnItsOwn(event.target)
          ? (event.touches[0]?.clientY ?? null)
          : null;
    };
    const onTouchMove = (event) => {
      if (touchStartY === null) return;
      const pull = event.touches[0].clientY - touchStartY;
      if (pull < 0) {
        touchStartY = null;
        return;
      }
      if (pull < REENTRY_TOUCH_PX) return;
      event.preventDefault();
      touchStartY = null;
      reenter(-TOUCH_MULTIPLIER);
    };

    const capture = { capture: true, passive: false };
    window.addEventListener("wheel", onWheel, capture);
    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("touchstart", onTouchStart, {
      capture: true,
      passive: true,
    });
    window.addEventListener("touchmove", onTouchMove, capture);
    return () => {
      window.removeEventListener("wheel", onWheel, capture);
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("touchstart", onTouchStart, { capture: true });
      window.removeEventListener("touchmove", onTouchMove, capture);
    };
  }, [phase, sceneReady, driver]);

  // Input: wheel, touch, drag and keys move the route target; the mouse
  // position steers the camera's parallax. All of it is ignored while the
  // scene is still loading.
  useEffect(() => {
    if (phase !== "ready") return undefined;

    const advance = (steps) => {
      driver.target = Math.min(
        driver.max,
        Math.max(driver.min, driver.target + scrollStep(driver.target, steps)),
      );
    };

    const onWheel = (event) => {
      event.preventDefault();
      const pixels = wheelPixels(event);
      if (pixels === 0) return;
      advance(Math.sign(pixels) * Math.min(Math.abs(pixels) / 100, 1));
    };

    const onMouseMove = (event) => {
      const x = (event.clientX / window.innerWidth) * 2 - 1;
      const y = (event.clientY / window.innerHeight) * 2 - 1;
      driver.mouse.positionX = x * MOUSE_POSITION_SENSITIVITY;
      driver.mouse.positionY = y * MOUSE_POSITION_SENSITIVITY;
      driver.mouse.rotationX = y * MOUSE_ROTATION_SENSITIVITY;
      driver.mouse.rotationY = x * MOUSE_ROTATION_SENSITIVITY;
    };

    // Dragging and swiping move like a page: up walks forward.
    let dragging = false;
    const onMouseDown = (event) => {
      if (event.button !== 0 || isInteractive(event.target)) return;
      dragging = true;
    };
    const onDrag = (event) => {
      if (!dragging || event.movementY === 0) return;
      advance(-Math.sign(event.movementY) * DRAG_MULTIPLIER);
    };
    const onMouseUp = () => {
      dragging = false;
    };

    let lastTouchY = null;
    const onTouchStart = (event) => {
      if (isInteractive(event.target)) return;
      lastTouchY = event.touches[0]?.clientY ?? null;
    };
    const onTouchMove = (event) => {
      if (lastTouchY === null) return;
      event.preventDefault();
      const y = event.touches[0].clientY;
      const deltaY = y - lastTouchY;
      lastTouchY = y;
      if (deltaY !== 0) advance(-Math.sign(deltaY) * TOUCH_MULTIPLIER);
    };
    const onTouchEnd = () => {
      lastTouchY = null;
    };

    const onKeyDown = (event) => {
      const steps = KEY_STEPS[event.key];
      if (!steps || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === " " && isInteractive(event.target)) return;
      event.preventDefault();
      advance(event.shiftKey && event.key === " " ? -steps : steps);
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("mousemove", onDrag, { passive: true });
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mousemove", onDrag);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [phase, driver]);

  if (phase === "done") return null;

  const percent = Math.round(loadPercent);

  return (
    <div
      className="winter-intro"
      data-phase={phase}
      role="region"
      aria-label="Intro: scroll to walk into the portfolio"
      aria-hidden={phase === "docked" ? true : undefined}
      style={{ "--winter-curtain-fade": `${CURTAIN_FADE_MS}ms` }}
    >
      {(active || (phase === "docked" && sceneMounted)) && (
        <div ref={sceneRef} className="winter-intro__scene">
          <SceneBoundary
            name="winter-intro"
            fallback={<FailOpen onFail={handleFailure} />}
          >
            <IntroCanvas
              driver={driver}
              paused={phase === "docked" && sceneReady}
              onReady={handleReady}
              onProgress={setLoadPercent}
            />
          </SceneBoundary>
        </div>
      )}

      {/* Light from the tunnel's opening during the arrival. */}
      <div ref={bloomRef} className="winter-intro__bloom" aria-hidden="true" />

      {curtainUp && (
        <div
          className="winter-intro__curtain"
          aria-hidden={phase !== "idle" && phase !== "loading"}
        >
          <WinterCurtain percent={percent} started={phase !== "idle"} />
        </div>
      )}

      <div ref={hintRef} className="winter-intro__hint" aria-hidden="true">
        <span className="winter-intro__hint-line" />
        <span>Scroll to walk in</span>
      </div>

      <div className="winter-intro__progress" aria-hidden="true">
        <span ref={barRef} />
      </div>
    </div>
  );
}
