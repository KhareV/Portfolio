import * as T from "three";

export function createBall() {
  const ball = new T.Group();
  const hinge = new T.Group();
  const lid = new T.Group();
  hinge.position.set(0, 0, -0.93);
  lid.position.z = 0.93;
  hinge.add(lid);
  ball.add(hinge);
  const material = (color, gloss = 0) =>
    new T.MeshPhongMaterial({
      color,
      specular: gloss ? 0xfff2dc : 0x333545,
      shininess: gloss || 22,
      side: T.DoubleSide,
    });
  const red = material(0xde173b, 38),
    white = material(0xeae3e2, 54);
  const rubber = material(0x211e30),
    metal = material(0x453e50, 54);
  // A wide lacquer reflection and an inked silhouette keep the model in the
  // same visual register as the painted cels, including in extreme close-up.
  for (const shell of [red, white]) {
    shell.specular.setHex(0x493e4b);
    shell.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        vec3 n=normalize(normal);
        float reflection=dot(normalize(n*vec3(1.0,1.85,.8)),normalize(vec3(-.48,.62,.68)*vec3(1.0,1.85,.8)));
        float gleam=smoothstep(.958,.98,reflection)*.48+smoothstep(.982,.992,reflection)*.21;
        outgoingLight=mix(outgoingLight,vec3(1.,.92,.89),gleam);
        outgoingLight*=mix(.49,1.,smoothstep(.025,.17,abs(n.z)));
        #include <opaque_fragment>
      `,
      );
    };
  }
  const emitter = new T.MeshBasicMaterial({ color: 0xb8ffff });
  function part(parent, geometry, mat, x = 0, y = 0, z = 0) {
    const obj = new T.Mesh(geometry, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  // Leave a real gap around the equator. Each half carries its own seal.
  for (const upper of [false, true]) {
    const parent = upper ? lid : ball;
    const angle = Math.PI / 2 - 0.071;
    part(
      parent,
      new T.SphereGeometry(
        1,
        80,
        48,
        0,
        Math.PI * 2,
        upper ? 0 : Math.PI - angle,
        angle,
      ),
      upper ? red : white,
    );
    part(
      parent,
      new T.CylinderGeometry(0.997, 0.997, 0.066, 80),
      rubber,
      0,
      upper ? 0.039 : -0.039,
    );
    part(
      parent,
      new T.CylinderGeometry(0.958, 0.958, 0.025, 80),
      metal,
      0,
      upper ? 0.005 : -0.005,
    );
    const rim = part(parent, new T.TorusGeometry(0.9, 0.016, 10, 80), emitter);
    rim.rotation.x = Math.PI / 2;
  }
  // Inset luminous wells sit just inside the two dark seals. The rear
  // pivot carries the upper well and its shell through the same arc.
  const well = new T.ShaderMaterial({
    uniforms: { power: { value: 0 } },
    side: T.DoubleSide,
    vertexShader: `varying vec2 v; void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform float power;
      void main(){float d=length(v);vec3 core=mix(vec3(.98,1.,1.),vec3(.12,.83,1.),smoothstep(.32,1.,d));
        gl_FragColor=vec4(mix(vec3(.027,.037,.063),core,power),1.);
        #include <colorspace_fragment>
      }`,
  });
  const wells = [ball, lid].map((parent, i) => {
    const disc = part(
      parent,
      new T.CircleGeometry(0.89, 64),
      well,
      0,
      i ? -0.018 : 0.018,
    );
    disc.rotation.x = -Math.PI / 2;
    return disc;
  });
  const axle = part(
    ball,
    new T.CylinderGeometry(0.09, 0.09, 0.47, 30),
    metal,
    0,
    0,
    -0.93,
  );
  axle.rotation.z = Math.PI / 2;
  /** @type {[number, number, T.Material][]} */
  const buttonRings = [
    [0.262, 0.993, rubber],
    [0.205, 1.035, white],
    [0.158, 1.06, metal],
    [0.145, 1.074, white],
  ];
  for (const [radius, z, mat] of buttonRings) {
    const button = part(
      ball,
      new T.CylinderGeometry(radius, radius, 0.054, 64),
      mat,
      0,
      -0.018,
      z,
    );
    button.rotation.x = Math.PI / 2;
  }
  return {
    ball,
    articulate(angle, power) {
      hinge.rotation.x = -angle;
      well.uniforms.power.value = power;
      for (const disc of wells) disc.visible = angle > 0.035;
      emitter.color.setRGB(0.33 + power, 0.68 + power, 0.71 + power);
    },
  };
}
