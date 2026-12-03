import * as T from "three";
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {bodyFront, Expr, Outfit, Pen} from "../../../templates/bridge/toon";
import {cardShade} from "../../../templates/bridge/cardshade";
import {NOINK} from "../../../templates/bridge/ink";
import {ctex, rng} from "../../../templates/bridge/paint";
import {bake, bar, basic, box, bridge, car, cylinder, ellipsoid, extrude, group, island, paint, panel, ship, skyline} from "./models";
import {clamp, smooth, Vec} from "./story";
import {makeAssembly} from "./assembly";
import {port as makePort} from "./transit";

type Pose = (t:number, shot:string, camera:T.PerspectiveCamera, phase:number)=>void;
export type Set = {root:T.Group; pose:Pose};
const turn = Math.PI * 2;
const white = "#f9e9d4";

function stage() {
  const root = new T.Group();
  return {root, fixed:group(root)};
}

export function bay():Set {
  const {root,fixed} = stage();
  skyline(fixed);
  const roadway=group(root);
  bridge(roadway,-3,145);
  island(roadway);
  const wind=group(fixed,[-45,0,-28]);
  const concrete=paint("#dcdad0",true);
  cylinder(wind,[0,.65,0],[4.25,1.55,3.50],paint("#9aa3a8",true));
  const finA=extrude(wind,[[-1.3,0],[1.25,0],[.86,8.5],[-.22,11],[-.92,7.7]],.66,concrete,[-1.16,1.4,0],.05);
  finA.rotation.y=-.28;
  const finB=extrude(wind,[[-1.0,0],[1.05,0],[.55,6.6],[-.55,8.9],[-.86,5.2]],.65,concrete,[1.1,1.4,-.72],.05);
  finB.rotation.y=.22;
  for(const x of [4.5,44,81,118]){
    box(roadway,[x,5.76,-2.87],[.10,2.62,.10],paint("#81959e"));
    bar(roadway,[x,7.05,-2.85],[x,7.05,-1.9],.10,.10,paint("#81959e"));
    box(roadway,[x,7.00,-1.85],[.34,.11,.39],paint(white));
  }
  const gantry = group(roadway, [8, 4.44, 0]);
  const galvanized = paint("#81959e", true);
  for (const z of [-3.36, 3.36]) {
    box(gantry, [0, 1.73, z], [.19, 3.45, .19], galvanized);
    box(gantry, [0, .15, z], [.40, .35, .36], concrete);
  }
  box(gantry, [0, 3.18, 0], [.25, .19, 6.86], galvanized);
  box(gantry, [.18, 2.92, 0], [.17, .76, 5.48], paint("#28665f"));
  panel(gantry, "route", "TOKYO BAY AQUA-LINE", [.269, 2.92, 0], 5.34, .66, "#fff7e6", "#246b66", Math.PI / 2);
  bake(fixed);
  const cargo=ship(root);
  const farther=ship(root);
  farther.scale.setScalar(.6);
  farther.rotation.y=.2;
  const terraceGuest=new Actor(root,{...customer,jacket:"#d2785a"},12,1.84);
  const terraceFriend=new Actor(root,{...mover,jacket:"#6cb298",cap:"#cf99a3",skin:"#f5d4a4"},42,1.91);
  const traffic=[car(root,"#de6150"),car(root,"#e8bd6b"),car(root,"#538aa8"),car(root,"#f1ede2"),car(root,"#78a788")];
  traffic.forEach(bake);
  return {root,pose:(t,shot,camera)=>{
    cargo.position.set(8.0+(t-45)*1.16,Math.sin(t*1.7)*.044,-25.4);
    cargo.rotation.y=-.14;
    cargo.scale.setScalar(.91);
    farther.position.set(-31+(t%13)*1.15,.01,-43);
    const enter=smooth((t-54.59)/1.65);
    terraceGuest.pose(camera,[-15.24+enter*2.07,6.846,3.10],
      {expr:enter>.72?"smile":"neutral",look:1,blink:blink(t),...(enter>0&&enter<.99 ? {walk:((t-54.59)*1.62)%1} : {})});
    terraceFriend.pose(camera,[-11.62,6.846,3.44],
      {expr:"smile",look:-1,blink:blink(t,.9),wave:.51*smooth((t-55.2)/.60)});
    traffic.forEach((c,i)=>{
      c.visible=true;
      const towardBridge=i%2===0;
      let x=towardBridge?((t+1.7*i)*5.4)%64-2:73-((t+2.6*i)*5.1)%69;
      if(i===0) x=38-(t-47)*4.14-Math.max(0,t-54.51)*2.01;
      c.position.set(x,4.45,i===0?.83:towardBridge?-1.08:2.26);
      c.rotation.y=i===0||!towardBridge?Math.PI:0;
      if(i===0&&x<-2.88) c.visible=false;
    });
  }};
}

