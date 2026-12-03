import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {bake, bar, basic, box, car, cylinder, extrude, group, paint, panel, plane, ship, skyline} from "./models";
import {approachJet, clamp, smooth, Vec} from "./story";

const white = "#f6e8d5";
const roadHeight = (z:number) => .12+.089*z;

function arch(parent:T.Group, z:number, height:number, outer:number, inner:number, depth:number, material:T.Material) {
  const points: [number,number][] = [[outer,-1.18],[outer,0]];
  for(let i=1;i<=27;i++) {
    const a=i/27*Math.PI;
    points.push([outer*Math.cos(a),outer*Math.sin(a)]);
  }
  points.push([-outer,-1.18],[-inner,-1.18],[-inner,0]);
  for(let i=1;i<=27;i++) {
    const a=(1-i/27)*Math.PI;
    points.push([inner*Math.cos(a),inner*Math.sin(a)]);
  }
  points.push([inner,-1.18]);
  return extrude(parent,points,depth,material,[0,height,z],.03);
}

export function ramp() {
  const root=new T.Group();
  const fixed=group(root);
  const coat=paint("#c9c4ba",true), shadow=paint("#85828b",true), black=paint("#4f5869",true), rim=paint("#e3d4b9",true);
  const green=paint("#78933f",true), orange=paint("#da8760",true), olive=paint("#88986b",true);
  const glow=new T.MeshBasicMaterial({color:new T.Color(3.2,1.92,.78)});
  const mouthZ=-10.9;
  const mouthY=roadHeight(mouthZ)+1.13;
  bar(fixed,[0,roadHeight(14)-.125,14],[0,roadHeight(-36)-.125,-36],7.54,.24,black);
  for(const side of [-1,1]) {
    const x=side*3.78, far=-20.0, near=14;
    bar(fixed,[x,roadHeight(far)+.18,far],[x,roadHeight(near)+.18,near],.74,.42,coat);
    bar(fixed,[x,roadHeight(far)+.54,far],[x,roadHeight(near)+.54,near],.13,.085,rim);
    for(let z=-9;z<14;z+=.92) box(fixed,[x,roadHeight(z)+.387,z],[.074,.33,.084],shadow);
    for(let z=-10;z<11;z+=2.46) {
      const wallX=side*(4.20+Math.max(0,z+7)*.12);
      const wallHeight=1.14+Math.max(0,4-z)*.072;
      box(fixed,[wallX,roadHeight(z)+wallHeight*.47,z],[.46,wallHeight,2.47],coat);
      box(fixed,[wallX,roadHeight(z)+wallHeight-.035,z],[.59,.10,2.47],rim);
      for(let o=-.8;o<1;o+=.40) {
        box(fixed,[wallX-side*.23,roadHeight(z)+.14,z+o],[.024,.071,.15],shadow);
      }
    }
    for(let z=-7;z<12;z+=4.6) {
      const h=roadHeight(z);
      const x=side*(4.6+Math.max(0,z+3)*.12);
      box(fixed,[x,h+1.13,z],[.15,2.30,.16],shadow);
      bar(fixed,[x,h+2.21,z],[x-side*.55,h+2.21,z],.11,.09,shadow);
      box(fixed,[x-side*.57,h+2.17,z],[.41,.067,.26],glow).layers.set(NOINK);
    }
  }
  for(let z=-30;z<14;z+=2.78) {
    box(fixed,[0,roadHeight(z)+.012,z],[.083,.020,1.18],rim).rotation.x=-.089;
  }
  for(const side of [-1,1]) {
    bar(fixed,[side*3.26,roadHeight(14)+.010,14],[side*3.26,roadHeight(-32)+.010,-32],.052,.015,rim);
    for(let z=-17;z<-9;z+=.60) {
      box(fixed,[side*3.46,roadHeight(z)+.14,z],[.14,.19,.30],z % 1.20>.59 ? orange : rim);
    }
  }
  arch(fixed,mouthZ,mouthY,4.16,3.59,.45,coat);
  arch(fixed,mouthZ+.42,mouthY,3.83,3.58,.13,rim);
  arch(fixed,mouthZ-1.1,mouthY-.1,4.15,3.55,.40,shadow);
  arch(fixed,mouthZ-2.2,mouthY-.18,4.04,3.47,.45,shadow);
  for(let z=-13.8;z>-34;z-=1.78) {
    arch(fixed,z,roadHeight(z)+1.12,3.97,3.54,1.70,black);
    for(const x of [-2.0,2.0]) box(fixed,[x,roadHeight(z)+3.89,z+.66],[.17,.056,.56],glow).layers.set(NOINK);
  }
  box(fixed,[0,1.32,-35],[8.7,8.5,.85],paint("#2b344e",true));
  box(fixed,[0,mouthY+4.3,mouthZ+.51],[2.35,.51,.18],paint("#336363"));
  panel(fixed,"tunnel portal","AQUA TUNNEL",[0,mouthY+4.3,mouthZ+.609],2.28,.44,"#fff3de","#336363");
  for(const side of [-1,1]) {
    const bank = group(fixed,[side*7.75,-.68,-3.5]);
    box(bank,[side*2.0,-.20,.5],[8,.98,28],paint("#8a8e7f",true));
    box(bank,[side*2.35,.34,-1.0],[7.7,.24,26.3],green);
    box(fixed,[side*5.55,mouthY+.31,mouthZ-.40],[3.85,2.9,2.68],coat);
    box(fixed,[side*6.3,mouthY+1.90,mouthZ-.73],[3.1,.21,3.1],rim);
    for(let n=0;n<7;n++) {
      const z=-8.9+n*2.65, x=side*(5.35+n*.36), y=roadHeight(z)-.10;
      box(fixed,[x,y,z],[2.12,.38,2.53],olive);
      for(let j=0;j<5;j++) {
        const s=.10+(j%3)*.055;
        const b=box(fixed,[x+side*(j*.16-.30),y+.24,z+(j%3-1)*.50],[s,.20+s,.19],green);
        b.rotation.y=.719*j;
      }
    }
  }
  bake(fixed);
  const harbor=group(root);
  skyline(harbor);
  for(const [n,x] of [-29,-19,-9.1,9.1,19,29].entries()) {
    box(harbor,[x,-1.38,-14-n%2*4],[7.5,3.62,12],shadow);
    const tank=paint(n%2 ? "#b5b6bd" : "#d1b59e",true);
    cylinder(harbor,[x,2.25,-20],[2.45,4.62,2.45],tank);
    cylinder(harbor,[x,4.56,-20],[2.53,.17,2.53],coat);
    pipeRailing(harbor,x,3.83,-20,2.46);
  }
  const island=group(root);
  for(const side of [-1,1]) {
    const x=side*6.3;
    box(island,[x,1.85,-9.0],[4.15,2.0,7.3],coat);
    box(island,[x,2.39,-5.26],[3.9,.70,.08],paint("#577885",true));
    for(let i=0;i<6;i++) box(island,[x-1.70+i*.68,2.37,-5.18],[.072,.73,.10],rim);
    box(island,[x,3.05,-9],[4.55,.29,7.8],orange);
    for(let i=0;i<4;i++) {
      cylinder(island,[x+i*.31-.45,1.47,-4.53],[.18,.37,.18],orange);
      box(island,[x+i*.31-.45,1.72,-4.53],[.29,.25,.28],green).rotation.y=.18*i;
    }
  }
  bake(harbor);
  bake(island);

  const driver=car(root,"#db5d4b",1.32), visitor=car(root,"#90a9b7",1.02);
  bake(driver);
  bake(visitor);
  return {root,pose:(_t:number,id:string,_camera:T.PerspectiveCamera,phase:number)=>{
    const leaving=id==="daylight";
    harbor.visible=!leaving;
    island.visible=leaving;
    const z=leaving ? -17.9+smooth(phase)*22.7 : 8.7-(.20*phase+.80*smooth(phase))*27.5;
    driver.position.set(-1.22,roadHeight(z)+.020,z);
    driver.rotation.set(leaving?-.074:.074,leaving?-Math.PI/2:Math.PI/2,0,"YXZ");
    const otherZ=leaving?12.2-7.2*phase:-6.2+14.4*phase;
    visitor.position.set(1.60,roadHeight(otherZ)+.016,otherZ);
    visitor.rotation.set(0,leaving?Math.PI/2:-Math.PI/2,0);
  }};
}

