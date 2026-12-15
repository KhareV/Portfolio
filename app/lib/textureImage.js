// A decoded copy of `image` that WebGL can upload without converting it on the
// main thread (an <img> upload costs 8-14 ms in Chromium for these pictures).
//
// WebGL ignores UNPACK_FLIP_Y and UNPACK_PREMULTIPLY_ALPHA for bitmaps, so the
// orientation is applied here and alpha is left straight, as the <img> path
// uploads it. A JPEG has no alpha channel: premultiplying is a no-op there, and
// asking WebKit to skip it doubles its upload time, so JPEGs keep the default.
// The GPU receives the same bytes either way (verified in Chromium, Firefox
// and WebKit by reading the textures back). Falls back to the image itself.
export async function textureImage(image, flipY) {
  if (typeof createImageBitmap === "function") {
    const opaque = /\.jpe?g(?:$|[?#])/i.test(image.currentSrc || image.src || "");
    // Decode off the main thread first. WebKit and Firefox otherwise decode
    // synchronously here (12-17 ms for these pictures); later reads of the
    // image, such as DitherVeil's edge sampling, also become cheap there.
    await image.decode?.().catch(() => {});
    try {
      return await createImageBitmap(image, {
        imageOrientation: flipY ? "flipY" : "none",
        ...(opaque ? {} : { premultiplyAlpha: "none" }),
      });
    } catch {
      // Some engines only support a subset of bitmap formats.
    }
  }
  return image;
}
