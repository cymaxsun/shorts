import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {ctex, rng} from "../../../templates/bridge/paint";
import {twoTone, untone} from "../../../templates/bridge/shade";
import {NOINK} from "../../../templates/bridge/ink";
import {Vec} from "./story";

const TAU = Math.PI * 2;
const cube = new T.BoxGeometry();
const cyl = new T.CylinderGeometry(1, 1, 1, 24);
const sphere = new T.SphereGeometry(1, 14, 10);
const lamberts = new Map<string, T.Material>();
const flatColors = new Map<string, T.Material>();
const glaze = new Map<string, T.Texture>();
export const basic = (hex: string) => {
  if (!flatColors.has(hex)) flatColors.set(hex, new T.MeshBasicMaterial({color:untone(hex)}));
  return flatColors.get(hex)!;
};

function wash(color: string) {
  if (glaze.has(color)) return glaze.get(color)!;
  const map = ctex("aqua wash " + color, 512, 512, (g, r) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 512, 512);
    for(let i=0;i<300;i++) {
      g.fillStyle = i % 2 ? "rgba(255,237,212,.017)" : "rgba(21,30,58,.019)";
      g.beginPath();
      g.ellipse(r()*512,r()*512,5+r()*70,1+r()*8,r()*.55,0,TAU);
      g.fill();
    }
    for(let i=0;i<5500;i++) {
      g.fillStyle = i % 2 ? "rgba(250,237,212,.05)" : "rgba(25,31,53,.055)";
      g.fillRect(r()*512,r()*512,1+r()*4,1+r()*2);
    }
  });
  glaze.set(color,map);
  return map;
}
export function paint(hex: string, textured = false) {
  const key = hex + textured;
  if (!lamberts.has(key)) {
    const m = new T.MeshLambertMaterial(textured ? {map:wash(hex)} : {color:hex});
    lamberts.set(key, twoTone(m, .55));
  }
  return lamberts.get(key)!;
}

export function group(parent: T.Object3D, at: Vec = [0,0,0]) {
  const g = new T.Group();
  g.position.set(...at);
  parent.add(g);
  return g;
}
function mesh(g: T.Object3D, geometry: T.BufferGeometry, material: T.Material, at: Vec, scale: Vec) {
  const m = new T.Mesh(geometry, material);
  m.position.set(...at);
  m.scale.set(...scale);
  g.add(m);
  return m;
}
export const box = (g: T.Object3D, at: Vec, size: Vec, m: T.Material) => mesh(g,cube,m,at,size);
export const cylinder = (g: T.Object3D, at: Vec, size: Vec, m: T.Material) => mesh(g,cyl,m,at,size);
export const ellipsoid = (g: T.Object3D, at: Vec, size: Vec, m: T.Material) => mesh(g,sphere,m,at,size);

export function extrude(g: T.Object3D, points: [number,number][], depth: number, m: T.Material, at: Vec = [0,0,0], bevel = 0) {
  const s = new T.Shape();
  s.moveTo(...points[0]);
  points.slice(1).forEach((p)=>s.lineTo(...p));
  s.closePath();
  const geo = new T.ExtrudeGeometry(s,{depth,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1});
  return mesh(g,geo,m,at,[1,1,1]);
}

export function bar(g:T.Object3D, start:Vec, end:Vec, w:number, h:number, material:T.Material) {
  const a = new T.Vector3(...start), b = new T.Vector3(...end);
  const center = a.clone().add(b).multiplyScalar(.5);
  const m = box(g,[center.x,center.y,center.z],[w,h,a.distanceTo(b)],material);
  m.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),b.sub(a).normalize());
  return m;
}

export function panel(g:T.Object3D, key:string, label:string, at:Vec, w:number, h:number, fg:string, bg:string, angle=0) {
  const tex = ctex("aqua panel "+key,768,192,(ctx)=>{
    ctx.fillStyle=bg;
    ctx.fillRect(0,0,768,192);
    ctx.font="900 100px Arial, sans-serif";
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    ctx.fillStyle=fg;
    ctx.fillText(label,384,97,700);
  });
  const m = mesh(g,new T.PlaneGeometry(),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}),at,[w,h,1]);
  m.rotation.y=angle;
  m.layers.set(NOINK);
  return m;
}

