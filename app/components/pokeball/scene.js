import * as T from "three";
import { createBall } from "./ball";
import { createBackdrop } from "./backdrop";
import { contactPrint, createCapture } from "./capture";
import { createTrainer, loadTrainer } from "./trainer";

export const clamp = (n) => Math.min(1, Math.max(0, n));
export const ramp = (a, b, p) => clamp((p - a) / (b - a));
export const ease = (a, b, p) => {
  const t = ramp(a, b, p);
  return t * t * (3 - 2 * t);
};
const mix = T.MathUtils.lerp;
const TAU = Math.PI * 2;
const words = "Ready? Here we go!";

export async function prepareScene(canvas, bubble) {
  const film = await loadTrainer();
  let renderer;
  try {
    renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
  } catch (error) {
    film.dispose();
    throw error;
  }
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(0, 1, 1, 0, 0.1, 24000);
  camera.position.z = 12000;
  const { ball, hinge, emitter } = createBall(),
    sky = createBackdrop(),
    capture = createCapture(),
    trainer = createTrainer(film);
  // The film owns the held ball; the modeled shells own capture, flight and emission.
  ball.traverse((obj) => {
    if (obj.material) {
      obj.material.transparent = true;
      obj.material.forceSinglePass = true;
      obj.renderOrder = 2;
    }
  });
  scene.add(
    sky.mesh,
    capture.mesh,
    trainer.mesh,
    ball,
    new T.HemisphereLight(0xfff7ef, 0xb2a8cb, 1.78),
  );
  const key = new T.DirectionalLight(0xfff6db, 2.3);
  key.position.set(-4, 7, 6);
  scene.add(key);
  const rim = new T.DirectionalLight(0x96dfff, 1.15);
  rim.position.set(4, 1, -2);
  scene.add(rim);
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = 96;
  const ctx = glowCanvas.getContext("2d"),
    g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, "white");
  g.addColorStop(0.14, "#eeffff");
  g.addColorStop(0.3, "#55efffd9");
  g.addColorStop(1, "#16b6ff00");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  const glowMap = new T.CanvasTexture(glowCanvas);
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  glow.renderOrder = 3;
  scene.add(glow);
  let w = 1,
    h = 1,
    compact = false,
    line = "";
  function resize(width, height, contact) {
    w = width;
    h = height;
    compact = w / h < 0.88;
    camera.right = w;
    camera.top = h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, compact ? 1.35 : 1.6));
    renderer.setSize(w, h, false);
    sky.uniforms.aspect.value = w / h;
    capture.uniforms.size.value.set(w, h);
    const old = capture.uniforms.sheet.value;
    capture.uniforms.sheet.value = contactPrint(contact, w, h);
    old?.dispose();
  }

  function draw(p) {
    const pull = ease(0.155, 0.326, p);
    const filmWidth = compact
      ? w * 1.31
      : Math.max(w * 1.015, ((h * 4) / 3) * 1.015);
    const filmHeight = filmWidth * 0.75;
    const settledLeft = (w - filmWidth) * 0.5,
      settledTop = (h - filmHeight) * (compact ? 0.49 : 0.36);
    const firstX = 137 / 480,
      firstY = 205 / 360,
      firstRadius = 0.274;
    const macro = Math.max(w, h) * 1.82;
    const handScale = Math.exp(
      (1 - pull) * Math.log(macro / (firstRadius * filmWidth)),
    );
    const releaseZoom = ease(0.646, 0.689, p);
    const magnify = handScale * Math.exp(releaseZoom * Math.log(15));
    const gripX = mix(w * 0.5, settledLeft + firstX * filmWidth, pull);
    const gripY = mix(h * 0.51, settledTop + firstY * filmHeight, pull);
    // Dolly about a moving point on the drawing so the frame always covers the lens.
    const width = filmWidth * magnify,
      height = filmHeight * magnify;
    const left =
      mix(gripX, w * 0.5, releaseZoom) -
      mix(firstX, 0.115, releaseZoom) * width;
    const top =
      mix(gripY, h * 0.5, releaseZoom) -
      mix(firstY, 0.52, releaseZoom) * height;
    const filmLeft = Math.max(w - width, Math.min(0, left));
    const filmTop = height >= h ? Math.max(h - height, Math.min(0, top)) : top;
    const frame =
      p < 0.599
        ? 35 * ease(0.414, 0.599, p)
        : p < 0.613
          ? 35 + ramp(0.599, 0.613, p)
          : 36 + 22 * ease(0.613, 0.662, p);
    const exposure = ease(0.142, 0.167, p) * (1 - ease(0.673, 0.694, p));
    trainer.draw(
      w,
      h,
      filmLeft,
      filmTop,
      filmWidth * magnify,
      filmHeight * magnify,
      frame,
      exposure,
    );
    ball.visible = p < 0.167 || p > 0.672;
    let x = gripX,
      y = gripY,
      radius = firstRadius * filmWidth * handScale,
      rx = 0.035,
      ry = -0.045,
      rz = 0.055;
    let opening = 0,
      light = 0;
    if (p < 0.155) {
      const appear = ease(0, 0.026, p),
        zoom = ease(0.098, 0.155, p);
      x = mix(w * (compact ? 0.75 : 0.79), w * 0.5, zoom);
      y = mix(h * 0.68, h * 0.51, zoom);
      radius = mix(Math.min(w, h) * 0.14 * appear, macro, zoom ** 2);
      opening = 1.49 * (1 - ease(0.107, 0.133, p));
      rx = mix(0.35, 0.035, zoom);
      ry = mix(-0.49, -0.045, zoom);
      rz = 0.18 * (1 - zoom);
      light = Math.sin(Math.PI * ramp(0.015, 0.115, p));
    }
    if (p >= 0.67) {
      const travel = ease(0.678, 0.804, p),
        settle = ease(0.771, 0.845, p);
      const pass = Math.max(w, h) * 2.5;
      x =
        mix(w * 0.25, w * (compact ? 0.27 : 0.24), travel) +
        Math.sin(travel * Math.PI) * w * 0.32;
      y =
        mix(h * 0.51 + pass * 0.52, h * 0.54, 1 - (1 - travel) ** 3) -
        Math.sin(Math.PI * travel) * h * 0.105;
      radius = mix(pass, Math.min(w, h) * 0.145, 1 - (1 - travel) ** 3);
      rz = mix(0.15 + travel * 2.7, -0.3, settle);
      rx = 0.035 + Math.sin(travel * TAU) * 0.45 + settle * 0.14;
      ry = 2.75 + travel * TAU - settle * 3.2;
      opening = 1.59 * ease(0.806, 0.888, p);
      light = ease(0.791, 0.849, p) * (1 - ease(0.906, 0.96, p));
    }
    ball.position.set(x, h - y, 0);
    ball.scale.setScalar(Math.max(0.01, radius));
    ball.rotation.set(rx, ry, rz, "ZXY");
    hinge.rotation.x = -opening;
    emitter.color.setRGB(0.36 + light, 0.68 + light, 0.72 + light);
    glow.position.set(x, h - y + radius * 0.14, 0);
    glow.scale.setScalar(radius * (0.42 + light * 1.75));
    glow.material.opacity = light;
    glow.visible = light > 0.001;
    sky.uniforms.progress.value = p;
    sky.uniforms.opacity.value = ease(0.002, 0.031, p);
    sky.uniforms.source.value.set(x / w, 1 - y / h + (radius * 0.14) / h);
    capture.mesh.visible = p < 0.11;
    capture.uniforms.amount.value = ease(0.011, 0.108, p);
    capture.uniforms.alpha.value = ease(0, 0.019, p);
    capture.uniforms.mouth.value.set(x, h - y + radius * 0.13);
    const talk = ease(0.328, 0.347, p) * (1 - ease(0.407, 0.425, p));
    bubble.style.visibility = talk > 0 ? "visible" : "hidden";
    if (talk > 0) {
      const text = words.slice(
        0,
        Math.ceil(words.length * ramp(0.337, 0.375, p)),
      );
      if (text !== line) {
        bubble.textContent = text;
        line = text;
      }
      const bx = Math.max(
        8,
        Math.min(w - 148, settledLeft + filmWidth * (compact ? 0.33 : 0.76)),
      );
      const by = compact
        ? settledTop - 30
        : Math.min(h - 66, settledTop + filmHeight * 0.53);
      bubble.style.transform =
        "translate3d(" +
        Math.round(bx) +
        "px," +
        Math.round(by) +
        "px,0) scale(" +
        (0.86 + 0.14 * talk) +
        ")";
      bubble.style.opacity = talk;
    }
    renderer.render(scene, camera);
  }
  function dispose() {
    const materials = new Set(),
      geometries = new Set();
    scene.traverse((obj) => {
      if (obj.material)
        [].concat(obj.material).forEach((m) => materials.add(m));
      if (obj.geometry && !obj.isSprite) geometries.add(obj.geometry);
    });
    materials.forEach((m) => m.dispose());
    geometries.forEach((g) => g.dispose());
    film.dispose();
    glowMap.dispose();

    capture.uniforms.sheet.value?.dispose();
    renderer.dispose();
  }
  try {
    renderer.initTexture(film);
    await renderer.compileAsync(scene, camera);
  } catch (error) {
    dispose();
    throw error;
  }
  return { resize, draw, dispose };
}
