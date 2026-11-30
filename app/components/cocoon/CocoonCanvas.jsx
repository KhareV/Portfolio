"use client";

import { useEffect, useRef } from "react";
import "./CocoonExhibit.css";

export default function CocoonCanvas() {
  const container = useRef(null);
  const opening = useRef(null);

  useEffect(() => {
    const host = container.current;
    const video = opening.current;
    const controller = new AbortController();
    const { signal } = controller;
    // Prepare the live scene while scrolling through the preceding sections.
    const warmup = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      warmup.disconnect();
      // Buffer the opening film too, so the panel arrives already dancing.
      // (Loading only if nothing has yet: load() would restart a film that a
      // direct jump to the panel has already started playing.)
      video.preload = "auto";
      if (video.networkState === video.NETWORK_EMPTY) video.load();
      syncVideo();
      Promise.all([
        import("./scene"),
        fetch("/cocoon/chromastone.glb", { signal }).then(response => {
          if (!response.ok) throw new Error("Chromastone could not be loaded.");
          return response.arrayBuffer();
        }),
      ]).then(([{ mountCocoon }, model]) => {
        signal.throwIfAborted();
        return mountCocoon(host, signal, video, model);
      }).catch(error => {
        if (!signal.aborted) console.warn("Cocoon live scene unavailable", error);
      });
    }, { rootMargin: `${Math.ceil(window.innerHeight * 3)}px 0px` });
    warmup.observe(host);

    let approaching = false;
    function syncVideo() {
      if (video.hidden) return;
      if (approaching && !document.hidden) video.play().catch(() => {});
      else video.pause();
    }
    const playback = new IntersectionObserver(([entry]) => {
      approaching = entry.isIntersecting;
      syncVideo();
    }, { rootMargin: "120px 0px" });
    playback.observe(host);
    document.addEventListener("visibilitychange", syncVideo, { signal });
    return () => {
      warmup.disconnect();
      playback.disconnect();
      video.pause();
      controller.abort();
    };
  }, []);

  return (
    <div ref={container} tabIndex={0} role="group"
      aria-label="Chromastone in Cocoon. Drag to orbit, press Space to pause or resume, or R to hatch."
      className="relative h-screen w-full bg-[#55575a] focus-visible:outline-white"
    >
      <video ref={opening} muted loop playsInline preload="none" aria-hidden="true"
        poster="/cocoon/preview.webp" src="/cocoon/opening.mp4"
        className="absolute inset-0 h-full w-full object-cover" />
      <div className="cocoon-placard">
        <h2>Chromastone</h2>
        <p>Spun from silk, one strand at a time.</p>
        <ul>
          <li>Drag to orbit</li>
          <li><kbd>Space</kbd>pause</li>
          <li><kbd>R</kbd>hatch</li>
        </ul>
      </div>
    </div>
  );
}
