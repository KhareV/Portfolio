// The day sky: the demo's six 2048px cube faces as the scene background, and
// the image-based lighting the restaurant's standard materials use.
//
// Faces are decoded off the main thread (ImageBitmap) and uploaded by the
// texture streamer like everything else. The lighting is pre-filtered from
// 256px copies of the faces: every restaurant material has roughness 1, so it
// only ever samples the most blurred level of the environment map, which is
// the same from a 256px source as from the 2048px one (three.js would
// otherwise pre-filter the full 2048px cube: hundreds of MB of render target
// and ~0.4 s of blocked main thread).
import * as THREE from "three";

const ENV_FACE_SIZE = 256;

const loadBitmap = async (url) => {
  const response = await fetch(url, { credentials: "same-origin" });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  const blob = await response.blob();
  // Same pixels three.js uploads from an <img>: no flip, no colour conversion.
  return createImageBitmap(blob, {
    imageOrientation: "none",
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
};

const loadImage = (url) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`failed to load ${url}`));
    image.src = url;
  });

/** Starts downloading and decoding the faces; no GPU work. */
export const loadSkyFaces = async (urls) => {
  if (typeof createImageBitmap === "function") {
    try {
      return await Promise.all(urls.map(loadBitmap));
    } catch {
      // fall through to <img> (older engines without the options above)
    }
  }
  const images = await Promise.all(urls.map(loadImage));
  await Promise.all(images.map((image) => image.decode?.().catch(() => {})));
  return images;
};

const downscale = async (face) => {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(face, {
        resizeWidth: ENV_FACE_SIZE,
        resizeHeight: ENV_FACE_SIZE,
        resizeQuality: "high",
        imageOrientation: "none",
        premultiplyAlpha: "none",
        colorSpaceConversion: "none",
      });
    } catch {
      // fall through to a canvas
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = ENV_FACE_SIZE;
  canvas.height = ENV_FACE_SIZE;
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(face, 0, 0, ENV_FACE_SIZE, ENV_FACE_SIZE);
  return canvas;
};

const cubeFrom = (faces) => {
  const cube = new THREE.CubeTexture(faces);
  cube.colorSpace = THREE.SRGBColorSpace;
  cube.needsUpdate = true;
  return cube;
};

/**
 * Builds the background cube (not yet uploaded: stream it) and the
 * pre-filtered lighting for `renderer`.
 */
export const buildSky = async (renderer, faces) => {
  const background = cubeFrom(faces);
  const small = await Promise.all(faces.map(downscale));
  const lightingSource = cubeFrom(small);
  const generator = new THREE.PMREMGenerator(renderer);
  const lighting = generator.fromCubemap(lightingSource);
  generator.dispose();
  lightingSource.dispose();
  small.forEach((face) => face.close?.());

  return {
    background,
    environment: lighting.texture,
    dispose() {
      background.dispose();
      lighting.dispose();
      faces.forEach((face) => face.close?.());
    },
  };
};
