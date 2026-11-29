import * as THREE from "three";

import { furnishStudio } from "./paperStudio";
import { createDaylight } from "./paperDaylight";
import { createFrameGovernor } from "../../lib/frameGovernor";

const ease = THREE.MathUtils.smootherstep;
const mix = THREE.MathUtils.lerp;

// A spun steel wastebasket, open at the rim so the descending sheet passes inside.
function wastebasket(matcap, light) {
  const bin = new THREE.Group();
  const steel = new THREE.MeshMatcapMaterial({matcap, side: THREE.DoubleSide});
  // The steel takes on the room's light: the same Color, eased with the phase.
  steel.color = light;
  const profile = [
    [0.025, 0.055],
    [0.34, 0.055],
    [0.356, 0.085],
    [0.466, 0.99],
    [0.467, 1.012],
    [0.454, 1.017],
    [0.444, 0.987],
    [0.332, 0.09],
    [0.025, 0.09],
  ];
  const body = new THREE.Mesh(
    new THREE.LatheGeometry(
      profile.map(([x, y]) => new THREE.Vector2(x, y)),
      80,
    ),
    steel,
  );
  body.castShadow = body.receiveShadow = true;
  bin.add(body);
  for (const [y, radius, tube] of [
    [1.01, 0.463, 0.018],
    [0.105, 0.352, 0.012],
    [0.06, 0.34, 0.014],
  ]) {
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(radius, tube, 8, 80),
      steel,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = y;
    bin.add(rim);
  }
  const inside = new THREE.Mesh(
    new THREE.CircleGeometry(0.34, 64),
    new THREE.MeshBasicMaterial({ color: 0x464642 }),
  );
  inside.rotation.x = -Math.PI / 2;
  inside.position.y = 0.092;
  bin.add(inside);
  return bin;
}

