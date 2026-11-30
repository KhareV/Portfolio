import * as THREE from "three";

import { endpaperFragment } from "./endpaper";
import { createPaperCrane } from "./paperCrane";
import { furnishStudio } from "./paperStudio";
import { createDaylight } from "./paperDaylight";
import { createFrameGovernor } from "../../lib/frameGovernor";
import { collectSceneTextures, streamTextures } from "../../lib/textureStreamer";
import { createBufferParking } from "../../lib/bufferParking";

const ease = THREE.MathUtils.smootherstep;
const mix = THREE.MathUtils.lerp;

// Crossed bamboo strips around the basket, with the original metal edge bindings.
function bambooWeave() {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 64;
  const ctx = tile.getContext("2d");
  ctx.fillStyle = "#584431";
  ctx.fillRect(0, 0, 64, 64);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.save();
      ctx.translate(col * 32 + 16, row * 32 + 16);
      if ((row + col) % 2) ctx.rotate(Math.PI / 2);
      const reed = ctx.createLinearGradient(0, -15, 0, 15);
      reed.addColorStop(0, "#a4865d");
      reed.addColorStop(.16, "#e1cca3");
      reed.addColorStop(.66, "#d4b98b");
      reed.addColorStop(1, "#967c57");
      ctx.fillStyle = reed;
      ctx.fillRect(-16, -15, 32, 30);
      ctx.fillStyle = "rgba(93, 60, 33, .15)";
      for (const y of [-8, 1, 7]) ctx.fillRect(-16, y, 32, 1);
      ctx.restore();
    }
  }
  const map = new THREE.CanvasTexture(tile);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(22, 10);
  return map;
}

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
  const shell = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 80);
  const { position, uv } = shell.attributes;
  for (let i = 0; i < uv.count; i++) uv.setY(i, position.getY(i));
  const woven = steel.clone();
  woven.color = light;
  woven.map = bambooWeave();
  const body = new THREE.Mesh(shell, woven);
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