export function slice():Set {
  const {root,fixed} = stage();
  const rock = paint("#95726d", true);
  const clay = paint("#bd8d6b", true);
  const sand = paint("#d6ab7c", true);
  const concrete = paint("#a5adb1", true);
  const darkConcrete = paint("#5b657c", true);
  const road = paint("#444756", true);
  const bedside = 2.10;

  // The front cut removes the near wall. The deck, vehicles and ceiling sit
  // inside the opening, with a solid cap of sediment between the roof and bay.
  box(fixed, [0, -6.32, -3.90], [56, 2.92, 12], clay);
  box(fixed, [0, -4.92, -3.90], [56, .36, 12], sand);
  box(fixed, [0, -26.50, -3.90], [56, 30, 12], rock);
  box(fixed, [0, -9.50, -6.2], [56, 3.82, 7.4], rock);
  box(fixed, [0, -9.52, -2.40], [56, 3.8, .25], darkConcrete);
  box(fixed, [0, -7.96, -.10], [56, .40, 4.4], concrete);
  box(fixed, [0, -11.40, -.10], [56, .36, 4.4], concrete);
  box(fixed, [0, -11.14, -.10], [56, .20, 4.4], road);
  box(fixed, [0, -11.035, 1.60], [56, .016, .061], basic("#efbf83")).layers.set(NOINK);

  const section = ctex("aqua slice water", 512, 256, (ctx, random) => {
    const depth = ctx.createLinearGradient(0, 0, 0, 256);
    depth.addColorStop(0, "#4babb6");
    depth.addColorStop(.45, "#25818f");
    depth.addColorStop(1, "#204f67");
    ctx.fillStyle = depth;
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 165; i++) {
      ctx.fillStyle = i % 3 ? "rgba(152,224,218,.11)" : "rgba(192,238,226,.22)";
      ctx.fillRect(random()*512, 9 + random()*238, 3 + random()*30, 1 + random()*2);
    }
  });
  section.repeat.x = 3;
  const waterFace = new T.Mesh(new T.PlaneGeometry(56, 4.78), new T.MeshBasicMaterial({map:section}));
  waterFace.position.set(0, -2.41, bedside + .012);
  waterFace.layers.set(NOINK);
  fixed.add(waterFace);
  box(fixed, [0, -.065, bedside + .020], [56, .055, .04], basic("#a1e1e0")).layers.set(NOINK);

  const r = rng(1965);
  for (let i = 0; i < 68; i++) {
    const x = (r() - .5) * 55;
    const y = -5.23 - r() * 2.36;
    const seam = box(fixed, [x, y, bedside + .016], [.18+r()*.88, .035+r()*.024, .020], paint(i%3 ? "#ae8069" : "#d1a184"));
    seam.rotation.z = (r()-.5)*.19;
  }
  for (let i = -12; i <= 12; i++) {
    const x = i * 2.25;
    box(fixed, [x, -8.29, -1.67], [.88, .11, .22], basic("#ffd39a")).layers.set(NOINK);
    box(fixed, [x, -9.60, -2.23], [.035, 2.61, .06], paint("#474e66"));
    box(fixed, [x, -7.97, bedside + .017], [.025, .38, .028], darkConcrete);
    box(fixed, [x, -11.40, bedside + .017], [.025, .34, .028], darkConcrete);
  }
  skyline(fixed);
  const docks=paint("#7a8fa3",true), terminal=paint("#9eadae",true), craneSteel=paint("#b97264",true);
  box(fixed,[-15,-.28,-24],[48,1.25,13.0],docks);
  for(let i=0;i<4;i++) {
    const x=-22+i*7.6,z=-18.8;
    box(fixed,[x,1.4,z],[6.5,2.3,3.3],terminal);
    bar(fixed,[x,2.65,z],[x,7.5,z],.17,.25,craneSteel);
    bar(fixed,[x,7.5,z],[x,6.4,z+5.84],.14,.19,craneSteel);
    bar(fixed,[x,6.45,z+5.65],[x,3.38,z+5.65],.045,.045,docks);
  }
  bake(fixed);

  const cargo = ship(root, false);
  cargo.scale.setScalar(.93);
  cargo.rotation.y = Math.PI / 2;
  const hero = car(root, "#dd5f4b", 1.42);
  const tail = car(root, "#d2a358", .94);
  bake(hero);
  bake(tail);

  // Drop a line from the ship's track through the strata to the tunnel roof
  // as the driver crosses it. It sits on the cut face, above the roadway.
  const crossing = group(root);
  const guide = new T.MeshBasicMaterial({color:"#ffeab4",transparent:true,opacity:0,depthWrite:false});
  for (let i = 0; i < 12; i++) {
    box(crossing, [0, -.48 - i*.61, bedside + .049], [.052, .27, .018], guide).layers.set(NOINK);
  }
  const wake = group(root);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = 1.28 - i*.68;
      const ripple = bar(wake, [side*(1.58+i*.18), .028, z-.30], [side*(1.55+i*.14), .028, z+.23], .08, .016, basic("#a7e8df"));
      ripple.layers.set(NOINK);
    }
  }

  return {root,pose:(t,shot)=>{
    const crossAt = 2.24;
    const offset = t - crossAt;
    const vesselZ = -7.57 - .56*offset - .84*Math.max(0, offset);
    cargo.position.set(0, .06 + Math.sin(t*1.7)*.035, vesselZ);
    hero.position.set(offset*5.3, -11.035, .68);
    tail.position.set(offset*5.3-8.3, -11.035, -.67);
    guide.opacity = .88 * smooth((offset + .85)/.34) * (1-smooth((offset-.42)/.43));
    wake.visible = offset > -.3;
    wake.position.z = -.15 - Math.max(0, offset)*1.30;

  }};
}