function pipeRailing(parent:T.Group,x:number,y:number,z:number,r:number) {
  const post=paint("#79909b");
  const ring=new T.Mesh(new T.TorusGeometry(r,.031,5,25),post);
  ring.rotation.x=Math.PI/2;
  ring.position.set(x,y+.38,z);
  parent.add(ring);
  for(let i=0;i<10;i++) {
    const a=i*Math.PI/5;
    box(parent,[x+Math.cos(a)*r,y+.17,z+Math.sin(a)*r],[.043,.43,.043],post);
  }
}

function crane(parent:T.Group,x:number,z:number,scale:number,color:string) {
  const g=group(parent,[x,0,z]);
  g.scale.setScalar(scale);
  const metal=paint(color,true), beam=paint("#746f77"), cable=paint("#4d5365"), cap=paint("#e9cabb");
  for(const k of [-1,1]) {
    bar(g,[k*1.8,.31,-.95],[k*1.53,8.6,-.95],.24,.33,metal);
    bar(g,[k*1.86,.31,1.44],[k*1.45,8.6,-.93],.25,.30,metal);
    bar(g,[k*1.75,2.2,-.93],[k*1.8,2.2,1.44],.17,.19,beam);
    bar(g,[k*1.6,8.25,-1],[k*1.6,8.25,10.5],.26,.32,metal);
    bar(g,[k*1.6,10.15,-1],[k*1.6,8.31,8.1],.074,.075,cable);
    box(g,[k*1.63,4.9,-.96],[.51,.28,.45],cap);
  }
  bar(g,[-1.65,8.30,-1],[1.65,8.30,-1],.22,.30,metal);
  bar(g,[-1.65,8.30,9.1],[1.65,8.30,9.1],.18,.26,metal);
  bar(g,[-1.52,10.15,-1],[1.52,10.15,-1],.18,.25,metal);
  const trolley=group(g,[0,8.22,5.0]);
  box(trolley,[0,.0,0],[3.3,.47,.62],metal);
  for(const x of [-.55,.55]) bar(trolley,[x,-.08,0],[x,-4.4,0],.038,.038,cable);
  box(trolley,[0,-4.42,0],[1.48,.17,.65],metal);
  return trolley;
}

