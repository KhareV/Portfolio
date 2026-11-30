"use client";

// WebGL half of the winter intro (loaded on demand by WinterIntro).
//
// The camera rides the demo's route between `ROUTE_START` and `ROUTE_END`,
// driven by the scroll target WinterIntro writes into `driver`. At the end of
// the restaurant's service tunnel, where the demo hangs its paper pirate
// canvas, a portal is cut out of the canvas: it writes transparent pixels, so
// the live home page underneath shows through the tunnel's opening and grows
// with it until it fills the screen.
import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera, useGLTF, useProgress } from "@react-three/drei";
import WinterField from "./WinterField";
import { buildSky, loadSkyFaces } from "./skyTextures";
import { collectSceneTextures, streamTextures } from "../../lib/textureStreamer";
import Restaurant from "./Restaurant";
import {
  ARRIVAL,
  ARRIVAL_FOCUS_PROGRESS,
  MOUSE_LERP,
  PORTAL_CORNERS,
  POSITION_LERP,
  PROGRESS_LERP,
  RESTAURANT_MODEL,
  ROTATION_SLERP,
  ROUTE_REVEAL,
  ROUTE_TUNNEL_END,
  SKY_FACES,
  WINTER_MODEL,
  cameraCurve,
  frameFactor,
  getRouteRotation,
} from "./introRoute";

// The paper's visibility in the demo; before that it could peek over the hills.
const PORTAL_RANGE = [ARRIVAL.pageFrom, 0.99];

const portalGeometry = () => {
  const geometry = new THREE.BufferGeometry().setFromPoints(PORTAL_CORNERS);
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeBoundingSphere();
  return geometry;
};

// Writes rgba(0, 0, 0, 0) without blending: with the premultiplied-alpha
// canvas those pixels are fully see-through. Depth-tested like any opaque
// surface, so the tunnel walls in front of it still hide it.
const portalMaterial = () =>
  new THREE.ShaderMaterial({
    vertexShader:
      "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "void main() { gl_FragColor = vec4(0.0); }",
    blending: THREE.NoBlending,
    side: THREE.DoubleSide,
  });

