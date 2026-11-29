import * as T from "three";

// The downloaded 3.5" disk, re-based so every copy shares one frame:
// width 1 along x, the shutter edge at +y, the label face towards +z and the
// centre at the origin. The body's own texture carries a printed label, so the
// plastic keeps only its normal and roughness maps and takes a project colour.
export function prepareFloppy(source) {
  source.updateMatrixWorld(true);
  let body = null;
  source.traverse(o => { if (o.isMesh && /Floppy__0$/.test(o.name)) body = o; });
  if (!body) throw new Error("Unexpected floppy model");
  const base = body.matrixWorld.clone().invert();
  const parts = {};
  source.traverse(o => {
    if (!o.isMesh) return;
    const key = /Shutter/.test(o.name) ? "shutter" : /Protection/.test(o.name) ? "slider" : /Magnetic/.test(o.name) ? "disk" : "body";
    const g = o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(base, o.matrixWorld));
    parts[key] = { geometry: g, material: o.material };
  });
  // Body frame: x ±4.45, thickness y 0..0.33, length z −9.25..0.
  const toDisk = new T.Matrix4().makeRotationX(Math.PI / 2)
    .multiply(new T.Matrix4().makeTranslation(0, -0.165, 4.625));
  const scale = new T.Matrix4().makeScale(1 / 8.9, 1 / 8.9, 1 / 8.9);
  const fix = new T.Matrix4().multiplyMatrices(scale, toDisk);
  for (const part of Object.values(parts)) {
    part.geometry.applyMatrix4(fix);
    part.geometry.computeBoundingBox();
  }
  return parts;
}

export function floppyFactory(parts, anisotropy) {
  const src = parts.body.material;
  const textures = [src.normalMap, src.roughnessMap, src.metalnessMap].filter(Boolean);
  textures.forEach(t => { t.anisotropy = anisotropy; });
  const metal = parts.shutter.material.clone();
  metal.roughness = 0.28; metal.metalness = 0.9;
  const dark = new T.MeshStandardMaterial({ color: "#2b2a26", roughness: 0.4, metalness: 0.5 });
  const bounds = parts.body.geometry.boundingBox;
  const front = bounds.max.z;
  return function make({ color, label, smoked = false }) {
    const g = new T.Group();
    const plastic = smoked
      ? new T.MeshPhysicalMaterial({ color: "#c9ccc8", roughness: 0.32, metalness: 0, transparent: true, opacity: 0.62,
          normalMap: src.normalMap, clearcoat: 0.6, clearcoatRoughness: 0.25, depthWrite: false })
      : new T.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0, normalMap: src.normalMap, roughnessMap: src.roughnessMap });
    if (src.normalMap) plastic.normalScale = new T.Vector2(0.6, 0.6);
    const body = new T.Mesh(parts.body.geometry, plastic);
    body.renderOrder = smoked ? 2 : 0;
    g.add(body, new T.Mesh(parts.shutter.geometry, metal), new T.Mesh(parts.slider.geometry, dark));
    if (smoked) g.add(new T.Mesh(parts.disk.geometry, dark));
    if (label) {
      const sticker = new T.Mesh(new T.PlaneGeometry(0.78, 0.5), new T.MeshStandardMaterial({ map: label, roughness: 0.9 }));
      sticker.position.set(0, -0.2, front + 0.0015);
      g.add(sticker);
    }
    return g;
  };
}
