"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import SceneBoundary from "./SceneBoundary.jsx";

const NeonLogo = dynamic(() => import("./NeonLogo.jsx"), { ssr: false });

// Vice City palette (React Bits example), glowing rim -> dark core.
const VICE_CITY_COLORS = [
  "#ffc9f4",
  "#ea6fe0",
  "#d351b6",
  "#a6f3fa",
  "#6fd6f7",
  "#5aaef0",
  "#2b4bb8",
  "#121646",
];
// The word's ink fills this fraction of the neon canvas; the rest is room for the glow.
const NEON_SCALE = 0.55;

const supportsWebGL2 = () =>
  typeof window !== "undefined" && "WebGL2RenderingContext" in window;

/**
 * A word that sits inline in the hero heading (same font, size and baseline as the
 * text around it) and melts in as a neon sign once `show` turns true. Its space is
 * reserved from the first render, so the heading never shifts when it appears.
 * With `neon` off (phones, reduced motion) or no WebGL2 it fades in as a CSS glow.
 */
export default function HeroNeonWord({ word, show, neon }) {
  const slotRef = useRef(null);
  const [box, setBox] = useState(null);
  const useNeon = neon && supportsWebGL2();

  // Place the neon canvas so its text lands exactly on the slot's own glyphs:
  // measure the word's ink box in the slot's font and centre the canvas on it.
  const measure = useCallback(() => {
    const slot = slotRef.current;
    if (!slot) return;
    const style = window.getComputedStyle(slot);
    const fontSize = parseFloat(style.fontSize) || 16;
    const context = document.createElement("canvas").getContext("2d");
    if (!context) return;
    context.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
    const m = context.measureText(word);
    const lineHeight = slot.getBoundingClientRect().height || fontSize * 1.15;
    const ascent = m.fontBoundingBoxAscent ?? fontSize * 0.8;
    const descent = m.fontBoundingBoxDescent ?? fontSize * 0.2;
    const baseline = (lineHeight - (ascent + descent)) / 2 + ascent;
    const inkLeft = -(m.actualBoundingBoxLeft || 0);
    const inkRight = m.actualBoundingBoxRight || m.width;
    const inkTop = baseline - (m.actualBoundingBoxAscent || ascent);
    const inkBottom = baseline + (m.actualBoundingBoxDescent || 0);
    const width = (inkRight - inkLeft) / NEON_SCALE;
    const height = (inkBottom - inkTop) / NEON_SCALE;
    setBox({
      left: (inkLeft + inkRight) / 2 - width / 2,
      top: (inkTop + inkBottom) / 2 - height / 2,
      width,
      height,
      fontFamily: style.fontFamily,
      fontWeight: Number(style.fontWeight) || 400,
    });
  }, [word]);

  useEffect(() => {
    if (!useNeon || !show) return undefined;
    const slot = slotRef.current;
    if (!slot) return undefined;
    let alive = true;
    measure();
    document.fonts?.ready?.then(() => {
      if (alive) measure();
    });
    const observer = new ResizeObserver(() => measure());
    observer.observe(slot);
    return () => {
      alive = false;
      observer.disconnect();
    };
  }, [useNeon, show, measure]);

  const glowText = (
    <span
      className="bg-gradient-to-r from-[#ffc9f4] via-[#ea6fe0] to-[#6fd6f7] bg-clip-text text-transparent [filter:drop-shadow(0_0_10px_rgba(234,111,224,0.65))]"
    >
      {word}
    </span>
  );

  return (
    <span ref={slotRef} className="font-hero-script relative inline-block">
      {/* Reserves the word's exact width/height; visible only as the CSS fallback. */}
      <span
        className="transition-opacity duration-[900ms] ease-out"
        style={{
          opacity: show && !useNeon ? 1 : 0,
          visibility: useNeon ? "hidden" : "visible",
        }}
      >
        {glowText}
      </span>
      {useNeon && show && box ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={{
            left: box.left,
            top: box.top,
            width: box.width,
            height: box.height,
          }}
        >
          <SceneBoundary
            name="HeroNeonWord"
            fallback={
              <span className="absolute inset-0 grid place-items-center">
                {glowText}
              </span>
            }
          >
            <NeonLogo
              text={word}
              fontFamily={box.fontFamily}
              fontWeight={box.fontWeight}
              scale={NEON_SCALE}
              colors={VICE_CITY_COLORS}
              baseColor="#a855f7"
              heat={0.5}
              radius={1.5}
              softness={0.25}
              swell={0.1}
              idle="drift"
              speed={2}
              igniteOnClick
            />
          </SceneBoundary>
        </span>
      ) : null}
    </span>
  );
}
