import * as THREE from "three";
import { createFrameGovernor } from "../../lib/frameGovernor";
import { createPitch } from "./pitch";
import { createPlayer, BALL_RADIUS } from "./player";
import { createFlecks, createShockwave, createFlare, createTrail, createImpactPass } from "./effects";
import { createVolleySound } from "./sound";
import { P, T as M, clock, CONTACTS, CAMERA, monotone } from "./timeline";

// The Volley: Home → About. Two worlds share one canvas. The page world is
// the paper transition's camera (a sheet there maps exactly onto the live DOM);
// the pitch world is a floodlit stadium with its own moving camera. The paper
// ball crosses between them only where its projected size and position match.

const ease = THREE.MathUtils.smootherstep;
const mix = THREE.MathUtils.lerp;
const G = 9.8;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ABOUT_EDGE = 0.965;

export function mountRoom(root, hero, about, plate, assets, onLoss) {
  const { path, ink, aboutPrint, gltf } = assets;
  const renderer = new THREE.WebGLRenderer({ alpha: false, antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.className = "paper-room";
  let width = root.clientWidth, height = window.innerHeight;
  root.append(canvas);
  const small = () => width < 760;

  // ---- Page world: the same camera as the paper transition.
  const pageScene = new THREE.Scene();
  const pageCamera = new THREE.PerspectiveCamera(36, width / height, 0.1, 80);
  pageCamera.position.z = 9;
  const viewH = 18 * Math.tan(THREE.MathUtils.degToRad(18));
  let viewW = viewH * pageCamera.aspect;
  const plateInk = new THREE.Texture(ink);
  plateInk.colorSpace = THREE.SRGBColorSpace;
  plateInk.needsUpdate = true;
  const stadiumLight = new THREE.Color(0.96, 0.94, 0.9);

  // Crumpled shape: its centre and radius in the sheet's unit coordinates.
  const crumpled = path.samples[path.samples.length - 1];
  const centroid = v3();
  for (let i = 0; i < crumpled.length; i += 3) centroid.x += crumpled[i], centroid.y += crumpled[i + 1], centroid.z += crumpled[i + 2];
  centroid.divideScalar(crumpled.length / 3);
  let radius = 0;
  for (let i = 0; i < crumpled.length; i += 3) radius = Math.max(radius, Math.hypot(crumpled[i] - centroid.x, crumpled[i + 1] - centroid.y, crumpled[i + 2] - centroid.z));
  radius *= 0.86; // the visual silhouette, not the stray corner
  const flatCentroid = v3();
  const flat = path.samples[0];
  for (let i = 0; i < flat.length; i += 3) flatCentroid.x += flat[i], flatCentroid.y += flat[i + 1], flatCentroid.z += flat[i + 2];
  flatCentroid.divideScalar(flat.length / 3);
  const pivot = v3();

  function makeSheet(image, overlay = false) {
    const texture = new THREE.Texture(image);
    texture.needsUpdate = true;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const geometry = new THREE.BufferGeometry();
    const coords = new THREE.BufferAttribute(path.samples[0].slice(), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("position", coords);
    geometry.setAttribute("uv", new THREE.BufferAttribute(path.uvs, 2));
    geometry.setIndex(new THREE.BufferAttribute(path.indices, 1));
    const lighting = { value: 0 };
    const material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        printMap: { value: texture }, inkMap: { value: plateInk }, cover: { value: new THREE.Vector2(1, 1) },
        lightMix: lighting, roomLight: { value: stadiumLight }, stock: { value: new THREE.Color(0xf6ebd6) },
      },
      vertexShader: `
        varying vec2 paperUv; varying vec3 viewPoint;
        void main() { paperUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); viewPoint = p.xyz; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `
        varying vec2 paperUv; varying vec3 viewPoint;
        uniform sampler2D printMap; uniform sampler2D inkMap; uniform vec2 cover; uniform float lightMix; uniform vec3 roomLight; uniform vec3 stock;
        void main() {
          vec3 normal = normalize(cross(dFdx(viewPoint), dFdy(viewPoint)));
          float light = 0.58 + 0.66 * max(0., dot(normal, normalize(vec3(-0.35, 0.82, 0.45))));
          vec3 print = texture2D(printMap, (paperUv - 0.5) * cover + 0.5).rgb;
          ${overlay ? "vec4 ink = texture2D(inkMap, paperUv); print = mix(print, ink.rgb, ink.a);" : ""}
          vec3 color = gl_FrontFacing ? print : mix(stock, print, 0.12);
          gl_FragColor = vec4(color * mix(1., light, lightMix) * mix(vec3(1.), roomLight, lightMix / .82), 1.);
          #include <colorspace_fragment>
        }`,
    });
    const sheet = new THREE.Mesh(geometry, material);
    sheet.frustumCulled = false;
    let previous = -1;
    function deform(fold) {
      if (fold === previous) return;
      previous = fold;
      const sample = fold * (path.samples.length - 1);
      const a = path.samples[Math.floor(sample)], b = path.samples[Math.ceil(sample)];
      for (let i = 0; i < coords.array.length; i++) coords.array[i] = mix(a[i], b[i], sample % 1);
      coords.needsUpdate = true;
      lighting.value = 0.82 * fold;
    }
    return { sheet, deform, texture, material, cover: material.uniforms.cover.value };
  }
  const home = makeSheet(plate, true);
  const incoming = makeSheet(aboutPrint);
  pageScene.add(home.sheet, incoming.sheet);

  // ---- Pitch world.
  const pitch = createPitch(renderer, { phase: hero.dataset.heroPhase, small: small() });
  const pitchCamera = new THREE.PerspectiveCamera(40, width / height, 0.05, 220);
  const player = createPlayer(gltf);
  pitch.scene.add(player.group);
  // The ball on the pitch: the same crumpled sheet, at football size.
  const ballGeometry = new THREE.BufferGeometry();
  ballGeometry.setAttribute("position", new THREE.BufferAttribute(crumpled.slice(), 3));
  ballGeometry.setAttribute("uv", new THREE.BufferAttribute(path.uvs, 2));
  ballGeometry.setIndex(new THREE.BufferAttribute(path.indices, 1));
  const ballScale = BALL_RADIUS / radius;
  const ballMesh = new THREE.Mesh(ballGeometry, home.material);
  ballMesh.position.copy(centroid).multiplyScalar(-ballScale);
  ballMesh.scale.setScalar(ballScale);
  ballMesh.castShadow = true;
  ballMesh.frustumCulled = false;
  const ball = new THREE.Group();
  ball.add(ballMesh);
  pitch.scene.add(ball);

  // ---- Choreography that is fixed once the player is loaded.
  const keys = CAMERA.map(([t]) => t);
  const camPos = [0, 1, 2].map((i) => monotone(keys, CAMERA.map((k) => k[1][i])));
  const camTarget = [0, 1, 2].map((i) => monotone(keys, CAMERA.map((k) => k[2][i])));
  const camFov = monotone(keys, CAMERA.map((k) => k[3]));
  let back = 1;
  function cameraAt(t, cam, shake = 0) {
    let tx = camTarget[0](t), ty = camTarget[1](t);
    const tz = camTarget[2](t);
    // Portrait: follow him to the side for the Siuu, framed under the page.
    if (back > 1.2 && t > 8.15) { const k = ease(t, 8.15, 9.2); tx += 1.9 * k; ty += 0.85 * k; }
    cam.position.set(tx + (camPos[0](t) - tx) * back, ty + (camPos[1](t) - ty) * back, tz + (camPos[2](t) - tz) * back);
    cam.fov = camFov(t) * (back > 1 ? 1.08 : 1);
    cam.updateProjectionMatrix();
    cam.lookAt(tx, ty, tz);
    if (shake) cam.rotateZ(Math.sin(t * 61) * 0.012 * shake).rotateX(Math.sin(t * 47 + 1) * 0.008 * shake);
    cam.updateMatrixWorld();
  }
  const scratchCam = new THREE.PerspectiveCamera(40, width / height, 0.05, 220);
  const knots = [];
  const events = [];
  let lensPoint = v3();
  function plan() {
    knots.length = 0;
    for (const c of CONTACTS) { player.setTime(c.t); knots.push({ t: c.t, part: c.part, pos: player.contact(c.part, v3()) }); }
    // Where the volley meets the glass: just in front of the lens at T.lens.
    cameraAt(M.lens, scratchCam);
    const forward = v3(0, 0, -1).applyQuaternion(scratchCam.quaternion);
    lensPoint = scratchCam.position.clone().addScaledVector(forward, 0.62);
    knots.push({ t: M.lens, part: "lens", pos: lensPoint });
    // The drop: above and in front of his first touch.
    knots.unshift({ t: M.handoff, part: "drop", pos: knots[0].pos.clone().add(v3(-0.05, 1.9, -0.08)) });
    // Turf flecks: bounce, plant, strike, landing.
    events.length = 0;
    const at = (t, read) => { player.setTime(t); return read(); };
    const bounce = knots.find((k) => k.part === "ground").pos;
    events.push({ t: M.bounce, at: bounce, power: 0.55 });
    events.push({ t: 7.34, at: at(7.34, () => player.rig.bones.L_Foot.getWorldPosition(v3())), power: 0.7 });
    events.push({ t: M.strike, at: at(M.strike, () => player.rig.bones.R_Foot.getWorldPosition(v3())), power: 1.25, push: v3(0, 0, 1.6) });
    events.push({ t: 9.6, at: at(9.6, () => player.group.position.clone()), power: 1 });
    player.setTime(0);
  }
  plan();
  const flecks = createFlecks(events);
  const shock = createShockwave();
  const flare = createFlare();
  const trail = createTrail();
  pitch.scene.add(flecks, shock, flare, trail);
  const impact = createImpactPass(renderer);
  const sound = createVolleySound();

  const tmp = v3(), tmp2 = v3(), velocity = v3();
  function ballAt(t, out) {
    if (t <= knots[0].t) return out.copy(knots[0].pos);
    for (let i = 0; i < knots.length - 1; i++) {
      const a = knots[i], b = knots[i + 1];
      if (t > b.t) continue;
      const dt = b.t - a.t, s = t - a.t;
      if (b.part === "lens") {
        // The volley: straight and fast, knuckling a little.
        const u = s / dt;
        out.copy(a.pos).lerp(b.pos, u);
        out.y += Math.sin(Math.PI * u) * 0.06;
        out.x += Math.sin(u * 17) * 0.025 * (1 - u);
        return out;
      }
      velocity.subVectors(b.pos, a.pos).divideScalar(dt);
      velocity.y += 0.5 * G * dt;
      return out.copy(a.pos).addScaledVector(velocity, s).add(tmp.set(0, -0.5 * G * s * s, 0));
    }
    return out.copy(knots[knots.length - 1].pos);
  }
  const bump = (t, tc, w = 0.06) => Math.max(0, 1 - Math.abs(t - tc) / w) ** 2;

  // Page ball before the handoff, and the pitch ball's base orientation.
  const pageQ = new THREE.Quaternion(), handQ = new THREE.Quaternion(), spinQ = new THREE.Quaternion(), qa = new THREE.Quaternion();
  const euler = new THREE.Euler();
  function pageBallEuler(p) {
    return euler.set(1.4 * ease(p, P.lift, 0.17), Math.PI * (ease(p, 0.04, 0.11) + ease(p, P.lift, 0.15)) + 1.2 * ease(p, 0.12, P.handoff), -0.9 * ease(p, 0.12, P.handoff));
  }
  function spinAt(t, out) {
    // Backspin off each touch, a slow tumble, and almost none after the strike.
    const s = t - M.handoff;
    const k = t < M.strike ? s : M.strike - M.handoff + (t - M.strike) * 0.25;
    return out.setFromEuler(euler.set(k * 5.2, k * 1.3, k * 0.7));
  }

  let heroHeight, pageAspect, travel, start;
  let frame = 0, position = null, visible = false, needsRender = true, watching = false, lastT = 0;
  const aboutSlot = about.parentElement;
  const sequence = root.parentElement;
  const aboutRun = about.closest(".pass-about-run");
  const left = v3(), right = v3();
  function project(element, sheet, pageHeight, naturalTop) {
    sheet.updateMatrixWorld();
    left.set(-0.5, 0, 0).applyMatrix4(sheet.matrixWorld);
    right.set(0.5, 0, 0).applyMatrix4(sheet.matrixWorld);
    const magnification = (9 / (9 - left.z) + 9 / (9 - right.z)) / 2;
    const drawnHeight = sheet.scale.y * height / viewH * magnification;
    left.project(pageCamera);
    right.project(pageCamera);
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
    pageCamera.aspect = pitchCamera.aspect = scratchCam.aspect = width / height;
    pageCamera.updateProjectionMatrix();
    back = Math.max(1, Math.pow(1.5 / pitchCamera.aspect, 0.55));
    root.style.height = Math.round(height * (small() ? 2.4 : 3.1)) + "px";
    sequence.style.setProperty("--paper-hero-height", heroHeight + "px");
    sequence.dataset.paperReady = "";
    start = root.getBoundingClientRect().top + window.scrollY - height;
    aboutSlot.style.setProperty("--paper-about-height", about.offsetHeight + "px");
    const aboutY = (aboutRun || aboutSlot).getBoundingClientRect().top;
    travel = aboutY + window.scrollY - start;
    updateCover();
    plan();
    basePixelRatio = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(2400000 / (width * height)));
    renderer.setPixelRatio(basePixelRatio * governor.scale);
    renderer.setSize(width, height, false);
    needsRender = true;
    requestPaint();
  }

  const ndc = v3(), centre = v3(), offset = v3(), impactUv = new THREE.Vector2(0.5, 0.5);
  /** Place a page-world sheet so its crumpled centre is at `c` (page world). */
  function placeBall(sheet, c, size, quaternion, fold = 1) {
    sheet.scale.set(size, size, size);
    sheet.quaternion.copy(quaternion);
    // The sheet's own centre moves as it folds: flat at 0, crumpled at 1.
    offset.copy(pivot.lerpVectors(flatCentroid, centroid, fold)).multiplyScalar(size).applyQuaternion(quaternion);
    sheet.position.copy(c).sub(offset);
  }
  /** Page-world centre and size that look exactly like the pitch ball at `t`. */
  function matchPage(worldPos, t, z, outCentre) {
    cameraAt(t, scratchCam);
    ndc.copy(worldPos).project(scratchCam);
    const depth = tmp2.copy(worldPos).applyMatrix4(scratchCam.matrixWorldInverse).z * -1;
    const apparent = BALL_RADIUS / (depth * Math.tan(THREE.MathUtils.degToRad(scratchCam.fov / 2)));
    const d = 9 - z, half = d * Math.tan(THREE.MathUtils.degToRad(18));
    outCentre.set(ndc.x * half * pageCamera.aspect, ndc.y * half, z);
    return apparent * half / radius; // sheet width giving the same apparent radius
  }

  function pose(p, distance, now) {
    const t = clock(p);
    const time = now / 1000;
    // Pitch camera, with shake after the strike and at the glass.
    const shake = t > M.strike ? Math.max(0, 1 - (t - M.strike) / 0.7) * 0.8 + bump(t, M.lens, 0.12) * 1.4 : 0;
    cameraAt(t, pitchCamera, shake);
    player.setTime(t);

    // Floodlights strike with a flicker as the page lifts; the stadium dims
    // once the ball is on the glass.
    const strikeOn = ease(p, 0.004, 0.05);
    const flicker = p < 0.05 ? 1 - 0.35 * (Math.sin(p * 900) > 0.6 ? 1 : 0) * (1 - strikeOn) : 1;
    let flash = 0;
    for (const k of knots) if (t >= k.t && k.part !== "drop" && k.part !== "lens") flash += Math.exp(-(t - k.t) * 5) * (k.part === "R_volley" ? 2.5 : 1);
    pitch.update({ lights: strikeOn * flicker, flash: Math.min(2.5, flash), time, dim: 1 - 0.55 * ease(p, P.lens, 0.92),
      focal: height / (2 * Math.tan(THREE.MathUtils.degToRad(pitchCamera.fov / 2))) });

    // Effects.
    flecks.material.uniforms.time.value = t;
    flecks.material.uniforms.scale.value = height * 0.012;
    shock.visible = t > M.strike && t < M.strike + 0.4;
    if (shock.visible) {
      const age = (t - M.strike) / 0.4;
      shock.material.uniforms.age.value = age;
      shock.position.set(knots.find((k) => k.part === "R_volley").pos.x, 0.012, knots.find((k) => k.part === "R_volley").pos.z);
      shock.scale.setScalar(3.4);
    }
    const strikeAt = knots.find((k) => k.part === "R_volley").pos;
    flare.position.copy(strikeAt);
    flare.scale.set(1.6, 0.6, 1);
    flare.material.uniforms.power.value = bump(t, M.strike + 0.02, 0.09) * 1.3;

    // The ball.
    const onPitch = p >= P.handoff && p < P.lens;
    ball.visible = onPitch;
    home.sheet.visible = p >= P.lift && p < P.handoff;
    incoming.sheet.visible = p >= P.lens && p < ABOUT_EDGE;
    if (onPitch || home.sheet.visible) {
      // Orientation is carried across the handoff: pitch = camera · page.
      cameraAt(M.handoff, scratchCam);
      handQ.copy(scratchCam.quaternion).multiply(pageQ.setFromEuler(pageBallEuler(P.handoff)));
    }
    if (onPitch) {
      ballAt(t, ball.position);
      ball.quaternion.copy(handQ).multiply(spinAt(t, spinQ));
      // Squash on each touch, stretch along the volley.
      let squash = 0;
      for (const k of knots) if (k.part !== "drop" && k.part !== "lens") squash = Math.max(squash, bump(t, k.t));
      const s = 1 - 0.16 * squash;
      ball.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
      ballMesh.material = t >= M.swap ? incoming.material : home.material;
      // Motion streak behind the volley.
      const flying = t > M.strike + 0.01;
      trail.visible = flying;
      if (flying) {
        ballAt(Math.max(M.strike, t - 0.12), tmp2);
        trail.stretch(tmp2, ball.position, BALL_RADIUS * 1.5, pitchCamera);
        trail.material.uniforms.power.value = 0.55 * (1 - ease(t, M.lens - 0.1, M.lens));
      }
    } else trail.visible = false;

    // Page world: the hero lifts and crumples, then falls into the match.
    if (home.sheet.visible) {
      const lift = ease(p, 0, P.lift), fold = ease(p, P.lift, 0.155), drop = ease(p, 0.13, P.handoff);
      home.deform(fold);
      const z = 1.65, perspective = (9 - z) / 9;
      const sizeA = perspective * mix(viewW * (1 - 0.49 * lift), 1.32, ease(p, P.lift, 0.16));
      const follow = distance * Math.exp(-Math.max(distance, 0) / (travel * 0.045)) * viewH / height;
      const cy = mix((viewW * pageAspect - viewH) / 2, 0.18, lift) + follow;
      pageQ.setFromEuler(pageBallEuler(p));
      // The match state: the pitch ball's projected place at the handoff.
      const target = knots[0].pos;
      const sizeB = matchPage(target, M.handoff, 1.2, centre);
      if (drop > 0) {
        // Blend centre and size towards the match state (positions by centre).
        const sizeNow = mix(sizeA, sizeB, drop);
        const c0 = tmp.set(0, cy * perspective, z);
        placeBall(home.sheet, c0.lerp(centre, drop), sizeNow, pageQ, fold);
        home.sheet.scale.y = sizeNow * mix(mix(pageAspect, 1, fold), 1, drop);
      } else {
        home.sheet.scale.set(sizeA, sizeA * mix(pageAspect, 1, fold), sizeA);
        home.sheet.quaternion.copy(pageQ);
        home.sheet.position.set(0, cy * perspective, z);
      }
    }

    // Back to the page world at the glass: pressed flat, then unfolding.
    if (incoming.sheet.visible || p >= ABOUT_EDGE) {
      cameraAt(M.lens, scratchCam);
      const z = 1.5, depth = (9 - z) / 9;
      const sizeG = matchPage(lensPoint, M.lens, z, centre);
      ndc.copy(lensPoint).project(scratchCam);
      impactUv.set(ndc.x * 0.5 + 0.5, ndc.y * 0.5 + 0.5);
      const ballQ = qa.copy(handQ).multiply(spinAt(M.lens, spinQ));
      const relative = pageQ.copy(scratchCam.quaternion).invert().multiply(ballQ);
      const settle = ease(p, P.lens, P.pressed + 0.01);
      relative.slerp(new THREE.Quaternion(), settle);
      const press = ease(p, P.lens + 0.006, P.pressed + 0.02);
      const open = ease(p, 0.8, P.open);
      incoming.deform(1 - open);
      const hold = mix(sizeG * (1 + 0.25 * press), viewW * 0.52 * depth, ease(p, P.lens + 0.01, 0.9));
      const size = mix(hold, viewW * depth, ease(p, 0.945, 0.99));
      const approachY = -viewH * 0.07 * (1 - ease(p, 0.945, 0.99));
      // On a portrait screen the page waits higher, leaving the celebration below it.
      const lift = back > 1.2 ? viewH * 0.27 * depth * (1 - ease(p, 0.945, 0.99)) : 0;
      const c = tmp.copy(centre).lerp(tmp2.set(0, approachY * depth + lift, z), ease(p, P.pressed, 0.93));
      placeBall(incoming.sheet, c, size, relative, 1 - open);
      incoming.sheet.scale.set(size, size * mix(1, height / width, open), size * mix(1, 0.32, press));
    }
    return t;
  }

  function paint(now = performance.now()) {
    frame = 0;
    const distance = window.scrollY - start;
    const target = THREE.MathUtils.clamp(distance / travel, 0, 1);
    const active = target > 0 && target < 1;
    if (active !== visible) {
      visible = active;
      hero.inert = about.inert = active;
      canvas.toggleAttribute("data-visible", active);
      document.documentElement.classList.toggle("paper-in-view", active);
      if (active) requestPaint();
    }
    if (target > 0.5 && !about.hasAttribute("data-paper-arrived")) about.setAttribute("data-paper-arrived", "");
    position = target;
    const liveHome = active && position < P.lift;
    const liveAbout = active && position >= ABOUT_EDGE;
    hero.toggleAttribute("data-paper-front", liveHome);
    aboutSlot.toggleAttribute("data-holds-paper", liveAbout);
    about.toggleAttribute("data-paper-front", liveAbout);
    if (!liveHome) hero.style.removeProperty("transform");
    if (!liveAbout) about.style.removeProperty("transform");
    if (!active && !needsRender) return;
    const t = pose(position, distance, now);
    if (liveHome) {
      // The live hero follows the sheet exactly as in the paper transition.
      const lift = ease(position, 0, P.lift), z = 1.65, perspective = (9 - z) / 9;
      const follow = distance * Math.exp(-Math.max(distance, 0) / (travel * 0.045)) * viewH / height;
      const sizeA = perspective * viewW * (1 - 0.49 * lift);
      home.sheet.scale.set(sizeA, sizeA * pageAspect, sizeA);
      home.sheet.quaternion.setFromEuler(pageBallEuler(position));
      home.sheet.position.set(0, mix((viewW * pageAspect - viewH) / 2, 0.18, lift) * perspective + follow * perspective, z);
      project(hero, home.sheet, heroHeight, height - heroHeight);
    }
    if (liveAbout) project(about, incoming.sheet, height, 0);

    // Foley, forwards only, for small steps (not jumps or reverse scrubs).
    if (t > lastT && t - lastT < 0.6) {
      for (const k of knots) if (lastT < k.t && t >= k.t) {
        if (k.part === "R_volley") sound.play("thwack");
        else if (k.part === "lens") sound.play("glass");
        else if (k.part !== "drop") sound.play("tap", k.part === "ground" ? 0.6 : 1);
      }
      if (lastT < 9.6 && t >= 9.6) sound.play("crowd");
    }
    lastT = t;

    // Draw: the pitch (through the glass pass around the impact), then paper.
    const glass = position > P.lens - 0.003 && position < 0.88;
    if (glass) {
      const u = impact.uniforms;
      u.center.value.copy(impactUv);
      u.age.value = ease(position, P.lens, 0.86);
      u.crack.value = position < P.lens ? 0 : 1 - ease(position, 0.81, 0.87);
      u.flash.value = position < P.lens ? 0 : 1 - ease(position, P.lens, P.lens + 0.014);
      u.dim.value = 1;
      impact.render(pitch.scene, pitchCamera);
    } else {
      renderer.render(pitch.scene, pitchCamera);
    }
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(pageScene, pageCamera);
    renderer.autoClear = true;
    governor.tick();
    needsRender = false;
    // Dust, crowd and breathing keep moving while the scene is on screen.
    if (active && watching) requestPaint();
  }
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
  const observer = new IntersectionObserver(([entry]) => observeScroll(entry.isIntersecting), { rootMargin: "110% 0px" });
  observer.observe(root);
  canvas.addEventListener("webglcontextlost", onLoss);
  const sizes = new ResizeObserver(measure);
  sizes.observe(hero);
  sizes.observe(about);
  window.addEventListener("resize", measure);
  measure();
  // Upload textures and compile every program before the runway is reached.
  for (const face of [home, incoming]) renderer.initTexture(face.texture);
  renderer.initTexture(plateInk);
  cameraAt(0, pitchCamera);
  renderer.compile(pitch.scene, pitchCamera);
  renderer.compile(pageScene, pageCamera);
  requestPaint();

  function updatePlate(next) {
    if (home.texture.image === next) return;
    home.texture.image = next;
    home.texture.needsUpdate = true;
    updateCover();
    needsRender = true;
    requestPaint();
  }
  function setPhase() {
    needsRender = true;
    requestPaint();
  }
  function dispose() {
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
    sound.dispose();
    impact.dispose();
    player.dispose();
    pitch.dispose();
    for (const o of [flecks, shock, flare, trail]) { o.geometry.dispose(); o.material.dispose(); }
    for (const face of [home, incoming]) { face.sheet.geometry.dispose(); face.material.dispose(); face.texture.dispose(); }
    ballGeometry.dispose();
    plateInk.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }
  return { dispose, updatePlate, setPhase };
}
