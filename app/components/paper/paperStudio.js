import * as THREE from "three";
import { daylightFragment } from "./paperDaylight";

// Match the virtual floor and the desktop to the photographed perspective.
// The texture and its registration point share the same centered cover crop.
// The photograph is drawn behind everything through the time-of-day grade.
export function furnishStudio(scene, viewW, viewH, image, daylight) {
  const vista = new THREE.Texture(image);
  vista.colorSpace = THREE.SRGBColorSpace;
  vista.needsUpdate = true;
  const repeat = new THREE.Vector2(1, 1), offset = new THREE.Vector2();
  const focus = { value: 0 };
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { map: { value: vista }, focus, repeat: { value: repeat }, offset: { value: offset }, ...daylight.uniforms },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 1.0, 1.0);
        }`,
      fragmentShader: daylightFragment,
      depthTest: false,
      depthWrite: false,
    }),
  );
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -1;
  scene.add(backdrop);
  const origin = new THREE.Vector3();
  function resize(w, h) {
    const ratio = w / h / (image.width / image.height);
    const cropX = Math.min(1, ratio);
    const cropY = Math.min(1, 1 / ratio);
    repeat.set(cropX, cropY);
    offset.set((1 - cropX) / 2, (1 - cropY) / 2);
    const z = -1.1;
    const depth = (9 - z) / 9;
    // The tabletop is at (65%, 57%) in the uncropped photograph.
    origin.set(.15 / cropX * w * depth, -.07 / cropY * h * depth + .065, z);
  }
  resize(viewW, viewH);
  return { origin, vista, resize, focus };
}
