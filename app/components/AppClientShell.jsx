"use client";

import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import useHashNavigation from "../hooks/useHashNavigation";
import WinterIntro from "./intro/WinterIntro";
import SceneBoundary from "./SceneBoundary";
// Above-the-fold sections are imported directly (they were lazy chunks fetched
// immediately anyway). Inside a Suspense boundary their streamed HTML was only
// revealed/hydrated after React's batched-reveal throttle (~300 ms).
import Navbar from "../sections/Navbar";
import Hero from "../sections/Hero";
import { setScrollOwner } from "../lib/scrollOwner";
import ExperienceBridge from "./pokeball/ExperienceBridge";
import PaperCrumple from "./paper/PaperCrumple";
import { LoadingProvider, useLoadingContext } from "../contexts/LoadingContext";
import useDeviceDetection from "../hooks/useDeviceDetection";
import usePreloadResources from "../hooks/usePreloadResources";
import useRuntimePerformanceMode from "../hooks/useRuntimePerformanceMode";
import useIsClient from "../hooks/useIsClient";

const loadPointer = () => import("./Pointer");

const Pointer = lazy(loadPointer);

const loadAbout = () => import("../sections/About");
const loadContact = () => import("../sections/Contact");
const loadFooter = () => import("../sections/Footer");
const loadWorkExperience = () => import("../sections/WorkExperience");
const loadGithub = () => import("../sections/Github");

const About = lazy(loadAbout);
const Contact = lazy(loadContact);
const Footer = lazy(loadFooter);
const WorkExperience = lazy(loadWorkExperience);
const Github = lazy(loadGithub);
const loadTicketPass = () => import("./ticket/TicketPass");
const TicketPass = lazy(loadTicketPass);

const loadSound = () => import("./Sound");

const loadCocoonCanvas = () => import("./cocoon/CocoonCanvas");
const CocoonCanvas = lazy(loadCocoonCanvas);
const Sound = lazy(loadSound);

// Section code, fetched as soon as the intro's loading screen is up so the
// sections can mount underneath it without a network wait.
const SECTION_LOADERS = [
  loadPointer,
  loadTicketPass,
  loadAbout,
  loadGithub,
  loadSound,
  loadContact,
  loadWorkExperience,
  loadCocoonCanvas,
  loadFooter,
];

// Each lazily loaded section is isolated: a failed chunk or a render error in
// one section must not unmount the rest of the portfolio.
const Guarded = ({ children }) => (
  <SceneBoundary fallback={null}>
    <Suspense fallback={null}>{children}</Suspense>
  </SceneBoundary>
);

const runWhenIdle = (task, timeout = 2600) => {
  if (typeof window === "undefined") {
    return null;
  }

  if ("requestIdleCallback" in window) {
    return window.requestIdleCallback(task, { timeout });
  }

  return window.setTimeout(task, 260);
};

const cancelIdleTask = (id) => {
  if (typeof window === "undefined" || id == null) {
    return;
  }

  if ("cancelIdleCallback" in window) {
    window.cancelIdleCallback(id);
    return;
  }

  clearTimeout(id);
};

// Server-rendered, above-the-fold sections. Memoised with no props so that
// AppContent state changes during hydration (device/profile detection, render
// stages) cannot force React to discard and client-render their SSR markup.
const CriticalSections = React.memo(function CriticalSections() {
  return (
    // Rendered in the static shell (no Suspense): painted with the first HTML
    // and hydrated immediately. Each keeps its own error boundary.
    <>
      <SceneBoundary fallback={null}>
        <Navbar />
      </SceneBoundary>
      <div className="paper-home-sequence">
        <SceneBoundary fallback={null}>
          <Hero />
        </SceneBoundary>
        <PaperCrumple />
      </div>
    </>
  );
});