type Face = {expr:Expr; wave?:number; tilt?:number; look?:number; blink?:boolean; sit?:boolean; walk?:number};
class Actor {
  private cvs=document.createElement("canvas");
  private tex:T.CanvasTexture;
  private card:T.Mesh;
  private shadow:T.Mesh;
  private last="";
  constructor(parent:T.Group, private outfit:Outfit, private seed:number, height=2.25) {
    this.cvs.width=480;
    this.cvs.height=800;
    this.tex=new T.CanvasTexture(this.cvs);
    this.tex.colorSpace=T.SRGBColorSpace;
    this.tex.minFilter=T.LinearFilter;
    this.card=new T.Mesh(new T.PlaneGeometry(.60*height,height),cardShade(new T.MeshLambertMaterial({map:this.tex,alphaTest:.26})));
    this.card.layers.set(NOINK);
    this.card.receiveShadow=true;
    parent.add(this.card);
    const shadow=ctex("aqua actor contact",128,64,(ctx)=>{
      const g=ctx.createRadialGradient(64,32,6,64,32,62);
      g.addColorStop(0,"rgba(36,26,51,0.54)");
      g.addColorStop(1,"rgba(36,26,51,0)");
      ctx.fillStyle=g;
      ctx.fillRect(0,0,128,64);
    });
    this.shadow=new T.Mesh(new T.PlaneGeometry(.71,.32),new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false}));
    this.shadow.rotation.x=-Math.PI/2;
    this.shadow.layers.set(NOINK);
    parent.add(this.shadow);
    this.height=height;
  }
  private height:number;
  pose(camera:T.PerspectiveCamera,at:Vec,face:Face,visible=true) {
    this.card.visible=visible;
    this.shadow.visible=visible && !face.sit;
    if(!visible) return;
    this.card.position.set(at[0],at[1]+this.height*.475,at[2]);
    this.card.rotation.y=Math.atan2(camera.position.x-at[0],camera.position.z-at[2]);
    this.shadow.position.set(at[0],at[1]+.012,at[2]);
    const key=JSON.stringify(face);
    if(key===this.last) return;
    this.last=key;
    const ctx=this.cvs.getContext("2d")!;
    ctx.setTransform(.8,0,0,.8,0,0);
    ctx.clearRect(0,0,600,1000);
    bodyFront(new Pen(ctx),this.outfit,{seed:this.seed,mode:face.sit?"sit":face.walk!==undefined?"stroll":"stand",phase:face.walk,...face});
    this.tex.needsUpdate=true;
  }
}
const customer:Outfit={jacket:"#da7961",pants:"#3c5776",boots:"#e9c98d",hat:"hair",hair:"#392b3f",skin:"#f5c9a0"};
const mover:Outfit={jacket:"#658f80",pants:"#40516a",boots:"#e4cc9b",hat:"cap",cap:"#708dc4",skin:"#ecd0b6",build:"stout"};
const blink=(t:number,offset=.24)=> (t+offset)%1.83<.12;

