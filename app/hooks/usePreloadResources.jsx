"use client";

import { useEffect } from "react";
import { getImageProps } from "next/image";

import { WORK_ICON_IMAGE } from "../lib/imagePresets.js";

// Warm the exact next/image variants the work timeline renders (same srcset + sizes, so the browser picks the same candidate and the
// later <img> is a cache hit). Previously the raw source PNGs were fetched
// here (~2.3 MB) although the page only ever displays the optimised versions.
const toImageCandidate = (src, preset) => {
  const { props } = getImageProps({ src, alt: "", ...preset });
  return { src: props.src, srcSet: props.srcSet, sizes: props.sizes };
};

// Kept as explicit lists (as before) so the startup bundle does not pull in
// the full constants module.
const WORK_ICON_SOURCES = [
  "/assets/walmart.png",
  "/assets/codechef.png",
  "/assets/ispace.png",
  "/assets/hackathons.png",
  "/assets/dandiya.png",
];

// The Selected Work desk loads its own captures when it comes near.
const getSupportingImageAssets = () => [
  ...WORK_ICON_SOURCES.map((src) => toImageCandidate(src, WORK_ICON_IMAGE)),
];

const BACKGROUND_WARMUP_TIMEOUT = 1500;

const runWhenIdle = (task, timeout = BACKGROUND_WARMUP_TIMEOUT) => {
  if (typeof window === "undefined") {
    return null;
  }

  if ("requestIdleCallback" in window) {
    return window.requestIdleCallback(task, { timeout });
  }

  return window.setTimeout(task, 180);
};

const cancelIdleTask = (id) => {
  if (typeof window === "undefined" || id == null) {
    return;
  }

  if ("cancelIdleCallback" in window) {
    window.cancelIdleCallback(id);
    return;
  }

  clearTimeout(id);
};

const preloadImage = (asset) => {
  const { src, srcSet, sizes } = typeof asset === "string" ? { src: asset } : asset;

  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;

    const done = () => {
      if (settled) {
        return;
      }

      settled = true;
      resolve();
    };

    img.onload = done;
    img.onerror = done;
    // sizes/srcset before src so only the selected candidate is fetched
    if (sizes) img.sizes = sizes;
    if (srcSet) img.srcset = srcSet;
    img.src = src;

    if (typeof img.decode === "function") {
      img.decode().then(done).catch(done);
    }
  });
};

const preloadBatch = async (assets, loader, { concurrency = 3, signal } = {}) => {
  if (!assets.length) {
    return;
  }

  let pointer = 0;
  const workerCount = Math.max(1, Math.min(concurrency, assets.length));

  const workers = Array.from({ length: workerCount }, async () => {
    while (pointer < assets.length) {
      if (signal?.aborted) {
        return;
      }

      const currentIndex = pointer;
      pointer += 1;
      const asset = assets[currentIndex];
      await loader(asset, signal);
    }
  });

  await Promise.allSettled(workers);
};

// Load the timeline icons only when the portfolio is active. The 3D
// developer is requested by WorkExperience when its section approaches.
export default function usePreloadResources(enabled) {
  useEffect(() => {
    const connection = navigator.connection;
    if (
      !enabled ||
      connection?.saveData ||
      /2g|3g/.test(connection?.effectiveType) ||
      connection?.downlink < 1.5
    )
      return;
    const controller = new AbortController();
    const idle = runWhenIdle(() =>
      preloadBatch(getSupportingImageAssets(), preloadImage, {
        concurrency: 2,
        signal: controller.signal,
      }),
    );
    return () => {
      controller.abort();
      cancelIdleTask(idle);
    };
  }, [enabled]);
}
