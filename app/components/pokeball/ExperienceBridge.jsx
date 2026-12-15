"use client";

import { useEffect, useRef } from "react";
import { createBufferParking } from "../../lib/bufferParking";
import "./ExperienceBridge.css";

export default function ExperienceBridge({ contact, experience }) {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current,
      stage = root.querySelector(".poke-stage"),
      canvas = stage.querySelector("canvas");
    const contactSlot = root.querySelector(".poke-contact"),
      landing = root.querySelector(".poke-landing");
    const page = landing.firstElementChild,
      motion = matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false,
      version = 0,
      scene = null,
      loading = false,
      failed = false,
      near = false;
    let frame = 0,
      warmupFrame = 0,
      layoutFrame = 0,
      measured = false,
      enabled = false,
      prepared = false,
      last = -2;
    let start = 0,
      distance = 1,
      w = 1,
      h = 1,
      cachedWidth = 0,
      cachedHeight = 0,
      cachedContactHeight = 0,
      spineX = 0,
      spineY = 0,
      runway = 0;
    let contactEl = null,
      work = null,
      printDirty = true,
      // Frees the stage's drawing buffers while the bridge is far away.
      parking = null;
    const smooth = (a, b, p) => {
      const n = Math.min(1, Math.max(0, (p - a) / (b - a)));
      return n * n * (3 - 2 * n);
    };
    function release() {
      enabled = false;
      last = -2;
      root.removeAttribute("data-ready");
      root.removeAttribute("data-project");
      stage.hidden = true;
      contactSlot.inert = false;
      landing.inert = false;
      page.removeAttribute("style");
      contactSlot.style.visibility = "";
      landing.style.visibility = "";
      contactEl?.dispatchEvent(
        new CustomEvent("contact-captured", { detail: false }),
      );
      root.style.removeProperty("--poke-run");
    }
    function stopScene() {
      ++version;
      loading = false;
      release();
      parking?.dispose();
      parking = null;
      scene?.dispose();
      scene = null;
      measured = false;
      printDirty = true;
    }
    function fail() {
      failed = true;
      stopScene();
    }
    function paint() {
      frame = 0;
      if (!scene || !measured || disposed) return;
      const y = window.scrollY;
      if (!enabled) {
        // Someone already passed Contact while assets loaded. Add distance only on a future approach.
        if (y > start + 1 || motion.matches) return;
        enabled = true;
        root.style.setProperty("--poke-run", runway + "px");
        root.dataset.ready = "";
      }
      // Native scroll offsets can be rounded while section bounds are fractional.
      const travelled = y - start;
      const p =
        travelled <= 0.5
          ? 0
          : travelled >= distance - 0.5
            ? 1
            : travelled / distance;
      if (p === last) return;
      last = p;
      const active = p > 0 && p < 1;
      stage.hidden = !active;
      const captured = p >= 0.14 && p < 1;
      if (captured !== (contactSlot.style.visibility === "hidden")) {
        contactSlot.style.visibility = captured ? "hidden" : "";
        contactEl.dispatchEvent(
          new CustomEvent("contact-captured", { detail: captured }),
        );
      }
      landing.style.visibility = active && p < 0.847 ? "hidden" : "";
      contactSlot.inert = active && p > 0.008;
      landing.inert = active && p < 0.994;
      if (p > 0.58 && !prepared) {
        prepared = true;
        work.dispatchEvent(new Event("prepare-experience"));
      }
      if (active) {
        try {
          parking?.restore();
          scene.draw(p);
        } catch {
          fail();
          return;
        }
      }
      if (p >= 0.847 && p < 1) {
        const open = smooth(0.847, 0.993, p);
        const ink = smooth(0.886, 0.958, p);
        root.dataset.project = "";
        const scale = 0.16 + 0.84 * open;
        const { x: ox, y: oy } = scene.emission;
        const lift = Math.sin(open * Math.PI);
        const tx = (ox - spineX) * (1 - open) + w * 0.12 * lift;
        const ty =
          y - start - distance + (oy - spineY) * (1 - open) - h * 0.09 * lift;
        page.style.transform = `translate3d(${tx}px,${ty}px,0) perspective(${Math.max(w, h)}px) rotateY(${-13 * (1 - open)}deg) rotateZ(${-4 * (1 - open)}deg) scale(${scale})`;
        page.style.opacity = smooth(0.847, 0.868, p);
        page.style.setProperty("--poke-ink", ink);
        page.style.setProperty("--poke-paper", smooth(0.879, 0.969, p));
        page.style.setProperty("--poke-light", 1 - open);
      } else {
        root.removeAttribute("data-project");
        page.removeAttribute("style");
      }
    }
    const schedule = () => {
      if (!frame && scene) frame = requestAnimationFrame(paint);
    };
    function measure() {
      layoutFrame = 0;
      if (!scene || !contactEl || !work || disposed) return;
      w = document.documentElement.clientWidth;
      h = window.innerHeight;
      const ch = contactSlot.offsetHeight;
      start =
        root.getBoundingClientRect().top + window.scrollY + Math.max(0, ch - h);
      // offsetParent coordinates remain in layout space even while the live
      // Experience page is scaled and rotated during a resize or reverse seek.
      const bar = work.querySelector(".work-content_bar");
      if (bar) {
        const layoutOrigin = (el) => {
          let x = 0,
            y = 0;
          for (let node = el; node; node = node.offsetParent) {
            x += node.offsetLeft;
            y += node.offsetTop;
          }
          return [x, y];
        };
        const [bx, by] = layoutOrigin(bar),
          [px, py] = layoutOrigin(page);
        spineX = bx - px + bar.offsetWidth / 2;
        spineY = by - py;
        root.style.setProperty("--poke-pivot", spineX + "px " + spineY + "px");
      }
      distance = Math.round(h * (w < h ? 3.7 : 4.2));
      runway = distance - Math.min(ch, h);
      root.style.setProperty("--poke-height", h + "px");
      root.style.setProperty("--poke-contact-top", Math.min(0, h - ch) + "px");
      if (enabled) root.style.setProperty("--poke-run", runway + "px");
      if (
        printDirty ||
        w !== cachedWidth ||
        h !== cachedHeight ||
        ch !== cachedContactHeight
      ) {
        try {
          scene.resize(w, h, contactEl);
        } catch {
          fail();
          return;
        }
        cachedWidth = w;
        cachedHeight = h;
        cachedContactHeight = ch;
        printDirty = false;
      }
      measured = true;
      last = -2;
      paint();
    }
    function queueLayout() {
      if (scene && !layoutFrame) layoutFrame = requestAnimationFrame(measure);
    }
    // Contact may briefly sit under the hero while earlier lazy sections
    // are mounting. Recheck the position after the layout settles before
    // requesting the 3D bundle, model and a WebGL context.
    const margin = Math.ceil(window.innerHeight * 1.6);
    function queuePrepare() {
      if (near && !scene && !loading && !warmupFrame && contactEl && work) {
        warmupFrame = requestAnimationFrame(prepare);
      }
    }
    async function prepare() {
      warmupFrame = 0;
      if (
        disposed ||
        !near ||
        failed ||
        loading ||
        scene ||
        motion.matches ||
        !contactEl ||
        !work
      )
        return;
      const bounds = contactSlot.getBoundingClientRect();
      if (bounds.top > innerHeight + margin || bounds.bottom < -margin) return;
      loading = true;
      const key = ++version;
      try {
        const { prepareScene } = await import("./scene");
        if (disposed || version !== key) return;
        const next = await prepareScene(
          canvas,
          stage.querySelector(".poke-dialogue"),
        );
        if (disposed || version !== key) {
          next.dispose();
          return;
        }
        loading = false;
        scene = next;
        parking = createBufferParking(canvas, root);
        measure();
      } catch {
        if (!disposed && version === key) fail();
      }
    }
    const sizes = new ResizeObserver(queueLayout);
    sizes.observe(root);
    sizes.observe(document.body);
    sizes.observe(contactSlot);
    sizes.observe(landing);
    function sections() {
      contactEl = contactSlot.querySelector("#contact");
      work = landing.querySelector("#work");
      if (contactEl && work) {
        mounts.disconnect();
        queuePrepare();
      }
    }
    const mounts = new MutationObserver(sections);
    mounts.observe(root, { childList: true, subtree: true });
    sections();
    const proximity = new IntersectionObserver(
      (entries) => {
        near = entries[0].isIntersecting;
        if (near) queuePrepare();
      },
      { rootMargin: `${margin}px 0px` },
    );
    proximity.observe(contactSlot);
    const preference = () => {
      if (motion.matches) stopScene();
      else queuePrepare();
    };
    const fonts = () => {
      printDirty = true;
      queueLayout();
    };
    document.fonts?.ready.then(() => {
      if (!disposed) fonts();
    });
    canvas.addEventListener("webglcontextlost", fail);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", queueLayout);
    motion.addEventListener("change", preference);
    return () => {
      disposed = true;
      proximity.disconnect();
      sizes.disconnect();
      mounts.disconnect();
      motion.removeEventListener("change", preference);
      canvas.removeEventListener("webglcontextlost", fail);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", queueLayout);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(warmupFrame);
      cancelAnimationFrame(layoutFrame);
      stopScene();
    };
  }, []);
  return (
    <div className="poke-bridge" ref={ref}>
      <div className="poke-contact-run">
        <div className="poke-contact">{contact}</div>
        <div className="poke-runway" aria-hidden="true" />
      </div>
      <div className="poke-stage" hidden aria-hidden="true">
        <canvas />
        <div className="poke-dialogue" />
      </div>
      <div className="poke-landing">
        <div className="poke-page">{experience}</div>
      </div>
    </div>
  );
}