export function mountRoom(root, hero, about, plate, assets, onLoss) {
  const { path, studio: studioImage, steel: steelImage, ink, aboutPrint } = assets;
  const renderer = new THREE.WebGLRenderer({
    alpha: false,
    antialias: false,
    powerPreference: "low-power",
  });
  const canvas = renderer.domElement;
  canvas.className = "paper-room";
  let width = root.clientWidth;
  let height = window.innerHeight;
  root.append(canvas);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf2efe7);
  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 80);
  camera.position.z = 9;
  const viewH = 18 * Math.tan(THREE.MathUtils.degToRad(18));
  let viewW = viewH * camera.aspect;
  // Use the baked reflection of the original studio-lit steel material.
  const matcap = new THREE.Texture(steelImage);
  matcap.colorSpace = THREE.SRGBColorSpace;
  matcap.needsUpdate = true;
  const floorY = -viewH * 0.425;
  // The room keeps the hero's time of day.
  const daylight = createDaylight(hero.dataset.heroPhase || "afternoon");
  const bin = wastebasket(matcap, daylight.bin);
  bin.position.set(-viewW * 0.345, floorY, -0.15);
  scene.add(bin);

  // Broad contact shadow grounds the basket even in indirect light.
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = 128;
  const brush = stamp.getContext("2d");
  const penumbra = brush.createRadialGradient(64, 64, 11, 64, 64, 64);
  penumbra.addColorStop(0, "rgba(41,35,32,0.56)");
  penumbra.addColorStop(0.5, "rgba(41,35,32,0.2)");
  penumbra.addColorStop(1, "rgba(41,35,32,0)");
  brush.fillStyle = penumbra;
  brush.fillRect(0, 0, 128, 128);
  const shadowMap = new THREE.CanvasTexture(stamp);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 1.6),
    new THREE.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.copy(bin.position);
  shadow.position.x -= 0.22;
  shadow.position.y += 0.004;
  scene.add(shadow);

  const studio = furnishStudio(scene, viewW, viewH, studioImage, daylight);
  const plateInk = new THREE.Texture(ink);
  plateInk.colorSpace = THREE.SRGBColorSpace;
  plateInk.needsUpdate = true;
  function makeSheet(image, overlay = false) {
    const texture = new THREE.Texture(image);
    texture.needsUpdate = true;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const geometry = new THREE.BufferGeometry();
    const coords = new THREE.BufferAttribute(
      path.samples[0].slice(),
      3,
    ).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("position", coords);
    geometry.setAttribute("uv", new THREE.BufferAttribute(path.uvs, 2));
    geometry.setIndex(new THREE.BufferAttribute(path.indices, 1));
    const lighting = { value: 0 };
    // Both sides of the sheet in one draw. Derivatives give each crease a
    // face normal without rebuilding a normal buffer or a shadow map on scroll.
    const ink = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        printMap: { value: texture },
        inkMap: { value: plateInk },
        cover: { value: new THREE.Vector2(1, 1) },
        lightMix: lighting,
        roomLight: { value: daylight.paper },
        stock: { value: new THREE.Color(0xf6ebd6) },
      },
      vertexShader: `
        varying vec2 paperUv;
        varying vec3 viewPoint;
        void main() {
          paperUv = uv;
          vec4 p = modelViewMatrix * vec4(position, 1.);
          viewPoint = p.xyz;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec2 paperUv;
        varying vec3 viewPoint;
        uniform sampler2D printMap;
        uniform sampler2D inkMap;
        uniform vec2 cover;
        uniform float lightMix;
        uniform vec3 roomLight;
        uniform vec3 stock;
        void main() {
          vec3 normal = normalize(cross(dFdx(viewPoint), dFdy(viewPoint)));
          float light = 0.60 + 0.62 * max(0., dot(normal, normalize(vec3(-0.55, 0.76, 0.58))));
          vec3 print = texture2D(printMap, (paperUv - 0.5) * cover + 0.5).rgb;
          ${overlay ? "vec4 ink = texture2D(inkMap, paperUv); print = mix(print, ink.rgb, ink.a);" : ""}
          vec3 color = gl_FrontFacing ? print : mix(stock, print, 0.12);
          // Flat on screen a page matches its section; folded, it is in the room's light.
          gl_FragColor = vec4(color * mix(1., light, lightMix) * mix(vec3(1.), roomLight, lightMix / .82), 1.);
          #include <colorspace_fragment>
        }`,
    });
    const sheet = new THREE.Mesh(geometry, ink);
    sheet.frustumCulled = false;
    scene.add(sheet);
    let previousFold = -1;
    function deform(fold) {
      if (fold === previousFold) return;
      previousFold = fold;
      const sample = fold * (path.samples.length - 1);
      const a = path.samples[Math.floor(sample)],
        b = path.samples[Math.ceil(sample)];
      for (let i = 0; i < coords.array.length; i++)
        coords.array[i] = mix(a[i], b[i], sample % 1);
      coords.needsUpdate = true;
      lighting.value = 0.82 * fold;
    }
    return { sheet, deform, texture, cover: ink.uniforms.cover.value };
  }
  const home = makeSheet(plate, true);
  const incoming = makeSheet(aboutPrint);
  const sequence = root.parentElement;
  const aboutRun = about.closest(".pass-about-run");
  const homeEdge = 0.215;
  const aboutEdge = 0.735;
  let heroHeight, pageAspect, travel, start;
  let frame = 0;
  let position = null;
  const aboutSlot = about.parentElement;
  let visible = false;
  let needsRender = true;
  let watching = false;

  // Use a 2D compositor transform for the printed face. WebKit can flatten
  // nested backdrop filters differently from their 3D layout bounds. Project
  // both edges explicitly so the visible width reaches zero at the mesh swap.
  const left = new THREE.Vector3(), right = new THREE.Vector3();
  function project(element, sheet, pageHeight, naturalTop) {
    sheet.updateMatrixWorld();
    left.set(-0.5, 0, 0).applyMatrix4(sheet.matrixWorld);
    right.set(0.5, 0, 0).applyMatrix4(sheet.matrixWorld);
    const magnification = (9 / (9 - left.z) + 9 / (9 - right.z)) / 2;
    const drawnHeight = sheet.scale.y * height / viewH * magnification;
    left.project(camera);
    right.project(camera);
    const scaleX = (right.x - left.x) / 2;
    const skewY = (left.y - right.y) * height / (2 * width);
    const x = (1 + left.x) * width / 2;
    const y = (1 - left.y) * height / 2 - drawnHeight / 2 - naturalTop;
    element.style.transform = `matrix(${scaleX},${skewY},0,${drawnHeight / pageHeight},${x},${y})`;
  }
  function updateCover() {
    const image = home.texture.image;
    const ratio = (width / heroHeight) / (image.naturalWidth / image.naturalHeight);
    home.cover.set(Math.min(1, ratio), Math.min(1, 1 / ratio));
  }
  let basePixelRatio = 1;
  const governor = createFrameGovernor((scale) => {
    renderer.setPixelRatio(basePixelRatio * scale);
    renderer.setSize(width, height, false);
    needsRender = true;
  });
  function measure() {
    width = root.clientWidth;
    height = window.innerHeight;
    heroHeight = hero.offsetHeight;
    pageAspect = heroHeight / width;
    viewW = viewH * width / height;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    root.style.height = Math.round(height * 1.75) + "px";
    sequence.style.setProperty("--paper-hero-height", heroHeight + "px");
    sequence.dataset.paperReady = "";
    // Natural-flow anchors stay stable even while a page is projected.
    start = root.getBoundingClientRect().top + window.scrollY - height;
    aboutSlot.style.setProperty("--paper-about-height", about.offsetHeight + "px");
    const aboutY = (aboutRun || aboutSlot).getBoundingClientRect().top;
    travel = aboutY + window.scrollY - start;
    bin.position.x = -viewW * 0.345;
    shadow.position.x = bin.position.x - 0.22;
    studio.resize(viewW, viewH);
    updateCover();
    basePixelRatio = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(1500000 / (width * height)));
    renderer.setPixelRatio(basePixelRatio * governor.scale);
    renderer.setSize(width, height, false);
    needsRender = true;
    requestPaint();
  }

  function pose(p, distance) {
    const lift = ease(p, 0, homeEdge);
    const fold = ease(p, homeEdge, 0.45);
    const toss = ease(p, 0.39, 0.59);
    const aim = ease(toss, 0, 0.84);
    const flight = 1.32;
    const z = mix(1.65, bin.position.z, aim);
    const perspective = (9 - z) / 9;
    const homeSize = perspective * mix(viewW * (1 - 0.49 * lift), flight, ease(p, homeEdge, 0.54));
    home.sheet.scale.set(homeSize, homeSize * mix(pageAspect, 1, fold), homeSize);
    // Carry the last few pixels of native scroll into the lift with matching velocity.
    const follow = distance * Math.exp(-Math.max(distance, 0) / (travel * 0.045)) * viewH / height;
    const center = mix((viewW * pageAspect - viewH) / 2, 0.18, lift) + follow;
    home.sheet.position.set(bin.position.x * aim, mix(center * perspective, floorY + 0.40, toss) +
      5.6 * toss * (1 - toss), z);
    home.sheet.rotation.set(2.9 * toss, Math.PI * (ease(p, 0.115, 0.315) + ease(p, homeEdge, 0.43)) + 2.4 * toss, -2.5 * toss);
    home.sheet.visible = p >= homeEdge && toss < 1;
    if (home.sheet.visible) home.deform(fold);

    const rise = ease(p, 0.47, 0.69);
    const open = ease(p, 0.54, aboutEdge);
    const fill = ease(p, aboutEdge - 0.035, 0.985);
    const frontZ = mix(studio.origin.z, 1.5, rise);
    const depth = (9 - frontZ) / 9;
    const aboutSize = mix(mix(flight, viewW * 0.48, open), viewW, fill) * depth;
    incoming.sheet.scale.set(aboutSize, aboutSize * mix(1, height / width, open), aboutSize);
    // Finish on the viewport centre. At full size the page edges and viewport
    // edges coincide, including when the browser scrolls asynchronously.
    const approachY = -viewH * .07 * (1 - fill);
    incoming.sheet.position.set(studio.origin.x * (1 - rise),
      mix(studio.origin.y, approachY * depth, rise) + 0.85 * Math.sin(Math.PI * rise), frontZ);
    incoming.sheet.rotation.set(0.9 * (1 - rise),
      -Math.PI * (1 - ease(p, aboutEdge - 0.115, aboutEdge + 0.115)),
      0.52 * (1 - rise));
    incoming.sheet.visible = p < aboutEdge;
    if (incoming.sheet.visible) incoming.deform(1 - open);
  }

  function paint() {
    frame = 0;
    const distance = window.scrollY - start;
    const target = THREE.MathUtils.clamp(distance / travel, 0, 1);
    const active = target > 0 && target < 1;
    if (active !== visible) {
      visible = active;
      hero.inert = about.inert = active;
      canvas.toggleAttribute("data-visible", active);
      document.documentElement.classList.toggle("paper-in-view", active);
    }
    if (target > 0.5 && !about.hasAttribute("data-paper-arrived")) about.setAttribute("data-paper-arrived", "");
    if (!active && !needsRender && position === target) return;
    // Lenis or the native viewport has already integrated this scroll delta.
    position = target;
    const liveHome = active && position < homeEdge;
    const liveAbout = active && position >= aboutEdge;
    hero.toggleAttribute("data-paper-front", liveHome);
    aboutSlot.toggleAttribute("data-holds-paper", liveAbout);
    about.toggleAttribute("data-paper-front", liveAbout);
    if (!liveHome) hero.style.removeProperty("transform");
    if (!liveAbout) about.style.removeProperty("transform");
    if (!active && !needsRender) return;
    pose(position, distance);
    if (liveHome) project(hero, home.sheet, heroHeight, height - heroHeight);
    if (liveAbout) project(about, incoming.sheet, height, 0);
    // The studio is stationary while a live page fills the viewport.
    const meshPose = position < homeEdge ? "home" : position >= aboutEdge ? "about" : "fold";
    if (needsRender || meshPose === "fold" || meshPose !== lastMeshPose) {
      if (meshPose === "fold") governor.tick();
      renderer.render(scene, camera);
      lastMeshPose = meshPose;
      needsRender = false;
    }

  }
  let lastMeshPose;
  function requestPaint() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function observeScroll(on) {
    if (watching === on) return;
    watching = on;
    if (on) window.addEventListener("scroll", requestPaint, { passive: true });
    else window.removeEventListener("scroll", requestPaint);
    requestPaint();
  }
  camera.updateMatrixWorld();
  const observer = new IntersectionObserver(([entry]) => observeScroll(entry.isIntersecting),
    { rootMargin: "110% 0px" });
  observer.observe(root);
  canvas.addEventListener("webglcontextlost", onLoss);
  const sizes = new ResizeObserver(measure);
  sizes.observe(hero);
  sizes.observe(about);
  window.addEventListener("resize", measure);
  measure();
  // Upload both fold textures and compile both shaders before they are needed.
  for (const face of [home, incoming]) renderer.initTexture(face.texture);
  renderer.initTexture(plateInk);
  renderer.compile(scene, camera);
  requestPaint();

  function updatePlate(next) {
    if (home.texture.image === next) return;
    home.texture.image = next;
    home.texture.needsUpdate = true;
    updateCover();
    needsRender = true;
    requestPaint();
  }
  let fade = 0;
  function easeDaylight(now) {
    fade = daylight.step(now) ? requestAnimationFrame(easeDaylight) : 0;
    needsRender = true;
    requestPaint();
  }
  function setPhase(next) {
    // Off screen the room simply changes; on screen it eases with the hero.
    if (!daylight.set(next, !visible)) return;
    needsRender = true;
    if (visible && !fade) fade = requestAnimationFrame(easeDaylight);
    requestPaint();
  }
  function dispose() {
    cancelAnimationFrame(fade);
    governor.dispose();
    sizes.disconnect();
    observer.disconnect();
    observeScroll(false);
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", measure);
    canvas.removeEventListener("webglcontextlost", onLoss);
    for (const surface of [hero, about]) {
      surface.inert = false;
      surface.removeAttribute("data-paper-front");
      surface.style.removeProperty("transform");
    }
    aboutSlot.removeAttribute("data-holds-paper");
    aboutSlot.style.removeProperty("--paper-about-height");
    about.removeAttribute("data-paper-arrived");
    sequence.style.removeProperty("--paper-hero-height");
    document.documentElement.classList.remove("paper-in-view");
    const resources = new Set();
    scene.traverse(object => {
      if (object.geometry) resources.add(object.geometry);
      if (object.material) resources.add(object.material);
    });
    resources.forEach(resource => resource.dispose());
    for (const texture of [shadowMap, home.texture, incoming.texture, plateInk, studio.vista, matcap]) texture.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }
  return { dispose, updatePlate, setPhase };
}
