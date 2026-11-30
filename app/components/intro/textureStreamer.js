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
//
// Each tile is uploaded from its own 512px ImageBitmap, cropped off the main
// thread ahead of the uploader. Uploading a sub-rectangle of the full image
// instead (UNPACK_SKIP_PIXELS / ROW_LENGTH) costs Safari a read of the whole
// image on every call: ~20 ms per tile for a 4K texture, ~90 ms frames for ten
// seconds of loading, and Safari freezes the loading screen's worker canvas
// whenever the page's main thread is that busy. Cropped tiles cost ~1 ms each
// in Safari and the same pixels reach the GPU. That sub-rectangle upload stays
// as the fallback for engines that cannot crop.
import * as THREE from "three";

const TILE = 512;
const FRAME_BUDGET_MS = 4;
// Tiles cropped ahead of the uploader (each holds 1 MB until it is uploaded).
const PREFETCH = 8;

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

const canCrop = () => typeof createImageBitmap === "function";

// The pixels WebGL would take from `image` for this texture, as an ImageBitmap
// tiles can be cropped from. An ImageBitmap already carries its orientation
// and alpha (WebGL ignores the unpack flags for it), so it is used as is; an
// <img> or canvas (Safari's glTF textures) is converted once, applying the
// same flip and premultiplication the unpack flags would, and no colour
// conversion (UNPACK_COLORSPACE_CONVERSION_WEBGL = NONE). Null: no cropping.
const croppableSource = async (texture, image) => {
  if (typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap) {
    return { bitmap: image, owned: false };
  }
  try {
    const bitmap = await createImageBitmap(image, {
      imageOrientation: texture.flipY ? "flipY" : "none",
      premultiplyAlpha: texture.premultiplyAlpha ? "premultiply" : "none",
      colorSpaceConversion: "none",
    });
    return { bitmap, owned: true };
  } catch {
    return null;
  }
};

const CROP_OPTIONS = {
  imageOrientation: "none",
  premultiplyAlpha: "none",
  colorSpaceConversion: "none",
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
    jobs.push({ texture, faces, tiles, uploaded: 0 });
  }

  const total = jobs.reduce((sum, job) => sum + job.tiles.length, 0);
  let uploaded = 0;
  if (!jobs.length) {
    onProgress?.(1);
    return Promise.resolve();
  }

  const bind = (texture) => {
    const target = textureTarget(gl, texture);
    state.bindTexture(target, properties.get(texture).__webglTexture);
    return texture.isCubeTexture
      ? (face) => gl.TEXTURE_CUBE_MAP_POSITIVE_X + face
      : () => gl.TEXTURE_2D;
  };

  // A cropped tile: its orientation and alpha are already final.
  const uploadBitmap = (texture, tile, bitmap) => {
    const faceTarget = bind(texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, texture.unpackAlignment);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texSubImage2D(
      faceTarget(tile.face),
      0,
      tile.x,
      tile.y,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      bitmap,
    );
  };

  // Fallback: the tile as a sub-rectangle of the whole image.
  const uploadRegion = (texture, tile) => {
    const faceTarget = bind(texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, texture.flipY);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, texture.premultiplyAlpha);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, texture.unpackAlignment);
    // three.js converts nothing for sRGB sources in an sRGB working space.
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, tile.image.width);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, tile.x);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, tile.y);
    gl.texSubImage2D(
      faceTarget(tile.face),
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

  // Producer: crops tiles in upload order, at most PREFETCH ahead.
  const ready = [];
  let resumeProducer = null;
  let stopped = false;
  const owned = new Set();

  const produce = async () => {
    for (const job of jobs) {
      const sources = canCrop()
        ? await Promise.all(
            job.faces.map((image) => croppableSource(job.texture, image)),
          )
        : job.faces.map(() => null);
      for (const source of sources) if (source?.owned) owned.add(source.bitmap);
      for (const tile of job.tiles) {
        while (ready.length >= PREFETCH && !stopped) {
          await new Promise((resolve) => {
            resumeProducer = resolve;
          });
        }
        if (stopped) break;
        const source = sources[tile.face];
        let bitmap = null;
        if (source) {
          try {
            bitmap = await createImageBitmap(
              source.bitmap,
              tile.x,
              tile.y,
              tile.w,
              tile.h,
              CROP_OPTIONS,
            );
          } catch {
            bitmap = null;
          }
        }
        if (stopped) {
          bitmap?.close();
          break;
        }
        ready.push({ job, tile, bitmap });
      }
      // Every tile is its own copy now: the converted image can go.
      for (const source of sources) {
        if (source?.owned) {
          source.bitmap.close();
          owned.delete(source.bitmap);
        }
      }
      if (stopped) return;
    }
  };

  const stop = () => {
    stopped = true;
    resumeProducer?.();
    for (const item of ready.splice(0)) item.bitmap?.close();
    for (const bitmap of owned) bitmap.close();
    owned.clear();
  };

  return new Promise((resolve, reject) => {
    produce().catch(() => {
      // Cropping broke down mid-way: the uploader falls back per tile below.
      stopped = true;
    });

    let fallbackJob = 0;
    const consume = (item) => {
      const { job, tile, bitmap } = item;
      if (bitmap) {
        uploadBitmap(job.texture, tile, bitmap);
        bitmap.close();
      } else {
        uploadRegion(job.texture, tile);
      }
      job.uploaded += 1;
      uploaded += 1;
      if (job.uploaded >= job.tiles.length) finish(job);
    };

    const step = () => {
      if (signal?.aborted) {
        stop();
        reject(new DOMException("aborted", "AbortError"));
        return;
      }
      const started = performance.now();
      try {
        while (uploaded < total && performance.now() - started < budgetMs) {
          if (ready.length) {
            consume(ready.shift());
            if (ready.length < PREFETCH) {
              resumeProducer?.();
              resumeProducer = null;
            }
            continue;
          }
          if (!stopped) break; // the next crop is on its way
          // The producer gave up: upload what it never reached directly.
          while (
            fallbackJob < jobs.length &&
            jobs[fallbackJob].uploaded >= jobs[fallbackJob].tiles.length
          ) {
            fallbackJob += 1;
          }
          if (fallbackJob >= jobs.length) break;
          const job = jobs[fallbackJob];
          consume({ job, tile: job.tiles[job.uploaded], bitmap: null });
        }
      } catch (error) {
        stop();
        reject(error);
        return;
      } finally {
        state.unbindTexture();
      }
      onProgress?.(uploaded / total);
      if (uploaded < total) requestAnimationFrame(step);
      else {
        stop();
        resolve();
      }
    };
    requestAnimationFrame(step);
  });
}