export function port(): Set {
  const scene = makePort();
  const sailor = new Actor(scene.root,{...mover,jacket:"#eea85b",cap:"#f2ba71",pants:"#375872"},36,1.85);
  return {root:scene.root,pose:(t,id,camera,phase)=>{
    scene.pose(t,id,camera,phase);
    const x=-10.3+Math.max(0,t-9.46)*4.08;
    const salute=smooth((t-10.25)/.23)*(1-smooth((t-11.1)/.25));
    sailor.pose(camera,[x+.60,1.84,.77],
      {expr:salute>.44?"smile":"neutral",look:1,blink:blink(t,.34),wave:salute,tilt:salute*5});
  }};
}

export function dig():Set {
  const {root,fixed} = stage();
  const soil=paint("#674b54",true), timber=paint("#8f655f",true);
  const dark=paint("#465066",true), amber=paint("#d48b54",true);
  const iron=paint("#8c8591",true), bolt=paint("#eed2aa");
  box(fixed,[0,-.68,-12.0],[17,1.38,54],soil);
  box(fixed,[0,-.28,-10],[4.5,.1,36],timber);
  const r=rng(661);
  for(let i=0;i<43;i++){
    const side=i%2===0?-1:1;
    const rock=ellipsoid(fixed,[side*(3.49+r()*2.2),r()*.4,-8+r()*18],[.28+r()*.52,.21+r()*.3,.16+r()*.48],i%3?soil:timber);
    rock.rotation.z=r()*2;
  }
  for(const x of [-.82,.82]) bar(fixed,[x,.03,-31],[x,.03,7],.086,.06,iron);
  for(let z=6;z>-33;z-=.62) box(fixed,[0,-.052,z],[2.2,.087,.17],timber);
  const side=group(fixed);
  for(const x of [-4.15,4.15]){
    box(side,[x,1.8,-1.6],[.85,5.8,17],soil);
    for(let z=-11;z<7;z+=2.4) box(side,[x,2.1,z],[.245,5.0,.40],timber);
  }
  const lamp=new T.MeshBasicMaterial({color:new T.Color(3.50,1.82,.63)});
  const teal=paint("#548b9c",true), coal=paint("#343d55",true), shell=paint("#b3bec5",true);
  box(fixed,[0,5.97,-.53],[9.22,.73,24],coal);
  box(fixed,[0,2.75,-12],[10,7.1,.80],coal);
  for(let z=5.9;z>-10;z-=1.7) {
    box(fixed,[0,5.41,z],[8.1,.27,.31],iron);
    for(const side of [-1,1]) {
      box(fixed,[side*3.85,2.58,z],[.42,5.4,.30],teal);
      box(fixed,[side*3.54,3.95,z],[.20,.26,.62],dark);
      box(fixed,[side*3.42,3.94,z],[.058,.14,.52],lamp).layers.set(NOINK);
    }
  }
  for(const side of [-1,1]) {
    for(let z=5.0;z>-7.4;z-=.75) {
      const x=side*2.70;
      box(fixed,[x,.067,z],[.63,.11,.65],dark);
      box(fixed,[x,.132,z],[.55,.024,.047],iron);
    }
    bar(fixed,[side*3.14,.31,5.5],[side*3.14,.31,-8.3],.11,.095,teal);
  }
  const console=group(fixed,[-2.46,.48,3.65]);
  box(console,[0,.01,0],[.36,1.0,.43],coal);
  box(console,[0,.59,0],[.91,.445,.55],teal).rotation.x=.16;
  box(console,[0,.60,.286],[.76,.26,.06],dark);
  for(let i=0;i<5;i++) box(console,[-.26+i*.125,.64,.325],[.060,.027+i%3*.022,.027],i%2?lamp:teal).layers.set(NOINK);
  bar(console,[-.25,.73,-.10],[.06,1.05,-.10],.045,.044,shell);
  box(console,[.08,1.035,-.10],[.18,.09,.13],amber);
  const pump=group(fixed,[2.34,0,.55]);
  box(pump,[0,.31,0],[1.16,.62,1.52],dark);
  box(pump,[0,.72,.10],[1.03,.48,1.17],teal);
  const pipe=new T.CatmullRomCurve3([new T.Vector3(-1.15,1.01,-1.35),new T.Vector3(-.52,1.42,-.49),new T.Vector3(0,1.52,0),new T.Vector3(.07,2.23,-.04),new T.Vector3(.24,3.38,-.63),new T.Vector3(.30,4.83,-.92)]);
  const tube=new T.Mesh(new T.TubeGeometry(pipe,40,.142,12,false),teal);
  pump.add(tube);
  for(let i=0;i<7;i++) {
    const tip=pipe.getPointAt(.06+i*.142);
    cylinder(pump,[tip.x,tip.y,tip.z],[.189,.105,.189],iron);
  }
  const gauge=group(pump,[-.29,1.24,.58]);
  cylinder(gauge,[0,0,0],[.32,.13,.32],dark).rotation.x=Math.PI/2;
  cylinder(gauge,[0,0,.077],[.265,.031,.265],shell).rotation.x=Math.PI/2;
  for(let i=0;i<9;i++) {
    const a=.28+i*.335;
    const tick=box(gauge,[Math.cos(a)*.224,Math.sin(a)*.224,.096],[.022,.057,.013],dark);
    tick.rotation.z=a-Math.PI/2;
  }
  bake(fixed);
  const cutter=group(root,[0,2,-.2]);
  const face=group(cutter);
  cylinder(face,[0,0,-.32],[3.04,.54,3.04],dark).rotation.x=Math.PI/2;
  cylinder(face,[0,0,0],[2.96,.29,2.96],teal).rotation.x=Math.PI/2;
  cylinder(face,[0,0,.21],[2.66,.27,2.66],paint("#477f9c",true)).rotation.x=Math.PI/2;
  const outer=new T.Mesh(new T.TorusGeometry(2.84,.12,9,48),dark);
  outer.position.z=.25;
  face.add(outer);
  for(let i=0;i<8;i++){
    const spoke=group(face);
    spoke.rotation.z=i*turn/8;
    box(spoke,[0,1.58,.307],[.30,2.27,.19],dark);
    box(spoke,[.17,1.66,.427],[.094,1.93,.102],bolt);
    for(let j=0;j<4;j++) box(spoke,[-.19,1.03+j*.46,.48],[.26,.13,.26],iron).rotation.z=.22;
    cylinder(spoke,[.31,2.62,.406],[.112,.105,.112],bolt).rotation.x=Math.PI/2;
  }
  cylinder(face,[0,0,.42],[.68,.49,.68],dark).rotation.x=Math.PI/2;
  cylinder(face,[0,0,.69],[.38,.14,.38],bolt).rotation.x=Math.PI/2;
  const wear=paint("#47677c",true), pale=paint("#c8bdad",true);
  for(let i=0;i<24;i++){
    const a=i*turn/24;
    const shoe=box(face,[Math.cos(a)*2.74,Math.sin(a)*2.74,.33],[.20,.31,.23],wear);
    shoe.rotation.z=a;
    cylinder(face,[Math.cos(a)*2.82,Math.sin(a)*2.82,.47],[.061,.068,.061],pale).rotation.x=Math.PI/2;
    if(i%2===0) {
      const pick=box(face,[Math.cos(a+.07)*1.49,Math.sin(a+.07)*1.49,.377],[.120,.249,.118],amber);
      pick.rotation.z=a+.47;
    }
  }
  bake(face);
  const assembly=makeAssembly(root);
  const needle=group(root,[2.05,1.24,1.245]);
  bar(needle,[.00,.00,0],[.195,0,0],.017,.014,paint("#c9564a"));
  const flow=Array.from({length:17},(_,i)=>{
    const point=ellipsoid(root,[0,0,0],[.052,.074,.049],i%3===0?lamp:paint("#d7a45b"));
    point.layers.set(NOINK);
    return point;
  });
  const amberGlow=new T.MeshBasicMaterial({color:new T.Color(2.9,1.35,.57)});
  const dots=new Array(24).fill(0).map((_,i)=>{
    const dust=ellipsoid(root,[0,0,0],[.042+i%3*.019,.037+i%4*.013,.048],i%5===0?amberGlow:iron);
    dust.layers.set(NOINK);
    return dust;
  });
  const laborer=new Actor(root,{...mover,jacket:"#ed9b59",cap:"#efbc63",pants:"#465471"},15,2.54);
  return {root,pose:(t,shot,camera,phase)=>{
    const isAssembly=shot==="concrete rings";
    const isSlurry=shot==="slurry";
    const action=smooth((t-24.63)/.83);
    fixed.visible=!isAssembly;
    cutter.visible=!isAssembly;
    assembly.root.visible=isAssembly;
    needle.visible=isSlurry;
    needle.rotation.z=2.77-1.94*smooth((t-27.8)/.67)+Math.sin(t*7)*.029;
    cutter.position.set(0,2.16,-.94-.21*action);
    face.rotation.z=(t-17.62)*.16+Math.max(0,t-24.75)*.78;
    assembly.pose(phase);
    flow.forEach((p,i)=>{
      const f=(Math.max(0,t-30.66)*.64+i/flow.length)%1;
      p.visible=isSlurry && t>=30.60;
      const x=pipe.getPointAt(f);
      p.position.set(2.34+x.x+.013,x.y,.55+x.z+.159);
    });
    dots.forEach((o,i)=>{
      o.visible=!isAssembly && t>=25.66 && t<28.02;
      const f=((t-25.66)*(1.30+i%4*.09)+i*.163)%1;
      const a=i*2.141+t*.34;
      o.position.set(Math.cos(a)*(2.2+1.2*f),2.13+Math.sin(a)*(1.89+1.25*f)-1.4*f*f,.11+f*(1.1+i%4*.37));
      o.scale.setScalar(.028+(1-f)*.069);
    });
    const work=smooth((t-19.9)/.55)*(1-smooth((t-21.48)/.56));
    const lever=smooth((phase-.08)/.15)*(1-smooth((phase-.40)/.18));
    if(isAssembly) {
      laborer.pose(camera,[-.88,.01,1.38],
        {expr:phase>.80?"relief":phase>.21?"stern":"neutral",blink:blink(t),look:1,wave:lever*.65,tilt:-6*lever});
    } else {
      laborer.pose(camera,[-1.81,.01,4.01],
        {expr:action>.50?"nervous":"stern",blink:blink(t),look:1,wave:work,tilt:4*work},!isSlurry || t<28.37);
    }
  }};
}

