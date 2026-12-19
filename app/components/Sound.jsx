"use client";

import { motion } from "motion/react";
import { Volume2, VolumeX } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Modal from "./Modal";
import { useLoadingContext } from "../contexts/LoadingContext";
import useDeviceDetection from "../hooks/useDeviceDetection";

const MODAL_OPEN_DELAY_MS = 3500;
const MODAL_IDLE_TIMEOUT_MS = 1200;

const runWhenIdle = (task, timeout = MODAL_IDLE_TIMEOUT_MS) => {
  if (typeof window === "undefined") {
    return null;
  }

  if ("requestIdleCallback" in window) {
    return window.requestIdleCallback(task, { timeout });
  }

  return window.setTimeout(task, 150);
};

const cancelIdleTask = (id) => {
  if (typeof window === "undefined" || id == null) {
    return;
  }

  if ("cancelIdleCallback" in window) {
    window.cancelIdleCallback(id);
    return;
  }

  window.clearTimeout(id);
};

const Sound = () => {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAudioEnabled, setIsAudioEnabled] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const hasShownModalRef = useRef(false);
  const { isAppReady, introComplete } = useLoadingContext();
  const { isMobile } = useDeviceDetection();

  useEffect(() => {
    if (!isAppReady || !introComplete || isAudioEnabled) return; // Wait for loading (and the intro) to complete
    if (hasShownModalRef.current) return; // Already shown modal this session

    let idleTaskId = null;

    const initTimer = window.setTimeout(() => {
      idleTaskId = runWhenIdle(() => {
        setShowModal(true);
        hasShownModalRef.current = true;
      });
    }, MODAL_OPEN_DELAY_MS);

    return () => {
      window.clearTimeout(initTimer);
      cancelIdleTask(idleTaskId);
    };
  }, [isAppReady, introComplete, isAudioEnabled]);

  // Start within the click or key gesture, including the initial opt-in.
  const play = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = false;
    if (!audio.paused) return;
    if (!audio.src) audio.src = "/sana-morette-ne-ente.mp3";
    audio.volume = 0;
    audio.play().catch(() => {
      if (audio.paused) setIsPlaying(false);
    });
  }, []);

  const handleConsent = useCallback(() => {
    hasShownModalRef.current = true;
    setIsAudioEnabled(true);
    setShowModal(false);
    play();
  }, [play]);

  const handleClose = useCallback(() => setShowModal(false), []);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!isAudioEnabled) handleConsent();
    else if (audio.paused || audio.muted) play();
    else audio.pause();
  }, [handleConsent, isAudioEnabled, play]);

  useEffect(() => {
    const audio = audioRef.current;
    let frame;
    // Browser controls and headset buttons can change playback outside React.
    const playing = () => {
      if (audio.paused) return;
      setIsPlaying(!audio.muted);
      cancelAnimationFrame(frame);
      const from = audio.currentTime;
      const fadeIn = () => {
        const elapsed = audio.currentTime - from;
        const t = elapsed < 0 ? 1 : Math.min(1, elapsed / 1.8);
        audio.volume = t * t * (3 - 2 * t);
        if (t < 1 && !audio.paused) frame = requestAnimationFrame(fadeIn);
      };
      frame = requestAnimationFrame(fadeIn);
    };
    const stopped = () => {
      cancelAnimationFrame(frame);
      setIsPlaying(false);
    };
    const volumeChanged = () => setIsPlaying(!audio.paused && !audio.muted && audio.volume > 0);
    const controller = new AbortController();
    const options = { signal: controller.signal };
    audio.addEventListener("playing", playing, options);
    audio.addEventListener("volumechange", volumeChanged, options);
    for (const event of ["pause", "ended", "error", "emptied"])
      audio.addEventListener(event, stopped, options);
    return () => {
      controller.abort();
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!isAudioEnabled) return;
    const audio = audioRef.current;
    const pause = () => audio.pause();
    // Preserve the playhead on Stop so Play resumes from the same note.
    const session = navigator.mediaSession;
    const registered = [];
    if (session) {
      for (const [action, handler] of Object.entries({ play, pause, stop: pause })) {
        try {
          session.setActionHandler(action, handler);
          registered.push(action);
        } catch {
          // Some browsers expose only a subset of media actions.
        }
      }
    }
    const onKey = (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      const key = event.key;
      if (key === "m" || key === "M") {
        if (event.target?.isContentEditable || event.target?.closest?.("input, textarea, select, [role=textbox]")) return;
      } else if (!["MediaPlayPause", "MediaPlay", "MediaPause", "MediaStop"].includes(key)) return;
      event.preventDefault();
      if (event.repeat) return;
      if (key === "MediaPlay") play();
      else if (key === "MediaPause" || key === "MediaStop") pause();
      else toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      for (const action of registered) session.setActionHandler(action, null);
    };
  }, [isAudioEnabled, play, toggle]);

  const Icon = isPlaying ? Volume2 : VolumeX;
  return (
    <div className="text-white-800 fixed top-4 right-2.5 xs:right-4 z-50 group">
      {showModal && <Modal onClose={handleClose} toggle={handleConsent} />}
      <audio
        ref={audioRef}
        data-portfolio-soundtrack
        loop
        preload="none"
      >
        Your browser does not support the audio element.
      </audio>
      <motion.button
        onClick={toggle}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 1 }}
        type="button"
        className={`${
          isMobile ? "h-9 px-2.5" : "h-11 px-4"
        } text-foreground rounded-full flex gap-2 items-center justify-center cursor-pointer z-50 custom-bg`}
        aria-label="Background music"
        aria-pressed={isPlaying}
        aria-keyshortcuts={isAudioEnabled ? "M MediaPlayPause" : undefined}
        title={isAudioEnabled ? "Play or pause music (M)" : "Play background music"}
      >
        <Icon size={isMobile ? 17 : 20} strokeWidth={1.7} aria-hidden="true" />
        <span className="text-xs font-medium whitespace-nowrap">
          Sound {isPlaying ? "on" : "off"}
        </span>
      </motion.button>
    </div>
  );
};

export default Sound;