// Document position from the layout chain, unaffected by transforms or a
// pinned body. Stops below <body>, whose own offset a scroll lock can move.
function layoutTop(element) {
  let y = 0;
  for (let node = element; node && node !== document.body; node = node.offsetParent) y += node.offsetTop;
  return y;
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
  const endpaper = new THREE.Texture(assets.endpaper);
  endpaper.colorSpace = THREE.SRGBColorSpace;
  endpaper.needsUpdate = true;
  function makeHomeSheet(image) {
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
        endpaper: { value: endpaper },
        backCrop: { value: new THREE.Vector2(1, 1) },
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
        ${endpaperFragment}
        void main() {
          vec3 normal = normalize(cross(dFdx(viewPoint), dFdy(viewPoint)));
          float light = 0.60 + 0.62 * max(0., dot(normal, normalize(vec3(-0.55, 0.76, 0.58))));
          vec3 print = texture2D(printMap, (paperUv - 0.5) * cover + 0.5).rgb;
          vec4 ink = texture2D(inkMap, paperUv);
          print = mix(print, ink.rgb, ink.a);
          // Flat on screen a page matches its section; folded, it is in the room's light.
          vec3 face = print * mix(1., light, lightMix) * mix(vec3(1.), roomLight, lightMix / .82);
          gl_FragColor = vec4(gl_FrontFacing ? face : printedBack(paperUv, normal, viewPoint, roomLight), 1.);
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
  const home = makeHomeSheet(plate);
  const incoming = createPaperCrane(aboutPrint, endpaper, assets.washi, daylight);
  const deskShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }));
  scene.add(incoming.sheet, deskShadow);
  const sequence = root.parentElement;
  const aboutRun = about.closest(".pass-about-run");
  const homeEdge = 0.215;
  const aboutEdge = 0.79;
  // Lift is still under ~4% at HOME_USABLE; About's fill is ~97% at ABOUT_USABLE.
  const HOME_USABLE = 0.035;
  const ABOUT_USABLE = 0.965;
  let heroHeight, pageAspect, travel, start;
  let frame = 0;
  let position = null;
  const aboutSlot = about.parentElement;
  let visible = false;
  let needsRender = true;
  // Shaders compiled and textures resident (see the warm-up below mount).
  let warm = false;
  let streaming = null;
  let parking = null;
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
    // Natural-flow anchors stay stable even while a page is projected. Read
    // them from layout, not from the viewport: while a reload restores its
    // scroll position the page is briefly pinned short with its content
    // shifted up, and viewport maths would start the fold hundreds of pixels
    // early for the rest of the visit.
    start = layoutTop(root) - height;
    aboutSlot.style.setProperty("--paper-about-height", about.offsetHeight + "px");
    travel = layoutTop(aboutRun || aboutSlot) - start;
    bin.position.x = -viewW * 0.345;
    shadow.position.x = bin.position.x - 0.22;
    studio.resize(viewW, viewH);
    updateCover();
    const printAspect = assets.endpaper.width / assets.endpaper.height;
    for (const [page, pageHeight] of [[home.sheet, heroHeight], [incoming.sheet, height]]) {
      const ratio = width / pageHeight / printAspect;
      page.material.uniforms.backCrop.value.set(Math.min(1, ratio), Math.min(1, 1 / ratio));
    }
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

    // The folded About sheet is perched on the desk. As Home drops into the
    // basket it takes off in the other direction, banks, then opens edge-on.
    const gather = ease(p, .385, .456) * (1 - ease(p, .456, .515));
    const rise = ease(p, .45, .705);
    const open = ease(p, .652, aboutEdge);
    const fill = ease(p, aboutEdge - .025, .985);
    const bank = Math.sin(Math.PI * rise);
    deskShadow.visible = rise < .52;
    if (deskShadow.visible) {
      deskShadow.position.copy(studio.origin);
      deskShadow.position.y -= .065;
      deskShadow.position.z -= .10;
      deskShadow.scale.set(.54 + rise, .08 + rise * .24, 1);
      deskShadow.material.opacity = .68 * (1 - ease(rise, 0, .52));
    }
    const zCrane = mix(studio.origin.z, 1.5, rise) + .38 * bank;
    const depth = (9 - zCrane) / 9;
    const wingSpan = Math.min(viewW * .37, viewH * .53);
    const size = mix(mix(mix(.38, wingSpan, rise), viewW * .53, open), viewW, fill) * depth;
    incoming.sheet.scale.set(size, size * mix(1, height / width, open), size);
    incoming.sheet.position.set(studio.origin.x * (1 - rise) - viewW * .18 * depth * bank,
      mix(studio.origin.y, -viewH * .055 * depth * (1 - fill), rise) +
      viewH * depth * (.105 * bank - .006 * gather), zCrane);
    const turn = -Math.PI * (1 - ease(p, aboutEdge - .085, aboutEdge + .085));
    incoming.sheet.rotation.set(mix(.13 + .48 * bank + .26 * rise, 0, open),
      mix(.32 + .75 * bank - 1.08 * rise, turn, open),
      mix(.08 + .13 * gather - .31 * bank + .09 * rise, 0, open));
    // Two hinged strokes: the outer panels follow the shoulders through
    // the launch and recovery, then fan out into a held gliding pose.
    const shoulder = -.40 - .38 * gather + 1.13 * ease(p, .453, .523)
      - 1.42 * ease(p, .523, .592) + .94 * ease(p, .592, .662);
    const wrist = -.16 - .21 * gather + .70 * ease(p, .473, .542)
      - .92 * ease(p, .542, .615) + .46 * ease(p, .615, .677);
    incoming.uniforms.stroke.value = shoulder * (1 - open);
    incoming.uniforms.wrist.value = wrist * (1 - open);
    incoming.uniforms.bow.value = .16 * gather - .11 * bank;
    incoming.uniforms.opening.value = open;
    incoming.sheet.visible = p < aboutEdge;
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
    if (!active && !needsRender && position === target) return;
    // Lenis or the native viewport has already integrated this scroll delta.
    position = target;
    // A page stays usable while it still lies flat: Home before it has
    // visibly lifted, About once it has settled. Only the fold between them
    // is out of reach, so nobody has to land on an exact pixel.
    const heroInert = active && position > HOME_USABLE;
    const aboutInert = active && position < ABOUT_USABLE;
    if (hero.inert !== heroInert) hero.inert = heroInert;
    if (about.inert !== aboutInert) about.inert = aboutInert;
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
      if (!warm) {
        // Still warming up: drawn once it is (warm-up asks for that), unless
        // the visitor is already in the fold, which needs every texture now.
        if (!active) return;
        streaming?.flush();
      }
      if (meshPose === "fold") governor.tick();
      parking?.restore();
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
  // Far from the fold its drawing buffer is released; coming back, the room
  // is redrawn while it is still off-screen.
  parking = createBufferParking(canvas, root, {
    onRestore: () => {
      needsRender = true;
      requestPaint();
    },
  });
  canvas.addEventListener("webglcontextlost", onLoss);
  const sizes = new ResizeObserver(measure);
  sizes.observe(hero);
  sizes.observe(about);
  window.addEventListener("resize", measure);
  measure();
  // Compile every shader and upload every texture (both fold sheets too)
  // before the room is first drawn, without blocking the page: the shaders
  // in parallel where the browser can, the textures a few tiles per frame.
  // Done in one go here, this was a 150-350 ms freeze while the intro's
  // loading screen was up.
  const warming = new AbortController();
  (async () => {
    await renderer.compileAsync(scene, camera);
    if (warming.signal.aborted) return;
    const textures = new Set(collectSceneTextures(scene));
    for (const texture of [home.texture, incoming.texture, plateInk, endpaper, incoming.washi]) textures.add(texture);
    streaming = streamTextures(renderer, [...textures], { signal: warming.signal });
    await streaming;
  })().then(() => {
    if (warming.signal.aborted) return;
    warm = true;
    needsRender = true;
    requestPaint();
  }, (error) => {
    if (warming.signal.aborted || error?.name === "AbortError") return;
    // Upload whatever the streamer had not reached in one go instead.
    try {
      streaming?.flush();
    } catch {
      // a broken texture shows up (and is reported) on first draw
    }
    warm = true;
    needsRender = true;
    requestPaint();
  });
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
    warming.abort();
    cancelAnimationFrame(fade);
    governor.dispose();
    sizes.disconnect();
    observer.disconnect();
    parking?.dispose();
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
    sequence.style.removeProperty("--paper-hero-height");
    document.documentElement.classList.remove("paper-in-view");
    const resources = new Set();
    scene.traverse(object => {
      if (object.geometry) resources.add(object.geometry);
      if (object.material) {
        resources.add(object.material);
        if (object.material.map) resources.add(object.material.map);
      }
    });
    resources.forEach(resource => resource.dispose());
    for (const texture of [home.texture, incoming.texture, incoming.washi, plateInk, studio.vista, matcap, endpaper]) texture.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }
  return { dispose, updatePlate, setPhase };
}