export function ramen():Set {
  const {root,fixed}=stage();
  const wood=paint("#c58762",true), trim=paint("#7e5550",true), cream=paint("#efd6b7",true), teal=paint("#698d98",true);
  box(fixed,[0,-.13,-.04],[12,.26,12],wood);
  box(fixed,[0,.57,-2.44],[12,1.15,.22],cream);
  box(fixed,[0,3.61,-2.44],[12,.31,.22],cream);
  for(let x=-6;x<=6;x+=2.2) box(fixed,[x,2.10,-2.44],[.14,2.61,.27],trim);
  box(fixed,[0,1.16,-2.39],[12,.15,.29],trim);
  for(const x of [-2.65,2.65]){
    cylinder(fixed,[x,3.18,-.65],[.30,.43,.30],paint("#e6a97a",true));
    bar(fixed,[x,3.4,-.65],[x,4.70,-.65],.037,.037,trim);
    box(fixed,[x,.43,-.69],[.64,.83,.59],teal);
  }
  const ceramic=paint("#e7d1bc",true), countertop=paint("#6c9099",true);
  const counter=group(fixed,[4.12,.81,-1.12]);
  box(counter,[0,-.21,0],[1.29,1.25,2.18],trim);
  box(counter,[0,.43,0],[1.40,.12,2.25],countertop);
  for(let i=0;i<4;i++) {
    const z=-.77+i*.47;
    cylinder(counter,[-.15,.59,z],[.128,.23,.128],ceramic);
    cylinder(counter,[.19,.535,z],[.163,.039,.163],ceramic);
  }
  for(const x of [-1.8,1.83]) {
    bar(fixed,[x,3.33,-.02],[x,4.4,-.02],.040,.058,trim);
    const shade=paint("#ac6653",true);
    cylinder(fixed,[x,3.31,-.02],[.26,.15,.26],shade);
    cylinder(fixed,[x,3.228,-.02],[.18,.053,.18],new T.MeshBasicMaterial({color:new T.Color(3.05,1.65,.69)})).layers.set(NOINK);
  }
  const table=new T.Mesh(new RoundedBoxGeometry(2.62,.19,1.48,2,.087),wood);
  table.position.set(0,1.26,.46);
  fixed.add(table);
  box(fixed,[.02,1.358,.52],[1.65,.015,1.06],paint("#d4a775",true));
  for(const x of [-.775,.815]) box(fixed,[x,1.367,.52],[.022,.008,1.04],paint("#8c5c50"));
  for(const z of [-2.37,-2.29]) {
    bar(fixed,[-3.2,3.49,z],[3.2,3.49,z],.049,.067,trim);
    for(let x=-3.1;x<3.1;x+=.39) {
      const flap=box(fixed,[x,3.25,z],[.38,.43,.046],paint("#a55250",true));
      flap.rotation.z=.023*Math.cos(x*2.7);
    }
  }
  for(const x of [-.98,.98]) box(fixed,[x,.63,.42],[.115,1.18,1.12],trim);
  const plate=new T.Mesh(new T.LatheGeometry([new T.Vector2(0,0),new T.Vector2(.31,0),new T.Vector2(.44,.07),new T.Vector2(.58,.25),new T.Vector2(.59,.30),new T.Vector2(.55,.31),new T.Vector2(.49,.23),new T.Vector2(.33,.11),new T.Vector2(0,.11)],48),paint("#466e78",true));
  plate.position.set(.03,1.35,.64);
  fixed.add(plate);
  cylinder(fixed,[.03,1.59,.64],[.517,.03,.517],paint("#b87c4f"));
  const food=group(fixed,[.03,1.61,.64]);
  for(let i=0;i<8;i++){
    const a=i*2.399,r=.068+Math.sqrt(i)*.111;
    const p=[];
    for(let j=0;j<23;j++){
      const t=j/22*turn*1.26;
      p.push(new T.Vector3(Math.cos(a)*r+Math.cos(t)*.107,.013+Math.sin(t*2)*.008,Math.sin(a)*r+Math.sin(t)*.064));
    }
    const noodle=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p),23,.012,5,false),paint("#f1ce89"));
    food.add(noodle);
  }
  ellipsoid(food,[-.21,.03,-.18],[.158,.043,.112],paint("#fbdec2"));
  ellipsoid(food,[-.21,.062,-.18],[.074,.019,.060],paint("#e1a752"));
  ellipsoid(food,[.18,.03,-.16],[.15,.037,.08],paint("#d79474")).rotation.y=-.8;
  for(let i=0;i<8;i++) {
    const x=.18+(i%4)*.045,z=.05+Math.floor(i/4)*.058;
    cylinder(food,[x,.02,z],[.021,.023,.021],paint("#85a16a"));
  }
  box(fixed,[-.82,1.37,.66],[.36,.07,.36],cream);
  cylinder(fixed,[-.82,1.45,.66],[.126,.21,.126],teal);
  bake(fixed);
  const diner=new Actor(root,customer,12,2.62);
  const server=new Actor(root,{...mover,jacket:"#659591",cap:"#dfba76",skin:"#e7bd9a"},24,2.25);
  const chopsticks=group(root);
  for(const z of [-.048,.048]) bar(chopsticks,[-.40,.11,z],[.38,.004,z*1.32],.021,.023,paint("#834e52"));
  const lifted=new Array(4).fill(0).map((_,i)=>{
    const shape=[new T.Vector3(0,0,0),new T.Vector3(.018,-.09,0),new T.Vector3(-.021,-.20,.01),new T.Vector3(.029,-.34,.018)];
    const m=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(shape),16,.012,6,false),paint("#f5cf88"));
    m.position.z=i*.029-.043;
    chopsticks.add(m);
    return m;
  });
  const steamMaps=ctex("aqua noodle steam",128,256,(ctx)=>{
    const grad=ctx.createLinearGradient(0,30,0,232);
    grad.addColorStop(0,"rgba(255,240,214,0)");
    grad.addColorStop(.47,"rgba(255,239,212,.61)");
    grad.addColorStop(1,"rgba(255,236,208,0)");
    ctx.strokeStyle=grad;
    ctx.lineCap="round";
    for(const w of [18,6]){
      ctx.lineWidth=w;
      ctx.beginPath();
      ctx.moveTo(62,227);
      ctx.bezierCurveTo(104,166,23,147,65,105);
      ctx.bezierCurveTo(99,72,57,63,59,30);
      ctx.stroke();
    }
  });
  const steam=new Array(3).fill(0).map((_,i)=>{
    const p=new T.Sprite(new T.SpriteMaterial({map:steamMaps,transparent:true,opacity:.44,depthWrite:false}));
    p.position.set(-.16+i*.18,1.85,.67);
    p.scale.set(.19,.65,1);
    p.layers.set(NOINK);
    root.add(p);
    return p;
  });
  return {root,pose:(t,_shot,camera)=>{
    const bite=smooth((t-60.74)/.23), lift=smooth((t-59.49)/.50);
    const serve=smooth((t-58.25)/.72);
    server.pose(camera,[-1.22-serve*.39,.18,-1.28],
      {expr:"smile",look:-.6,blink:blink(t,.8),wave:(1-serve)*.65,tilt:3.2*(1-serve)});
    diner.pose(camera,[0,1.03,-.40],{sit:true,expr:bite>.4?"grin":"smile",blink:blink(t,1.20),look:-.1});
    chopsticks.position.set(.52+lift*.07,1.62+lift*.25-bite*.025,.86-lift*.26);
    chopsticks.rotation.z=.16+lift*.13;
    for(const p of lifted) p.visible=bite<.85;
    steam.forEach((p,i)=>{
      const a=(t*.89+i/3)%1;
      p.position.y=1.83+a*.55;
      p.position.x=-.18+i*.18+Math.sin(a*2.5+i)*.05;
      p.material.opacity=.34*Math.sin(a*Math.PI);
    });
  }};
}