export function port() {
  const root=new T.Group(), fixed=group(root);
  skyline(fixed);
  const stone=paint("#b4b4b3",true), yellow=paint("#dfaf57",true), steel=paint("#454d61",true);
  box(fixed,[6.1,.04,-20.2],[76,2.62,15.2],stone);
  box(fixed,[6.1,1.43,-12.55],[76,.37,.63],paint("#d8bd92",true));
  for(let x=-27;x<34;x+=3.4) {
    box(fixed,[x,.88,-12.28],[.56,.62,.31],steel);
    cylinder(fixed,[x,1.84,-12.69],[.15,.54,.15],yellow);
    cylinder(fixed,[x,2.11,-12.69],[.23,.12,.23],steel);
  }
  const trolleys = [crane(root,-13,-17,1.25,"#c46857"),crane(root,1,-17,1.18,"#d49a58"),crane(root,16,-18,1.34,"#b95d57")];
  const colors=["#cc5e53","#6191a5","#dea56f","#799a95"];
  for(let r=0;r<3;r++) for(let j=0;j<11;j++) {
    const x=-22+j*3.55, z=-20.2-r*1.82, count=(j+2*r)%2+1;
    for(let i=0;i<count;i++){
      const y=1.88+i*.88;
      box(fixed,[x,y,z],[3.39,.84,1.58],paint(colors[(j+i+r)%4],true));
      for(let k=0;k<8;k++) box(fixed,[x-1.48+k*.42,y,z+.794],[.028,.71,.023],paint("#c2a28f"));
    }
  }
  const foreground=group(fixed,[-5,0,10.0]);
  box(foreground,[-4.4,.12,.9],[9.22,1.23,3.6],stone);
  for(let x=-8.4;x<.1;x+=1.20) {
    cylinder(foreground,[x,.97,-.84],[.045,.76,.045],steel);
  }
  bar(foreground,[-9.1,1.35,-.84],[.25,1.35,-.84],.06,.065,steel);
  cylinder(foreground,[-1.1,1.1,-.4],[.17,.84,.17],yellow);
  bake(fixed);
  const airport = runway();
  airport.root.position.z=-25.6;
  root.add(airport.root);
  const cargo=ship(root);
  cargo.scale.setScalar(1.38);
  const tug=ship(root);
  tug.scale.setScalar(.37);
  return {root,pose:(t:number,id:string,_camera:T.PerspectiveCamera,phase:number)=>{
    const x=-10.3+Math.max(0,t-9.46)*4.08;
    cargo.position.set(x,Math.sin(t*1.43)*.098,-2.6);
    cargo.rotation.y=-.13;
    airport.pose(t,id,_camera,clamp((t-11.9)/5.75));
    cargo.rotation.z=Math.sin(t*1.43)*.010;
    tug.position.set(12.3-Math.max(0,t-9.46)*1.4,.018,-8.5);
    tug.rotation.y=Math.PI-.13;
    trolleys.forEach((clamp,i)=>{clamp.position.z=4.05+Math.sin(t*.67+i)*.78;});
  }};
}

