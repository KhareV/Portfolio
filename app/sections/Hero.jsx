"use client";

import React, {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  Suspense,
  lazy,
} from "react";
import { motion } from "framer-motion";
import NextImage from "next/image";

const loadChatBox = () => import("../components/Chatbox.jsx");
const ChatBox = lazy(loadChatBox);
import { MessageProvider } from "../contexts/MessageContext.jsx";
import { cn } from "../styles/spacing.jsx";
import { useLoadingContext } from "../contexts/LoadingContext";
import { getDayPhase, getLocalClock, getLocalHour } from "../lib/dayPhase";
import useIsClient from "../hooks/useIsClient";
import useRuntimePerformanceMode from "../hooks/useRuntimePerformanceMode";
import HeroNeonWord from "../components/HeroNeonWord.jsx";

const HERO_BACKGROUNDS = {
  morning: "/newimages/cofounder-bg.avif",
  afternoon: "/newimages/after_alt.avif",
  evening: "/newimages/vegas_night_hero.avif",
  night: "/newimages/niag_night_hero.avif",
};

const HERO_INTRO_TEXT = "Hello,\nI'm Vedant Khare.";
const HERO_SCRIPT_WORD = "Hello";
// After "Hello," is written, the neon "vice city" (Rockstar logo lettering) melts in
// beside it (0.9 s), then the intro line types below. The pause lets the neon finish.
const HERO_NEON_AFTER = "Hello,".length;
const HERO_NEON_PAUSE_MS = 1100;
const HERO_INTRO_LABEL = "Hello, Vice City. I'm Vedant Khare.";
const HERO_TYPING_INTERVAL_MS = 55;
const HERO_TYPING_START_DELAY_MS = 500;
const HERO_OBSERVER_THRESHOLD = 0.3;
const HERO_BACKGROUND_FADE_MS = 1400;
const CHAT_AUTOSTART_DELAY_MS = 220;
const CHAT_AUTOSTART_TIMEOUT_MS = 2200;
const CHAT_IDLE_TIMEOUT_MS = 1200;
const HERO_PRELOAD_TIMEOUT_MS = 1400;
const runWhenIdle = (task, timeout = CHAT_IDLE_TIMEOUT_MS) => {
  if (typeof window === "undefined") {
    return null;
  }

  if ("requestIdleCallback" in window) {
    return window.requestIdleCallback(task, { timeout });
  }

  return window.setTimeout(task, 220);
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

class HeroChatErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error("ChatBox failed to render:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="grid h-full place-items-center rounded-[20px] bg-[#2b2120] text-[#ffe9d9]">
          Chat is temporarily unavailable.
        </div>
      );
    }

    return this.props.children;
  }
}

