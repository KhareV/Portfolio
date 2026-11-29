"use client";

import dynamic from "next/dynamic";
import SceneBoundary from "./SceneBoundary.jsx";
import useIsClient from "../hooks/useIsClient";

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

// The real "vice city" lettering from the GTA: Vice City logo (public/newimages).
// White version feeds the neon shader (read by alpha); the gradient version is
// the CSS fallback.
const NEON_SRC = "/newimages/vice-city-neon.svg";
const GLOW_SRC = "/newimages/vice-city-glow.svg";
const ART_ASPECT = 520 / 264;
// Size and placement in em of the heading font: the lettering sits on the line's
// baseline, and the "y" descender and underline swash hang below it, as in the logo.
const ART_HEIGHT_EM = 2.8;
const ART_BASELINE_FROM_TOP = 0.58; // baseline of "ice" at 58 % of the artwork height
// The underline swash runs past the last letter for the right 19 % of the artwork; it
// overhangs as a flourish so the line is centred on the lettering itself.
const ART_SWASH_OVERHANG = 0.19;
// The artwork fills this fraction of the neon canvas; the rest is room for the glow.
const NEON_SCALE = 0.6;

const supportsWebGL2 = () =>
  typeof window !== "undefined" && "WebGL2RenderingContext" in window;

/**
 * "vice city" in the Rockstar logo lettering, inline in the hero heading. It melts in
 * as a neon sign once `show` turns true. Its space is reserved from the first render,
 * so the heading never shifts when it appears. With `neon` off (phones, reduced
 * motion) or no WebGL2 it fades in as a pink-to-blue glow instead.
 */
export default function HeroNeonWord({ show, neon }) {
  // WebGL2 support is only known in the browser: decide after hydration so the
  // server HTML and the first client render match (no React #418).
  const isClient = useIsClient();
  const useNeon = neon && isClient && supportsWebGL2();
  const overflow = (100 / NEON_SCALE - 100) / 2;

  const glowArt = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={GLOW_SRC}
      alt=""
      draggable={false}
      className="absolute inset-0 h-full w-full [filter:drop-shadow(0_0_8px_rgba(234,111,224,0.7))_drop-shadow(0_0_18px_rgba(111,214,247,0.35))]"
    />
  );

  return (
    <span
      aria-hidden="true"
      className="relative inline-block"
      style={{
        height: `${ART_HEIGHT_EM}em`,
        width: `${ART_HEIGHT_EM * ART_ASPECT}em`,
        verticalAlign: `-${ART_HEIGHT_EM * (1 - ART_BASELINE_FROM_TOP)}em`,
        marginRight: `-${ART_HEIGHT_EM * ART_ASPECT * ART_SWASH_OVERHANG}em`,
      }}
    >
      {!useNeon ? (
        <span
          className="absolute inset-0 transition-opacity duration-[900ms] ease-out"
          style={{ opacity: show ? 1 : 0 }}
        >
          {glowArt}
        </span>
      ) : null}
      {useNeon && show ? (
        <span
          className="pointer-events-none absolute"
          style={{
            left: `-${overflow}%`,
            top: `-${overflow}%`,
            width: `${100 / NEON_SCALE}%`,
            height: `${100 / NEON_SCALE}%`,
          }}
        >
          <SceneBoundary
            name="HeroNeonWord"
            fallback={
              <span
                className="absolute"
                style={{
                  left: `${overflow * NEON_SCALE}%`,
                  top: `${overflow * NEON_SCALE}%`,
                  width: `${NEON_SCALE * 100}%`,
                  height: `${NEON_SCALE * 100}%`,
                }}
              >
                {glowArt}
              </span>
            }
          >
            <NeonLogo
              src={NEON_SRC}
              scale={NEON_SCALE}
              colors={VICE_CITY_COLORS}
              baseColor="#a855f7"
              heat={0.5}
              radius={1.5}
              softness={0.05}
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
