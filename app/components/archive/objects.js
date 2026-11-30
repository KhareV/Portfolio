// Housing profiles are specified from the rear of the tube towards the glass.
import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";

export const SCREEN={w:3.92,h:2.62,y:.40,z:.34};
const material=(color,roughness=.58,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});

function box(parent,size,position,mat,r=.035){
  const mesh=new T.Mesh(new RoundedBoxGeometry(...size,2,r),mat);
  mesh.position.set(...position);parent.add(mesh);return mesh;
}
function profile(parent,rings,mat){
  const pts=[],idx=[],uv=[],n=96;
  rings.forEach(([w,h,z,power,y=0],j)=>{
    for(let i=0;i<=n;i++){
      const theta=i/n*Math.PI*2, a=Math.cos(theta),b=Math.sin(theta);
      pts.push(w*.5*Math.sign(a)*Math.abs(a)**(2/power),y+h*.5*Math.sign(b)*Math.abs(b)**(2/power),z);
      uv.push(i/n,j/(rings.length-1));
      if(i<n && j<rings.length-1){
        const k=j*(n+1)+i;idx.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);
      }
    }
  });
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const m=new T.Mesh(g,mat);parent.add(m);return m;
}
function canvasMap(w,h,paint){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  paint(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
export function makeComputer(){
  const body=new T.Group(),shell=new T.Group();shell.position.y=SCREEN.y;body.add(shell);
  const putty=material('#c5b69b',.54),base=material('#bca98b',.56),inner=material('#766852',.61),rubber=material('#24291f',.41),lip=material('#4a4835',.36);
  const grain=canvasMap(128,128,ctx=>{
    const im=ctx.createImageData(128,128);let v=9283;
    for(let i=0;i<im.data.length;i+=4){v=(v*16807)%2147483647;im.data[i]=im.data[i+1]=im.data[i+2]=180+v%70;im.data[i+3]=255}ctx.putImageData(im,0,0);
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(9,3);grain.colorSpace=T.NoColorSpace;
  putty.bumpMap=base.bumpMap=grain;putty.bumpScale=.006;base.bumpScale=.004;
  // A broad convex fillet around the opening transitions to a recessed reveal.
  profile(shell,[[3.65,2.53,-2.15,7],[4.44,3.03,-1.35,9],[4.54,3.18,-.21,11],[4.61,3.21,.15,11],[4.59,3.20,.29,11],[4.52,3.15,.37,11],[4.35,3.01,.40,10],[4.18,2.86,.405,9],[4.11,2.82,.39,8],[4.05,2.77,.34,8]],putty);
  profile(shell,[[4.05,2.77,.34,8],[4.01,2.74,.295,7],[3.96,2.69,.28,7]],inner);
  profile(shell,[[3.98,2.71,.285,7],[3.95,2.68,.325,7],[3.89,2.60,.353,7]],rubber);
  box(body,[3.3,.17,1.6],[0,-1.23,-.65],lip);
  box(body,[4.82,.77,2.32],[0,-1.67,-.72],base,.09);
  box(body,[4.67,.10,2.12],[0,-2.065,-.72],lip,.045);
  const slot=new T.Group();slot.position.set(1.0,-1.59,.456);body.add(slot);
  box(slot,[1.76,.23,.045],[0,0,0],inner,.027);
  box(slot,[1.65,.125,.053],[0,.013,.012],rubber,.018);
  box(slot,[1.58,.025,.042],[0,-.067,.025],putty,.01);
  const led=box(body,[.095,.041,.035],[1.79,-1.91,.455],material('#99bb6a'),.012);
  led.material.emissive.set('#70a32a');led.material.emissiveIntensity=.6;
  for(let i=0;i<5;i++)box(body,[1.24,.027,.016],[-1.36,-1.49-i*.076,.445],inner,.011);
  for(let i=0;i<13;i++)box(shell,[.021,.75,.046],[2.25,.07,-.23-i*.079],inner,.009);
  const badge=canvasMap(384,112,c=>{
    c.fillStyle='#493f2f';c.fillRect(0,0,384,112);c.fillStyle='#f3dfb0';c.font='italic 74px Georgia';c.fillText('VK',16,79);c.font='23px monospace';c.fillText('STUDIO',150,69);
  });
  box(body,[.56,.145,.025],[-.24,-1.70,.455],new T.MeshBasicMaterial({map:badge}),.012);
  return {body,led,slot};
}

export function makeDisks(projects){
  const steel=material('#bfbab0',.26,.72),dark=material('#44463a',.5);
  const disks=projects.map(p=>{
    const g=new T.Group(),plastic=material(p.color,.52);
    box(g,[1,.97,.084],[0,0,0],plastic,.035);
    box(g,[.59,.36,.012],[-.018,.297,.046],dark,.015);
    box(g,[.56,.35,.018],[-.023,.306,.056],steel,.012);
    box(g,[.123,.245,.016],[.138,.335,.066],plastic,.008);
    const map=canvasMap(420,202,c=>{
      c.fillStyle='#e8dbc1';c.fillRect(0,0,420,202);c.fillStyle=p.color;c.fillRect(0,0,420,16);
      c.fillStyle='#283026';c.font='38px Georgia';c.fillText(p.diskLabel || p.name,16,103,380);
      c.strokeStyle='#baa986';c.beginPath();c.moveTo(17,144);c.lineTo(400,144);c.stroke();
      c.font='17px monospace';c.fillText('VEDANT KHARE',17,179);
    });
    const sticker=new T.Mesh(new T.PlaneGeometry(.84,.42),new T.MeshBasicMaterial({map}));sticker.position.set(0,-.195,.053);g.add(sticker);
    for(const x of [-.42,.42])box(g,[.055,.064,.016],[x,-.39,.044],dark,.004);
    return g;
  });
  return disks;
}
