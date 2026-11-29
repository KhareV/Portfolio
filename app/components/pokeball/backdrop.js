import * as T from "three";

// One screen triangle shades the sky, the two depths of streaks and the release light.
export function createBackdrop() {
  const uniforms = {
    progress: { value: 0 },
    aspect: { value: 1 },
    source: { value: new T.Vector2() },
    opacity: { value: 1 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy*2.,.99,1.);}`,
    fragmentShader: `varying vec2 v; uniform float progress,aspect,opacity; uniform vec2 source;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      float clouds(vec2 p){return noise(p)*.53+noise(p*2.07)*.27+noise(p*4.12)*.14+noise(p*8.5)*.06;}
      void main(){float p=progress;vec2 uv=v, q=uv*vec2(aspect,1.);
        float c=clouds(q*4.+vec2(p*.55,-.6));
        vec3 sky=mix(vec3(.46,.80,.96),vec3(.06,.43,.87),uv.y);
        sky=mix(sky,vec3(.98,.98,.94),smoothstep(.48,.69,c)*.95);
        float bend=q.x+q.y*.21;
        float streak=clouds(vec2(bend*23.,q.y*1.4-p*12.));
        vec3 green=mix(vec3(.024,.15,.09),vec3(.65,.86,.27),streak*streak*1.9);
        float f=(q.y-q.x*.37);
        float far=noise(vec2(f*72.,q.x*1.3-p*19.));
        float near=noise(vec2(f*179.,q.x*2.4-p*83.));
        vec3 flight=mix(vec3(.035,.12,.40),vec3(.01,.60,.47),far);
        flight+=pow(near,4.)*vec3(.88,.99,1.)+pow(far,6.)*.7;
        vec3 col=mix(sky,green,smoothstep(.415,.51,p));
        col=mix(col,flight,smoothstep(.626,.681,p));
        vec3 warm=mix(vec3(1.,.65,.28),vec3(.58,.12,.39),uv.y)+.17*c;
        float mist=clouds(q*3.8+vec2(-p*.6,p*.8));
        warm+=vec3(.22,.13,.24)*smoothstep(.35,.68,mist);
        vec2 dust=q*78.;float sparkle=(1.-smoothstep(.01,.08,length(fract(dust)-.5)))*step(.86,hash(floor(dust)));
        warm+=sparkle*vec3(.7,.63,.48);
        vec2 d=(v-source)*vec2(aspect,1.);float dist=length(d);
        float a=atan(d.y,d.x);float fan=pow(max(0.,cos(a-.19)),3.);
        float rays=.14+.49*pow(.5+.5*cos(a*51.+1.8*sin(a*9.)),8.)+.33*pow(.5+.5*cos(a*23.-.4),14.);
        float open=smoothstep(.804,.871,p);
        col=mix(col,warm,smoothstep(.771,.824,p));
        col+=open*fan*rays*vec3(.66,1.55,1.85)*exp(-dist*.72);
        col=mix(col,vec3(.9,1.,1.),open*exp(-dist*10.));
        col=mix(vec3(.013,.044,.068)+vec3(.02,.11,.12)*c,col,smoothstep(.128,.155,p));col*=1.-.12*dot(uv-.5,uv-.5);
        gl_FragColor=vec4(col,opacity);}`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), material);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}