const AppContent = () => {
  const isResourcesReady = usePreloadResources();
  const { isAppReady, setIntroRevealed, setIntroComplete } = useLoadingContext();
  const isClient = useIsClient();
  const { isMobile } = useDeviceDetection();
  const { disableHeavyVisuals } = useRuntimePerformanceMode();
  const [renderStage, setRenderStage] = useState(0);
  const lenisRef = useRef(null);
  // The loading overlay belongs to the initial load only: once it has
  // finished (or this visit started in the lightweight variant) it never
  // re-appears, e.g. when reduced motion is toggled mid-visit.
  const [overlayDone, setOverlayDone] = useState(false);
  const [readinessTimedOut, setReadinessTimedOut] = useState(false);
  const handleOverlayComplete = useCallback(() => setOverlayDone(true), []);
  const handleIntroReveal = useCallback(
    () => setIntroRevealed(true),
    [setIntroRevealed],
  );
  // While the intro's loading screen is up (drawn by a worker, so the page's
  // main thread is free to work without it stuttering), the sections below the
  // hero are fetched and mounted; the walk begins once the page has settled,
  // so neither the walk nor the hand-off has mounting work in its frames.
  const [introLoading, setIntroLoading] = useState(false);
  const [homeSettled, setHomeSettled] = useState(false);
  const handleIntroLoading = useCallback(() => {
    SECTION_LOADERS.forEach((load) => {
      load().catch(() => {});
    });
    setIntroLoading(true);
  }, []);

  // Bounded fail-open: if a readiness signal never arrives (e.g. the hero
  // chunk failed to load) the intro must not keep its end closed forever.
  const isReadySignalled = isResourcesReady && isAppReady;
  useEffect(() => {
    if (isReadySignalled) return undefined;
    const timerId = window.setTimeout(() => setReadinessTimedOut(true), 8000);
    return () => window.clearTimeout(timerId);
  }, [isReadySignalled]);

  useEffect(() => {
    if (disableHeavyVisuals) {
      setOverlayDone(true);
    }
  }, [disableHeavyVisuals]);

  // However the intro ended (walked through, skipped, failed, or never shown),
  // the home page is showing now.
  useEffect(() => {
    if (overlayDone) {
      setIntroRevealed(true);
      setIntroComplete(true);
    }
  }, [overlayDone, setIntroRevealed, setIntroComplete]);

  // Deep links / early nav clicks to sections that mount in a later stage
  // advance staging immediately and land once the target geometry settles.
  const requestAllStages = useCallback(() => {
    setRenderStage((current) => (current >= 3 ? current : 3));
  }, []);
  useHashNavigation({ lenisRef, onTargetMissing: requestAllStages });

  const isFullyLoaded = isReadySignalled || readinessTimedOut;
  const shouldRenderPointer = !disableHeavyVisuals;
  const shouldRenderSound = !disableHeavyVisuals;
  const shouldRenderCocoon = !isMobile && !disableHeavyVisuals;
  const shouldRenderIntro = !disableHeavyVisuals;
  const shouldRenderStageOne = renderStage >= 1;
  const shouldRenderStageTwo = renderStage >= 2;
  const shouldRenderStageThree = renderStage >= 3;

  // Under the intro's loading screen: mount every stage now, one idle slot
  // at a time, then report the page as settled.
  useEffect(() => {
    if (!introLoading || overlayDone) {
      return undefined;
    }

    let cancelled = false;
    let taskId = null;
    const steps = [
      () => setRenderStage((current) => Math.max(current, 1)),
      () => setRenderStage((current) => Math.max(current, 2)),
      () => setRenderStage((current) => Math.max(current, 3)),
      // one more quiet slot: the lazily loaded sections have mounted
      () => setHomeSettled(true),
    ];
    const next = (index) => {
      if (cancelled || index >= steps.length) return;
      steps[index]();
      taskId = runWhenIdle(() => next(index + 1), 1200);
    };
    next(0);

    return () => {
      cancelled = true;
      cancelIdleTask(taskId);
    };
  }, [introLoading, overlayDone]);

  // Without the intro (skipped, deep link, phones, reduced motion) the page
  // stages its sections as before: on first interaction, or after a moment.
  useEffect(() => {
    if (!overlayDone) {
      return undefined;
    }

    let mounted = true;
    let activationFallbackTimerId = null;
    let stageTwoTimerId = null;
    let stageThreeFallbackTimerId = null;
    let stageThreeIdleTaskId = null;
    let activated = false;

    const interactionEvents = [
      "scroll",
      "wheel",
      "pointerdown",
      "touchstart",
      "keydown",
    ];

    const setStage = (value) => {
      if (!mounted) {
        return;
      }

      setRenderStage((current) => (current >= value ? current : value));
    };

    const removeInteractionListeners = () => {
      interactionEvents.forEach((eventName) => {
        window.removeEventListener(eventName, activateNonCritical);
      });
    };

    const activateNonCritical = () => {
      if (!mounted || activated) {
        return;
      }

      activated = true;
      setStage(1);
      stageTwoTimerId = window.setTimeout(() => {
        setStage(2);
      }, 1200);

      stageThreeIdleTaskId = runWhenIdle(() => {
        setStage(3);
      }, 2200);

      stageThreeFallbackTimerId = window.setTimeout(() => {
        setStage(3);
      }, 3200);

      removeInteractionListeners();
    };

    interactionEvents.forEach((eventName) => {
      window.addEventListener(eventName, activateNonCritical, {
        passive: true,
        once: true,
      });
    });

    activationFallbackTimerId = window.setTimeout(() => {
      activateNonCritical();
    }, 3200);

    return () => {
      mounted = false;
      removeInteractionListeners();
      cancelIdleTask(stageThreeIdleTaskId);
      window.clearTimeout(activationFallbackTimerId);
      window.clearTimeout(stageTwoTimerId);
      window.clearTimeout(stageThreeFallbackTimerId);
    };
  }, [overlayDone]);

  useEffect(() => {
    if (disableHeavyVisuals) {
      return;
    }

    let mounted = true;
    let lenisInstance = null;
    let rafId = null;
    let idleTaskId = null;
    let fallbackTimerId = null;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const interactionEvents = ["wheel", "touchstart", "pointerdown", "keydown"];

    const startRafLoop = () => {
      if (rafId != null || !lenisInstance) {
        return;
      }

      const raf = (time) => {
        if (!lenisInstance) {
          rafId = null;
          return;
        }

        lenisInstance.raf(time);
        rafId = window.requestAnimationFrame(raf);
      };

      rafId = window.requestAnimationFrame(raf);
    };

    const stopRafLoop = () => {
      if (rafId == null) {
        return;
      }

      window.cancelAnimationFrame(rafId);
      rafId = null;
    };

    const onResize = () => {
      lenisInstance?.resize();
    };

    const onVisibilityChange = () => {
      if (!lenisInstance) {
        return;
      }

      if (document.visibilityState === "hidden") {
        lenisInstance.stop();
        stopRafLoop();
        return;
      }

      if (!prefersReducedMotion.matches) {
        lenisInstance.start();
        startRafLoop();
        lenisInstance.resize();
      }
    };

    const initLenis = async () => {
      if (!mounted || lenisInstance || prefersReducedMotion.matches) {
        return;
      }

      try {
        const { default: Lenis } = await import("lenis");

        if (!mounted || lenisInstance || prefersReducedMotion.matches) {
          return;
        }

        const deviceMemory = Number(navigator.deviceMemory ?? 8);
        const hardwareConcurrency = Number(navigator.hardwareConcurrency ?? 8);
        const isLowerEndDevice = deviceMemory <= 4 || hardwareConcurrency <= 4;

        lenisInstance = lenisRef.current = new Lenis({
          autoRaf: false,
          smoothWheel: true,
          syncTouch: true,
          normalizeWheel: true,
          anchors: true,
          lerp: isLowerEndDevice ? 0.085 : 0.11,
          syncTouchLerp: isLowerEndDevice ? 0.07 : 0.09,
          touchInertiaExponent: isLowerEndDevice ? 1.2 : 1.35,
          wheelMultiplier: isLowerEndDevice ? 0.9 : 1,
          touchMultiplier: 1,
        });

        setScrollOwner(lenisInstance);
        startRafLoop();
        window.addEventListener("resize", onResize, { passive: true });
        window.addEventListener("orientationchange", onResize);
        document.addEventListener("visibilitychange", onVisibilityChange);
      } catch (error) {
        console.warn("Lenis initialization failed:", error);
      }
    };

    const queueInitLenis = () => {
      if (idleTaskId != null || lenisInstance || prefersReducedMotion.matches) {
        return;
      }

      idleTaskId = runWhenIdle(() => {
        idleTaskId = null;
        initLenis();
      }, 1700);
    };

    const removeInteractionListeners = () => {
      interactionEvents.forEach((eventName) => {
        window.removeEventListener(eventName, onFirstInteraction);
      });
    };

    const onFirstInteraction = () => {
      removeInteractionListeners();
      queueInitLenis();
    };

    const onMotionPreferenceChange = (event) => {
      if (event.matches) {
        lenisInstance?.stop();
        stopRafLoop();
        return;
      }

      if (!lenisInstance) {
        initLenis();
        return;
      }

      lenisInstance.start();
      startRafLoop();
      lenisInstance.resize();
    };

    if (typeof prefersReducedMotion.addEventListener === "function") {
      prefersReducedMotion.addEventListener("change", onMotionPreferenceChange);
    } else {
      prefersReducedMotion.addListener(onMotionPreferenceChange);
    }

    interactionEvents.forEach((eventName) => {
      window.addEventListener(eventName, onFirstInteraction, {
        passive: true,
        once: true,
      });
    });

    fallbackTimerId = window.setTimeout(() => {
      onFirstInteraction();
    }, 4800);

    return () => {
      mounted = false;
      removeInteractionListeners();
      cancelIdleTask(idleTaskId);
      window.clearTimeout(fallbackTimerId);
      stopRafLoop();

      if (typeof prefersReducedMotion.removeEventListener === "function") {
        prefersReducedMotion.removeEventListener(
          "change",
          onMotionPreferenceChange,
        );
      } else {
        prefersReducedMotion.removeListener(onMotionPreferenceChange);
      }

      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      lenisInstance?.destroy();
      lenisInstance = null;
      lenisRef.current = null;
      setScrollOwner(null);
    };
  }, [disableHeavyVisuals]);

  return (
    <>
      {/* Stays mounted after the hand-off: the walk can be reversed from the
          top of the page. It renders nothing once skipped. */}
      {shouldRenderIntro && (
        <WinterIntro
          // Decided on the client only: the server cannot know the device.
          enabled={isClient && !disableHeavyVisuals}
          homeReady={isFullyLoaded}
          homeSettled={homeSettled}
          onLoadingStart={handleIntroLoading}
          onReveal={handleIntroReveal}
          onComplete={handleOverlayComplete}
        />
      )}

      <main id="top" className="relative z-10 overflow-x-clip">
        <div className="bg-[#FEFFFC]">
          {shouldRenderPointer && (
            <Guarded>
              <Pointer />
            </Guarded>
          )}
          <CriticalSections />

          {shouldRenderStageOne && (
            <>
              <Guarded>
                <TicketPass
                  about={<Guarded><About disableHeavyVisuals={disableHeavyVisuals} /></Guarded>}
                  github={<Guarded><Github /></Guarded>}
                />
              </Guarded>
              {shouldRenderSound && (
                <Guarded>
                  <Sound />
                </Guarded>
              )}
            </>
          )}

          {shouldRenderStageTwo && (
            <>
              <ExperienceBridge
                contact={<Guarded><Contact /></Guarded>}
                experience={shouldRenderStageThree && <Guarded><WorkExperience disableHeavyVisuals={disableHeavyVisuals} /></Guarded>}
              />
            </>
          )}

          {shouldRenderStageThree && shouldRenderCocoon && (
            <Guarded>
              <div className="cocoon-exhibit">
                <CocoonCanvas />
              </div>
            </Guarded>
          )}
        </div>
      </main>

      {shouldRenderStageThree && (
        <Guarded>
          <Footer />
        </Guarded>
      )}

      <div id="my-modal" />
    </>
  );
};

export default function AppClientShell() {
  return (
    <LoadingProvider>
      <AppContent />
    </LoadingProvider>
  );
}