function HomePortal({ driver }) {
  const meshRef = useRef(null);
  const geometry = useMemo(() => portalGeometry(), []);
  const material = useMemo(() => portalMaterial(), []);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(() => {
    if (!meshRef.current) return;
    const progress = driver.progress;
    meshRef.current.visible =
      progress >= PORTAL_RANGE[0] && progress <= PORTAL_RANGE[1];
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      material={material}
      frustumCulled={false}
    />
  );
}

// Scratch objects for the rig (no per-frame allocation).
const routePoint = new THREE.Vector3();
const focusPoint = new THREE.Vector3();
const ARRIVAL_FOCUS = cameraCurve.getPoint(ARRIVAL_FOCUS_PROGRESS);
const routeRotation = new THREE.Quaternion();
const projected = PORTAL_CORNERS.map(() => new THREE.Vector3());
const SCREEN_CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

// True when the portal quad covers the whole viewport.
const portalCoversView = (camera) => {
  for (let index = 0; index < PORTAL_CORNERS.length; index += 1) {
    projected[index].copy(PORTAL_CORNERS[index]).project(camera);
    // A corner behind the camera projects mirrored; not covering yet.
    if (projected[index].z > 1 || projected[index].z < -1) return false;
  }
  let sign = 0;
  for (const [x, y] of SCREEN_CORNERS) {
    for (let index = 0; index < 4; index += 1) {
      const a = projected[index];
      const b = projected[(index + 1) % 4];
      const cross = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
      const side = Math.sign(cross);
      if (side === 0) continue;
      if (sign === 0) sign = side;
      else if (side !== sign) return false;
    }
  }
  return true;
};

// Camera rig: the demo's camera group (route position + slerped orientation)
// with the camera inside it drifting toward the mouse.
function RouteRig({ driver }) {
  const groupRef = useRef(null);
  const cameraRef = useRef(null);
  // Starts wherever the route currently is: the snow field on the first
  // visit, the end of the tunnel when the scene is rebuilt for a walk back.
  const orientation = useMemo(
    () => getRouteRotation(driver.progress, new THREE.Quaternion()),
    [driver],
  );

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    cameraCurve.getPoint(driver.progress, group.position);
    group.quaternion.copy(orientation);
  }, [driver, orientation]);

  useFrame((state, delta) => {
    const group = groupRef.current;
    const camera = cameraRef.current;
    if (!group || !camera) return;

    const target = Math.min(driver.max, Math.max(driver.min, driver.target));
    driver.target = target;
    // A softer glide through the arrival.
    const glide =
      Math.max(driver.progress, target) >= ARRIVAL.start
        ? ARRIVAL.progressLerp
        : PROGRESS_LERP;
    let progress = THREE.MathUtils.lerp(
      driver.progress,
      target,
      frameFactor(glide, delta),
    );
    if (Math.abs(target - progress) < 1e-6) progress = target;
    driver.progress = progress;

    cameraCurve.getPoint(progress, routePoint);
    group.position.lerp(routePoint, frameFactor(POSITION_LERP, delta));

    getRouteRotation(progress, routeRotation);
    orientation.slerp(routeRotation, frameFactor(ROTATION_SLERP, delta));
    group.quaternion.copy(orientation);

    const mouseFactor = frameFactor(MOUSE_LERP, delta);
    camera.position.x = THREE.MathUtils.lerp(
      camera.position.x,
      driver.mouse.positionX,
      mouseFactor,
    );
    camera.position.y = THREE.MathUtils.lerp(
      camera.position.y,
      -driver.mouse.positionY,
      mouseFactor,
    );
    camera.position.z = 0;
    camera.rotation.x = THREE.MathUtils.lerp(
      camera.rotation.x,
      -driver.mouse.rotationX,
      mouseFactor,
    );
    camera.rotation.y = THREE.MathUtils.lerp(
      camera.rotation.y,
      -driver.mouse.rotationY,
      mouseFactor,
    );

    if (progress >= ROUTE_REVEAL) driver.reveal();

    group.updateMatrixWorld();
    // Hand over only while heading out: right after walking back in from the
    // page the camera is still past the tunnel's end for a few frames.
    if (
      target >= ROUTE_TUNNEL_END &&
      progress >= ROUTE_TUNNEL_END &&
      portalCoversView(camera)
    ) {
      driver.handOff();
    }

    // Where the camera is heading (the tunnel's exit), on screen: the home
    // page grows around this point during the arrival.
    if (progress >= ARRIVAL.pageFrom) {
      focusPoint.copy(ARRIVAL_FOCUS).project(camera);
      if (focusPoint.z < 1) {
        driver.focus.x = THREE.MathUtils.clamp((focusPoint.x + 1) / 2, 0, 1);
        driver.focus.y = THREE.MathUtils.clamp((1 - focusPoint.y) / 2, 0, 1);
      }
    }

    driver.frame(progress);
  }, -1);

  return (
    <group ref={groupRef}>
      <PerspectiveCamera ref={cameraRef} makeDefault fov={45} />
    </group>
  );
}

// Gets the scene ready to draw without blocking the page, then signals once a
// few finished frames are on screen, so the loading screen lifts onto a
// complete picture:
//   1. the sky: decoded off the main thread, lighting pre-filtered small;
//   2. every shader compiled (in parallel where the browser can);
//   3. every texture streamed to the GPU in small tiles, a few per frame.
// Nothing is drawn before that (the canvas loop is held), so three.js never
// falls back to uploading a texture in one blocking call.
const READY_AFTER_FRAMES = 3;

