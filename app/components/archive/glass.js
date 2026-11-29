import * as T from "three";

const vertex = `
  uniform float curve, depth, aspect, shell, coating;
  varying vec2 vUv;
  varying float rim;
  void main(){
    vUv=uv;
    vec2 p=position.xy*2.;
    vec2 q=p;
    rim=dot(p*p,vec2(.55,.45));
    float z=curve*depth*(1.-rim)+coating;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(q*.5,z,1.);
  }`;
const fragment=`
  uniform sampler2D history, capture, terminal;
  uniform vec2 anchor, cell, sheetSize;
  uniform float macro,scan,aspect,projectAspect,progress,shell,term,power,ghost,fade;
  varying vec2 vUv;
  varying float rim;
  vec3 picture(vec2 uv){
    float crop=min(1.,aspect*sheetSize.y/sheetSize.x);
    vec2 archiveUv=anchor+(uv-anchor)*vec2(crop,1.);
    vec3 archive=texture2D(history,archiveUv).rgb;
    vec2 loc=(archiveUv-anchor)/cell;
    archive*=1.-macro*.32*(1.-exp(-dot(loc,loc)*.4));
    float luminous=exp(-dot(loc,loc)*2.)*macro;
    vec2 bounds=abs(uv*2.-1.);
    vec2 edgePx=(bounds-1.)*sheetSize*.5+9.;
    float outline=length(max(edgePx,0.))+min(max(edgePx.x,edgePx.y),0.)-9.;
    float polish=exp(-abs(outline)*.57)*(1.-shell);
    archive+=polish*vec3(.28,.47,.26)+vec3(.06,.13,.045)*exp(-abs(outline+3.)*.14)*(1.-shell);
    archive*=1.+.26*luminous;
    archive+=vec3(.16,.18,.045)*luminous;
    float pitch=88.;
    vec2 phosphor=loc*vec2(pitch,pitch*.7);
    float resolve=1.-smoothstep(.29,.74,max(fwidth(phosphor.x),fwidth(phosphor.y)));
    vec3 triad=.5+.5*cos(6.283*(phosphor.x+vec3(0.,.333,.666)));
    float rows=.5+.5*cos(6.283*phosphor.y);
    archive*=1.+macro*resolve*((triad-.5)*.25+(rows-.5)*.14);
    float fit=aspect/projectAspect;
    vec2 photo=vec2(uv.x,(uv.y-.5)/min(1.,fit)+.5);
    photo.x=(photo.x-.5)*max(1.,fit)+.5;
    vec3 image=texture2D(capture,clamp(photo,0.,1.)).rgb;
    float inside=step(0.,photo.x)*step(photo.x,1.)*step(0.,photo.y)*step(photo.y,1.);
    image=mix(vec3(.071,.089,.067),image,inside);
    // The terminal shares the phosphor: scanlines show through its glow.
    vec3 console=texture2D(terminal,uv).rgb*(.86+.14*(.5+.5*cos(6.283*uv.y*260.)));
    image=mix(image,console,term);
    float line=1.-scan;
    float develop=smoothstep(line-.004,line+.004,uv.y);
    vec3 color=mix(archive,image,develop);
    color+=(vec3(.48,.89,.32)*exp(-abs(uv.y-line)*200.)+vec3(.32,.36,.20)*exp(-abs(uv.y-line)*1500.))*step(.001,scan)*step(scan,.999);
    return color;
  }
  void main(){
    vec2 uv=vUv;
    vec2 bounds=abs(uv*2.-1.);
    vec2 edgePx=(bounds-1.)*sheetSize*.5+9.;
    float outline=length(max(edgePx,0.))+min(max(edgePx.x,edgePx.y),0.)-9.;
    float notch=5.-length(vec2((1.-bounds.x)*sheetSize.x*.5,(uv.y-.5)*sheetSize.y));
    outline=max(outline,notch);
    if(shell<.1 && outline>0.)discard;
    float shape=mix(110.,7.,shell);
    if(pow(bounds.x,shape)+pow(bounds.y,shape)>1.)discard;
    vec3 color;
    if(power>.999){
      color=picture(uv);
    }else{
      // Switch-off: the raster folds to a white-hot line, then to a dot.
      float pv=clamp(power*2.-1.,0.,1.), ph=clamp(power*2.,0.,1.);
      vec2 c=uv-.5;
      vec2 ext=vec2(max(ph,.0042),max(pv,.0058/aspect));
      vec2 q=c/ext;
      float hot=1.-pv;
      float inside=step(abs(q.x),.5)*step(abs(q.y),.5);
      vec3 pic=picture(clamp(q+.5,0.,1.));
      pic=mix(pic,vec3(1.),hot*.88)*(1.+hot*1.6);
      float d=length(max(abs(c)-ext*.5,0.)*vec2(aspect,1.));
      float halo=(exp(-d*95.)*.85+exp(-d*16.)*.22)*hot*(1.-inside*.9);
      color=pic*inside+vec3(.9,.97,1.)*halo+vec3(.006,.008,.007);
      color+=texture2D(terminal,uv).rgb*vec3(.55,1.,.6)*ghost*.6;
    }
    gl_FragColor=vec4(color*(1.-.085*rim)*fade,1.);
  }`;
