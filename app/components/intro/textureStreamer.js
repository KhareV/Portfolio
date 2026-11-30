// Uploads textures to the GPU a few tiles per frame instead of all at once.
//
// three.js uploads a texture in a single texSubImage2D call the first time it
// is used; for the intro's 4K and 2K baked textures and its 2K sky cube that
// is over a second of blocked main thread in a handful of long tasks (the
// page cannot respond, the cursor freezes). Here each texture's storage is
// allocated by three.js itself without data (`source.dataReady = false`, so
// three.js records it as uploaded and never uploads it again), then its pixels
// are copied in 512x512 tiles within a per-frame time budget, and its mipmaps
// are generated once the last tile is in.
import * as THREE from "three";

const TILE = 512;
const FRAME_BUDGET_MS = 4;

const textureTarget = (gl, texture) =>
  texture.isCubeTexture ? gl.TEXTURE_CUBE_MAP : gl.TEXTURE_2D;

const needsMipmaps = (texture) =>
  texture.generateMipmaps &&
  texture.minFilter !== THREE.NearestFilter &&
  texture.minFilter !== THREE.LinearFilter;

/** Every texture a scene will sample: material maps and the background. */
export const collectSceneTextures = (scene) => {
  const textures = new Set();
  const add = (value) => {
    if (value && value.isTexture && !value.isRenderTargetTexture)
      textures.add(value);
  };
  add(scene.background);
  scene.traverse((object) => {
    if (!object.isMesh && !object.isLine && !object.isPoints) return;
    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];
    for (const material of materials) {
      if (!material) continue;
      for (const value of Object.values(material)) add(value);
    }
  });
  return [...textures];
};

/**
 * Streams `textures` to the GPU through `renderer`. Resolves when every
 * texture is resident. Textures three.js has already uploaded are skipped.
 */
export function streamTextures(
  renderer,
  textures,
  { budgetMs = FRAME_BUDGET_MS, signal, onProgress } = {},
) {
  const gl = renderer.getContext();
  const { state, properties } = renderer;
  const seenSources = new Set();
  const jobs = [];

  for (const texture of textures) {
    const { source } = texture;
    if (seenSources.has(source)) continue;
    seenSources.add(source);
    const textureProps = properties.get(texture);
    if (textureProps.__webglTexture !== undefined) continue; // already resident

    const faces = texture.isCubeTexture ? texture.image : [texture.image];
    if (!faces.length || faces.some((image) => !image || !image.width)) {
      renderer.initTexture(texture); // nothing to tile (data textures etc.)
      continue;
    }

    // Allocation only: storage, sampling parameters, version bookkeeping.
    source.dataReady = false;
    renderer.initTexture(texture);
    source.dataReady = true;

    const tiles = [];
    faces.forEach((image, face) => {
      for (let y = 0; y < image.height; y += TILE) {
        for (let x = 0; x < image.width; x += TILE) {
          tiles.push({
            face,
            image,
            x,
            y,
            w: Math.min(TILE, image.width - x),
            h: Math.min(TILE, image.height - y),
          });
        }
      }
    });
    jobs.push({ texture, tiles, next: 0 });
  }

  const total = jobs.reduce((sum, job) => sum + job.tiles.length, 0);
  let uploaded = 0;
  if (!jobs.length) {
    onProgress?.(1);
    return Promise.resolve();
  }

  const uploadTile = (job, tile) => {
    const { texture } = job;
    const target = textureTarget(gl, texture);
    const glTexture = properties.get(texture).__webglTexture;
    state.bindTexture(target, glTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, texture.flipY);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, texture.premultiplyAlpha);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, texture.unpackAlignment);
    // three.js converts nothing for sRGB sources in an sRGB working space.
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, tile.image.width);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, tile.x);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, tile.y);
    const faceTarget = texture.isCubeTexture
      ? gl.TEXTURE_CUBE_MAP_POSITIVE_X + tile.face
      : gl.TEXTURE_2D;
    gl.texSubImage2D(
      faceTarget,
      0,
      tile.x,
      tile.y,
      tile.w,
      tile.h,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      tile.image,
    );
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  };

  const finish = (job) => {
    const { texture } = job;
    if (needsMipmaps(texture)) {
      const target = textureTarget(gl, texture);
      state.bindTexture(target, properties.get(texture).__webglTexture);
      gl.generateMipmap(target);
    }
  };

  return new Promise((resolve, reject) => {
    let index = 0;
    const step = () => {
      if (signal?.aborted) {
        reject(new DOMException("aborted", "AbortError"));
        return;
      }
      const started = performance.now();
      try {
        while (index < jobs.length && performance.now() - started < budgetMs) {
          const job = jobs[index];
          uploadTile(job, job.tiles[job.next]);
          job.next += 1;
          uploaded += 1;
          if (job.next >= job.tiles.length) {
            finish(job);
            index += 1;
          }
        }
      } finally {
        state.unbindTexture();
      }
      onProgress?.(uploaded / total);
      if (index < jobs.length) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}
