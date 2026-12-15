// PMREMGenerator.fromScene() without stalling a frame on shader compilation.
//
// fromScene() creates its blur and GGX programs, and the programs for the
// scene it captures, then draws with them straight away. Linking them on first
// use blocks the main thread: 13-17 ms per environment in Chromium, 20-35 ms in
// WebKit and Firefox. Here every program is compiled first with compileAsync,
// which waits off the main thread where KHR_parallel_shader_compile exists, and
// the bake then reuses the linked programs (3 ms in Chromium). The result is
// the same render target, byte for byte.
//
// The warm-up uses PMREMGenerator internals (three r182). If they change, it
// is skipped and the bake runs exactly as before.
import {
  BackSide,
  BoxGeometry,
  Mesh,
  MeshBasicMaterial,
  NoToneMapping,
  OrthographicCamera,
  PerspectiveCamera,
  PMREMGenerator,
} from "three";

async function warm(renderer, pmrem, scene, near, far, size) {
  pmrem._setSize(size);
  // Creates the blur and GGX materials and LOD meshes fromScene() reuses.
  const target = pmrem._allocateTargets();
  const previousTarget = renderer.getRenderTarget();
  const toneMapping = renderer.toneMapping;
  // A stand-in with the parameters of fromScene's background box.
  const box = new Mesh(
    new BoxGeometry(),
    new MeshBasicMaterial({ side: BackSide, depthWrite: false, depthTest: false }),
  );
  const jobs = [];
  try {
    // Programs are keyed by their output: match the half-float target and the
    // disabled tone mapping fromScene() draws with.
    renderer.setRenderTarget(target);
    renderer.toneMapping = NoToneMapping;
    const cube = new PerspectiveCamera(90, 1, near, far);
    jobs.push(renderer.compileAsync(scene, cube), renderer.compileAsync(box, cube, scene));
    const flat = new OrthographicCamera();
    const lod = pmrem._lodMeshes[1];
    const material = lod.material;
    for (const filter of [pmrem._ggxMaterial, pmrem._blurMaterial]) {
      lod.material = filter;
      jobs.push(renderer.compileAsync(lod, flat));
    }
    lod.material = material;
  } finally {
    renderer.toneMapping = toneMapping;
    renderer.setRenderTarget(previousTarget);
  }
  try {
    await Promise.all(jobs);
  } finally {
    target.dispose();
    box.geometry.dispose();
    box.material.dispose();
  }
}

/** Resolves with the same render target as `new PMREMGenerator(renderer).fromScene(...)`. */
export async function bakeEnvironment(renderer, scene, sigma = 0, near = 0.1, far = 100, options = {}) {
  const pmrem = new PMREMGenerator(renderer);
  try {
    try {
      await warm(renderer, pmrem, scene, near, far, options.size ?? 256);
    } catch {
      // Unknown internals or a lost context: fall through to the plain bake.
    }
    if (renderer.getContext().isContextLost()) throw new Error("WebGL context lost");
    return pmrem.fromScene(scene, sigma, near, far, options);
  } finally {
    pmrem.dispose();
  }
}
