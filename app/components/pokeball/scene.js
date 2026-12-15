import * as T from "three";
import { createBall } from "./ball";
import { createBackdrop } from "./backdrop";
import { contactPrint, createCapture } from "./capture";
import { BEATS, createTrainer, loadTrainer } from "./trainer";
import { createFrameGovernor } from "../../lib/frameGovernor";
import { collectSceneTextures, warmTextures } from "../../lib/textureStreamer";

export const clamp = (n) => Math.min(1, Math.max(0, n));
export const ramp = (a, b, p) => clamp((p - a) / (b - a));
export const ease = (a, b, p) => {
  const t = ramp(a, b, p);
  return t * t * (3 - 2 * t);
};
const mix = T.MathUtils.lerp;
const TAU = Math.PI * 2;
const words = "Gotta catch 'em all!";

export async function prepareScene(canvas, bubble) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  let gltf;
  try {
    gltf = await loadTrainer();
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  renderer.autoClear = false;
  const back = new T.Scene(),
    front = new T.Scene();
  const camera = new T.OrthographicCamera(0, 1, 1, 0, 0.1, 24000);
  camera.position.z = 12000;
  const { ball, articulate } = createBall(),
    trainer = createTrainer(gltf, ball);
  const sky = createBackdrop(),
    capture = createCapture();
  back.add(sky.mesh, capture.mesh);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  trainer.scene.add(new T.HemisphereLight(0xfff4e2, 0xb3a6cf, 1.2));
  // The sun lives in the world, anchored on the chest and oriented with the
  // lens, so self-shadows stay on the body while the camera travels.
  const key = new T.DirectionalLight(0xfff0d8, 2.75);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  const shadowCam = key.shadow.camera;
  shadowCam.left = shadowCam.bottom = -2.4;
  shadowCam.right = shadowCam.top = 2.4;
  shadowCam.near = 1;
  shadowCam.far = 18;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 2.5;
  // Cel shadows read as a second tone, not a hole: keep some sun in them.
  key.shadow.intensity = 0.55;
  trainer.scene.add(key, key.target);
  const keyFrom = new T.Vector3(-4, 7, 6).normalize(),
    chest = new T.Vector3();
  const rim = new T.DirectionalLight(0xb3e7ff, 0.85);
  rim.position.set(4, 1, -2);
  trainer.camera.add(rim, rim.target);
  ball.traverse((o) => {
    if (o.isMesh && o.material?.isMeshPhongMaterial)
      o.castShadow = o.receiveShadow = true;
  });
  // Sky, the green streak field, then the flight lanes behind the throw.
  const RIM_SKY = new T.Color(0xd8f2ff),
    RIM_GRASS = new T.Color(0xd2ff86),
    RIM_FLIGHT = new T.Color(0x86f4ff),
    SUN = new T.Color(0xfff0d8),
    SUN_GRASS = new T.Color(0xf7ffd8),
    tint = new T.Color();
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
  front.add(glow);
  const settled = new T.Quaternion().setFromEuler(
    new T.Euler(0.06, 1.36, 0.16, "ZXY"),
  );
  const turning = new T.Quaternion(),
    spinAxis = new T.Vector3(0, 1, 0);
  let w = 1,
    h = 1,
    compact = false,
    captureX = 0,
    captureY = 0,
    captureRadius = 1,
    line = "";
  let basePixelRatio = 1;
  const governor = createFrameGovernor((scale) => {
    renderer.setPixelRatio(basePixelRatio * scale);
    renderer.setSize(w, h, false);
  });
  let disposed = false;
  function resize(width, height, contact) {
    w = width;
    h = height;
    compact = w / h < 0.88;
    camera.right = w;
    camera.top = h;
    camera.updateProjectionMatrix();
    basePixelRatio = Math.min(devicePixelRatio, compact ? 1.35 : 1.6);
    renderer.setPixelRatio(basePixelRatio * governor.scale);
    renderer.setSize(w, h, false);
    sky.uniforms.aspect.value = w / h;
    capture.uniforms.size.value.set(w, h);
    const old = capture.uniforms.sheet.value;
    const sheet = contactPrint(contact, w, h);
    capture.uniforms.sheet.value = sheet;
    capture.uniforms.panel.value.copy(sheet.userData.panel);
    old?.dispose();
    // Upload the full-viewport print a frame later, ahead of the capture,
    // rather than inside its first frame (a no-op if a draw got there first).
    requestAnimationFrame(() => {
      if (!disposed && capture.uniforms.sheet.value === sheet) renderer.initTexture(sheet);
    });
    trainer.resize(w, h);
    const section = contact.getBoundingClientRect();
    const panel = contact
      .querySelector("form")
      .parentElement.getBoundingClientRect();
    const send = contact.querySelector("[type=submit]").getBoundingClientRect();
    captureRadius = Math.min(w, h) * (compact ? 0.082 : 0.105);
    captureX = Math.min(
      w - captureRadius * 1.25,
      Math.max(w * 0.76, panel.right + captureRadius),
    );
    captureY = compact
      ? Math.min(
          h - captureRadius,
          send.bottom -
            section.top -
            Math.max(0, section.height - h) +
            captureRadius * 1.25,
        )
      : h * 0.67;
  }

  const orientation = new T.Quaternion(),
    angles = new T.Euler(0, 0, 0, "ZXY");
  const rimPoint = new T.Vector3(),
    emission = new T.Vector2();
  function draw(p) {
    governor.tick();
    const talk = ease(0.33, 0.348, p) * (1 - ease(0.404, 0.424, p));
    const spoken = ramp(0.34, 0.377, p);
    const syllables = spoken < 1 ? words.length * spoken : 0;
    trainer.update(p, 0.22 * Math.abs(Math.sin(syllables * 1.25)) * talk);
    trainer.chest(chest);
    key.target.position.copy(chest);
    key.position
      .copy(keyFrom)
      .applyQuaternion(trainer.camera.quaternion)
      .multiplyScalar(8)
      .add(chest);
    key.target.updateMatrixWorld();
    const streak = ease(0.422, 0.514, p),
      flight = ease(0.658, 0.692, p);
    tint.copy(RIM_SKY).lerp(RIM_GRASS, streak).lerp(RIM_FLIGHT, flight);
    trainer.cel.uniforms.rimColor.value.copy(tint);
    trainer.cel.uniforms.rimStrength.value = 0.36 + 0.14 * streak;
    rim.color.copy(tint);
    key.color.copy(SUN).lerp(SUN_GRASS, streak);
    let x = w * 0.5,
      y = h * 0.5,
      radius = trainer.macroRadius,
      opening = 0,
      light = 0;
    if (p < BEATS.macro) {
      const zoom = ease(0.1, BEATS.macro, p);
      x = mix(captureX, x, zoom);
      y = mix(captureY, y, zoom);
      radius = mix(captureRadius * ease(0, 0.017, p), radius, zoom * zoom);
      opening = 1.46 * (1 - ease(0.106, 0.13, p));
      light = ease(0, 0.021, p) * (1 - ease(0.105, 0.13, p));
      orientation.setFromEuler(
        angles.set(
          0.3 * (1 - zoom),
          -0.43 * (1 - zoom),
          0.17 * (1 - zoom),
          "ZXY",
        ),
      );
      trainer.compose(x, y, radius, orientation);
    } else if (p >= BEATS.pass) {
      const travel = ease(BEATS.pass, 0.801, p),
        settle = ease(0.768, 0.81, p);
      const pull = 1 - (1 - travel) ** 3;
      x =
        mix(w * 0.5, w * (compact ? 0.24 : 0.215), pull) +
        Math.sin(Math.PI * travel) * w * 0.2;
      y = mix(h * 0.5, h * 0.55, pull) - Math.sin(Math.PI * travel) * h * 0.12;
      radius = Math.exp(
        mix(
          Math.log(trainer.passRadius),
          Math.log(Math.min(w, h) * 0.165),
          pull,
        ),
      );
      turning
        .copy(trainer.trackingOrientation())
        .multiply(spin(travel))
        .slerp(settled, settle);
      trainer.compose(x, y, radius, turning);
      opening = 0.97 * ease(0.809, 0.893, p);
      light = ease(0.796, 0.856, p) * (1 - ease(0.912, 0.986, p));
    }
    articulate(opening, light);
    // Project a point halfway between the seals into both the capture sheet
    // and the live landing, so the ribbons and timeline cross the same rim.
    rimPoint.set(
      0,
      0.58 * Math.sin(opening),
      0.56 - 0.36 * (1 - Math.cos(opening)),
    );
    ball.localToWorld(rimPoint).project(trainer.camera);
    emission.set((0.5 + 0.5 * rimPoint.x) * w, (0.5 - 0.5 * rimPoint.y) * h);
    glow.position.set(emission.x, h - emission.y, 0);
    glow.scale.set(
      radius * (0.3 + 2.9 * light),
      radius * (0.09 + 1.15 * light),
      1,
    );
    glow.material.opacity = light * 0.82;
    glow.visible = light > 0.001;
    sky.uniforms.progress.value = p;
    sky.uniforms.opacity.value = ease(0.003, 0.024, p);
    sky.uniforms.source.value.set(emission.x / w, 1 - emission.y / h);
    capture.mesh.visible = p < 0.107;
    capture.uniforms.amount.value = ease(0.009, 0.106, p);
    capture.uniforms.alpha.value = ease(0, 0.015, p);
    capture.uniforms.mouth.value.set(emission.x, h - emission.y);
    bubble.style.visibility = talk > 0 ? "visible" : "hidden";
    if (talk > 0) {
      const text = words.slice(0, Math.ceil(words.length * spoken));
      if (text !== line) {
        bubble.textContent = text;
        line = text;
      }
      const mouth = trainer.mouth,
        gap = Math.max(28, h * 0.11);
      // Beside the mouth when there is room, otherwise just below it.
      const side = mouth.x + gap + 150 < w - 8 ? "right" : "below";
      bubble.dataset.side = side;
      const bx = side === "right" ? mouth.x + gap : mouth.x + 4;
      const by = side === "right" ? mouth.y - 30 : mouth.y + h * 0.07;
      bubble.style.transform =
        "translate3d(" +
        Math.round(Math.max(8, Math.min(w - 147, bx))) +
        "px," +
        Math.round(Math.max(8, Math.min(h - 70, by))) +
        "px,0) scale(" +
        (0.86 + 0.14 * talk) +
        ")";
      bubble.style.opacity = talk;
    }
    renderer.clear();
    renderer.render(back, camera);
    renderer.clearDepth();
    renderer.render(trainer.scene, trainer.camera);
    if (glow.visible) renderer.render(front, camera);
  }
  const spinTurn = new T.Quaternion();
  function spin(travel) {
    return spinTurn.setFromAxisAngle(spinAxis, travel * TAU * 1.35);
  }
  function dispose() {
    disposed = true;
    governor.dispose();
    const materials = new Set(),
      geometries = new Set();
    const skeletons = new Set(),
      textures = new Set();
    for (const s of [back, front, trainer.scene])
      s.traverse((obj) => {
        if (obj instanceof T.SkinnedMesh) skeletons.add(obj.skeleton);
        if (obj instanceof T.Sprite || obj instanceof T.Mesh)
          [].concat(obj.material).forEach((m) => materials.add(m));
        if (obj instanceof T.Mesh) geometries.add(obj.geometry);
      });
    for (const m of materials) {
      if (m.map) textures.add(m.map);
      m.dispose();
    }
    for (const texture of textures) {
      texture.dispose();
      texture.image?.close?.();
    }
    for (const skeleton of skeletons) skeleton.dispose();
    geometries.forEach((g) => g.dispose());

    capture.uniforms.sheet.value?.dispose();
    trainer.cel.dispose();
    renderer.dispose();
  }
  try {
    trainer.resize(800, 600);
    trainer.update(BEATS.reveal, 0);
    articulate(1, 1);
    await renderer.compileAsync(back, camera);
    await renderer.compileAsync(trainer.scene, trainer.camera);
    await renderer.compileAsync(front, camera);
    // Upload the trainer's 1024px maps a frame at a time, then draw the
    // warm-up frame (which still builds the shadow pass) in a frame of its own.
    const textures = [back, trainer.scene, front].flatMap(collectSceneTextures);
    await warmTextures(renderer, textures).done;
    await new Promise(requestAnimationFrame);
    renderer.render(trainer.scene, trainer.camera);
    renderer.render(front, camera);
    renderer.clear();
  } catch (error) {
    dispose();
    throw error;
  }
  return { resize, draw, dispose, emission };
}
