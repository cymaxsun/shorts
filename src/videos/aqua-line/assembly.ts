import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {ctex, rng} from "../../../templates/bridge/paint";
import {bake, bar, basic, box, cylinder, extrude, group, paint, panel} from "./models";
import {clamp, smooth, Vec} from "./story";

const centerY = 2.48;
const frameRadius = 3.60;
const segmentDepth = 0.53;
const segmentAngle = Math.PI / 3;

function segment(parent:T.Group, start:number, span:number, near:number, far:number, depth:number, material:T.Material) {
  const points: [number,number][] = [];
  for (const [radius,reverse] of [[far,false],[near,true]] as const) {
    for (let i=0;i<=20;i++) {
      const angle = start + span*(reverse ? 20-i : i)/20;
      points.push([Math.cos(angle)*radius,Math.sin(angle)*radius]);
    }
  }
  return extrude(parent,points,depth,material,[0,0,0],.024);
}

function hose(parent:T.Object3D, points:Vec[], radius:number, material:T.Material) {
  const curve = new T.CatmullRomCurve3(points.map((p)=>new T.Vector3(...p)));
  parent.add(new T.Mesh(new T.TubeGeometry(curve,32,radius,8,false),material));
}

function aimCylinder(mesh:T.Mesh, from:T.Vector3, to:T.Vector3, radius:number) {
  const axis = to.clone().sub(from);
  mesh.position.copy(from).addScaledVector(axis,.5);
  mesh.scale.set(radius,axis.length(),radius);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
}

