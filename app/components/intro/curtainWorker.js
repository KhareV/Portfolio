// Draws the loading screen's greeting ribbon and snowfall off the main thread
// (see curtainRenderer.js). Messages from WinterCurtain:
//   init   { canvas: OffscreenCanvas, width, height, dpr, glyphs }
//   resize { width, height, dpr, glyphs }
//   stop
import { createCurtainRenderer } from "./curtainRenderer";

let renderer = null;
let glyphs = null;

const closeGlyphs = (set) => {
  if (!set) return;
  for (const bitmap of [
    ...Object.values(set.white),
    ...Object.values(set.ink),
  ]) {
    bitmap.close?.();
  }
};

self.onmessage = ({ data }) => {
  if (data.type === "init") {
    renderer = createCurtainRenderer(data.canvas, {
      onFirstFrame: () => self.postMessage({ type: "first-frame" }),
    });
    glyphs = data.glyphs;
    renderer.resize(data);
    renderer.start();
  } else if (data.type === "resize" && renderer) {
    const previous = glyphs;
    glyphs = data.glyphs ?? glyphs;
    renderer.resize({ ...data, glyphs });
    if (data.glyphs && previous) closeGlyphs(previous);
  } else if (data.type === "stop") {
    renderer?.stop();
    closeGlyphs(glyphs);
    self.close();
  }
};