const Hero = () => {
  const [dayPhase, setDayPhase] = useState(() => getDayPhase(getLocalHour()));
  const [localClock, setLocalClock] = useState(() => getLocalClock());
  const [previousPhase, setPreviousPhase] = useState(null);
  const [typedIntro, setTypedIntro] = useState("");
  const [isTypingDone, setIsTypingDone] = useState(false);
  const [isNeonShown, setIsNeonShown] = useState(false);
  const { disableHeavyVisuals } = useRuntimePerformanceMode();
  const [shouldStartTyping, setShouldStartTyping] = useState(false);
  const [shouldMountChat, setShouldMountChat] = useState(false);
  const [isInitialBackgroundReady, setIsInitialBackgroundReady] =
    useState(false);
  const headingRef = useRef(null);
  const latestPhaseRef = useRef(dayPhase);
  const { setHeroReady, setModelsReady } = useLoadingContext();
  // Day-phase plates and the IST clock depend on the visitor's clock, so they
  // are rendered only on the client (never baked into the static HTML).
  const isClient = useIsClient();

  useEffect(() => {
    let mounted = true;
    let settled = false;

    const markReady = () => {
      if (!mounted || settled) {
        return;
      }

      settled = true;

      requestAnimationFrame(() => {
        if (!mounted) {
          return;
        }

        requestAnimationFrame(() => {
          if (mounted) {
            // The plate (client-only) has been painted at opacity 0 by now, so
            // flipping it here runs the original 1.4 s fade-in.
            setIsInitialBackgroundReady(true);
            setHeroReady(true);
          }
        });
      });
    };

    // The original awaited a hand-built q=56 warm-up that always failed fast
    // (HTTP 400), i.e. the hero was effectively "ready" right after mount and
    // the plate faded in on its own onLoad. Keep that observable timing
    // without the failing request.
    markReady();

    const fallbackTimerId = window.setTimeout(
      markReady,
      HERO_PRELOAD_TIMEOUT_MS,
    );

    return () => {
      mounted = false;
      window.clearTimeout(fallbackTimerId);
    };
  }, [setHeroReady]);

  useEffect(() => {
    if (!shouldStartTyping || shouldMountChat) {
      return;
    }

    let mounted = true;
    let idleTaskId = null;

    const mountChat = () => {
      if (!mounted) {
        return;
      }

      setShouldMountChat(true);
    };

    const delayTimerId = window.setTimeout(() => {
      idleTaskId = runWhenIdle(async () => {
        try {
          await loadChatBox();
        } catch (error) {
          console.warn("Chat chunk preload failed:", error);
        }

        mountChat();
      });
    }, CHAT_AUTOSTART_DELAY_MS);

    const fallbackTimerId = window.setTimeout(() => {
      mountChat();
    }, CHAT_AUTOSTART_TIMEOUT_MS);

    return () => {
      mounted = false;
      window.clearTimeout(delayTimerId);
      window.clearTimeout(fallbackTimerId);
      cancelIdleTask(idleTaskId);
    };
  }, [shouldStartTyping, shouldMountChat]);

  useEffect(() => {
    if (setModelsReady) {
      requestAnimationFrame(() => {
        setModelsReady(true);
      });
    }
  }, [setModelsReady]);

  useEffect(() => {
    let timerId;

    const syncLocalState = () => {
      const hour = getLocalHour();
      const nextPhase = getDayPhase(hour);

      setDayPhase((prev) => (prev === nextPhase ? prev : nextPhase));
      setLocalClock(getLocalClock());

      const msUntilNextMinute = 60000 - (Date.now() % 60000) + 20;
      timerId = window.setTimeout(syncLocalState, msUntilNextMinute);
    };

    syncLocalState();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        const hour = getLocalHour();
        setDayPhase(getDayPhase(hour));
        setLocalClock(getLocalClock());
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearTimeout(timerId);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (dayPhase === latestPhaseRef.current) {
      return;
    }

    const outgoingPhase = latestPhaseRef.current;
    latestPhaseRef.current = dayPhase;
    setPreviousPhase(outgoingPhase);

    const clearPreviousTimer = window.setTimeout(() => {
      setPreviousPhase((current) =>
        current === outgoingPhase ? null : current,
      );
    }, HERO_BACKGROUND_FADE_MS);

    return () => {
      window.clearTimeout(clearPreviousTimer);
    };
  }, [dayPhase]);

  useEffect(() => {
    const target = headingRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShouldStartTyping(true);
        observer.disconnect();
      },
      {
        threshold: HERO_OBSERVER_THRESHOLD,
      },
    );

    observer.observe(target);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!shouldStartTyping) return;

    let rafId = null;
    let cursor = 0;
    let lastStepAt = 0;

    setTypedIntro("");
    setIsTypingDone(false);
    setIsNeonShown(false);
    let pauseUntil = 0;

    const startDelay = window.setTimeout(() => {
      const step = (timestamp) => {
        if (lastStepAt === 0) {
          lastStepAt = timestamp;
        }

        if (timestamp < pauseUntil) {
          lastStepAt = timestamp;
          rafId = window.requestAnimationFrame(step);
          return;
        }

        const elapsed = timestamp - lastStepAt;

        if (elapsed >= HERO_TYPING_INTERVAL_MS) {
          const stepCount = Math.floor(elapsed / HERO_TYPING_INTERVAL_MS);
          const limit =
            cursor < HERO_NEON_AFTER ? HERO_NEON_AFTER : HERO_INTRO_TEXT.length;
          cursor = Math.min(limit, cursor + stepCount);
          setTypedIntro(HERO_INTRO_TEXT.slice(0, cursor));
          lastStepAt = timestamp;

          if (cursor === HERO_NEON_AFTER && pauseUntil === 0) {
            setIsNeonShown(true);
            pauseUntil = timestamp + HERO_NEON_PAUSE_MS;
          }

          if (cursor >= HERO_INTRO_TEXT.length) {
            setIsTypingDone(true);
            return;
          }
        }

        rafId = window.requestAnimationFrame(step);
      };

      rafId = window.requestAnimationFrame(step);
    }, HERO_TYPING_START_DELAY_MS);

    return () => {
      window.clearTimeout(startDelay);

      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [shouldStartTyping]);

  const typedLines = useMemo(() => typedIntro.split("\n"), [typedIntro]);
  const visibleBackgroundPhases = useMemo(
    () =>
      previousPhase && previousPhase !== dayPhase
        ? [dayPhase, previousPhase]
        : [dayPhase],
    [dayPhase, previousPhase],
  );

  const typingCaret = (
    <span className="ml-1 inline-block h-[0.95em] w-[2px] translate-y-[2px] animate-pulse bg-white/90 align-middle" />
  );

  const renderTypedLine = (line, index, isActiveLine) => {
    const caret = isActiveLine ? typingCaret : null;
    if (index !== 0) {
      return (
        <>
          {line}
          {caret}
        </>
      );
    }

    const scriptLength = Math.min(line.length, HERO_SCRIPT_WORD.length);
    const scriptPart = line.slice(0, scriptLength);
    const defaultPart = line.slice(scriptLength);

    // The neon word's slot is always rendered, so "Hello, Vice City" keeps its
    // final centred position while "Hello," is still being typed.
    return (
      <>
        {scriptPart ? <span className="font-hero-script">{scriptPart}</span> : null}
        {defaultPart}
        {caret}{" "}
        <HeroNeonWord
          show={isNeonShown}
          neon={!disableHeavyVisuals}
        />
      </>
    );
  };

  return (
    <section
      id="hero"
      data-hero-phase={isClient ? dayPhase : undefined}
      className={cn(
        "relative w-screen min-h-[180vh] md:min-h-svh overflow-hidden text-white",
      )}
    >
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_24%_18%,rgba(253,230,138,0.32),rgba(76,29,149,0.14)_38%,rgba(2,6,23,0.92)_82%)]" />

        {isClient && visibleBackgroundPhases.map((phase) => (
          <NextImage
            key={phase}
            data-phase-plate={phase}
            src={HERO_BACKGROUNDS[phase]}
            alt=""
            aria-hidden="true"
            fill
            sizes="100vw"
            quality={75}
            priority={dayPhase === phase}
            fetchPriority={dayPhase === phase ? "high" : "auto"}
            // visibility of the first plate is flipped by markReady two frames
            // after mount (never before its opacity-0 frame is painted), so the
            // 1.4 s fade-in also runs on a warm-cache load
            className={cn(
              "absolute inset-0 h-full w-full object-cover object-center transition-opacity ease-out",
              phase === previousPhase
                ? "opacity-0"
                : phase === dayPhase &&
                    previousPhase === null &&
                    !isInitialBackgroundReady
                  ? "opacity-0"
                  : "opacity-100",
            )}
            style={{ transitionDuration: `${HERO_BACKGROUND_FADE_MS}ms` }}
          />
        ))}
      </div>

      <div className="relative z-10 mx-auto flex min-h-[180vh] md:min-h-svh w-full max-w-[1480px] flex-col items-center px-4 pb-0 pt-24 sm:px-8 md:px-12 md:pb-8 md:pt-40">
        <motion.h1
          ref={headingRef}
          // full name for assistive tech from the first render (SSR included);
          // an aria-label adds no painted text, so it cannot affect layout/LCP
          aria-label={HERO_INTRO_LABEL}
          className="font-hero-display -mt-2 sm:-mt-4 md:-mt-8 mx-auto max-w-[860px] text-center text-[clamp(1.65rem,3.1vw,3.6rem)] leading-[1.15] text-white drop-shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: "easeOut" }}
        >
          {/* The typed text is visual only; the heading's name is the full intro. */}
          <span aria-hidden="true">
            <span className="block">
              {renderTypedLine(typedLines[0], 0, !isTypingDone && typedLines.length === 1)}
            </span>
            <span className="grid">
              <span className="invisible col-start-1 row-start-1">{HERO_INTRO_TEXT.split("\n")[1]}</span>
              <span className="col-start-1 row-start-1">
                {typedLines[1] ?? ""}
                {!isTypingDone && typedLines.length > 1 ? typingCaret : null}
              </span>
            </span>
          </span>
        </motion.h1>

        <div className="mt-[3vh] grid w-full grid-cols-1 gap-8 sm:gap-12 md:mt-[12vh] md:grid-cols-[minmax(0,620px)_1fr] md:items-end">
          <motion.article
            className="-mt-[15px] w-full max-w-[620px] rounded-[26px] border border-[#e8c8b3]/35 bg-[#8c5b52]/43 p-5 shadow-[0_24px_70px_rgba(25,12,12,0.3)] backdrop-blur-[12px] sm:p-8 md:p-10"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.85, ease: "easeOut" }}
          >
            <h2 className="font-hero-serif text-[clamp(2.15rem,4.5vw,3.9rem)] leading-[1.03] text-[#fff7f1]">
              Articulate, Poised, Principled, Vision-Driven
            </h2>
            <p className="mt-4 max-w-[560px] font-hero-serif text-[clamp(0.9rem,1.2vw,1.08rem)] leading-[1.6] text-[#fff1e8]">
              B.Tech. CSE student at VIT Chennai with 40+ projects and multiple
              hackathon wins. Specializing in full-stack development, blockchain
              solutions, and AI integration.
            </p>

            <div className="mt-6 h-[320px] sm:h-[420px] md:h-[560px]">
              <MessageProvider>
                <HeroChatErrorBoundary>
                  {shouldMountChat ? (
                    <Suspense
                      fallback={
                        <div className="grid h-full place-items-center rounded-[20px] bg-[#2b2120] text-[#ffe9d9]">
                          Loading chat...
                        </div>
                      }
                    >
                      <ChatBox />
                    </Suspense>
                  ) : (
                    <div className="grid h-full place-items-center rounded-[20px] border border-white/15 bg-[#2b2120]/70 p-6 text-center">
                      <div>
                        <p className="font-hero-serif text-[#ffe9d9]">
                          Chat assistant is starting with the hero.
                        </p>
                        <p className="mt-2 text-sm text-[#ffe9d9]/80">
                          Optimizing startup and loading your chat interface...
                        </p>
                      </div>
                    </div>
                  )}
                </HeroChatErrorBoundary>
              </MessageProvider>
            </div>
          </motion.article>
        </div>

        {isClient ? (
          <div className="mt-8 self-end rounded-full border border-[#f5d2bc]/40 bg-[#7d514a]/40 px-4 py-2 font-hero-serif text-sm text-[#ffe5d5] md:hidden">
            {localClock} IST
          </div>
        ) : null}
      </div>
    </section>
  );
};

export default memo(Hero);