export function makeAssembly(parent:T.Group) {
  const root = group(parent);
  const fixed = group(root);
  const steel = paint("#55697b",true);
  const casing = paint("#6e94a1",true);
  const dark = paint("#344657",true);
  const bronze = paint("#d69752",true);
  const pale = paint("#c6b4a3",true);
  const silver = paint("#afc4ca");
  const light = new T.MeshBasicMaterial({color:new T.Color(3.5,1.88,.70)});
  const instrumentLight = new T.MeshBasicMaterial({color:new T.Color(.38,1.68,.95)});
  box(fixed,[0,-.34,-4.8],[8.5,.61,21],paint("#57525c",true));
  box(fixed,[0,centerY,-15],[10.6,10.7,1],dark);

  const lining = group(fixed,[0,centerY,-5.18]);
  for (let row=0;row<7;row++) {
    const concrete = group(lining,[0,0,-row*1.04]);
    for (let j=0;j<6;j++) {
      const start = j*segmentAngle + (row%2)*.17 + .017;
      segment(concrete,start,segmentAngle-.034,3.34,frameRadius,.98,j%2 ? pale : casing);
    }
  }
  const opening = group(fixed,[0,centerY,-5.10]);
  // The crown is the last segment. The other five are already set.
  for (let i=1;i<6;i++) {
    const start = Math.PI/3 + i*segmentAngle+.020;
    segment(opening,start,segmentAngle-.04,3.14,3.52,segmentDepth,i%2 ? pale : paint("#ae9d96",true));
    const angle = start+(segmentAngle-.04)*.48;
    cylinder(opening,[Math.cos(angle)*3.33,Math.sin(angle)*3.33,.545],[.075,.027,.075],steel).rotation.x=Math.PI/2;
  }

  const housing = group(fixed,[0,centerY,-4.24]);
  segment(housing,-.08,Math.PI*.99,3.61,3.84,1.15,casing);
  segment(housing,Math.PI*.97,Math.PI*.52,3.50,3.81,1.38,dark);
  for (let i=0;i<10;i++) {
    const a=.14+i*.304;
    cylinder(housing,[Math.cos(a)*3.76,Math.sin(a)*3.76,1.178],[.08,.11,.08],silver).rotation.x=Math.PI/2;
  }

  for (const side of [-1,1]) {
    const x = side * 3.18;
    box(fixed,[x,.31,-5.6],[.74,.55,15.7],steel);
    box(fixed,[x,.60,-5.62],[.85,.12,15.6],bronze);
    for (let z=2.4;z>-13;z-=.31) {
      box(fixed,[x,.669,z],[.75,.018,.025],paint("#655a56"));
    }
    hose(fixed,[[x,.87,2],[x,1.18,-.9],[x,1.36,-4.5],[x,.98,-7.4],[x,.98,-12]],.104,bronze);
    hose(fixed,[[x+side*.21,.94,1.8],[x+side*.19,1.49,-1.3],[x+side*.28,1.60,-5.2],[x+side*.16,1.59,-10]],.063,steel);
    for (let z=.5;z>-13;z-=2.3) {
      const position = [x,3.18,z] as Vec;
      box(fixed,position,[.27,.25,.80],dark);
      box(fixed,[x-side*.145,3.166,z],[.04,.14,.63],light).layers.set(NOINK);
    }
  }
  const panelBase = group(fixed,[-1.52,.95,1.18]);
  box(panelBase,[0,-.37,-.03],[.45,.73,.33],steel);
  box(panelBase,[0,.11,-.03],[.68,.48,.49],casing).rotation.x=-.18;
  box(panelBase,[0,.14,.22],[.55,.21,.018],dark);
  for (let i=0;i<4;i++) {
    cylinder(panelBase,[-.17+i*.11,.20,.238],[.016,.021,.016],i%2 ? instrumentLight : light).rotation.x=Math.PI/2;
  }
  const barrier = group(fixed,[2.50,.39,1.92]);
  for (const x of [-.28,.28]) box(barrier,[x,.12,0],[.08,.94,.08],dark);
  box(barrier,[0,.34,0],[.72,.22,.09],bronze);
  for(let i=0;i<6;i++) box(barrier,[-.29+i*.109,.34,.052],[.047,.19,.016],dark).rotation.z=-.34;
  bake(fixed);

  const seat = group(root);
  segment(seat,Math.PI/3+.021,segmentAngle-.043,3.14,3.52,segmentDepth,pale);
  const pads = [[-.44,3.20,.21],[0,3.21,.26],[.44,3.20,.21]] as Vec[];
  for (const [x,y,z] of pads) {
    box(seat,[x,y,z],[.18,.04,.22],silver);
  }
  bake(seat);

  const rig = group(root);
  const anchor = new T.Vector3(.28,1.03,-3.33);
  box(rig,[anchor.x,.40,anchor.z],[1.25,.79,1.35],bronze);
  box(rig,[anchor.x,.79,anchor.z],[1.10,.22,1.25],steel);
  cylinder(rig,[anchor.x,.98,anchor.z],[.38,.28,.38],bronze);
  for (const x of [-.37,.93]) {
    cylinder(rig,[x,.48,anchor.z],[.24,1.22,.24],dark).rotation.x=Math.PI/2;
  }
  const ram = cylinder(rig,[0,0,0],[1,1,1],bronze);
  const piston = cylinder(rig,[0,0,0],[1,1,1],silver);
  const support = cylinder(rig,[0,0,0],[1,1,1],steel);
  const wrist = group(rig);
  box(wrist,[0,0,0],[.35,.29,.52],dark);
  for (const side of [-1,1]) box(wrist,[side*.28,.06,0],[.25,.125,.36],bronze);
  const dustMap = ctex("aqua shield dust",64,64,(ctx)=>{
    const gradient = ctx.createRadialGradient(32,32,0,32,32,30);
    gradient.addColorStop(0,"rgba(255,218,171,.68)");
    gradient.addColorStop(1,"rgba(255,218,171,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,64,64);
  });
  const dust = Array.from({length:16},(_,i)=>{
    const p = new T.Sprite(new T.SpriteMaterial({map:dustMap,transparent:true,depthWrite:false}));
    p.layers.set(NOINK);
    p.renderOrder=4;
    root.add(p);
    return p;
  });
  const random = rng(172);
  const dustOffsets = dust.map(()=>[random()-.5,random(),random()] as Vec);
  panel(rig,"erector case","ERECTOR",[.28,.46,-2.65],.71,.18,"#ffefd3","#554a4c");

  function pose(progress:number) {
    const roll = smooth((progress-.10)/.50);
    const mate = smooth((progress-.61)/.24);
    const release = smooth((progress-.86)/.14);
    const angle = -1.37*(1-roll);
    const reach = .74 + roll*.26;
    const faceZ = -3.47 - mate*1.63;
    seat.position.set(0,centerY,faceZ);
    seat.rotation.z=angle;
    seat.scale.set(reach,reach,1);
    const tip = new T.Vector3(Math.sin(-angle)*2.91*reach,centerY+Math.cos(angle)*2.91*reach,faceZ+.36);
    tip.y-=release*.91;
    tip.z+=release*.23;
    const elbow = new T.Vector3(anchor.x+.30,1.78,-3.48).lerp(tip,.49);
    aimCylinder(ram,anchor,elbow,.17);
    aimCylinder(piston,elbow,tip,.096);
    aimCylinder(support,anchor.clone().add(new T.Vector3(-.32,0,.15)),elbow,.065);
    wrist.position.copy(tip);
    wrist.rotation.z=angle;
    const after = clamp((progress-.72)/.28);
    dust.forEach((p,i)=>{
      const [x,y,z] = dustOffsets[i];
      p.visible=after>0 && after<.98;
      p.position.set(x*(.8+after*2.8),5.57-y*.18-after*(.5+y),-4.75+z*.38+after*.74);
      const size=.11+after*.37+y*.08;
      p.scale.set(size,size,1);
      p.material.opacity=Math.sin(after*Math.PI)*.23;
    });
  }
  return {root,pose};
}
