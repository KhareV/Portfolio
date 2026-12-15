"use client";

import { useEffect } from "react";
import { setNavigating } from "../lib/scrollOwner";

const MAX_WAIT_MS = 15000;
const SETTLE_FRAMES = 3;
const DRIFT_TOLERANCE_PX = 4;
const CORRECTION_WINDOW_MS = 2500;
const USER_SCROLL_EVENTS = ["wheel", "touchstart", "pointerdown", "keydown"];
// Known section anchors. The sticky hero also needs a stable history target.
const SECTION_IDS = new Set(["hero", "about", "github", "projects", "contact", "work", "footer"]);

const decodeHash = (hash) => {
  if (!hash || hash.length < 2) return null;
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return hash.slice(1);
  }
};

const isBodyLocked = () =>
  typeof document !== "undefined" &&
  document.body.style.position === "fixed";

const targetTop = (el) => {
  const bridge = el.closest(".poke-bridge[data-ready]");
  if (bridge && el.id === "contact") return bridge.getBoundingClientRect().top + window.scrollY;
  if (bridge && el.id === "work") return bridge.querySelector(".poke-landing").getBoundingClientRect().top + window.scrollY + el.offsetTop;
  if (el.id === "hero") return el.parentElement.getBoundingClientRect().top + window.scrollY;
  const aboutRun = el.id === "about" && el.closest(".pass-about-run");
  if (aboutRun) return aboutRun.getBoundingClientRect().top + window.scrollY + el.offsetTop;
  return el.getBoundingClientRect().top + window.scrollY;
};

/**
 * Sections below the hero mount in later render stages, so a cold `/#contact`
 * (or a nav click made before they mount) used to find no target and stay at
 * the top. This hook:
 *  - asks the shell to mount all stages when the hash target is missing,
 *  - waits for the real target geometry (element present, loader scroll lock
 *    released, position stable for a few frames) — no fixed timeouts,
 *  - scrolls exactly once (Lenis if active, native otherwise) and corrects
 *    only for layout drift that happens before the user scrolls themselves,
 *  - cancels on user input or a newer navigation.
 * Anchors whose targets already exist keep their original behaviour (Lenis
 * `anchors` / native fragment scrolling).
 */
export default function useHashNavigation({ lenisRef, onTargetMissing }) {
  useEffect(() => {
    let rafId = null;
    let generation = 0;
    let cancelUserListeners = null;

    const stop = () => {
      setNavigating(false);
      if (rafId != null) window.cancelAnimationFrame(rafId);
      rafId = null;
      cancelUserListeners?.();
      cancelUserListeners = null;
    };

    const scrollToTop = (top, smooth) => {
      const lenis = lenisRef.current;
      if (lenis) {
        lenis.scrollTo(top, { immediate: !smooth, force: true });
      } else {
        window.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
      }
    };

    const navigate = (id, { smooth }) => {
      stop();
      setNavigating(true);
      const myGeneration = ++generation;
      const startedAt = performance.now();
      let lastTop = null;
      let stableFrames = 0;
      let landedAt = null;
      let landedTop = null;

      const onUserInput = () => stop();
      USER_SCROLL_EVENTS.forEach((name) =>
        window.addEventListener(name, onUserInput, { passive: true }),
      );
      cancelUserListeners = () =>
        USER_SCROLL_EVENTS.forEach((name) =>
          window.removeEventListener(name, onUserInput),
        );

      const tick = () => {
        if (myGeneration !== generation) return;
        const now = performance.now();
        if (now - startedAt > MAX_WAIT_MS) {
          stop();
          return;
        }

        const el = document.getElementById(id);
        if (!el || isBodyLocked()) {
          stableFrames = 0;
          rafId = window.requestAnimationFrame(tick);
          return;
        }

        const top = Math.round(targetTop(el));
        stableFrames = lastTop !== null && Math.abs(top - lastTop) < 1 ? stableFrames + 1 : 0;
        lastTop = top;

        if (landedAt === null) {
          if (stableFrames >= SETTLE_FRAMES) {
            scrollToTop(top, smooth);
            landedAt = now;
            landedTop = top;
          }
        } else if (now - landedAt > CORRECTION_WINDOW_MS) {
          stop();
          return;
        } else if (Math.abs(top - landedTop) > DRIFT_TOLERANCE_PX && stableFrames >= SETTLE_FRAMES) {
          // Content above the target finished mounting after we landed.
          scrollToTop(top, false);
          landedTop = top;
        }

        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
    };

    const handle = (id, opts) => {
      if (!id || !SECTION_IDS.has(id)) return;
      if (!document.getElementById(id)) {
        onTargetMissing?.();
        navigate(id, opts);
      } else if (opts.cold || opts.forceTracking) {
        navigate(id, opts);
      }
    };

    // 1) cold load with a fragment (also covers reload)
    const initialId = decodeHash(window.location.hash);
    if (initialId && initialId !== "hero") {
      handle(initialId, { smooth: false, cold: true });
    }

    // 2) clicks on in-page anchors whose target has not mounted yet
    const onClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
      if (!anchor) return;
      const id = decodeHash(anchor.getAttribute("href"));
      if (!SECTION_IDS.has(id)) return;
      const section = document.getElementById(id);
      // Even after leaving the fold, the sticky hero's DOM bounds point
      // into the animation. Home must always target its wrapper instead.
      const projected = id === "hero" ||
        (id === "about" && document.documentElement.classList.contains("paper-in-view")) ||
        id === "work" || id === "contact";
      if (section && !projected) return;
      event.preventDefault();
      event.stopPropagation();
      if (window.location.hash !== `#${id}`) {
        window.history.pushState(null, "", `#${id}`);
      }
      if (!section) handle(id, { smooth: true });
      else if ((id === "work" || id === "contact") && !section.closest(".poke-bridge[data-ready]")) {
        // The bridge may insert scroll distance while the first jump runs.
        navigate(id, { smooth: true });
      } else {
        stop();
        scrollToTop(targetTop(section), true);
      }
    };

    // 3) History restoration can race a previous anchor correction or
    // restore coordinates from before a scroll scene expanded. Retarget the
    // new fragment even when its element is already present.
    const onHashChange = () => {
      const id = decodeHash(window.location.hash);
      stop();
      handle(id, { smooth: false, forceTracking: true });
    };

    // Let the menu close first, then intercept before Lenis on window.
    document.addEventListener("click", onClick);
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("popstate", onHashChange);

    return () => {
      generation++;
      stop();
      document.removeEventListener("click", onClick);
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("popstate", onHashChange);
    };
  }, [lenisRef, onTargetMissing]);
}
