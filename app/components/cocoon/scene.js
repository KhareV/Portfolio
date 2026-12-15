import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { DRACO_DECODER_PATH } from "../../lib/assetPaths";
import { createFrameGovernor } from "../../lib/frameGovernor";
import { createBufferParking } from "../../lib/bufferParking";
import { collectSceneTextures, warmTextures } from "../../lib/textureStreamer";
import { bakeEnvironment } from "../../lib/pmrem";
import { createCocoonSound } from "./sound";
import { Cocoon, HATCH_SECONDS, STRAIN_SHARE } from "./Cocoon";

const WRAP_SECONDS = 10;
const HOLD_SECONDS = 2.25;
const HATCH_START = WRAP_SECONDS + HOLD_SECONDS;
const CYCLE = HATCH_START + HATCH_SECONDS;
// The original sketch's looks: Studio, Raw silk, Amber and Nocturne. Each new
// cocoon brings the next one in as the old one tears.
const LOOKS = [
  { wall: "#6c6e71", backdrop: "#55575a", exposure: 1, fill: 1, key: 1, silk: "#e4e0d8" },
  { wall: "#2a2420", backdrop: "#141210", exposure: 1.05, fill: 0.5, key: 0.93, silk: "#e8d6be" },
  { wall: "#30251d", backdrop: "#1a130e", exposure: 1.1, fill: 0.55, key: 0.86, silk: "#f2c894" },
  { wall: "#1d2230", backdrop: "#0d1017", exposure: 1.08, fill: 0.52, key: 0.97, silk: "#d8dce6" },
].map(look => ({ ...look, wall: new THREE.Color(look.wall), backdrop: new THREE.Color(look.backdrop), silk: new THREE.Color(look.silk) }));
const LOOK_SECONDS = 2;
// Chromastone's crystals take a new hue, a quarter turn or more away, while
// the cocoon hides him.
const HUES = 8;
const AUTO_TURN_AFTER = 6;
// Heights of the ankle and ball joints above the floor with the foot planted.
const CONTACT_HEEL = 0.128;
const CONTACT_TOE = 0.036;

// Rotates the hue of the crystals' colour and glow, leaving his dark body and
// the Omnitrix alone.
const hueRotate = /* glsl */ `
uniform float uHue;
vec3 hueRotate(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float co = cos(a);
  vec3 turned = max(c * co + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - co), 0.0);
  // The Omnitrix is the only green on him, and keeps its colour.
  float omnitrix = smoothstep(0.04, 0.2, (c.g - max(c.r, c.b)) / max(c.g, 1e-4));
  // Only the crystals' strong colour turns; his near-black body stays as it is.
  float chroma = max(max(c.r, c.g), c.b) - min(min(c.r, c.g), c.b);
  return mix(c, turned, smoothstep(0.06, 0.2, chroma) * (1.0 - omnitrix));
}
`;
function tintable(material, uniform) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uHue = uniform;
    shader.fragmentShader = hueRotate + shader.fragmentShader
      .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb = hueRotate(diffuseColor.rgb, uHue);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance = hueRotate(totalEmissiveRadiance, uHue);");
  };
  material.customProgramCacheKey = () => "chromastone-hue";
}

function releaseScene(scene) {
  const resources = new Set();
  scene.traverse(object => {
    if (object.geometry) resources.add(object.geometry);
    if (object.skeleton) resources.add(object.skeleton);
    if (object.shadow) resources.add(object.shadow);
    if (!object.material) return;
    resources.add(object.material);
    for (const value of Object.values(object.material)) {
      if (value?.isTexture) resources.add(value);
    }
  });
  for (const resource of resources) {
    resource.dispose();
    resource.source?.data?.close?.();
  }
}