export function bake(g:T.Group) {
  const byMat = new Map<T.Material,T.BufferGeometry[]>();
  g.updateMatrixWorld(true);
  const inverse = g.matrixWorld.clone().invert();
  const flat: T.Mesh[] = [];
  g.traverse((o)=>{
    if (!(o instanceof T.Mesh) || Array.isArray(o.material) || o.layers.mask !== 1 || o.material.transparent) return;
    const geometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geometry.applyMatrix4(inverse.clone().multiply(o.matrixWorld));
    const list = byMat.get(o.material) ?? [];
    list.push(geometry);
    byMat.set(o.material,list);
    flat.push(o);
  });
  flat.forEach((o)=>o.removeFromParent());
  for(const [material, geometries] of byMat) {
    const geo = mergeGeometries(geometries,false);
    if(geo) g.add(new T.Mesh(geo,material));
    geometries.forEach((p)=>p.dispose());
  }
}

export function car(parent:T.Object3D, color:string, scale=1) {
  const g=group(parent);
  g.scale.setScalar(scale);
  const rubber=paint("#232b3b"), glass=paint("#386386"), chrome=paint("#d9d5d0");
  const cabin=extrude(g,[[-.69,.54],[-.43,.98],[.38,.98],[.76,.54]],.94,paint(color),[0,0,-.47],.035);
  cabin.castShadow=true;
  extrude(g,[[-.62,.61],[-.40,.91],[-.10,.91],[-.10,.61]],.024,glass,[0,0,.487],.008);
  extrude(g,[[-.04,.61],[-.04,.91],[.34,.91],[.63,.61]],.024,glass,[0,0,.487],.008);
  const rearGlass=box(g,[-.555,.80,0],[.39,.055,.80],glass);
  rearGlass.rotation.z=1.01;
  const frontGlass=box(g,[.565,.78,0],[.43,.052,.80],glass);
  frontGlass.rotation.z=-.92;
  extrude(g,[[-1.10,.20],[-1.16,.38],[-1.01,.62],[.80,.62],[1.12,.47],[1.16,.27],[1.05,.18]],1.04,paint(color,true),[0,0,-.52],.045);
  for (const z of [-.535,.535]) {
    for (const x of [-.73,.72]) {
      cylinder(g,[x,.23,z],[.235,.17,.235],rubber).rotation.x=Math.PI/2;
      cylinder(g,[x,.23,z*1.15],[.119,.029,.119],chrome).rotation.x=Math.PI/2;
    }
    box(g,[1.143,.434,z*.78],[.082,.108,.19],basic("#fff2b0"));
    box(g,[-1.14,.424,z*.8],[.082,.108,.19],basic("#ef7355"));
  }
  box(g,[1.156,.285,0],[.07,.071,.95],chrome);
  box(g,[-1.151,.275,0],[.07,.07,.93],chrome);
  return g;
}

