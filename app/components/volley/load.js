import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { DRACO_DECODER_PATH } from "../../lib/assetPaths.js";

// The player model: Draco geometry, WebP textures, repainted Portugal kit.
export async function loadPlayer(signal) {
  const draco = new DRACOLoader().setDecoderPath(DRACO_DECODER_PATH).setWorkerLimit(1);
  try {
    const response = await fetch("/volley/cr7.glb", { signal });
    if (!response.ok) throw new Error("Could not load the player");
    const data = await response.arrayBuffer();
    return await new GLTFLoader().setDRACOLoader(draco).parseAsync(data, "/volley/");
  } finally {
    draco.dispose();
  }
}