export async function mountCocoon(host, signal, intro, model) {
  const decoder = new DRACOLoader().setDecoderPath(DRACO_DECODER_PATH).setWorkerLimit(1);
  const scene = new THREE.Scene();
  let renderer, controls, observer, resize, governor, cocoon, studioMap, parking;
  function dispose() {
    renderer?.setAnimationLoop(null);
    observer?.disconnect();
    parking?.dispose();
    resize?.disconnect();
    governor?.dispose();
    controls?.dispose();
    renderer?.domElement.remove();
    cocoon?.lag.dispose();
    releaseScene(scene);
    studioMap?.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
    decoder.dispose();
  }

  try {
    const gltf = await new GLTFLoader().setDRACOLoader(decoder).parseAsync(model, "");
    scene.add(gltf.scene);
    signal.throwIfAborted();
    decoder.dispose();
    cocoon = new Cocoon(gltf.scene);
    // The green Omnitrix badge keeps its colour.
    const hue = { value: 0 };
    let hueStep = 0, hueTarget = 0;
    const silk = new Set([cocoon.silkMaterial, cocoon.flossMaterial, cocoon.strandMaterial, cocoon.flakeMaterial]);
    const crystals = new Set();
    gltf.scene.traverse(object => {
      if (object.isSkinnedMesh && !silk.has(object.material) && object.material.name !== "Material.001") {
        crystals.add(object.material);
      }
    });
    for (const material of crystals) tintable(material, hue);
    const mixer = new THREE.AnimationMixer(gltf.scene);
    const dances = gltf.animations.map(clip => mixer.clipAction(clip));
    let dance = 0;
    dances[dance].play();

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.toneMappingExposure = LOOKS[0].exposure;
    const canvas = renderer.domElement;
    canvas.style.cssText = "position:absolute;inset:0;display:block;width:100%;height:100%;opacity:0;";
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const studio = new RoomEnvironment();
    try {
      studioMap = await bakeEnvironment(renderer, studio, 0.02, 0.1, 100, { size: 64 });
    } finally {
      studio.dispose();
    }
    signal.throwIfAborted();
    scene.environment = studioMap.texture;
    scene.environmentIntensity = 0.3;
    // The original sketch's grey "Studio" cyc: the lamp, not the room, sets the mood.
    scene.background = LOOKS[0].backdrop.clone();
    scene.fog = new THREE.FogExp2(scene.background, 0.028);

    const camera = new THREE.PerspectiveCamera(33, 1, 0.05, 45);
    camera.position.set(0.62, 1.29, 4.35);
    controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0.98, 0);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.minPolarAngle = 0.45;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();
    let dragging = false, idle = 0;
    controls.addEventListener("start", () => { dragging = true; idle = 0; });
    controls.addEventListener("end", () => { dragging = false; });
    const left = gltf.scene.getObjectByName("upperarm_l_06");
    const right = gltf.scene.getObjectByName("upperarm_r_027");
    const across = new THREE.Vector3(), offset = new THREE.Vector3();

    // Soft contact shadows where the feet meet the floor, fading as a foot lifts.
    const contactCanvas = document.createElement("canvas");
    contactCanvas.width = contactCanvas.height = 64;
    const contactCtx = contactCanvas.getContext("2d");
    const contactGradient = contactCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
    contactGradient.addColorStop(0, "rgba(0,0,0,1)");
    contactGradient.addColorStop(0.45, "rgba(0,0,0,0.55)");
    contactGradient.addColorStop(1, "rgba(0,0,0,0)");
    contactCtx.fillStyle = contactGradient;
    contactCtx.fillRect(0, 0, 64, 64);
    const contactMap = new THREE.CanvasTexture(contactCanvas);
    const contactPlane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const heel = new THREE.Vector3(), toe = new THREE.Vector3();
    const contacts = ["l", "r"].map(side => {
      const mesh = new THREE.Mesh(contactPlane, new THREE.MeshBasicMaterial({
        color: 0x000000, map: contactMap, transparent: true, depthWrite: false, fog: false,
      }));
      mesh.renderOrder = 1;
      scene.add(mesh);
      const foot = gltf.scene.getObjectByName(`foot_${side}_0${side === "l" ? 51 : 57}`);
      const ball = gltf.scene.getObjectByName(`ball_${side}_0${side === "l" ? 52 : 58}`);
      return { mesh, foot, ball };
    });
    function placeContacts() {
      for (const { mesh, foot, ball } of contacts) {
        heel.setFromMatrixPosition(foot.matrixWorld);
        toe.setFromMatrixPosition(ball.matrixWorld);
        const lift = Math.min(heel.y - CONTACT_HEEL, toe.y - CONTACT_TOE);
        mesh.position.set((heel.x + toe.x) / 2, 0.001, (heel.z + toe.z) / 2);
        mesh.rotation.y = Math.atan2(toe.x - heel.x, toe.z - heel.z);
        const spread = 1 + 2 * Math.max(0, lift);
        mesh.scale.set(0.2 * spread, 1, (0.2 + Math.hypot(toe.x - heel.x, toe.z - heel.z)) * spread);
        mesh.material.opacity = 0.62 * (1 - THREE.MathUtils.smoothstep(lift, 0.0, 0.22));
      }
    }

    // The low studio fill keeps the crystals readable while the passing lamp
    // determines the lit side, the cast shadow and the colour of the silk.
    const key = new THREE.DirectionalLight("#fff3df", 0.32);
    key.position.set(-2.8, 4.5, 2.4);
    const rim = new THREE.DirectionalLight("#c9ccd3", 0.3);
    rim.position.set(2, 2.4, -2);
    const fill = new THREE.HemisphereLight("#d9dbe0", "#4a4b4e", 0.36);
    scene.add(key, rim, fill);
    // A continuous curved studio wall catches the lamp and the dancer's shadow.
    const profile = [new THREE.Vector2(0, -0.005), new THREE.Vector2(3.8, -0.005)];
    for (let i = 1; i <= 16; i++) {
      const angle = i * Math.PI / 32;
      profile.push(new THREE.Vector2(3.8 + 2 * Math.sin(angle), 2 * (1 - Math.cos(angle)) - 0.005));
    }
    profile.push(new THREE.Vector2(5.8, 9));
    const floor = new THREE.Mesh(new THREE.LatheGeometry(profile, 64),
      new THREE.MeshStandardMaterial({ color: LOOKS[0].wall, roughness: 1, side: THREE.BackSide }));
    floor.receiveShadow = true;
    scene.add(floor);

    // One wide shadow cone covers the figure and the floor behind it. A
    // small omnidirectional spill also lights the ground beneath the bulb.
    const lamp = new THREE.SpotLight("#ffd9a8", 34, 9, 1.3, 0.5, 2);
    lamp.target.position.set(0, 0.91, 0);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.camera.near = 0.08;
    cocoon.uniforms.uLampDepthScale = {
      value: lamp.shadow.camera.near * lamp.distance / (lamp.distance - lamp.shadow.camera.near),
    };
    lamp.shadow.normalBias = 0.004;
    lamp.shadow.bias = -0.00008;
    lamp.shadow.radius = 5;
    const spill = new THREE.PointLight("#ffd9a8", 3.2, 5, 2);
    lamp.add(spill);
    scene.add(lamp.target);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 8),
      new THREE.MeshBasicMaterial({ color: "#fff9ea", toneMapped: false }));
    const glowCanvas = document.createElement("canvas");
    glowCanvas.width = glowCanvas.height = 64;
    const ctx = glowCanvas.getContext("2d");
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255,243,208,1)");
    glow.addColorStop(0.17, "rgba(255,205,150,0.48)");
    glow.addColorStop(0.5, "rgba(245,166,122,0.12)");
    glow.addColorStop(1, "rgba(245,166,122,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(glowCanvas), blending: THREE.AdditiveBlending,
      transparent: true, depthWrite: false, toneMapped: false,
    }));
    halo.scale.setScalar(0.15);
    lamp.add(bulb, halo);
    scene.add(lamp);

    // Full display resolution, as crisp as the original; the governor steps it
    // down only if the GPU cannot keep up.
    const baseDpr = Math.min(window.devicePixelRatio || 1, 2);
    governor = createFrameGovernor(scale => renderer.setPixelRatio(baseDpr * scale));
    renderer.setPixelRatio(baseDpr);
    function fit() {
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.fov = Math.max(33, THREE.MathUtils.radToDeg(2 * Math.atan(0.24 / camera.aspect)));
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
    fit();
    resize = new ResizeObserver(fit);
    resize.observe(host);
    // Include hatch-only meshes in warmup to avoid compiling during the first split.
    cocoon.flakes.visible = true;
    await renderer.compileAsync(scene, camera);
    signal.throwIfAborted();
    // The opening film stays live while the 1024px model maps upload, about
    // one per frame. Nothing draws this scene until they are all resident.
    const warming = warmTextures(renderer, collectSceneTextures(scene));
    signal.addEventListener("abort", warming, { once: true });
    await warming.done;
    cocoon.flakes.visible = false;
    signal.throwIfAborted();
    host.appendChild(canvas);

    let visible = false, paused = false, previous = 0, time = 0, cycle = 0, pace = 1;
    const uniforms = cocoon.uniforms;
    const sound = createCocoonSound(signal);
    const rustles = ["rustle-0", "rustle-4", "rustle-9"];
    let lastRustle = 0, lastPulse = 0;
    let revealed = false;

    const studioLevels = {
      environment: scene.environmentIntensity, key: key.intensity, rim: rim.intensity, fill: fill.intensity,
    };
    const shown = { ...LOOKS[0], wall: LOOKS[0].wall.clone(), backdrop: LOOKS[0].backdrop.clone(), silk: LOOKS[0].silk.clone() };
    let look = 0, lookFrom = null, lookMix = 1;
    function showLook() {
      scene.background.copy(shown.backdrop);
      scene.fog.color.copy(shown.backdrop);
      floor.material.color.copy(shown.wall);
      renderer.toneMappingExposure = shown.exposure;
      scene.environmentIntensity = studioLevels.environment * shown.fill;
      fill.intensity = studioLevels.fill * shown.fill;
      rim.intensity = studioLevels.rim * shown.fill;
      key.intensity = studioLevels.key * shown.key;
      for (const material of [cocoon.silkMaterial, cocoon.flossMaterial, cocoon.strandMaterial, cocoon.flakeMaterial]) {
        material.color.copy(shown.silk);
      }
      host.style.backgroundColor = `#${shown.backdrop.getHexString()}`;
    }
    function nextLook() {
      lookFrom = { ...shown, wall: shown.wall.clone(), backdrop: shown.backdrop.clone(), silk: shown.silk.clone() };
      look = (look + 1) % LOOKS.length;
      lookMix = 0;
    }
    function blendLook(delta) {
      if (lookMix >= 1) return;
      lookMix = Math.min(1, lookMix + delta / LOOK_SECONDS);
      const t = lookMix * lookMix * (3 - 2 * lookMix), to = LOOKS[look];
      shown.wall.lerpColors(lookFrom.wall, to.wall, t);
      shown.backdrop.lerpColors(lookFrom.backdrop, to.backdrop, t);
      shown.silk.lerpColors(lookFrom.silk, to.silk, t);
      for (const name of ["exposure", "fill", "key"]) shown[name] = THREE.MathUtils.lerp(lookFrom[name], to[name], t);
      showLook();
    }
    showLook();

    function draw(now) {
      if (!revealed && visible) {
        // The opening film and live scene share the same dance and lamp clock.
        time = cycle = idle = intro?.currentTime || 0;
        mixer.setTime(time);
        lastRustle = time;
      }
      const delta = previous ? Math.min(0.08, (now - previous) / 1000) : 0;
      previous = now;
      time += delta;
      const oldCycle = cycle;
      cycle += delta;
      if (cycle >= CYCLE) {
        cycle -= CYCLE;
        sound.play("fall", 0.16);
        const last = dances[dance];
        dance = (dance + 1) % dances.length;
        dances[dance].reset().play().crossFadeFrom(last, 0.6, false);
      }
      // Sealed in: a new colour for the crystals, a quarter turn or more round.
      if (oldCycle < WRAP_SECONDS && cycle >= WRAP_SECONDS) {
        hueStep += 2 + Math.floor(Math.random() * (HUES - 3));
        hueTarget = hueStep * Math.PI * 2 / HUES;
      }
      hue.value = THREE.MathUtils.damp(hue.value, hueTarget, 2.6, delta);
      blendLook(delta);
      const cover = Math.min(1, cycle / WRAP_SECONDS);
      const hatch = Math.max(0, (cycle - HATCH_START) / HATCH_SECONDS);
      const strain = Math.min(1, hatch / STRAIN_SHARE);
      const targetPace = hatch > STRAIN_SHARE ? 1.2 : 1 - 0.62 * THREE.MathUtils.smoothstep(cover, 0.6, 0.87);
      pace = THREE.MathUtils.damp(pace, targetPace, 4, delta);
      mixer.update(delta * pace);
      uniforms.uCover.value = cover;
      uniforms.uHatch.value = hatch;
      uniforms.uStrain.value = strain < 1 ? strain * Math.sin(Math.PI * 4.5 * strain * strain) ** 2 : 0;
      uniforms.uThick.value = 0.02 * (0.25 + 0.75 * cover);
      cocoon.update(delta * pace, delta, cover);
      if (cover < 1 && time - lastRustle > 0.7) {
        sound.play(rustles[Math.floor(Math.random() * rustles.length)], 0.09 + 0.08 * cover);
        lastRustle = time;
      }
      if (uniforms.uStrain.value > 0.18 && time - lastPulse > 0.6) {
        sound.play("heartbeat", 0.2);
        lastPulse = time;
      }
      const tearAt = HATCH_START + STRAIN_SHARE * HATCH_SECONDS;
      if (oldCycle <= tearAt && cycle > tearAt) {
        sound.play("rip", 0.25);
        nextLook();
      }
      if (oldCycle <= tearAt + 1 && cycle > tearAt + 1) sound.play("flutter", 0.18);
      const angle = time * 0.57 + 0.74;
      lamp.position.set(Math.sin(angle) * 1.36, 1.17 + 0.48 * Math.sin(angle * 0.74), Math.cos(angle) * 1.36);
      cocoon.pushOut(lamp.position, 0.12);
      uniforms.uLamp.value.copy(lamp.position);
      if (!dragging) idle += delta;
      // Holds still for longer than the opening film so the handoff frame matches.
      if (idle > AUTO_TURN_AFTER) {
        across.setFromMatrixPosition(left.matrixWorld).sub(offset.setFromMatrixPosition(right.matrixWorld));
        const facing = Math.atan2(-across.z, across.x) + 0.16 + 0.12 * Math.sin(time * 0.23);
        offset.subVectors(camera.position, controls.target);
        const error = facing - Math.atan2(offset.x, offset.z);
        const turn = THREE.MathUtils.clamp(Math.atan2(Math.sin(error), Math.cos(error)), -0.38, 0.38);
        offset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn * delta);
        camera.position.copy(controls.target).add(offset);
      }
      placeContacts();
      controls.update(delta);
      parking?.restore();
      renderer.render(scene, camera);
      if (!revealed && visible) {
        revealed = true;
        canvas.style.opacity = "1";
        // A slow cross-fade from the opening film, so the hand-off reads as one shot.
        const reveal = canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 520, easing: "cubic-bezier(.2,.7,.2,1)" });
        reveal.finished.then(() => {
          if (!intro || signal.aborted) return;
          intro.pause();
          intro.hidden = true;
          intro.removeAttribute("src");
          intro.load();
        }).catch(() => {});
      }
      if (visible) governor.tick();
    }

    function sync() {
      previous = 0;
      const active = visible && !document.hidden && !paused;
      sound.setActive(active);
      renderer.setAnimationLoop(active ? draw : null);
    }
    function keydown(event) {
      if (event.repeat) return;
      if (event.code === "Space") {
        event.preventDefault();
        paused = !paused;
        sync();
      } else if (event.code === "KeyR" && cycle < HATCH_START) {
        cycle = HATCH_START;
      }
    }
    observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(host);
    // Far from the exhibit its drawing buffers are released; on the way back
    // a frame is drawn while it is still off-screen, so it arrives complete.
    parking = createBufferParking(canvas, host, {
      // Match the loading distance so the first draw isn't immediately
      // followed by a synchronous buffer release and reallocation.
      margin: "300% 0px",
      onRestore: () => renderer.render(scene, camera),
    });
    document.addEventListener("visibilitychange", sync, { signal });
    host.addEventListener("keydown", keydown, { signal });
    signal.addEventListener("abort", dispose, { once: true });
    draw(0);
  } catch (error) {
    dispose();
    throw error;
  }
}
