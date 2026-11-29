import * as T from "three";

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
    vertexShader: `varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy*2.,.99,1.);}`,
    fragmentShader: `
      varying vec2 v; uniform float progress,aspect,opacity; uniform vec2 source;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float cloud(vec2 q){return noise(q)*.57+noise(q*2.13)*.28+noise(q*4.3)*.15;}
      void main(){
        float p=progress;
        vec2 q=v*vec2(aspect,1.);
        // Low cumulus banks frame the cast; the clear patch moves much more
        // slowly than the lens, giving the dolly a distant sky plane.
        // As the wind-up begins the clouds stretch upward into streaks.
        float wipe=smoothstep(.422,.514,p);
        vec2 air=q+vec2(.18*p,0.);
        air.y/=1.+7.*wipe*wipe;
        float bank=.20+.23*cloud(air*vec2(2.,.7))+.13*cos(air.x*5.+.3);
        float edge=bank-v.y+.23*(cloud(air*5.5)-.45);
        vec3 sky=mix(vec3(.56,.86,.98),vec3(.09,.62,.91),v.y);
        vec3 cumulus=mix(vec3(.73,.82,.91),vec3(1.,.995,.955),
          smoothstep(-.08,.11,.14-edge+.105*cloud(air*13.)));
        sky=mix(sky,cumulus,smoothstep(-.027,.012,edge));
        float wisp=cloud(air*vec2(3.,9.)+vec2(2.,1.));
        sky=mix(sky,vec3(.99,1.,.98),.68*smoothstep(.53,.66,wisp));
        float bend=q.x+.065*q.y;
        float bands=cloud(vec2(bend*17.,q.y*.75-p*10.));
        float shafts=noise(vec2(bend*75.,q.y*.35-p*5.));
        vec3 green=mix(vec3(.026,.125,.13),vec3(.48,.77,.26),smoothstep(.23,.77,bands));
        green+=vec3(.21,.29,.12)*pow(shafts,4.);
        // Two moving line fields at different depths in the tracking shot.
        float lane=q.y-.29*q.x;
        float far=noise(vec2(lane*55.,q.x*1.4-p*22.));
        float near=noise(vec2(lane*167.,q.x*2.9-p*90.));
        vec3 flight=mix(vec3(.045,.13,.36),vec3(.01,.58,.46),smoothstep(.12,.83,far));
        flight+=vec3(.79,.95,1.)*pow(near,4.7)+.58*pow(far,5.);
        // Band by band, never a half-mixed screen: each vertical stripe
        // flips from sky to streak at its own moment.
        float stripe=.15+.7*noise(vec2(bend*9.,3.1));
        float flip=smoothstep(stripe-.1,stripe+.02,wipe*1.15-.07*(1.-v.y));
        vec3 col=mix(sky,green,flip);
        col=mix(col,flight,smoothstep(.658,.692,p));
        vec3 warm=mix(vec3(.96,.37,.39),vec3(.98,.74,.35),exp(-16.*pow(v.y-.48,2.)));
        warm=mix(warm,vec3(.83,.24,.46),smoothstep(.68,1.,v.y));
        warm+=.15*(cloud(q*4.+vec2(-p*.9,p*.7))-.3);
        vec2 cell=q*47.;vec2 seed=floor(cell);
        vec2 point=fract(cell)-vec2(hash(seed),hash(seed+13.));
        float dust=(1.-smoothstep(.005,.08,length(point)))*step(.84,hash(seed+7.));
        warm+=dust*vec3(.8,.71,.53);
        col=mix(col,warm,smoothstep(.776,.832,p));
        vec2 ray=(v-source)*vec2(aspect,1.);
        float dist=length(ray),a=atan(ray.y,ray.x);
        float beam=.08+.87*pow(.5+.5*cos(a*15.+2.8*sin(a*6.)),16.)
                      +.37*pow(.5+.5*cos(a*31.+.7*sin(a*9.)),30.);
        float open=smoothstep(.811,.883,p);
        float fan=smoothstep(-.2,.81,cos(a-.24));
        float light=open*fan*beam*exp(-dist*.45);
        col=mix(col,vec3(.49,.93,1.),clamp(light*1.15,0.,1.));
        col+=vec3(.64,.57,.53)*smoothstep(.32,.81,light);
        col=mix(col,vec3(.91,1.,1.),open*exp(-dist*9.));
        col=mix(vec3(.014,.044,.065)+vec3(.018,.09,.1)*bands,col,smoothstep(.12,.151,p));
        gl_FragColor=vec4(col,opacity);
      }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), material);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}
