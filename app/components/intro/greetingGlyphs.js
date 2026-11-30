// Rasterises the greeting's glyphs once (per size) for the curtain renderer:
// one bitmap per character and ink, at the exact device size they are drawn,
// so each frame only places bitmaps along the curves. Runs on the page, where
// the greeting font is loaded; the bitmaps are then handed to the worker.
import { RIBBON } from "./curtainRenderer";

export const GREETING = "殿下、いらっしゃいませ";
export const SEPARATOR = "＊";
const NBSP = String.fromCharCode(0xa0); // no-break space, as TextLoop uses
const FONT_FAMILY =
  '"WinterWelcome", "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif';
const FONT_WAIT_MS = 2500;

const font = (size) => `900 ${size}px ${FONT_FAMILY}`;

// TextLoop's repeat unit: the phrase, then a spaced separator.
export const GREETING_UNIT = [...GREETING, NBSP, SEPARATOR, NBSP];

const waitForFont = async () => {
  if (typeof document === "undefined" || !document.fonts?.load) return;
  await Promise.race([
    document.fonts
      .load(font(RIBBON.fontSize), GREETING + SEPARATOR)
      .catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS)),
  ]);
};

const toBitmap = async (canvas) =>
  typeof createImageBitmap === "function" ? createImageBitmap(canvas) : canvas;

/**
 * @param {number} scale device px per viewBox unit (glyphScaleFor)
 * @returns {Promise<{unit: string[], advance: Record<string, number>, white: Record<string, ImageBitmap>, ink: Record<string, ImageBitmap>}>}
 */
export async function rasterizeGlyphs(scale) {
  await waitForFont();
  const measure = document.createElement("canvas").getContext("2d");
  measure.font = font(RIBBON.fontSize);

  const advance = {};
  const white = {};
  const ink = {};
  const unique = [...new Set(GREETING_UNIT)];
  const size = RIBBON.fontSize * scale;
  const height = Math.ceil(size * 1.5);

  await Promise.all(
    unique.map(async (ch) => {
      const glyphAdvance = measure.measureText(ch).width + RIBBON.letterSpacing;
      advance[ch] = glyphAdvance;
      if (ch === NBSP || ch === " ") return;
      const width = Math.ceil(
        Math.max(glyphAdvance, RIBBON.fontSize) * scale * 1.3,
      );
      const draw = async (color) => {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        context.font = font(size);
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillStyle = color;
        context.fillText(ch, width / 2, height / 2);
        return toBitmap(canvas);
      };
      [white[ch], ink[ch]] = await Promise.all([
        draw(RIBBON.textColor),
        draw(RIBBON.crossTextColor),
      ]);
    }),
  );

  return { unit: GREETING_UNIT, advance, white, ink };
}

export const glyphBitmaps = (glyphs) => [
  ...Object.values(glyphs.white),
  ...Object.values(glyphs.ink),
];

export const closeGlyphs = (glyphs) => {
  if (!glyphs) return;
  for (const bitmap of glyphBitmaps(glyphs)) bitmap.close?.();
};