export function ship(parent:T.Object3D, withWake = true) {
  const g=group(parent);
  const hull = (color:string, y:number, depth:number, scale:number) => {
    const p:[number,number][]=[[-9,-1.62],[-7.8,-2.37],[4.8,-2.37],[6.9,-1.78],[9.4,0],[6.9,1.78],[4.8,2.37],[-7.8,2.37],[-9,1.62]];
    const h=extrude(g,p,depth,paint(color,true),[0,y,0],.12);
    h.rotation.x=-Math.PI/2;
    h.scale.set(scale,scale,1);
  };
  hull("#a24c42",-.68,.64,.94);
  hull("#30465f",-.05,1.19,1);
  hull("#e3cbb3",1.13,.17,1.005);
  hull("#a79986",1.27,.12,.97);
  const colors=["#be554c","#5f99ae","#dc9659","#629480","#d6ae69","#617b9f"];
  for (let col=0;col<6;col++) for(let row=0;row<3;row++) {
    const x=-4.8+col*2.03, z=-1.43+row*1.43;
    const stack=col===5?1:2+((col+row)%3===0?1:0);
    for(let k=0;k<stack;k++){
      const y=1.78+k*.81;
      box(g,[x,y,z],[1.91,.77,1.34],paint(colors[(col*2+row+k)%colors.length],true));
      box(g,[x,y,z+.681],[1.77,.11,.018],paint("#acb0ae"));
      for(const end of [-.9,.9]) box(g,[x+end,y,z+.69],[.045,.69,.024],paint("#e4ba92"));
    }
  }
  const white=paint("#f6e5cd",true), dark=paint("#314c61");
  box(g,[-7.02,2.22,0],[2.6,1.7,3.14],white);
  box(g,[-7.0,3.24,0],[3.06,.60,3.57],white);
  box(g,[-6.96,3.41,0],[3.11,.24,3.6],dark);
  box(g,[-6.96,3.58,0],[3.2,.17,3.7],white);
  for(let i=0;i<5;i++) box(g,[-8.15+i*.53,3.41,1.807],[.07,.27,.04],white);
  box(g,[-8.17,4.18,0],[.7,1.29,.79],paint("#e89a57"));
  box(g,[-8.17,4.73,0],[.74,.33,.85],dark);
  for(const z of [-1.4,1.4]) {
    bar(g,[6.12,1.34,z],[6.12,3.48,z],.10,.10,white);
    bar(g,[5.32,2.78,z],[6.9,2.78,z],.09,.09,white);
  }
  for(const side of [-1,1]) for(let i=0;i<8;i++){
    box(g,[-7.6+i*1.7,1.56,side*2.18],[.046,.48,.057],white);
  }
  if (withWake) {
    for(let i=0;i<9;i++){
      const w=1.75+i*.27;
      const line=bar(g,[-9.1-i*.76,.037,w],[-11.8-i*.69,.037,w+.68],.11,.012,basic(i%2===0?"#c3f4ee":"#82d3dd"));
      line.layers.set(NOINK);
      const other=bar(g,[-9.1-i*.76,.039,-w],[-11.9-i*.69,.039,-w-.62],.095,.012,basic("#8bdae1"));
      other.layers.set(NOINK);
    }
  }
  bake(g);
  return g;
}

export function plane(parent:T.Object3D) {
  const g=group(parent);
  const cream=paint("#fff1db"), coral=paint("#c75a62"), glass=paint("#344b6c");
  ellipsoid(g,[0,0,0],[4.12,.64,.61],cream);
  const wings:[number,number][]=[[-1.9,-.30],[.77,-.27],[-1.03,-4.1],[-1.77,-4.1]];
  for(const sign of [-1,1]){
    const p=extrude(g,wings.map(([x,z])=>[x,z*sign]),.11,cream,[0,-.16,0],.05);
    p.rotation.x=Math.PI/2;
    const stab=extrude(g,[[-3.71,-.2*sign],[-2.7,-.2*sign],[-3.57,-1.65*sign],[-4,-1.65*sign]],.08,coral,[-.02,.04,0]);
    stab.rotation.x=Math.PI/2;
    ellipsoid(g,[-.54,-.28,sign*1.33],[.9,.34,.34],cream);
    ellipsoid(g,[.16,-.28,sign*1.33],[.29,.28,.29],glass);
    for(let i=0;i<11;i++) box(g,[-2.90+i*.45,.15,sign*.551],[.16,.091,.038],glass);
  }
  extrude(g,[[-3.96,.21],[-2.60,.37],[-3.72,2.04],[-4.08,2.03]],.12,coral,[0,0,-.06],.04);
  ellipsoid(g,[3.20,.30,0],[.63,.19,.40],glass);
  bake(g);
  return g;
}

export function bridge(parent:T.Object3D, from:number, to:number, y=4.4) {
  const g=group(parent);
  const asphalt=paint("#465065",true), stone=paint("#bec9cc",true), cap=paint("#f3e1cd");
  const center=(from+to)/2, length=to-from;
  box(g,[center,y-.33,0],[length,.62,6.6],stone);
  box(g,[center,y,.0],[length,.09,6.1],asphalt);
  box(g,[center,y+.18,0],[length,.27,.23],stone);
  for(const z of [-3.24,3.24]) {
    box(g,[center,y+.10,z],[length,.24,.22],stone);
    box(g,[center,y+.59,z],[length,.07,.085],cap);
    for(let x=from+1;x<to;x+=2.6) box(g,[x,y+.35,z],[.08,.51,.08],stone);
  }
  for(let x=from+1.3;x<to-.5;x+=2.8) for(const z of [-1.52,1.52]) {
    box(g,[x,y+.052,z],[1.28,.012,.07],cap);
  }
  for(let x=from+2;x<to-1;x+=8.9) {
    cylinder(g,[x,(y-3.4)/2,0],[.65,y+3.3,.97],stone);
    box(g,[x,y-.86,0],[1.58,.49,4.84],stone);
  }
  bake(g);
  return g;
}

