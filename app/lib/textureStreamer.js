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
// Pixels handed to the GPU per frame. The calls return quickly, but the GPU
// still has to copy each tile: queue too many and the page stalls ~25 ms
// every few dozen tiles waiting for it (and the loading screen's own drawing
// waits behind them). Each frame's batch is also fenced: the next one starts
// only once the GPU has finished the last.
const FRAME_BYTES = 6 * 1024 * 1024;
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

// For the smaller model maps (up to ~1024 px), prepare whole textures between
// frames, about a megapixel per frame. A fast scroll can still render
// immediately: Three uploads any remaining maps on demand, without ever
// sampling a partially filled texture. <img> sources (Safari's glTF maps) are
// decoded off the main thread first; uploading an undecoded one decodes it
// synchronously. Returns a function that stops warming; its `done` promise
// settles once every texture is resident or warming stopped.
export function warmTextures(renderer, textures) {
  const queue = [...new Set(textures)];
  let frame;
  let stopped = false;
  let finish;
  const done = new Promise((resolve) => {
    finish = resolve;
  });
  function step() {
    const start = performance.now();
    let pixels = 0;
    while (queue.length && pixels < 1024 * 1024 && performance.now() - start < FRAME_BUDGET_MS) {
      const texture = queue.shift();
      const image = texture?.image;
      // Nothing to upload yet (a map still loading): three handles it on use.
      if (!image?.width) continue;
      renderer.initTexture(texture);
      pixels += image.width * image.height;
    }
    if (queue.length) frame = requestAnimationFrame(step);
    else finish();
  }
  const decoding = queue
    .map((texture) => texture?.image)
    .filter((image) => typeof image?.decode === "function")
    .map((image) => image.decode().catch(() => {}));
  Promise.all(decoding).then(() => {
    if (!stopped) frame = requestAnimationFrame(step);
  });
  const stop = () => {
    stopped = true;
    cancelAnimationFrame(frame);
    finish();
  };
  stop.done = done;
  return stop;
}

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
    // Decode off the main thread first: converting an undecoded <img> makes
    // Safari decode it synchronously (~70-110 ms for a 4K texture).
    if (typeof image.decode === "function") await image.decode().catch(() => {});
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
 *
 * A texture counts as uploaded for three.js once its first tile is in, so
 * nothing may draw with these textures until this resolves; if something
 * must draw sooner, call the returned promise's `flush()` first: it uploads
 * what is left at once.
 */
export function streamTextures(
  renderer,
  textures,
  { budgetMs = FRAME_BUDGET_MS, frameBytes = FRAME_BYTES, signal, onProgress } = {},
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
    jobs.push({ texture, faces, tiles, uploaded: 0, allocated: false });
  }

  // Storage for a texture is allocated just before its first tile, not all
  // up front: Safari clears every new texture on the GPU, and allocating the
  // intro's dozen textures (4K ones with all their mip levels) at once kept
  // the first upload waiting ~250 ms.
  const allocate = (job) => {
    if (job.allocated) return;
    job.allocated = true;
    // Its image was replaced since streaming began (e.g. a new hero plate):
    // leave it to three.js, which uploads the current image on first use.
    const now = job.texture.isCubeTexture ? job.texture.image : [job.texture.image];
    if (now.length !== job.faces.length || now.some((image, i) => image !== job.faces[i])) {
      job.skipped = true;
      return;
    }
    // Allocation only: storage, sampling parameters, version bookkeeping.
    const { source } = job.texture;
    source.dataReady = false;
    renderer.initTexture(job.texture);
    source.dataReady = true;
  };

  const total = jobs.reduce((sum, job) => sum + job.tiles.length, 0);
  let uploaded = 0;
  if (!jobs.length) {
    onProgress?.(1);
    const done = Promise.resolve();
    done.flush = () => {};
    return done;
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

  let finishNow = () => {};
  const streaming = new Promise((resolve, reject) => {
    produce().catch(() => {
      // Cropping broke down mid-way: the uploader falls back per tile below.
      stopped = true;
    });

    let fallbackJob = 0;
    const consume = (item) => {
      const { job, tile, bitmap } = item;
      allocate(job);
      if (job.skipped) {
        bitmap?.close();
      } else if (bitmap) {
        uploadBitmap(job.texture, tile, bitmap);
        bitmap.close();
      } else {
        uploadRegion(job.texture, tile);
      }
      job.uploaded += 1;
      uploaded += 1;
      if (job.uploaded >= job.tiles.length && !job.skipped) finish(job);
    };

    finishNow = () => {
      if (uploaded >= total || signal?.aborted) return;
      try {
        while (ready.length) consume(ready.shift());
        stopped = true;
        for (const job of jobs) {
          while (job.uploaded < job.tiles.length) {
            consume({ job, tile: job.tiles[job.uploaded], bitmap: null });
          }
        }
      } finally {
        state.unbindTexture();
      }
      onProgress?.(1);
      releaseFence();
      stop();
      resolve();
    };

    // WebGL2 fence around each frame's batch (absent in WebGL1: no pacing).
    let fence = null;
    const gpuBusy = () => {
      if (!fence) return false;
      if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) return true;
      gl.deleteSync(fence);
      fence = null;
      return false;
    };
    const releaseFence = () => {
      if (fence) gl.deleteSync(fence);
      fence = null;
    };

    const step = () => {
      if (uploaded >= total) return; // flushed
      if (signal?.aborted) {
        releaseFence();
        stop();
        reject(new DOMException("aborted", "AbortError"));
        return;
      }
      if (gpuBusy()) {
        requestAnimationFrame(step);
        return;
      }
      const started = performance.now();
      const before = uploaded;
      let bytes = 0;
      try {
        while (
          uploaded < total &&
          bytes < frameBytes &&
          performance.now() - started < budgetMs
        ) {
          const next = ready[0]?.tile ?? jobs[fallbackJob]?.tiles[jobs[fallbackJob].uploaded];
          bytes += next ? next.w * next.h * 4 : 0;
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
        releaseFence();
        stop();
        reject(error);
        return;
      } finally {
        state.unbindTexture();
      }
      if (uploaded > before && typeof gl.fenceSync === "function") {
        fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
      }
      onProgress?.(uploaded / total);
      if (uploaded < total) requestAnimationFrame(step);
      else {
        releaseFence();
        stop();
        resolve();
      }
    };
    requestAnimationFrame(step);
  });
  streaming.flush = () => finishNow();
  return streaming;
}
