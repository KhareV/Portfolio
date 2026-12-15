import * as T from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {DRACOLoader} from "three/addons/loaders/DRACOLoader.js";
import {makeComputer,makeDisks,SCREEN} from "./objects";
import {makeGlass} from "./glass";
import {prepareFloppy,floppyFactory} from "./floppy";
import {createDusk} from "./dusk";
import {jumpTo} from "../../lib/scrollOwner";
import {createBufferParking} from "../../lib/bufferParking";
import {bakeEnvironment} from "../../lib/pmrem";
import {collectSceneTextures,warmTextures} from "../../lib/textureStreamer";
import {DRACO_DECODER_PATH} from "../../lib/assetPaths.js";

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

// Paper labels for the disks; the blank one is an invitation.
function diskLabel(name,color,blank){
  const canvas=document.createElement('canvas');canvas.width=468;canvas.height=300;
  const c=canvas.getContext('2d');
  c.fillStyle='#ece2cc';c.fillRect(0,0,468,300);
  c.strokeStyle='#bcc6d4';c.lineWidth=1.5;
  for(let y=158;y<292;y+=32){c.beginPath();c.moveTo(20,y);c.lineTo(448,y);c.stroke();}
  if(blank){
    c.fillStyle='#2b2c27';c.font='italic 84px Georgia, serif';c.fillText('yours?',34,128);
    c.font='21px ui-monospace, Menlo, monospace';c.fillStyle='#6e6857';c.fillText('NEW PROJECT · 1.44 MB',36,272);
  }else{
    c.fillStyle=color;c.fillRect(0,0,468,24);
    c.fillStyle='#262b22';c.font='76px Georgia, serif';c.fillText(name,26,124,416);
    c.font='26px ui-monospace, Menlo, monospace';c.fillStyle='#5b5648';c.fillText('VEDANT KHARE',30,270);
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}

export async function createDesk(root,projects,initial,commit,fail){
  const $=s=>root.querySelector(s), stage=$(".optics-stage"),plate=$(".archive-plate"),wrap=$(".archive-plate-wrap"),reading=$(".archive-reading"),index=$(".archive-index"),landing=$(".project-landing"),composition=$(".project-composition"),monitor=$(".crt-position"),travel=$(".archive-travel");
  const light=$(".desk-light");
  const workCopy=$(".work-copy"),rack=$(".disk-rack"),notes=$(".project-notes");
  const bays=Array.from(root.querySelectorAll(".disk-art"));
  const small0=matchMedia("(max-width: 760px)").matches;
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
  renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  renderer.domElement.style.cssText="display:block;width:100%;height:100%";
  // Keep context creation, environment baking and mesh construction in
  // separate frames while the previous section is still moving.
  await new Promise(requestAnimationFrame);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,2,10000);
  const room=new RoomEnvironment();let env;
  try{env=await bakeEnvironment(renderer,room,.025)}catch(error){renderer.dispose();throw error}finally{room.dispose()}
  scene.environment=env.texture;scene.environmentIntensity=.51;
  await new Promise(requestAnimationFrame);
  const hemi=new T.HemisphereLight(0xfff6dc,0x71695a,1.02);scene.add(hemi);
  const key=new T.DirectionalLight(0xffebce,1.82);key.position.set(-4,6,5);scene.add(key);
  const fill=new T.DirectionalLight(0xdde9e5,.32);fill.position.set(5,1,2);scene.add(fill);
  const keyDay=new T.Color(0xffebce),keyDusk=new T.Color(0xff9c58);
  const hardware=sheetHardware(),glass=makeGlass(),u=glass.uniforms,crt=makeComputer();
  const ledGreen=crt.led.material.color.clone(),ledGlow=crt.led.material.emissive.clone(),amber=new T.Color('#ffb648');
  scene.add(hardware.group,glass.group);
  const wide=shadowTexture(true),tight=shadowTexture(false);
  const contact=shadow(scene,tight),cast=shadow(scene,wide),bounce=shadow(scene,wide);
  bounce.material.map=wide.clone();bounce.material.map.needsUpdate=true;bounce.material.color.set('#94f76d');bounce.material.blending=T.AdditiveBlending;
  // The calendar is rendered with the monitor (and its two point lights)
  // hidden. Start linking this lighting variant while the models download.
  const linking=[renderer.compileAsync(scene,camera)];
  scene.add(crt.body);
  const floorContact=shadow(crt.body,tight),floorCast=shadow(crt.body,wide);
  floorContact.rotation.x=floorCast.rotation.x=-Math.PI/2;
  floorContact.position.set(.02,-2.124,-.64);floorContact.scale.set(5.73,3.12,1);
  floorCast.position.set(.53,-2.14,-.95);floorCast.scale.set(7.66,5.93,1);
  const lampShadow=shadow(crt.body,tight);lampShadow.rotation.x=-Math.PI/2;
  lampShadow.position.set(-3.3,-2.13,-1.62);lampShadow.scale.set(2.1,1.5,1);lampShadow.visible=false;

  const loader=new GLTFLoader(),draco=new DRACOLoader().setDecoderPath(DRACO_DECODER_PATH).setWorkerLimit(1);
  loader.setDRACOLoader(draco);
  const textures=new T.TextureLoader();
  let captures=[],floppy=null,lampModel=null;
  try {
    [captures,floppy,lampModel]=await Promise.all([
      Promise.all(projects.map(async p=>{const t=await textures.loadAsync(p.preview);t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t})),
      loader.loadAsync('/dusk/floppy.glb').catch(()=>null),
      small0?null:loader.loadAsync('/dusk/lamp.glb').catch(()=>null),
    ]);
  }catch(error){renderer.dispose();env.dispose();draco.dispose();throw error}
  draco.dispose();

  // Disks: the downloaded floppy when it loads, the modelled ones otherwise.
  const labels=[];
  let make=null;
  try {if(floppy)make=floppyFactory(prepareFloppy(floppy.scene),Math.min(4,renderer.capabilities.getMaxAnisotropy()))}catch{make=null}
  floppy?.scene.traverse(o=>o.geometry?.dispose());
  const label=(...a)=>{const t=diskLabel(...a);labels.push(t);return t};
  const disks=make?projects.map(p=>make({color:p.color,label:label(p.diskLabel || p.name,p.color)})):makeDisks(projects);
  let blank;
  if(make)blank=make({smoked:true,label:label('','',true)});
  else{blank=makeDisks([{name:'yours?',color:'#c9ccc8'}])[0];blank.traverse(o=>{if(o.material){o.material.transparent=true;o.material.opacity=.7}})}
  const diskHeight=make?1.04:.97;
  scene.add(...disks,blank);

  const dusk=await createDusk({renderer,scene,crt,glass,small:small0,lampModel});
  if(dusk.lamp)lampShadow.visible=true;
  // Link the monitor and disk materials before the zoom brings them on screen,
  // and the void's, which appears once the monitor and its lights have gone.
  // The first paint then never waits on the GPU driver.
  linking.push(renderer.compileAsync(scene,camera));
  crt.body.visible=false;
  linking.push(dusk.compileVoid(camera));
  await Promise.all(linking);
  const stopWarming=warmTextures(renderer,[captures[initial],...collectSceneTextures(scene)]);
  const host=document.createElement('div');host.className='dusk-host';host.hidden=true;document.body.append(host);
  let hosted=false;
  function hostCanvas(on){
    if(on===hosted)return;
    hosted=on;(on?host:stage).append(renderer.domElement);host.hidden=!on;
  }

  let shownQ=-1,active=initial,swap=null,art=null,layout=null,frame=0,near=false,disposed=false,styled=false;
  let observer,sizes,calendarTexture,parking,calendarFrame;
  // A frame only changes with scroll inside the desk's run, during the dusk,
  // or when a disk, the calendar or the size changes. Everything else (the
  // pass from About, which keeps the desk at rest while it scrolls) would
  // redraw the same full-screen picture on every scroll event.
  let dirty=true,paintedKey="";
  function invalidate(){dirty=true;schedule()}
  const local=v3(), aim=v3(), screen=v3(),sheet=v3(),q4=new T.Quaternion();
  const origin=v3(),normal=v3(),target=v3(),pos=v3(),tmp=v3(),lampAt=new T.Vector2(),glowAt=new T.Vector2();
  function setCapture(i){u.capture.value=captures[i];u.projectAspect.value=captures[i].image.width/captures[i].image.height}
  setCapture(active);
  function setCalendar(value){
    cancelAnimationFrame(calendarFrame);
    art=value;calendarTexture?.dispose();calendarTexture=new T.CanvasTexture(value.canvas);calendarTexture.anisotropy=4;
    u.history.value=calendarTexture;
    if(!near)calendarFrame=requestAnimationFrame(()=>renderer.initTexture(calendarTexture));
    const {width,height,anchor:c}=value.layout;
    u.anchor.value.set((c.x+c.w*.43)/width,1-(c.y+c.h*.43)/height);
    u.sheetSize.value.set(width,height);u.cell.value.set(c.w/width,c.h/height);hardware.resize(width,height);invalidate();
  }
  // Use layout coordinates here. TicketPass temporarily scales the whole destination.
  function origin2(el,ancestor){
    let x=0,y=0;
    while(el && el!==ancestor){x+=el.offsetLeft;y+=el.offsetTop;el=el.offsetParent}
    return {x,y};
  }
  function measure(){
    if(disposed)return;
    const w=stage.clientWidth,h=stage.clientHeight,top=parseFloat(getComputedStyle(wrap).top)||80;
    const wrapH=wrap.offsetHeight, handoff=top+wrapH;
    root.style.setProperty('--handoff-height',handoff+'px');
    const landingH=landing.offsetHeight;
    // A stuck sticky element reports its stuck offsetTop; measure from the spacer before it.
    const landingY=travel.offsetTop+travel.offsetHeight;
    root.style.setProperty('--landing-h',landingH+'px');
    const readingY=reading.offsetHeight;
    // The desk rests, fully usable, for a stretch of scroll before the dusk
    // begins, so nobody has to land on an exact pixel to pick a disk. The
    // runway grows by the same amount, so the dusk itself keeps its pace.
    const hold=Math.round(h*(w<=760?.2:.32));
    root.style.setProperty('--dusk-hold',hold+'px');
    const monitorPos=origin2(monitor,landing);
    layout={w,h,top,wrapH,indexH:index.offsetHeight,plateW:plate.offsetWidth,plateH:plate.offsetHeight,plateX:reading.offsetLeft,
      naturalTop:root.querySelector('.archive-mast').offsetHeight+parseFloat(getComputedStyle(wrap).marginTop),
      readingY,bridgeStart:readingY-handoff,projectY:landingY,indexY:index.offsetTop,
      duskStart:landingY+Math.max(0,landingH-h),hold,
      monitor:{...monitorPos,w:monitor.offsetWidth,h:monitor.offsetHeight},
      bays:bays.map(b=>({...origin2(b,landing),w:b.offsetWidth,h:b.offsetHeight})),
      parts:Array.from(workCopy.children),
      stageEnd:root.offsetHeight-h,small:w<=760};
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);invalidate();
  }
  function settle(i){active=i;swap=null;setCapture(i);commit(i);dirty=true}
  let dusking=false;
  function select(i){
    if(disposed||dusking)return;
    if((!swap && active===i)||swap?.to===i)return;
    if(!near){settle(i);return}
    swap={to:i,start:performance.now(),poses:disks.map(d=>({pos:d.position.clone(),q:d.quaternion.clone(),s:d.scale.x}))};
    schedule();
  }
  function schedule(){if(!disposed && near && !frame)frame=requestAnimationFrame(paint)}
  function positionShadow(mesh,x,y,z,w,h,opacity){
    mesh.position.set(x,y,z);mesh.scale.set(w,h,1);mesh.material.opacity=opacity;
  }
  const contactEl=()=>document.getElementById('contact');
  function contactVars(S){
    const el=contactEl();if(!el)return;
    if(!S){el.style.removeProperty('--talk');el.style.removeProperty('--write');return}
    el.style.setProperty('--talk',S.talk.toFixed(4));el.style.setProperty('--write',S.write.toFixed(4));
  }
  function unstyle(){
    if(!styled)return;styled=false;
    for(const el of [...(layout?.parts||[]),rack,notes]){el.style.removeProperty('opacity');el.style.removeProperty('transform')}
  }
  let veiled=false;
  function veil(on){
    if(on===veiled)return;veiled=on;
    const el=contactEl();if(!el)return;
    el.toggleAttribute('data-veiled',on);el.dispatchEvent(new CustomEvent('contact-veiled',{detail:on}));
  }
  function park(){hostCanvas(false);contactVars(null);veil(false);dusking=false}
  function project(local,out){
    tmp.copy(local);crt.body.localToWorld(tmp).project(camera);
    return out.set((tmp.x*.5+.5)*layout.w,(.5-tmp.y*.5)*layout.h);
  }
  function paint(now){
    frame=0;if(!art || !layout || !near || document.hidden)return;
    const swapping=!!swap;
    const time=now/1000;
    const L=layout,{w,h,plateW,plateH}=L,rootRect=root.getBoundingClientRect(),rootTop=rootRect.top;
    const scrolled=-rootTop;
    const stageY=clamp(scrolled,0,L.stageEnd), f=h/(2*Math.tan(T.MathUtils.degToRad(16)));
    const p=clamp((stageY-L.bridgeStart)/(L.projectY-L.bridgeStart));
    // Last Light: from the desk at rest to Let's Talk at the top of the page.
    const contactNode=contactEl();
    const contactTop=contactNode?contactNode.getBoundingClientRect().top:rootRect.bottom;
    const dawn=L.duskStart+L.hold;
    const q=clamp((scrolled-dawn)/Math.max(1,contactTop-rootTop-dawn));
    // A few pixels of dead zone: landing on #projects (nav jump) can round a
    // hair past the dusk start, which would otherwise lock disk selection.
    dusking=q>.002;
    if(Math.abs(q-shownQ)>.0005){shownQ=q;root.dataset.dusk=q.toFixed(3)}
    if(dusking && swap)settle(swap.to);
    dusk.seek(q);
    const S=dusk.S;
    const landOffset=Math.min(Math.max(0,stageY-L.projectY),L.duskStart-L.projectY), finish=smooth(.82,1,p);
    const dock=clamp((p-.80)/.19);
    composition.style.transform=dock>0 && stageY<L.projectY?'translateY('+(stageY-L.projectY)*smooth(0,1,dock)+'px)':'';
    composition.style.opacity=String(finish);
    const locked=p<.92 || q>.08;
    if(composition.inert!==locked)composition.inert=locked;
    if(q>0){
      styled=true;
      L.parts.forEach((el,i)=>{const k=smooth(.02+i*.016,.07+i*.016,q);el.style.opacity=String(1-k);el.style.transform=k?`translateY(${-16*k}px)`:''});
      rack.style.opacity=notes.style.opacity=String(S.rack);
    }else unstyle();
    const readingFade=1-smooth(0,.11,p);
    wrap.style.opacity=index.style.opacity=String(readingFade);
    if(wrap.inert!==(p>.04))wrap.inert=index.inert=p>.04;
    const y=Math.max(L.naturalTop-stageY,L.top);
    // Keep these changes local. Inheriting them from the desk invalidates
    // hundreds of unrelated date buttons on every scroll frame.
    const clip=clamp(stageY+L.top+L.wrapH-L.indexY,0,L.indexH);
    index.style.setProperty('--index-clip',clip+'px');
    light.style.setProperty('--gobo',String(1-.9*S.dusk));

    // The plate sticks in place while the repository list scrolls past it.
    // Its projection depends on y, bridge progress and landing offset only.
    // Resizes, new artwork and buffer restores all invalidate the cached pose.
    const frameKey=q===0 && !swapping ? y+'|'+p+'|'+landOffset : '';
    if(!dirty && frameKey && frameKey===paintedKey)return;
    const scale=L.monitor.w/5.26, m=L.monitor;
    crt.body.scale.setScalar(scale);
    crt.body.position.set(m.x+m.w*.48-w/2,h/2-(m.y+m.h*.49-landOffset),-scale*.42);
    crt.body.rotation.set(.075,L.small?-.13:-.27,-.003);
    crt.body.updateMatrixWorld(true);crt.body.localToWorld(screen.set(0,SCREEN.y,SCREEN.z));
    const bend=smooth(.48,.65,p), tube=smooth(.52,.66,p);
    const lift=smooth(0,.23,p),drop=1-tube;
    sheet.set(L.plateX+plateW/2-w/2,h/2-(y+plateH/2),lift*24);
    const turn=L.small?.36:1.01;
    q4.setFromEuler(new T.Euler(-turn*lift*(1-.82*smooth(.27,.53,p)), -.14*lift, -.045*lift)).slerp(crt.body.quaternion,tube);
    const gw=mix(plateW,scale*SCREEN.w,tube),gh=mix(plateH,scale*SCREEN.h,tube);
    glass.group.position.copy(sheet).lerp(screen,tube);glass.group.quaternion.copy(q4);glass.group.scale.set(gw,gh,1);
    u.shell.value=tube;u.curve.value=bend;u.depth.value=scale*.093;u.aspect.value=gw/gh;u.progress.value=p;
    u.scan.value=mix(-.018,1.018,smooth(.625,.827,p));u.macro.value=smooth(.28,.46,p)*(1-smooth(.62,.79,p));
    const desk=q<.53;
    hardware.group.visible=p<.50;hardware.group.position.copy(sheet);hardware.group.quaternion.copy(q4);
    crt.body.visible=p>.59 && desk;glass.group.visible=desk;
    const a=u.anchor.value;
    const rim=.55*(2*a.x-1)**2+.45*(2*a.y-1)**2;
    local.set((a.x-.5)*gw,(a.y-.5)*gh,bend*u.depth.value*(1-rim)).applyQuaternion(q4).add(glass.group.position);
    const approach=.86*smooth(0,.19,p)+.14*smooth(.18,.48,p), pull=smooth(.61,.91,p);
    aim.copy(local).multiplyScalar(approach*(1-pull));
    const uvCrop=Math.min(1,(gw/gh)*(plateH/plateW));
    const close=f*(gw*u.cell.value.x/uvCrop*(L.small?2.05:2.9))/w;
    const mid=f*.47;
    // Log distance keeps the focal square trackable through the macro push.
    const zoomIn=mix(Math.log(f),Math.log(mid),smooth(0,.20,p));
    const distance=mix(Math.exp(mix(zoomIn,Math.log(close),smooth(.18,.495,p))),f,pull);
    camera.up.set(0,1,0);
    if(q<=0){
      if(camera.fov!==32){camera.fov=32}
      camera.near=clamp(distance*.055,1,48);camera.far=f*3.2;camera.updateProjectionMatrix();
      camera.position.set(aim.x,aim.y,aim.z+distance);camera.quaternion.copy(identity);
    }else{
      // The void hangs off the dead tube's dot, in the monitor's frame.
      normal.set(0,0,1).applyQuaternion(crt.body.quaternion);
      origin.copy(screen).addScaledVector(normal,u.depth.value*u.curve.value);
      dusk.anchor(origin,crt.body.quaternion,scale);
      const square=f*Math.max(scale*SCREEN.h/(.74*h),scale*SCREEN.w/(.92*w));
      // Portrait screens see a narrow slice of the void: stand further back.
      const back=Math.max(1,Math.pow(1.6/camera.aspect,.6));
      if(q<.5){
        pos.set(0,0,f).lerp(tmp.copy(origin).addScaledVector(normal,square),S.push);
        target.set(0,0,0).lerp(origin,S.push);
        camera.fov=32;camera.near=clamp(pos.distanceTo(target)*.04,1,48);camera.far=f*4;
      }else if(q<.565){
        pos.copy(origin).addScaledVector(normal,mix(square,1.6*scale*back,S.dive));target.copy(origin);
        camera.fov=mix(32,34,S.dive);camera.near=clamp(pos.distanceTo(target)*.04,.5,48);camera.far=f*4;
      }else{
        const C=dusk.C,M=dusk.frameMatrix;
        target.set(C.tx,C.ty,C.tz);pos.set(C.px,C.py,C.pz).sub(target).multiplyScalar(back).add(target);
        pos.applyMatrix4(M);target.applyMatrix4(M);
        camera.up.copy(dusk.axes.y);camera.fov=C.fov;camera.near=.05*scale;camera.far=60*scale;
      }
      camera.position.copy(pos);camera.lookAt(target);camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    // Daylight fades with the room.
    const ambient=(1-S.dark)*(1-.28*S.dusk);
    hemi.intensity=1.02*ambient;key.intensity=1.82*ambient*(1-.15*S.dusk);fill.intensity=.32*ambient;
    key.color.copy(keyDay).lerp(keyDusk,S.dusk);key.position.set(-4,mix(6,2.4,S.dusk),5);
    scene.environmentIntensity=.51*ambient;
    floorContact.material.opacity=floorCast.material.opacity=lampShadow.material.opacity=ambient;
    if(p<.50){
      positionShadow(contact,sheet.x+3,sheet.y-5-lift*13,-20,plateW*1.14,plateH*(1.48-lift*.3),.84-.34*lift);
      positionShadow(cast,sheet.x+14+lift*24,sheet.y-19-lift*11,-22,plateW*1.18,plateH*1.60,.66);
      positionShadow(bounce,sheet.x+4,sheet.y-plateH*.49-5,-16,plateW*1.21,plateH*.19,drop);
    }else{
      contact.material.opacity=0;cast.material.opacity=0;
      bounce.material.opacity=0;
    }
    positionDisks(p,now,landOffset,scale,q,S,desk);
    const cut=clamp(contactTop,0,h);
    dusk.room({w,h,q,ambient,time,f,cut,
      lampAt:dusk.lamp?project(v3(-2.85,-2.12,-.95),lampAt):null,
      glowAt:project(v3(0,-2.12,1.05),glowAt)});
    const overlay=dusk.void({camera,w,h,time,f});
    hostCanvas(q>=.44 && q<1);
    if(q>0 && q<1)contactVars(S);else contactVars(null);
    veil(q>0 && q<.8);
    parking?.restore();
    renderer.render(scene,camera);
    if(overlay)dusk.renderOverlay();
    paintedKey=frameKey;dirty=false;
    if(!root.hasAttribute("data-painted"))root.setAttribute("data-painted","");
    if(swap || (q>.14 && q<.99))schedule();
  }
  function carry(disk,from,fromQ,fromS,to,toQ,toS,lift,align,push,lip,size){
    disk.position.copy(from);disk.position.y+=lift*(1-align)*size*.62;
    disk.position.lerp(lip,align).lerp(to,push);
    disk.quaternion.copy(fromQ).slerp(toQ,align);
    disk.scale.setScalar(mix(fromS,toS,align));
  }
  function positionDisks(p,now,offset,scale,q,S,desk){
    const {w,h,bays}=layout,elapsed=swap?clamp((now-swap.start)/745):0;
    if(swap && elapsed>=1)settle(swap.to);
    const seat=crt.body.localToWorld(v3(1,-1.57,.44));
    const seatedRotation=crt.body.quaternion.clone().multiply(rot(-1.35,0));
    const inserted=seat.clone().add(v3(0,.015,-.62).multiplyScalar(scale).applyQuaternion(crt.body.quaternion));
    const lip=seat.clone().add(v3(0,.015,.68).multiplyScalar(scale).applyQuaternion(crt.body.quaternion));
    const rackPose=i=>{
      const bay=bays[i];
      return {pos:v3(bay.x+bay.w/2-w/2,h/2-(bay.y+bay.h*.5-offset),0),q:rot(-.15,-.04,(-2+i)*.018),s:Math.min(bay.w*.98,bay.h*.99/diskHeight)};
    };
    const seated=scale*1.39;
    // The blank disk takes the drive at dusk: lift, align, seat.
    const blankIn=q>0?[smooth(.15,.18,q),smooth(.175,.22,q),smooth(.22,.25,q)]:[0,0,0];
    blank.visible=p>.76 && desk && !!bays[disks.length];
    if(blank.visible){
      const r=rackPose(disks.length);
      if(blankIn[1]>0||blankIn[0]>0)carry(blank,r.pos,r.q,r.s,inserted,seatedRotation,seated,...blankIn,lip,r.s);
      else{blank.position.copy(r.pos);blank.quaternion.copy(r.q);blank.scale.setScalar(r.s)}
    }
    disks.forEach((disk,i)=>{
      disk.visible=p>.76 && desk;if(!disk.visible)return;
      const r=rackPose(i),size=r.s;
      if(!swap){
        if(i===active && q>0){
          // The project disk leaves for the rack first.
          const eject=smooth(.12,.15,q),back=smooth(.15,.19,q);
          disk.position.copy(inserted).lerp(lip,eject).lerp(r.pos,back);disk.position.y+=Math.sin(Math.PI*back)*size*.57;
          disk.quaternion.copy(seatedRotation).slerp(r.q,back);disk.scale.setScalar(mix(seated,size,back));
          return;
        }
        disk.position.copy(i===active?inserted:r.pos);disk.quaternion.copy(i===active?seatedRotation:r.q);disk.scale.setScalar(i===active?seated:size);return;
      }
      const from=swap.poses[i];
      if(i===swap.to){
        carry(disk,from.pos,from.q,from.s,inserted,seatedRotation,seated,smooth(.20,.49,elapsed),smooth(.40,.76,elapsed),smooth(.76,.98,elapsed),lip,size);
      }else{
        const eject=i===active?smooth(0,.21,elapsed):0,back=smooth(.21,.61,elapsed);
        disk.position.copy(from.pos).lerp(lip,eject).lerp(r.pos,back);disk.position.y+=Math.sin(Math.PI*back)*size*.57;
        disk.quaternion.copy(from.q).slerp(r.q,back);disk.scale.setScalar(mix(from.s,size,back));
      }
    });
    const led=crt.led.material,warm=blankIn[2];
    led.color.copy(ledGreen).lerp(amber,warm);led.emissive.copy(ledGlow).lerp(amber,warm);
    led.emissiveIntensity=(swap?1+4*smooth(.73,.96,elapsed):.7+1.6*warm)*S.power;
  }
  function lost(event){event.preventDefault();fail()}
  function mount(){
    const landingTop=landing.getBoundingClientRect().top,keep=landingTop<innerHeight*.30;
    stage.append(renderer.domElement);root.setAttribute('data-scene','');
    measure();
    if(keep){const delta=landing.getBoundingClientRect().top-landingTop;if(Math.abs(delta)>1)jumpTo(scrollY+delta)}
    sizes=new ResizeObserver(measure);[stage,reading,wrap,index,composition,monitor,travel].forEach(el=>sizes.observe(el));
    observer=new IntersectionObserver(([e])=>{near=e.isIntersecting;dirty=true;if(!near){if(swap)settle(swap.to);park()}schedule()},{rootMargin:"120px"});
    parking=createBufferParking(renderer.domElement,root,{onRestore:invalidate});
    observer.observe(root);
    renderer.domElement.addEventListener('webglcontextlost',lost);
    window.addEventListener('scroll',schedule,{passive:true});document.addEventListener('visibilitychange',schedule);
  }
  function dispose(){
    stopWarming();
    cancelAnimationFrame(calendarFrame);
    disposed=true;cancelAnimationFrame(frame);observer?.disconnect();sizes?.disconnect();parking?.dispose();
    if(swap)settle(swap.to);
    park();unstyle();host.remove();
    window.removeEventListener('scroll',schedule);document.removeEventListener('visibilitychange',schedule);
    renderer.domElement.removeEventListener('webglcontextlost',lost);
    for(const e of [wrap,index,composition]){e.style.removeProperty('opacity');e.style.removeProperty('transform');e.inert=false}
    light.style.removeProperty('--gobo');
    index.style.removeProperty('--index-clip');
    dusk.dispose();
    const resources=new Set([...captures,...labels,wide,tight,env,calendarTexture]);
    scene.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material){resources.add(o.material);for(const t of Object.values(o.material))if(t?.isTexture)resources.add(t)}});
    resources.forEach(r=>r?.dispose());renderer.dispose();renderer.domElement.remove();root.removeAttribute('data-scene');root.removeAttribute('data-painted');
  }
  return {mount,setCalendar,select,dispose};
}