function WarmUp({ skyFaces, onWarm, onStreamProgress, onReady }) {
  const { gl, scene, camera } = useThree();
  // null until warm, then counts the frames drawn since; -1 once signalled.
  const framesRef = useRef(null);

  useEffect(() => {
    const abort = new AbortController();
    let sky = null;

    const warm = async () => {
      sky = await buildSky(gl, await skyFaces);
      if (abort.signal.aborted) return;
      scene.background = sky.background;
      scene.backgroundRotation.set(0, Math.PI / 2, 0);
      scene.environment = sky.environment;

      // Compile with everything visible: the hidden restaurant and portal too.
      const visibility = [];
      scene.traverse((object) => {
        visibility.push([object, object.visible]);
        object.visible = true;
      });
      try {
        await (typeof gl.compileAsync === "function"
          ? gl.compileAsync(scene, camera)
          : Promise.resolve(gl.compile(scene, camera)));
      } catch {
        // a failed program shows up (and is reported) on first draw instead
      } finally {
        for (const [object, visible] of visibility) object.visible = visible;
      }
      if (abort.signal.aborted) return;

      await streamTextures(gl, collectSceneTextures(scene), {
        signal: abort.signal,
        onProgress: onStreamProgress,
      });
      if (abort.signal.aborted) return;
      framesRef.current = 0;
      onWarm();
    };

    warm().catch((error) => {
      if (error?.name !== "AbortError") throw error;
    });

    return () => {
      abort.abort();
      if (sky) {
        if (scene.background === sky.background) scene.background = null;
        if (scene.environment === sky.environment) scene.environment = null;
        sky.dispose();
      }
    };
  }, [gl, scene, camera, skyFaces, onWarm, onStreamProgress]);

  useFrame(() => {
    if (framesRef.current === null || framesRef.current < 0) return;
    framesRef.current += 1;
    if (framesRef.current >= READY_AFTER_FRAMES) {
      framesRef.current = -1;
      onReady();
    }
  });

  return null;
}

function IntroScene({ driver, skyFaces, onWarm, onStreamProgress, onReady }) {
  return (
    <>
      <RouteRig driver={driver} />
      <Suspense fallback={null}>
        <WinterField driver={driver} />
        <Restaurant driver={driver} />
        <HomePortal driver={driver} />
        <WarmUp
          skyFaces={skyFaces}
          onWarm={onWarm}
          onStreamProgress={onStreamProgress}
          onReady={onReady}
        />
      </Suspense>
    </>
  );
}

// Downloads (three's default loading manager) are most of the wait; streaming
// the textures to the GPU is the last stretch.
const DOWNLOAD_SHARE = 85;

// drei's `progress` restarts from 0 whenever a new batch of files starts
// after the previous one finished (the models, then the textures they
// reference), which sent the loading meter from 72% back to 0%. three.js's
// own counts are cumulative: report loaded / total, and never go backwards
// when newly discovered files grow the total.
function ProgressReporter({ onProgress }) {
  const loaded = useProgress((state) => state.loaded);
  const total = useProgress((state) => state.total);
  const peak = useRef(0);
  useEffect(() => {
    if (!total) return;
    peak.current = Math.max(peak.current, (loaded / total) * 100);
    onProgress(peak.current);
  }, [onProgress, loaded, total]);
  return null;
}

export default function IntroCanvas({
  driver,
  paused = false,
  onReady,
  onProgress,
}) {
  // Sky download and decode start right away, alongside the models.
  const skyFaces = useMemo(() => loadSkyFaces(SKY_FACES), []);
  const [warm, setWarm] = useState(false);
  const downloadRef = useRef(0);
  const streamRef = useRef(0);

  const report = useCallback(() => {
    onProgress?.(
      (downloadRef.current / 100) * DOWNLOAD_SHARE +
        streamRef.current * (100 - DOWNLOAD_SHARE),
    );
  }, [onProgress]);
  const handleDownload = useCallback(
    (value) => {
      downloadRef.current = value;
      report();
    },
    [report],
  );
  const handleStream = useCallback(
    (value) => {
      streamRef.current = value;
      report();
    },
    [report],
  );
  const handleWarm = useCallback(() => setWarm(true), []);

  // Free the intro's geometry and textures when the scene is torn down (the
  // visitor went far enough down the page to need the GPU).
  useEffect(
    () => () => {
      useGLTF.clear(WINTER_MODEL);
      useGLTF.clear(RESTAURANT_MODEL);
      skyFaces
        .then((faces) => faces.forEach((face) => face.close?.()))
        .catch(() => {});
    },
    [skyFaces],
  );

  return (
    <>
      <ProgressReporter onProgress={handleDownload} />
      <Canvas
        className="winter-intro__canvas"
        // Held until the scene is warm, and parked behind the home page after
        // the hand-off: nothing is drawn until the visitor walks back in.
        frameloop={paused || !warm ? "never" : "always"}
        flat
        dpr={[1, 2]}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        }}
        aria-hidden="true"
      >
        <IntroScene
          driver={driver}
          skyFaces={skyFaces}
          onWarm={handleWarm}
          onStreamProgress={handleStream}
          onReady={onReady}
        />
      </Canvas>
    </>
  );
}
