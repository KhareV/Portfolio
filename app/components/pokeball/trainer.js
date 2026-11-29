import * as T from "three";

// Whole, registered film drawings. The atlas includes offline motion-interpolated
// exposures. Scroll can seek in either direction without a video seek or upload.
const LAST_FRAME = 58;
export async function loadTrainer() {
  const edition = window.innerWidth < 700 ? "compact" : "desktop";
  const texture = await new T.TextureLoader().loadAsync(
    "/pokeball/pitch-" + edition + ".webp",
  );
  texture.colorSpace = T.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = texture.magFilter = T.LinearFilter;
  return texture;
}

export function createTrainer(texture) {
  const uniforms = {
    film: { value: texture },
    cell: {
      value: new T.Vector2(texture.image.width / 8, texture.image.height / 8),
    },
    viewport: { value: new T.Vector2() },
    size: { value: new T.Vector2() },
    origin: { value: new T.Vector2() },
    frame: { value: 0 },
    alpha: { value: 0 },
    shutter: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 screen; void main(){screen=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy*2.,0.,1.);}`,
    fragmentShader: `
      uniform sampler2D film; uniform vec2 cell,viewport,size,origin;
      uniform float frame,alpha,shutter; varying vec2 screen;
      vec3 exposure(float index,vec2 uv){
        vec2 tile=vec2(mod(index,8.),7.-floor(index/8.));
        vec2 local=clamp(vec2(uv.x,1.-uv.y),.5/cell,1.-.5/cell);
        return texture2D(film,(tile+local)/8.).rgb;
      }
      void main(){
        vec2 uv=(screen*viewport-origin)/size;
        float index=floor(frame+.5);
        vec3 color=exposure(index,uv);
        if(shutter>0.){
          vec2 smear=vec2(shutter*.009,shutter*.002);
          color=color*.6+(exposure(index,uv+smear)+exposure(index,uv-smear))*.2;
        }
        // A portrait viewport adds soft light from the edges of this very frame.
        // Keep all detailed ink inside the shot, including both the hand and face.
        if(size.y<viewport.y){
          float edge=min(uv.y,1.-uv.y);
          if(edge<.12){
            float side=uv.y<.5?.04:.96;
            vec3 ambient=vec3(0.);
            for(int i=0;i<7;i++){
              float u=(float(i)+.5)/7.;
              ambient+=exposure(index,vec2(u,side))*exp(-2.*abs(u-uv.x));
            }
            ambient/=4.3;
            ambient*=mix(.30,.8,smoothstep(-.65,.13,edge));
            color=mix(ambient,color,smoothstep(-.01,.12,edge));
          }
        }
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return {
    mesh,
    draw(width, height, left, top, w, h, frame, alpha) {
      mesh.visible = alpha > 0;
      uniforms.viewport.value.set(width, height);
      uniforms.origin.value.set(left, top);
      uniforms.size.value.set(w, h);
      uniforms.frame.value = Math.min(LAST_FRAME, Math.max(0, frame));
      uniforms.alpha.value = alpha;
      uniforms.shutter.value = Math.max(0, 1 - Math.abs(frame - 35.5) * 2);
    },
  };
}
