"use client";

import { useEffect, useRef } from "react";
import { loadFoldPath } from "./foldPath";
import useRuntimePerformanceMode from "../../hooks/useRuntimePerformanceMode";

async function loadImage(url) {
  const image = new Image();
  image.decoding = "async";
  image.src = url;
  await image.decode();
  return image;
}

export default function PaperCrumple() {
  const seam = useRef(null);
  const { disableHeavyVisuals } = useRuntimePerformanceMode();

  useEffect(() => {
    if (disableHeavyVisuals) return;
    const root = seam.current;
    const hero = document.getElementById("hero");
    if (!hero) return;
    const controller = new AbortController();
    let room;
    let loading = false;
    let near = false;
    let disposed = false;
    let warmup = null;
    let assets;
    let plate;

    function activate() {
      if (!near || !assets || !plate || room || disposed || warmup !== null) return;
      const about = document.getElementById("about");
      if (!about) {
        mounts.observe(root.parentElement.parentElement, { childList: true, subtree: true });
        return;
      }
      // If someone already scrolled past on a cold load, enhance on their next
      // approach. Never insert a scroll distance underneath the reader.
      if (root.getBoundingClientRect().top < window.innerHeight - 1) return;
      function mount() {
        warmup = null;
        if (disposed || !near || root.getBoundingClientRect().top < window.innerHeight - 1) return;
        try {
          room = assets.mountRoom(root, hero, about, plate, assets, stop);
          mounts.disconnect();
          window.removeEventListener("scroll", activate);
        } catch {
          stop();
        }
      }
      warmup = window.requestIdleCallback
        ? window.requestIdleCallback(mount, { timeout: 550 })
        : window.setTimeout(mount, 0);
    }

    // Two Home → About transitions share this staging: the Volley (default)
    // and the paper toss into the bin (/?transition=paper). If the Volley's
    // assets fail to load, the paper transition takes its place.
    const variant = new URLSearchParams(window.location.search).get("transition") === "paper" ? "paper" : "volley";
    async function preparePaper(edition) {
      const [{ mountRoom }, path, studio, steel, ink, aboutPrint] = await Promise.all([
        import("./paperRoom"), loadFoldPath(controller.signal),
        loadImage("/newimages/lake-atelier.webp"), loadImage("/paper/brushed-steel.png"),
        loadImage(`/paper/home-ink-${edition}.webp`), loadImage(`/paper/about-${edition}.webp`),
      ]);
      return { mountRoom, path, studio, steel, ink, aboutPrint };
    }
    async function prepareVolley(edition) {
      const [{ mountRoom }, { loadPlayer }, path, ink, aboutPrint] = await Promise.all([
        import("../volley/volleyRoom"), import("../volley/load"), loadFoldPath(controller.signal),
        loadImage(`/paper/home-ink-${edition}.webp`), loadImage(`/paper/about-${edition}.webp`),
      ]);
      const gltf = await loadPlayer(controller.signal);
      return { mountRoom, path, ink, aboutPrint, gltf };
    }
    async function prepare() {
      if (loading || disposed) return;
      loading = true;
      const edition = window.innerWidth >= 1280 ? "wide" : "compact";
      try {
        let next = null;
        if (variant === "volley") next = await prepareVolley(edition).catch(() => null);
        if (!next) next = await preparePaper(edition);
        if (disposed) return;
        assets = next;
        activate();
      } catch {
        stop();
      }
    }

    const mounts = new MutationObserver(activate);
    function syncPlate() {
      const phase = hero.dataset.heroPhase;
      room?.setPhase(phase);
      const element = hero.querySelector(`img[data-phase-plate="${phase}"]`);
      if (!element || disposed || (!near && !room)) return;
      // Use intrinsic pixels for the texture. A positioned next/image element
      // has CSS dimensions which can disagree with its decoded mipmap levels.
      element.decode().then(() => loadImage(element.currentSrc || element.src)).then(image => {
        if (disposed || hero.dataset.heroPhase !== phase) return;
        plate = image;
        if (room) room.updatePlate(image);
        else activate();
      }).catch(() => {});
    }
    const phaseObserver = new MutationObserver(syncPlate);
    phaseObserver.observe(hero, { attributes: true, attributeFilter: ["data-hero-phase"] });
    const observer = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      window.removeEventListener("scroll", activate);
      if (near && !room && !disposed) {
        window.addEventListener("scroll", activate, { passive: true });
        prepare();
        syncPlate();
        activate();
      }
    }, { rootMargin: "150% 0px" });
    observer.observe(root);
    function stop() {
      disposed = true;
      controller.abort();
      if (window.cancelIdleCallback) window.cancelIdleCallback(warmup);
      else clearTimeout(warmup);
      mounts.disconnect();
      observer.disconnect();
      phaseObserver.disconnect();
      window.removeEventListener("scroll", activate);
      room?.dispose();
      root.style.height = "";
      delete root.parentElement.dataset.paperReady;
    }
    return stop;
  }, [disableHeavyVisuals]);

  return <div ref={seam} aria-hidden="true" className="relative pointer-events-none" />;
}