export function island(parent:T.Object3D) {
  const g=group(parent);
  g.position.set(-12,0,0);
  const edge:[number,number][]=[[-10,0],[-7.5,-3.85],[-3.5,-5.35],[5.5,-5.35],[8.5,-3.8],[9.3,-2],[9.3,2],[8.5,3.8],[5.5,5.35],[-3.5,5.35],[-7.5,3.85]];
  const floor=(y:number, depth:number, m:T.Material, s:number) => {
    const f=extrude(g,edge,depth,m,[0,y,0],.10);
    f.scale.set(s,s,1);
    f.rotation.x=-Math.PI/2;
    return f;
  };
  floor(-.38,1.73,paint("#8e9da8",true),1.11);
  floor(1.32,.51,paint("#d6c3ae",true),1.05);
  const cream=paint("#eee0cf",true), navy=paint("#3f5d77",true), terracotta=paint("#b9745e",true);
  for(let i=0;i<4;i++){
    const y=2.11+i*1.42;
    floor(y,.24,cream,1-.05*i);
    if(i<3) {
      box(g,[2.0,y+.77,-1.64],[9.5,1.30,3.50],navy);
      for(let x=-6.0;x<6.8;x+=1.46) {
        box(g,[x,y+.76,3.05],[.21,1.31,.18],cream);
        box(g,[x,y+.72,-3.18],[.21,1.31,.18],cream);
      }
      for(let x=-5.3;x<7;x+=3.1) {
        const c=car(g,["#4e91a8","#d86256","#deb978"][Math.round(x+6)%3],.62);
        c.position.set(x,y+.26,1.15);
        c.rotation.y=(i%2)*Math.PI;
      }
    }
  }
  const roof=6.6;
  floor(roof,.24,terracotta,.8);
  box(g,[.40,roof+.76,.15],[10.0,1.28,5.0],cream);
  box(g,[.40,roof+.86,2.66],[9.1,.72,.08],basic("#d89a67"));
  for(let i=0;i<8;i++) box(g,[-4.0+i*1.15,roof+.86,2.74],[.07,.79,.09],cream);
  box(g,[.4,roof+1.45,.15],[11.25,.23,5.8],terracotta);
  box(g,[-.1,roof+1.63,.15],[7.8,.19,4.65],cream);
  for(const x of [-4.8,5.6]) {
    cylinder(g,[x,roof+.23,3.35],[.32,.49,.32],terracotta);
    ellipsoid(g,[x,roof+.67,3.35],[.46,.53,.43],paint("#6c9468",true));
  }
  for(let i=0;i<6;i++){
    const z=2.8+i*.31;
    box(g,[5.95+i*.27,roof+.33,z],[.16,.65,.15],cream);
  }
  box(g,[.25,7.63,3.08],[4.35,.48,.16],paint("#254752"));
  panel(g,"umihotaru","UMIHOTARU",[.25,7.63,3.165],4.23,.43,"#fff2df","#254752");
  const portal=group(g,[-6.85,1.68,2.6]);
  const portalArch=new T.Mesh(new T.CircleGeometry(1.85,32,0,Math.PI),basic("#202d40"));
  portalArch.scale.set(1,.84,1);
  portal.add(portalArch);
  box(portal,[0,-.19,0],[3.69,.38,.16],basic("#202d40"));
  const entryFrame=new T.Mesh(new T.TorusGeometry(1.86,.13,10,38,Math.PI),cream);
  entryFrame.scale.set(1,.84,1);
  portal.add(entryFrame);
  bake(g);
  return g;
}

export function skyline(g:T.Object3D) {
  const r=rng(1687);
  for(let layer=0;layer<2;layer++){
    const z=-145+layer*29;
    const mat=paint(layer?"#6d89ac":"#89a1bf",true);
    box(g,[0,-.77,z],[340,1.5,20],mat);
    for(let n=0;n<65;n++){
      const x=-153+n*4.8+(r()-.5)*2,h=1.8+r()*(layer?6:11);
      box(g,[x,h/2-.19,z-r()*12],[1.2+r()*3.8,h,2+r()*4.7],mat);
    }
  }
}
