import * as T from "three";

// A thin separate costume layer uses the same skin weights as the hands.
// The source mesh's POSITION attribute is in the exported T-pose frame.
export function dressHands(model) {
  const skin = model.getObjectByName("Object_11"),
    source = skin.geometry;
  const positions = source.getAttribute("position"),
    indices = source.index;
  const triangles = [];
  for (let i = 0; i < indices.count; i += 3) {
    const a = indices.getX(i),
      b = indices.getX(i + 1),
      c = indices.getX(i + 2);
    if (Math.max(...[a, b, c].map((j) => Math.abs(positions.getX(j)))) > 1.44) {
      triangles.push(a, b, c);
    }
  }
  const cloth = new T.BufferGeometry();
  for (const [key, attribute] of Object.entries(source.attributes))
    cloth.setAttribute(key, attribute);
  cloth.setIndex(triangles);
  const material = new T.MeshStandardMaterial({
    color: 0x20815f,
    roughness: 0.89,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 gloveRest;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ngloveRest=position; transformed+=normal*.008;",
      );
    shader.fragmentShader =
      "varying vec3 gloveRest;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      float reach=abs(gloveRest.x);
      float edge=1.893-.159*smoothstep(.047,.108,gloveRest.z);
      if(reach<1.443 || reach>edge) discard;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.69,.155),1.-smoothstep(1.517,1.524,reach));
      diffuseColor.rgb*=mix(.68,1.,smoothstep(.0,.014,edge-reach));`,
      );
  };
  const gloves = new T.SkinnedMesh(cloth, material);
  gloves.bind(skin.skeleton, skin.bindMatrix);
  gloves.position.copy(skin.position);
  gloves.quaternion.copy(skin.quaternion);
  gloves.scale.copy(skin.scale);
  gloves.frustumCulled = false;
  skin.parent.add(gloves);
}
