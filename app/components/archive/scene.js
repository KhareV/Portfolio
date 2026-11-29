import * as T from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {makeComputer,makeDisks,SCREEN} from "./objects";
import {makeGlass} from "./glass";
import {jumpTo} from "../../lib/scrollOwner";

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=T.MathUtils.lerp;
const smooth=(a,b,v)=>T.MathUtils.smoothstep(v,a,b);
const v3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const rot=(x,y,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
const identity=new T.Quaternion();

function shadowTexture(cast){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
  const c=canvas.getContext('2d'), pixels=c.createImageData(512,256);
  for(let y=0;y<256;y++)for(let x=0;x<512;x++){
    const dx=Math.max(0,Math.abs((x-256)/256)-(cast?.54:.75));
    const dy=Math.max(0,Math.abs((y-128)/128)-(cast?.17:.29));
    const falloff=cast?Math.exp(-dx*dx*24-dy*dy*5):Math.exp(-dx*dx*95-dy*dy*9);
    const i=4*(y*512+x);
    pixels.data[i]=49;pixels.data[i+1]=39;pixels.data[i+2]=24;pixels.data[i+3]=Math.round((cast?112:152)*falloff);
  }
  c.putImageData(pixels,0,0);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return tex;
}
function shadow(parent,texture){
  const mesh=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
  mesh.renderOrder=-2;parent.add(mesh);return mesh;
}
function sheetHardware(){
  const group=new T.Group();
  const emerald=new T.MeshPhysicalMaterial({color:'#245d3c',metalness:.26,roughness:.17,clearcoat:1,clearcoatRoughness:.11});
  const edge=new T.Mesh(new T.BoxGeometry(),emerald);group.add(edge);
  const brass=new T.MeshStandardMaterial({color:'#b69a58',metalness:.8,roughness:.29});
  const dark=new T.MeshStandardMaterial({color:'#2d3927',roughness:.48});
  const caps=[];
  const knob=new T.SphereGeometry(1,22,14), foot=new T.CylinderGeometry(1,1,.65,24);
  for(let i=0;i<4;i++){
    const screw=new T.Group();const ring=new T.Mesh(foot,dark);ring.rotation.x=Math.PI/2;screw.add(ring);
    const cap=new T.Mesh(knob,brass);cap.scale.set(.90,.90,.50);cap.position.z=.34;screw.add(cap);caps.push(screw);group.add(screw);
  }
  return {group,resize(w,h){edge.geometry.dispose();const x=w/2,y=h/2,radius=9,notch=5;
    const outline=new T.Shape();
    outline.moveTo(-x+radius,-y);outline.lineTo(x-radius,-y);outline.quadraticCurveTo(x,-y,x,-y+radius);
    outline.lineTo(x,-notch);outline.absarc(x,0,notch,-Math.PI/2,Math.PI/2,true);
    outline.lineTo(x,y-radius);outline.quadraticCurveTo(x,y,x-radius,y);
    outline.lineTo(-x+radius,y);outline.quadraticCurveTo(-x,y,-x,y-radius);
    outline.lineTo(-x,notch);outline.absarc(-x,0,notch,Math.PI/2,-Math.PI/2,true);
    outline.lineTo(-x,-y+radius);outline.quadraticCurveTo(-x,-y,-x+radius,-y);
    edge.geometry=new T.ExtrudeGeometry(outline,{depth:7,bevelEnabled:true,bevelThickness:2,bevelSize:2,bevelSegments:4,curveSegments:10});
    edge.position.z=-9.1;const r=w<540?4.6:7.4;
    caps.forEach((s,i)=>{s.scale.setScalar(r);s.position.set((i%2?1:-1)*(w/2-r-5),(i<2?1:-1)*(h/2-r-4),1.7)})}};
}

export async function createDesk(root,projects,initial,commit,fail){
  const $=s=>root.querySelector(s), stage=$(".optics-stage"),plate=$(".archive-plate"),wrap=$(".archive-plate-wrap"),reading=$(".archive-reading"),index=$(".archive-index"),landing=$(".project-landing"),composition=$(".project-composition"),monitor=$(".crt-position"),travel=$(".archive-travel");
  const bays=Array.from(root.querySelectorAll(".disk-art"));
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
  renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,2,10000);
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.025);
  scene.environment=env.texture;scene.environmentIntensity=.51;room.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xfff6dc,0x71695a,1.02));
  const key=new T.DirectionalLight(0xffebce,1.82);key.position.set(-4,6,5);scene.add(key);
  const fill=new T.DirectionalLight(0xdde9e5,.32);fill.position.set(5,1,2);scene.add(fill);
  const hardware=sheetHardware(),glass=makeGlass(),u=glass.uniforms,crt=makeComputer(),disks=makeDisks(projects);
  scene.add(hardware.group,glass.group,crt.body,...disks);
  const wide=shadowTexture(true),tight=shadowTexture(false);
  const contact=shadow(scene,tight),cast=shadow(scene,wide),bounce=shadow(scene,wide);
  bounce.material.map=wide.clone();bounce.material.map.needsUpdate=true;bounce.material.color.set('#94f76d');bounce.material.blending=T.AdditiveBlending;
  const floorContact=shadow(crt.body,tight),floorCast=shadow(crt.body,wide);
  floorContact.rotation.x=floorCast.rotation.x=-Math.PI/2;
  floorContact.position.set(.02,-2.124,-.64);floorContact.scale.set(5.73,3.12,1);
  floorCast.position.set(.53,-2.14,-.95);floorCast.scale.set(7.66,5.93,1);
  let captures=[];
  const loader=new T.TextureLoader();
  try {captures=await Promise.all(projects.map(async p=>{const t=await loader.loadAsync(p.preview);t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t}))}
  catch(error){renderer.dispose();env.dispose();throw error}
  let active=initial,swap=null,art=null,layout=null,frame=0,near=false,disposed=false;
  let observer,sizes,calendarTexture;
  const local=v3(), aim=v3(), screen=v3(),sheet=v3(),q=new T.Quaternion();
  function setCapture(i){u.capture.value=captures[i];u.projectAspect.value=captures[i].image.width/captures[i].image.height}
  setCapture(active);
  function setCalendar(value){
    art=value;calendarTexture?.dispose();calendarTexture=new T.CanvasTexture(value.canvas);calendarTexture.anisotropy=4;
    u.history.value=calendarTexture;
    const {width,height,anchor:c}=value.layout;
    u.anchor.value.set((c.x+c.w*.43)/width,1-(c.y+c.h*.43)/height);
    u.sheetSize.value.set(width,height);u.cell.value.set(c.w/width,c.h/height);hardware.resize(width,height);schedule();
  }
  // Use layout coordinates here. TicketPass temporarily scales the whole destination.
  function origin(el,ancestor){
    let x=0,y=0;
    while(el && el!==ancestor){x+=el.offsetLeft;y+=el.offsetTop;el=el.offsetParent}
    return {x,y};
  }
  function measure(){
    if(disposed)return;
    const w=stage.clientWidth,h=stage.clientHeight,top=parseFloat(getComputedStyle(wrap).top)||80;
    const wrapH=wrap.offsetHeight, handoff=top+wrapH;
    root.style.setProperty('--handoff-height',handoff+'px');
    const readingY=reading.offsetHeight;
    const monitorPos=origin(monitor,landing);
    layout={w,h,top,plateW:plate.offsetWidth,plateH:plate.offsetHeight,plateX:reading.offsetLeft,
      naturalTop:root.querySelector('.archive-mast').offsetHeight+parseFloat(getComputedStyle(wrap).marginTop),
      readingY,bridgeStart:readingY-handoff,projectY:landing.offsetTop,indexY:index.offsetTop,
      monitor:{...monitorPos,w:monitor.offsetWidth,h:monitor.offsetHeight},
      bays:bays.map(b=>({...origin(b,landing),w:b.offsetWidth,h:b.offsetHeight})),
      stageEnd:root.offsetHeight-h,small:w<=760};
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);schedule();
  }
  function settle(i){active=i;swap=null;setCapture(i);commit(i)}
  function select(i){
    if(disposed)return;
    if((!swap && active===i)||swap?.to===i)return;
    if(!near){settle(i);return}
    swap={to:i,start:performance.now(),poses:disks.map(d=>({pos:d.position.clone(),q:d.quaternion.clone(),s:d.scale.x}))};
    schedule();
  }
  function schedule(){if(!disposed && near && !frame)frame=requestAnimationFrame(paint)}
  function positionShadow(mesh,x,y,z,w,h,opacity){
    mesh.position.set(x,y,z);mesh.scale.set(w,h,1);mesh.material.opacity=opacity;
  }
  function paint(now){
    frame=0;if(!art || !layout || !near || document.hidden)return;
    const L=layout,{w,h,plateW,plateH}=L,rootTop=root.getBoundingClientRect().top;
    const stageY=clamp(-rootTop,0,L.stageEnd), f=h/(2*Math.tan(T.MathUtils.degToRad(16)));
    const p=clamp((stageY-L.bridgeStart)/(L.projectY-L.bridgeStart));
    const landOffset=Math.max(0,stageY-L.projectY), finish=smooth(.82,1,p);
    const dock=clamp((p-.80)/.19);
    composition.style.transform=dock>0 && stageY<L.projectY?'translateY('+(stageY-L.projectY)*smooth(0,1,dock)+'px)':'';
    composition.style.opacity=String(finish);
    composition.inert=p<.92;
    const readingFade=1-smooth(0,.11,p);
    wrap.style.opacity=String(readingFade);wrap.inert=p>.04;
    index.style.opacity=String(readingFade);index.inert=p>.04;
    const y=Math.max(L.naturalTop-stageY,L.top);
    root.style.setProperty('--index-clip',Math.max(0,Math.min(stageY+L.top+wrap.offsetHeight-L.indexY,index.offsetHeight))+'px');
    const scale=L.monitor.w/5.26, m=L.monitor;
    crt.body.scale.setScalar(scale);
    crt.body.position.set(m.x+m.w*.48-w/2,h/2-(m.y+m.h*.49-landOffset),-scale*.42);
    crt.body.rotation.set(.075,L.small?-.13:-.27,-.003);
    crt.body.updateMatrixWorld(true);crt.body.localToWorld(screen.set(0,SCREEN.y,SCREEN.z));
    const bend=smooth(.48,.65,p), tube=smooth(.52,.66,p);
    const lift=smooth(0,.23,p),drop=1-tube;
    sheet.set(L.plateX+plateW/2-w/2,h/2-(y+plateH/2),lift*24);
    const turn=L.small?.36:1.01;
    q.setFromEuler(new T.Euler(-turn*lift*(1-.82*smooth(.27,.53,p)), -.14*lift, -.045*lift)).slerp(crt.body.quaternion,tube);
    const gw=mix(plateW,scale*SCREEN.w,tube),gh=mix(plateH,scale*SCREEN.h,tube);
    glass.group.position.copy(sheet).lerp(screen,tube);glass.group.quaternion.copy(q);glass.group.scale.set(gw,gh,1);
    u.shell.value=tube;u.curve.value=bend;u.depth.value=scale*.093;u.aspect.value=gw/gh;u.progress.value=p;
    u.scan.value=mix(-.018,1.018,smooth(.625,.827,p));u.macro.value=smooth(.28,.46,p)*(1-smooth(.62,.79,p));
    hardware.group.visible=p<.50;hardware.group.position.copy(sheet);hardware.group.quaternion.copy(q);crt.body.visible=p>.59;
    const a=u.anchor.value;
    const rim=.55*(2*a.x-1)**2+.45*(2*a.y-1)**2;
    local.set((a.x-.5)*gw,(a.y-.5)*gh,bend*u.depth.value*(1-rim)).applyQuaternion(q).add(glass.group.position);
    const approach=.86*smooth(0,.19,p)+.14*smooth(.18,.48,p), pull=smooth(.61,.91,p);
    aim.copy(local).multiplyScalar(approach*(1-pull));
    const uvCrop=Math.min(1,(gw/gh)*(plateH/plateW));
    const close=f*(gw*u.cell.value.x/uvCrop*(L.small?2.05:2.9))/w;
    const mid=f*.47;
    // Log distance keeps the focal square trackable through the macro push.
    const zoomIn=mix(Math.log(f),Math.log(mid),smooth(0,.20,p));
    const distance=mix(Math.exp(mix(zoomIn,Math.log(close),smooth(.18,.495,p))),f,pull);
    camera.near=clamp(distance*.055,1,48);camera.far=f*3.2;camera.updateProjectionMatrix();
    camera.position.set(aim.x,aim.y,aim.z+distance);camera.quaternion.copy(identity);
    if(p<.50){
      positionShadow(contact,sheet.x+3,sheet.y-5-lift*13,-20,plateW*1.14,plateH*(1.48-lift*.3),.84-.34*lift);
      positionShadow(cast,sheet.x+14+lift*24,sheet.y-19-lift*11,-22,plateW*1.18,plateH*1.60,.66);
      positionShadow(bounce,sheet.x+4,sheet.y-plateH*.49-5,-16,plateW*1.21,plateH*.19,drop);
    }else{
      contact.material.opacity=0;cast.material.opacity=0;
      bounce.material.opacity=0;
    }
    positionDisks(p,now,landOffset,scale);
    renderer.render(scene,camera);
    root.setAttribute("data-painted","");
    if(swap)schedule();
  }
  function positionDisks(p,now,offset,scale){
    const {w,h,bays}=layout,elapsed=swap?clamp((now-swap.start)/745):0;
    if(swap && elapsed>=1)settle(swap.to);
    const seat=crt.body.localToWorld(v3(1,-1.57,.44));
    const seatedRotation=crt.body.quaternion.clone().multiply(rot(-1.35,0));
    disks.forEach((disk,i)=>{
      disk.visible=p>.76;if(!disk.visible)return;
      const bay=bays[i], rack=v3(bay.x+bay.w/2-w/2,h/2-(bay.y+bay.h*.5-offset),0);
      const size=Math.min(bay.w*.98,bay.h*.99),stand=rot(-.15,-.04,(-2+i)*.018);
      const inserted=seat.clone().add(v3(0,.015,-.62).multiplyScalar(scale).applyQuaternion(crt.body.quaternion));
      const lip=seat.clone().add(v3(0,.015,.68).multiplyScalar(scale).applyQuaternion(crt.body.quaternion));
      if(!swap){
        disk.position.copy(i===active?inserted:rack);disk.quaternion.copy(i===active?seatedRotation:stand);disk.scale.setScalar(i===active?scale*1.39:size);return;
      }
      const from=swap.poses[i];
      if(i===swap.to){
        const lift=smooth(.20,.49,elapsed),align=smooth(.40,.76,elapsed),push=smooth(.76,.98,elapsed);
        disk.position.copy(from.pos);disk.position.y+=lift*(1-align)*size*.62;
        disk.position.lerp(lip,align).lerp(inserted,push);
        disk.quaternion.copy(from.q).slerp(seatedRotation,align);
        disk.scale.setScalar(mix(from.s,scale*1.39,align));
      }else{
        const eject=i===active?smooth(0,.21,elapsed):0,back=smooth(.21,.61,elapsed);
        disk.position.copy(from.pos).lerp(lip,eject).lerp(rack,back);disk.position.y+=Math.sin(Math.PI*back)*size*.57;
        disk.quaternion.copy(from.q).slerp(stand,back);disk.scale.setScalar(mix(from.s,size,back));
      }
    });
    crt.led.material.emissiveIntensity=swap?1+4*smooth(.73,.96,elapsed):.7;
  }
  function lost(event){event.preventDefault();fail()}
  function mount(){
    const landingTop=landing.getBoundingClientRect().top,keep=landingTop<innerHeight*.30;
    stage.append(renderer.domElement);root.setAttribute('data-scene','');
    measure();
    if(keep){const delta=landing.getBoundingClientRect().top-landingTop;if(Math.abs(delta)>1)jumpTo(scrollY+delta)}
    sizes=new ResizeObserver(measure);[stage,reading,wrap,composition,monitor,travel].forEach(el=>sizes.observe(el));
    observer=new IntersectionObserver(([e])=>{near=e.isIntersecting;if(!near && swap)settle(swap.to);schedule()},{rootMargin:"120px"});
    observer.observe(root);
    renderer.domElement.addEventListener('webglcontextlost',lost);
    window.addEventListener('scroll',schedule,{passive:true});document.addEventListener('visibilitychange',schedule);
  }
  function dispose(){
    disposed=true;cancelAnimationFrame(frame);observer?.disconnect();sizes?.disconnect();
    if(swap)settle(swap.to);
    window.removeEventListener('scroll',schedule);document.removeEventListener('visibilitychange',schedule);
    renderer.domElement.removeEventListener('webglcontextlost',lost);
    for(const e of [wrap,index,composition]){e.style.removeProperty('opacity');e.style.removeProperty('transform');e.inert=false}
    const resources=new Set([...captures,wide,tight,env,calendarTexture]);
    scene.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material){resources.add(o.material);for(const t of Object.values(o.material))if(t?.isTexture)resources.add(t)}});
    resources.forEach(r=>r?.dispose());renderer.dispose();renderer.domElement.remove();root.removeAttribute('data-scene');root.removeAttribute('data-painted');
  }
  return {mount,setCalendar,select,dispose};
}
