import * as THREE from "three";

// Match the virtual floor and the desktop to the photographed perspective.
// The texture and its registration point share the same centered cover crop.
export function furnishStudio(scene, viewW, viewH, image) {
  const vista = new THREE.Texture(image);
  vista.colorSpace = THREE.SRGBColorSpace;
  vista.needsUpdate = true;
  scene.background = vista;
  const origin = new THREE.Vector3();
  function resize(w, h) {
    const ratio = w / h / (image.width / image.height);
    const cropX = Math.min(1, ratio);
    const cropY = Math.min(1, 1 / ratio);
    vista.repeat.set(cropX, cropY);
    vista.offset.set((1 - cropX) / 2, (1 - cropY) / 2);
    const z = -1.1;
    const depth = (9 - z) / 9;
    origin.set(0.11 / cropX * w * depth, -0.084 / cropY * h * depth + 0.18, z);
  }
  resize(viewW, viewH);
  return { origin, vista, resize };
}