const reflection=`
  uniform vec2 anchor,cell,sheetSize;
  uniform float macro,progress,shell,aspect,ambient;
  varying vec2 vUv;
  varying float rim;
  void main(){
    vec2 uv=vUv;
    vec2 bounds=abs(uv*2.-1.);
    vec2 edgePx=(bounds-1.)*sheetSize*.5+9.;
    float outline=length(max(edgePx,0.))+min(max(edgePx.x,edgePx.y),0.)-9.;
    float notch=5.-length(vec2((1.-bounds.x)*sheetSize.x*.5,(uv.y-.5)*sheetSize.y));
    outline=max(outline,notch);
    if(shell<.1 && outline>0.)discard;
    float shape=mix(110.,7.,shell);
    if(pow(bounds.x,shape)+pow(bounds.y,shape)>1.)discard;
    vec2 local=(uv-anchor)/cell*vec2(min(1.,aspect*sheetSize.y/sheetSize.x),1.);
    // An oblique sash seen through a shallow convex lens. The curved highlight
    // travels over the phosphors independently of the image below the glass.
    float sweep=smoothstep(.43,.62,progress);
    float edge=local.y+.19*local.x+.19*local.x*local.x-mix(1.55,-.43,sweep);
    float stripe=exp(-abs(edge)*76.)+.32*exp(-abs(edge-.075)*58.);
    float pane=smoothstep(-.035,.035,edge)*(1.-smoothstep(.32,.62,edge));
    float vertical=1.-.9*exp(-abs(local.x+.65+.12*local.y)*22.);
    float crossbar=exp(-abs(local.x-.86-.13*local.y+.08*local.y*local.y)*44.)*smoothstep(-.03,.07,edge)*(1.-smoothstep(.52,.69,edge));
    float macroLight=((stripe*.87+pane*.21)*vertical+crossbar*.45)*macro;
    float windowBand=uv.x+.26*uv.y+.13*pow(uv.y-.52,2.);
    float windowLight=exp(-abs(windowBand-.208)*52.)+.52*exp(-abs(windowBand-.234)*105.);
    float exterior=windowLight*mix(.105,.21,shell)*smoothstep(.10,.89,uv.y);
    float paneBand=exp(-pow((windowBand-.30)*8.,4.));
    float sash=(1.-smoothstep(.010,.019,abs(uv.y-.84+.12*uv.x)))*(1.-shell);
    float broad=.095*paneBand*(1.-sash)*smoothstep(.12,.93,uv.y);
    gl_FragColor=vec4(1.,.94,.78,clamp(macroLight+exterior+broad+.035*rim,0.,.85)*ambient);
  }`;
export function makeGlass(){
  const uniforms={};
  for(const [key,value] of Object.entries({curve:0,depth:0,aspect:1,shell:0,coating:0,history:null,capture:null,terminal:null,sheetSize:new T.Vector2(1000,230),anchor:new T.Vector2(.45,.5),cell:new T.Vector2(.02,.085),macro:0,scan:-.02,projectAspect:1.78,progress:0,term:0,power:1,ghost:0,fade:1,ambient:1}))uniforms[key]={value};
  const geometry=new T.PlaneGeometry(1,1,80,40);
  const front=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment}));
  const coat=new T.Mesh(geometry,new T.ShaderMaterial({uniforms:{...uniforms,coating:{value:.08}},vertexShader:vertex,fragmentShader:reflection,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  const group=new T.Group();group.add(front,coat);return {group,uniforms};
}