function runway() {
  const root=new T.Group(), fixed=group(root);
  const stone=paint("#a5a5b0",true), road=paint("#576579",true), land=paint("#8a9a65",true), snow=paint(white);
  box(fixed,[0,-.52,-15],[158,1.65,26],stone);
  box(fixed,[0,.35,-19],[156,.11,13.5],land);
  box(fixed,[0,.41,-12],[156,.10,8.1],road);
  for(let x=-69;x<70;x+=6) {
    box(fixed,[x,.463,-12],[2.88,.017,.17],snow);
    for(const z of [-16.1,-7.9]) {
      box(fixed,[x,.50,z],[.115,.12,.112],basic("#ffe9ac")).layers.set(NOINK);
    }
    box(fixed,[x,-.03,-1.84],[1.8,1.1,1.05],stone).rotation.z=x%3*.1;
  }
  for(let r=0;r<3;r++){
    const x=-29+r*22;
    box(fixed,[x,1.85,-25],[13,3.05,4.1],paint(["#a1b3be","#b8ac9c","#b6c5ce"][r],true));
    for(let i=0;i<8;i++) box(fixed,[x-5+i*1.44,1.84,-22.91],[1.06,.83,.052],paint("#607989"));
  }
  cylinder(fixed,[14.5,2.68,-21],[.45,4.7,.49],stone);
  cylinder(fixed,[14.5,5.35,-21],[1.0,.73,1.12],paint("#718f9b"));
  box(fixed,[14.5,5.76,-21],[1.82,.18,1.85],snow);
  bake(fixed);
  const jet=plane(root);
  jet.scale.setScalar(1.48);
  const gear=group(jet);
  for (const z of [-.42,.42]) {
    bar(gear,[-.54,-.42,z],[-.54,-1.10,z],.075,.074,stone);
    cylinder(gear,[-.54,-1.14,z],[.15,.16,.15],road).rotation.x=Math.PI/2;
  }
  bar(gear,[2.46,-.35,0],[2.46,-.82,0],.058,.054,stone);
  cylinder(gear,[2.46,-.86,0],[.10,.11,.10],road).rotation.x=Math.PI/2;
  return {root,pose:(_t:number,_id:string,_camera:T.PerspectiveCamera,phase:number)=>{
    const ease=clamp(phase);
    const [x,y,z]=approachJet(_t);
    jet.position.set(x,y,z+25.6);
    jet.rotation.set(-.17*(1-ease),-.095,.035-ease*.053);
  }};
}
