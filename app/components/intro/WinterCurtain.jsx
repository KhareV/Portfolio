"use client";

// The intro's loading screen: a dusk sky over rolling snow hills with a far
// line of pines, falling snow, and a braided ribbon carrying the greeting
// 殿下、いらっしゃいませ ("Your Highness, welcome") across the screen, in the
// blue of Miffy's house and the white of the snow. The sky and hills are
// server-rendered, so they are the first thing painted. The ribbon and the
// snow are drawn on one canvas by a worker (curtainRenderer.js), so they keep
// moving while the main thread loads and uploads the 3D scene.
import React, { useEffect, useRef } from "react";
import { createCurtainRenderer, glyphScaleFor } from "./curtainRenderer";
import {
  GREETING,
  closeGlyphs,
  glyphBitmaps,
  rasterizeGlyphs,
} from "./greetingGlyphs";

const MAX_DPR = 2;
const RESIZE_SETTLE_MS = 160;

const viewport = () => ({
  width: window.innerWidth,
  height: window.innerHeight,
  dpr: Math.min(window.devicePixelRatio || 1, MAX_DPR),
});

// Moving parts of the loading screen: the greeting ribbon and the snowfall.
// Starts only once the intro is really loading: visitors who skip it (phones,
// reduced motion, deep links) never fetch the font or spin up the worker.
function CurtainMotion({ animate }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !animate) return undefined;
    let disposed = false;
    let worker = null;
    let local = null;
    let resizeTimer = null;

    const start = async () => {
      const size = viewport();
      const glyphs = await rasterizeGlyphs(glyphScaleFor(size.width, size.dpr));
      if (disposed) {
        closeGlyphs(glyphs);
        return;
      }
      if (
        typeof Worker !== "undefined" &&
        typeof canvas.transferControlToOffscreen === "function"
      ) {
        try {
          const offscreen = canvas.transferControlToOffscreen();
          worker = new Worker(new URL("./curtainWorker.js", import.meta.url), {
            type: "module",
          });
          worker.postMessage(
            { type: "init", canvas: offscreen, ...size, glyphs },
            [offscreen, ...glyphBitmaps(glyphs)],
          );
          return;
        } catch {
          worker?.terminate();
          worker = null;
        }
      }
      // No OffscreenCanvas: draw on the page instead.
      local = createCurtainRenderer(canvas);
      local.resize({ ...size, glyphs });
      local.start();
    };

    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(async () => {
        const size = viewport();
        const glyphs = await rasterizeGlyphs(
          glyphScaleFor(size.width, size.dpr),
        );
        if (disposed) {
          closeGlyphs(glyphs);
          return;
        }
        if (worker) {
          worker.postMessage(
            { type: "resize", ...size, glyphs },
            glyphBitmaps(glyphs),
          );
        } else if (local) {
          local.resize({ ...size, glyphs });
        }
      }, RESIZE_SETTLE_MS);
    };

    start().catch(() => {
      // The loading screen still has its sky and hills; the scene is unaffected.
    });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      disposed = true;
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      if (worker) {
        worker.postMessage({ type: "stop" });
        // let it close its bitmaps, then make sure it is gone
        window.setTimeout(() => worker.terminate(), 250);
      }
      local?.stop();
    };
  }, [animate]);

  return (
    <canvas
      ref={canvasRef}
      className="winter-curtain__motion"
      role="img"
      aria-label={GREETING}
    />
  );
}

// A far ridge of pines (x, base y, height), drawn as three stacked tiers.
const PINES = [
  [92, 548, 34],
  [128, 541, 46],
  [166, 548, 28],
  [404, 528, 38],
  [436, 533, 26],
  [968, 515, 42],
  [1004, 509, 56],
  [1046, 512, 36],
  [1290, 519, 40],
  [1322, 524, 30],
];

const pinePath = ([x, y, h]) => {
  const tiers = [
    [0, 0.42, 0.34],
    [0.26, 0.36, 0.28],
    [0.5, 0.3, 0.22],
  ];
  const trunk = `M ${x - h * 0.03} ${y} h ${h * 0.06} v ${h * 0.12} h ${-h * 0.06} Z`;
  return (
    tiers
      .map(([lift, height, halfWidth]) => {
        const base = y - h * lift;
        const top = base - h * (height + 0.22);
        return `M ${x} ${top} L ${x + h * halfWidth} ${base} L ${x - h * halfWidth} ${base} Z`;
      })
      .join(" ") + ` ${trunk}`
  );
};

function SnowHills() {
  return (
    <svg
      className="winter-curtain__hills"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="winter-hill-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d3cfe6" />
          <stop offset="1" stopColor="#e6e4f1" />
        </linearGradient>
        <linearGradient id="winter-hill-mid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e4e2f0" />
          <stop offset="1" stopColor="#f0eff7" />
        </linearGradient>
        <linearGradient id="winter-hill-near" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4f3f9" />
          <stop offset="1" stopColor="#fbfbfe" />
        </linearGradient>
        <linearGradient id="winter-mist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.38" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M0 560 C 180 522 330 505 520 540 C 700 574 860 520 1040 500 C 1220 480 1340 520 1440 540 L 1440 900 L 0 900 Z"
        fill="url(#winter-hill-far)"
      />
      <g fill="#6f6f92" fillOpacity="0.32">
        {PINES.map((pine) => (
          <path key={`${pine[0]}-${pine[1]}`} d={pinePath(pine)} />
        ))}
      </g>
      <rect x="0" y="470" width="1440" height="170" fill="url(#winter-mist)" />
      <path
        d="M0 652 C 220 602 420 612 640 656 C 860 700 1080 640 1260 620 C 1350 610 1410 624 1440 634 L 1440 900 L 0 900 Z"
        fill="url(#winter-hill-mid)"
      />
      <path
        d="M0 764 C 300 722 560 736 820 772 C 1080 806 1280 760 1440 744 L 1440 900 L 0 900 Z"
        fill="url(#winter-hill-near)"
      />
    </svg>
  );
}

export default function WinterCurtain({ percent, started }) {
  return (
    <>
      <SnowHills />
      <CurtainMotion animate={started} />
      <div className="winter-curtain__loader">
        <div className="winter-curtain__meter" aria-hidden="true">
          <span style={{ transform: `scaleX(${percent / 100})` }} />
        </div>
        <p className="winter-curtain__percent" aria-live="polite">
          {started ? `${percent}%` : "Loading"}
        </p>
      </div>
    </>
  );
}
