import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";

import {cobble, grass, rep, roof, stone} from "../../../templates/bridge/paint";
import {shadowProps, spotlight, streetSky} from "./lighting";
import {buildGoogleOffice} from "./office";
import {art, box, Character, disk, group, painted, rod, round, shadow, sheet, sign, wood, type Point} from "./props";
import {rewardCheck} from "./rewardCheck";

const plum = "#30243d";
const cream = "#fff1c9";
const blue = "#243e68";
const mint = "#aae2ca";
const orange = "#ffe39b";
const coral = "#ff8f82";

function platform(parent: T.Object3D, finish: T.Material, size: Point, center: Point) {
  const slab = box(parent,finish,size,center);
  box(parent,"#583d55",[size[0]+.02,.045,size[2]+.02],[center[0],center[1]-.055,center[2]]);
  return slab;
}

function bookcase(parent:T.Group,position:Point,scale=1) {
  const shelf=group(parent,position);
  shelf.scale.setScalar(scale);
  box(shelf,"#624b64",[1.45,1.39,.12],[0,0,-.15]);
  for(const x of [-.75,.75]) box(shelf,"#896279",[.075,1.48,.37],[x,0,0]);
  for(const [row,y] of [-.71,-.12,.47].entries()) {
    box(shelf,"#a47c82",[1.57,.087,.41],[0,y,.02]);
    for(const [i,color] of ["#b88779","#667b9b","#8f7297","#ba9c70","#73958f","#987383"].entries()) {
      const height=.27+((i*7+row*11)%17)*.011;
      const book=box(shelf,color,[.113,height,.205],[-.59+i*.177,y+.068+height/2,.042]);
      book.rotation.z=i===4?-.14:0;
      box(shelf,"#c3afaa",[.07,.019,.013],[-.59+i*.177,y+.13,.150]);
    }
  }
}

export function cartSet(root: T.Group) {
  const ground = painted("#788fae","#53698e");
  box(root,ground,[35,.12,38],[0,-.08,-4]).receiveShadow=true;
  box(root,painted("#7ba4ae","#4e7187"),[30,9,.18],[0,4,-5.65]);
  box(root,"#527c91",[31,.12,.26],[0,.14,-5.5]);
  const shopFront=group(root,[0,0,-5.46]);
  box(shopFront,painted("#9ab4b2","#577691"),[4.72,2.31,.078],[0,2.46,0]);
  for(const x of [-2.32,-.77,.77,2.32]) box(shopFront,"#59798b",[.078,2.42,.15],[x,2.46,.07]);
  for(const y of [1.30,2.01,3.62]) box(shopFront,"#6e8997",[4.85,.083,.19],[0,y,.07]);
  box(shopFront,"#79979d",[5.0,.22,.29],[0,1.20,.11]);
  sign(shopFront,"DOMAIN SHOP",2.45,.34,cream,"#41656f",[0,3.98,.09]);
  for (const x of [-3.03,3.15]) {
    const shelf=group(root,[x,0,-3.28]);
    box(shelf,"#56778c",[2.35,2.75,.39],[0,1.36,-.17]);
    for (const y of [.20,1.10,2.03]) {
      box(shelf,"#93a9aa",[2.50,.10,.70],[0,y,.06]);
      for(const [i,paint] of ["#adc2b8","#b28d93","#839eb5","#c1aa88"].entries()) {
        box(shelf,paint,[.39,.36+(i%2)*.19,.35],[-.78+i*.51,y+.31,.09]);
        box(shelf,"#b6b9a9",[.24,.042,.02],[-.78+i*.51,y+.31,.272]);
      }
      box(shelf,"#718b98",[2.49,.041,.038],[0,y-.025,.43]);
    }
  }
  for (let i=-4;i<5;i++) box(root,"#63879a",[.016,.004,24],[i*1.2,-.018,-6]);
  for (let i=-2;i<=3;i++) box(root,"#657d93",[14,.004,.018],[0,-.017,i*1.65]);
  const cart = group(root);
  const steel = "#a1b6c9";
  for (const y of [.44,1.10]) {
    const width = y > 1 ? 1.03 : .90, d = y > 1 ? .57 : .48;
    for (const z of [-d,d]) rod(cart,steel,.034,[-width,y,z],[width,y,z]);
    for (const x of [-width,width]) rod(cart,steel,.034,[x,y,-d],[x,y,d]);
  }
  for (let i=-6;i<=6;i++) {
    for (const z of [-1,1]) rod(cart,steel,.018,[i*.147,.46,z*.49],[i*.17,1.09,z*.57]);
  }
  for (const x of [-1,1]) {
    for (let j=-3;j<=3;j++) rod(cart,steel,.017,[x*.89,.45,j*.145],[x*1.03,1.1,j*.17]);
    for (const z of [-.43,.43]) {
      rod(cart,"#758498",.038,[x*.76,.44,z],[x*.78,.15,z]);
      const wheel = disk(cart,"#352c48",[.135,.09,.135],[x*.78,.13,z]);
      wheel.rotation.x = Math.PI/2;
      const hub = disk(cart,"#adb6c5",[.058,.018,.058],[x*.78,.13,z+.049]);
      hub.rotation.x = Math.PI/2;
    }
    rod(cart,"#a1b6c9",.038,[.99,1.05,x*.48],[1.24,1.31,x*.48]);
  }
  rod(cart,"#d76666",.065,[1.24,1.31,-.50],[1.24,1.31,.50]);
  shadow(cart,2.35,1.15,[.06,.008,.04]);
  const plaque=sign(cart,"GOOGLE.COM",2.97,.77,cream,"#265b62",[0,1.50,0]);
  const pivot=group(plaque,[1.01,-.17,.12]);
  rod(pivot,"#b98b58",.016,[0,.04,0],[0,-.22,0]);
  sign(pivot,"$12",.62,.34,plum,orange,[0,-.34,0],{paper:true});
  shadowProps(cart);
  const sparkMaterial=art(128,128,g=>{
    g.fillStyle="#fff6b9";g.strokeStyle="#a86c61";g.lineWidth=7;
    g.beginPath();g.moveTo(64,3);g.lineTo(78,49);g.lineTo(124,64);
    g.lineTo(78,79);g.lineTo(64,125);g.lineTo(50,79);
    g.lineTo(4,64);g.lineTo(50,49);g.closePath();g.fill();g.stroke();
  });
  const stars = Array.from({length:7},()=> {
    const spark=sheet(root,sparkMaterial,1,1,[0,0,0]);
    spark.layers.set(NOINK);
    return spark;
  });
  return {cart,plaque,pivot,stars};
}

function deskLamp(parent: T.Group) {
  const lamp=group(parent,[-1.40,.92,-.48]);
  disk(lamp,"#714c59",[.31,.065,.31],[0,.032,0]);
  rod(lamp,"#bb755f",.041,[0,.06,0],[-.13,.76,0]);
  rod(lamp,"#bb755f",.041,[-.13,.76,0],[.13,1.19,.12]);
  const shade=group(lamp,[.20,1.215,.12]);
  shade.rotation.set(-.54,0,.22);
  const shell=new T.Mesh(new T.CylinderGeometry(.16,.29,.22,24),new T.MeshLambertMaterial({color:"#e99364"}));
  shade.add(shell);
  disk(shade,new T.MeshBasicMaterial({color:new T.Color("#ffe1b7").multiplyScalar(2.0)}),[.267,.012,.267],[0,-.115,0]);
  return lamp;
}

export function deskSet(root: T.Group) {
  box(root,painted("#4d577d","#2d3155"),[18,8,.18],[0,3,-2.84]);
  box(root,wood(),[20,.20,18],[0,-.11,0]);
  box(root,"#343951",[18,.12,.12],[0,.16,-2.73]);

  const window = group(root,[.84,2.64,-2.70]);
  box(window,"#60496a",[2.34,1.96,.12],[0,0,0]);
  const night = art(512,384,g=>{
    const gradient=g.createLinearGradient(0,0,0,384);
    gradient.addColorStop(0,"#252759");
    gradient.addColorStop(1,"#617db0");
    g.fillStyle=gradient;g.fillRect(0,0,512,384);
    g.fillStyle="#f7dfb5";g.beginPath();g.arc(365,97,36,0,7);g.fill();
    g.fillStyle="#34346a";g.beginPath();g.arc(382,87,37,0,7);g.fill();
    for(let i=0;i<27;i++) {
      const h=28+(i*37)%81;
      g.fillStyle=i%3 ? "#3e436d" : "#4a5278";
      g.fillRect(i*21,384-h,19,h);
      g.fillStyle="#e4aa915d";
      for(let j=0;j<3;j++) g.fillRect(i*21+7,391-h+j*13,4,5);
    }
    for(let i=0;i<31;i++) {
      g.fillStyle="#f7e1cba8";g.fillRect(12+(i*211)%490,12+(i*53)%190,i%3+1,i%3+1);
    }
  });
  sheet(window,night,2.17,1.78,[0,0,.069]);
  box(window,"#76566c",[.06,1.79,.05],[0,0,.096]);
  box(window,"#76566c",[2.18,.065,.05],[0,-.18,.096]);
  box(window,"#947687",[2.48,.11,.27],[0,-.974,.107]);
  for (const x of [-3.05,3.45]) {
    box(root,"#754f64",[1.12,.78,.08],[x,2.55,-2.70]);
    box(root,painted("#7790a2","#565c81"),[.99,.65,.04],[x,2.55,-2.645]);
  }
  bookcase(root,[-1.77,2.53,-2.48],.90);
  rod(root,"#867085",.035,[-.51,3.68,-2.49],[2.27,3.68,-2.49]);
  for(const x of [-.37,2.12]) {
    for(const edge of [-.12,0,.12]) box(root,"#604f74",[.12,1.92,.12],[x+edge,2.64,-2.49+edge*.36]);
    box(root,"#aa8291",[.38,.046,.13],[x,2.28,-2.43]);
  }

  const desk=group(root);
  platform(desk,wood(),[4.6,.18,1.75],[0,.82,-.03]);
  for (const x of [-2.05,2.05]) for (const z of [-.68,.64]) box(desk,"#8c5c53",[.14,.75,.14],[x,.38,z]);
  deskLamp(desk);
  const clock=sign(desk,"1:20",.78,.35,"#ffae87","#302840",[-1.04,1.11,.60],{display:true});
  clock.rotation.y=.09;
  const mug = disk(desk,"#8badad",[.15,.29,.15],[-1.75,1.07,.41]);
  disk(desk,"#493043",[.111,.012,.111],[-1.75,1.219,.41]);
  const handle = new T.Mesh(new T.TorusGeometry(.090,.031,8,22),mug.material);
  handle.position.set(-1.59,1.09,.40);desk.add(handle);
  const notebooks=group(desk,[1.66,.914,-.35]);
  notebooks.rotation.y=.16;
  box(notebooks,"#8d777e",[.62,.073,.44],[0,.04,0]);
  box(notebooks,"#d1aca0",[.59,.041,.42],[0,.046,.014]);
  box(notebooks,"#7187a1",[.49,.066,.39],[-.046,.115,.017]);
  rod(notebooks,"#a98174",.018,[-.17,.156,-.04],[.10,.156,.14]);
  const laptop=group(desk,[.54,.96,.13]);
  laptop.rotation.y=-.12;
  box(laptop,"#a9acc4",[1.51,.09,.99],[0,0,.04]);
  box(laptop,"#433c56",[1.33,.018,.46],[0,.054,-.09]);
  for(let x=0;x<11;x++)for(let y=0;y<4;y++) {
    box(laptop,"#878ba8",[.10,.014,.078],[-.60+x*.119,.071,-.27+y*.12]);
  }
  box(laptop,"#b6b5cc",[.35,.014,.17],[.08,.054,.356]);
  const lid=group(laptop,[0,.51,-.42]);
  lid.rotation.x=-.13;
  box(lid,"#55516a",[1.51,.98,.09],[0,0,0]);
  const screen=art(768,512,g=>{
    g.fillStyle="#d6e8ee";g.fillRect(0,0,768,512);
    g.fillStyle="#839ebd";g.fillRect(0,0,768,60);
    for(let i=0;i<3;i++){g.fillStyle=["#eb9a95","#f0c993","#a9ccad"][i];g.beginPath();g.arc(32+i*33,30,8,0,7);g.fill();}
    g.fillStyle="#edf6f8";g.fillRect(43,110,680,129);
    g.fillStyle="#b9d5d8";g.fillRect(43,277,680,174);
  });
  sheet(lid,screen,1.39,.86,[0,0,.05]);
  const result=sign(lid,"google.com",1.10,.23,blue,cream,[0,.10,.067],{paper:true,display:true});
  const available=sign(lid,"AVAILABLE",.80,.155,blue,mint,[.12,-.162,.067],{paper:true,display:true});
  const chair=group(root,[-.68,.46,-.64]);
  box(chair,"#76586d",[.59,.12,.55],[0,0,0]);
  box(chair,"#745b78",[.60,.72,.085],[0,.34,-.28]);
  for (const x of [-.24,.24]) box(chair,"#614a61",[.055,.45,.07],[x,-.23,.18]);
  const sanmay=new Character(root,"sanmay",2.66,[-.61,.43,-.37]);
  const mouse=round(desk,"#9099ab",[.13,.07,.19],[1.52,.96,.40]);
  const cable=[new T.Vector3(1.52,.965,.23),new T.Vector3(1.50,.93,-.27),new T.Vector3(1.13,.91,-.56)];
  desk.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(cable),9,.012,6,false),mouse.material));

  shadow(desk,.39,.36,[-1.75,.917,.41]);
  shadow(desk,1.61,.93,[.51,.917,.11]);
  const light=spotlight(root,"#ffdab2",13.2,[-1.20,2.02,-.36],[-.65,1.02,.18],.87,.72);
  spotlight(root,"#92b8ff",26,[.90,2.62,-2.53],[.17,.86,.84],.54,.65);
  const screenLight = new T.PointLight("#bddcff",0,2.4,2);
  screenLight.position.set(.33,1.64,.12);root.add(screenLight);
  return {sanmay,result,available,light,screenLight};
}

export function checkoutSet(root:T.Group) {
  box(root,painted("#8280a6","#4d4b77"),[14,9,.15],[0,3,-2.5]);
  box(root,wood(),[15,.24,12],[0,-.12,0]);
  for(let i=0;i<6;i++) {
    box(root,"#635d84",[.065,4,.025],[-3+i*1.2,2,-2.40]);
  }
  box(root,"#514b73",[14,.10,.19],[0,2.72,-2.39]);
  const control=group(root,[0,2.93,-2.18]);
  box(control,painted("#6f7894","#424969"),[4.72,.64,.30],[0,0,0]);
  box(control,"#9dafb5",[4.42,.075,.04],[0,.22,.16]);
  const statusLamps=[-.68,0,.68].map(x=>{
    box(control,"#42445e",[.49,.32,.045],[x,-.035,.164]);
    const lamp=new T.MeshBasicMaterial({color:"#aa806f"});
    round(control,lamp,[.055,.055,.022],[x,-.035,.197]);
    return lamp;
  });
  for(const x of [-1.74,1.45]) {
    for(let i=0;i<5;i++) box(control,"#47516a",[.064,.23,.023],[x+i*.071,-.035,.168]);
  }
  for(const x of [-2.12,2.12]) {
    rod(root,"#786e88",.047,[x,2.61,-2.14],[x,.74,-2.14]);
    box(root,"#7f879e",[.23,.145,.125],[x,1.09,-2.10]);
  }
  spotlight(root,"#ffd9ab",43,[-.76,3.44,1.96],[.03,.94,.16],.80,.77);
  const props=group(root);
  platform(props,painted("#6e929e","#496773"),[5.5,.32,1.75],[0,.38,-.12]);
  for(const x of [-2.18,2.18]) {
    box(props,"#596580",[.17,.28,.90],[x,.15,-.12]);
    box(props,"#77889b",[.32,.047,1.03],[x,.024,-.12]);
  }
  box(props,"#3e475e",[4.9,.11,1.25],[0,.59,-.12]);
  const rollers=group(props);
  for(let i=0;i<22;i++) rod(rollers,"#79879c",.026,[-2.45+i*.23,.657,-.67],[-2.45+i*.23,.657,.44]);
  for(const z of [-.81,.62]) box(props,"#a5b5b4",[5.25,.10,.086],[0,.65,z]);
  const terminal=group(props,[1.08,.79,-.65]);
  terminal.rotation.x=-.34;
  box(terminal,"#a9bdc2",[.72,.45,.46],[0,.14,0]);
  box(terminal,"#455b76",[.64,.19,.045],[0,.23,.25]);
  for(let i=0;i<5;i++) box(terminal,"#7688a0",[.067,.051,.02],[-.23+i*.112,.079,.247]);
  const indicator=new T.MeshBasicMaterial({color:"#a9a8c2"});
  round(terminal,indicator,[.052,.035,.017],[.22,.24,.28]);
  const stamp=group(props,[0,1.60,.16]);
  box(stamp,"#b85e58",[1.96,.23,.45],[0,0,0]);
  box(stamp,"#783e4c",[1.92,.085,.43],[0,-.14,0]);
  rod(stamp,"#7c5868",.128,[0,.06,0],[0,.50,0]);
  round(stamp,"#e48968",[.38,.14,.25],[0,.58,0]);
  const ticket=group(props,[0,1.01,.30]);
  box(ticket,"#f8ddd0",[2.86,.82,.035],[0,0,0]);
  sign(ticket,"GOOGLE.COM",2.63,.24,plum,cream,[0,.23,.024],{paper:true});
  const messages=[
    sign(ticket,"AVAILABLE",1.54,.35,blue,mint,[0,-.15,.024],{paper:true}),
    sign(ticket,"PAID   $12",1.57,.35,plum,orange,[0,-.15,.027],{paper:true}),
    sign(ticket,"OWNER",1.49,.35,plum,mint,[0,-.15,.03],{paper:true}),
  ];
  const scan=box(props,new T.MeshBasicMaterial({color:new T.Color("#dbffe6").multiplyScalar(1.6)}),[.045,.014,1.3],[0,.685,-.11]);
  const scanLight=new T.PointLight("#9bffd1",0,1.7,2);
  scanLight.position.set(0,.89,.67);props.add(scanLight);
  shadow(ticket,2.9,1.1,[0,-.33,-.2]);
  return {stamp,ticket,messages,scan,indicator,scanLight,statusLamps};
}

function paper(parent:T.Object3D,w:number,h:number,text:string,ink:string,fill:string,amount:string,p:Point) {
  const result=group(parent,p);
  const body=art(720,800,g=>{
    g.fillStyle="#ffefd8";
    g.beginPath();g.moveTo(12,10);g.lineTo(708,10);g.lineTo(708,770);
    for(let i=13;i>=0;i--)g.lineTo(12+i*52,i%2?796:770);
    g.closePath();g.fill();
    g.lineWidth=12;g.strokeStyle="#39283e";g.stroke();
    g.fillStyle=fill;g.fillRect(42,70,636,155);
    g.textAlign="center";g.textBaseline="middle";
    g.fillStyle=ink;g.font="900 89px Arial";g.fillText(text,360,150,594);
    g.fillStyle="#ad8791";
    for(let i=0;i<4;i++)g.fillRect(91,316+i*57,i%2?350:510,10);
    g.fillStyle=plum;g.font="900 110px Menlo";g.fillText(amount,360,660,580);
  },true);
  const graphic=sheet(result,body,w,h,[0,0,0]);graphic.layers.set(NOINK);
  return result;
}

export function receiptSet(root:T.Group) {
  box(root,painted("#6d688e","#464869"),[14,7,.16],[0,3,-2.42]);
  box(root,wood(),[12,.24,9],[0,-.14,0]).receiveShadow=true;
  const pad=box(root,painted("#5c7e85","#345e70"),[3.9,.08,3.7],[0,.025,0]);
  pad.rotation.y=-.09;
  pad.receiveShadow=true;
  const receipt=paper(root,1.26,1.40,"RECEIPT",blue,mint,"$12",[-.59,.11,.22]);
  const voided=paper(root,1.35,1.52,"CANCELED",plum,coral,"VOID",[.51,.13,.20]);
  const printer=group(root,[.64,.38,-1.24]);
  box(printer,"#a3a4b9",[1.37,.74,.84],[0,0,0]);
  box(printer,"#6b6b8c",[1.39,.12,.86],[0,.20,0]);
  box(printer,"#504960",[1.20,.105,.024],[0,.19,.429]);
  round(printer,"#aae2ca",[.042,.042,.014],[.53,-.05,.435]);
  for(let i=0;i<6;i++) box(printer,"#6b6e8d",[.048,.012,.17],[-.51+i*.092,.378,-.21]);
  box(printer,"#535170",[.36,.019,.15],[.40,.375,-.17]);
  for(const x of [.31,.42,.53]) round(printer,"#929ab1",[.038,.016,.033],[x,.391,-.17]);
  const pencil=group(root,[-1.30,.111,-.87]);
  pencil.rotation.y=.48;
  rod(pencil,"#d7ac74",.029,[-.31,0,0],[.24,0,0]);
  rod(pencil,"#9c6680",.029,[-.36,0,0],[-.29,0,0]);
  rod(pencil,"#493748",.017,[.24,0,0],[.29,0,0]);
  const clip=round(root,"#bd8b7a",[.10,.03,.22],[-1.40,.09,-.33]);
  clip.rotation.y=.35;
  shadowProps(receipt);shadowProps(voided);shadowProps(printer);shadowProps(clip);
  const pool=spotlight(root,"#fff0d5",24,[-1.15,2.74,1.36],[.02,.03,.10],.76,.78);
  pool.castShadow=true;
  pool.shadow.mapSize.set(1024,1024);
  pool.shadow.bias=-.00014;
  pool.shadow.normalBias=.010;
  pool.shadow.camera.near=.5;
  pool.shadow.camera.far=8;
  pool.shadow.intensity=.70;
  return {receipt,voided};
}

function building(parent:T.Group,x:number,z:number,w:number,h:number,wall:string,trim:string,hero=false) {
  const home=group(parent,[x,0,z]);
  shadowProps(box(home,painted(wall,trim),[w,h,1.55],[0,h/2,0]));
  shadowProps(box(home,trim,[w+.16,.17,1.69],[0,h-.12,.015]));
  const cap=box(home,new T.MeshLambertMaterial({map:roof(trim)}),[w+.23,.16,1.78],[0,h+.085,.02]);
  cap.rotation.z=.018;
  cap.castShadow=true;
  box(home,new T.MeshLambertMaterial({map:stone("google-store-stone",["#a48a85","#be9a86","#ceaa92","#a58281"])}),[w+.08,.24,1.61],[0,.14,.02]);
  for(const side of [-1,1]) {
    const pos=w*.28*side;
    box(home,trim,[w*.28,.78,.068],[pos,h-.85,.805]);
    box(home,"#729cae",[w*.245,.67,.028],[pos,h-.85,.846]);
    box(home,"#e0b99b",[w*.28,.035,.025],[pos,h-.84,.869]);
    box(home,"#e0b99b",[.033,.67,.027],[pos,h-.85,.870]);
    box(home,trim,[w*.31,.078,.16],[pos,h-1.27,.86]);
    box(home,"#d5ae98",[w*.31,.058,.10],[pos,h-.40,.836]);
    if(hero) {
      box(home,"#98716f",[w*.26,.12,.19],[pos,h-1.29,.93]);
      for(const dx of [-.19,-.05,.08,.20]) round(home,"#788c69",[.086,.091,.097],[pos+dx,h-1.20,.97]);
    }
  }
  for(const side of [-1,1]) for(let i=0;i<6;i++) {
    box(home,trim,[i%2?.137:.204,.105,.026],[side*(w/2-.13),.39+i*.37,.791]);
  }
  box(home,trim,[w*.36,1.22,.10],[0,.68,.81]);
  box(home,hero ? "#3d535d" : "#745c81",[w*.30,1.13,.065],[0,.64,.884]);
  const door=group(home,[-w*.15,.64,.928]);
  box(door,hero ? "#477c83" : "#745c81",[w*.30,1.13,.065],[w*.15,0,0]);
  box(door,"#bdd9c8",[w*.24,.48,.021],[w*.15,.234,.04]);
  round(door,"#e4bb84",[.03,.033,.026],[w*.255,-.15,.071]);
  box(home,trim,[w*.45,.12,.23],[0,.10,.96]);
  shadowProps(door);
  return {home,door};
}

export function streetSet(root:T.Group) {
  streetSky(root);
  const sidewalk=new T.MeshLambertMaterial({color:"#e9cdb7",map:rep(cobble(),5,3)});
  box(root,sidewalk,[13,.16,12],[0,-.10,0]).receiveShadow=true;
  box(root,painted("#8caea5","#688d88"),[22,.05,14],[0,-.10,-5]);
  box(root,painted("#6b839d","#657388"),[13,.045,2.5],[0,-.009,3.70]).receiveShadow=true;
  shadowProps(box(root,"#e1bf9e",[13,.10,.12],[0,.022,2.38]));
  for(const x of [-4,-2,0,2,4])box(root,"#c7cab6",[.85,.01,.063],[x,.020,3.70]);
  for(const x of [-2.60,2.19]) {
    const grate=group(root,[x,.035,2.52]);
    box(grate,"#576783",[.37,.017,.17],[0,0,0]);
    for(let i=0;i<5;i++) box(grate,"#97a1a6",[.026,.009,.14],[-.13+i*.061,.015,0]);
  }
  const {home,door}=building(root,.83,-1.87,2.63,3.48,"#e6b184","#967473",true);
  const address=sign(home,"GOOGLE.COM",2.21,.42,cream,"#286367",[0,1.64,.88]);
  const parcelShop=building(root,-1.98,-2.33,2.58,3.18,"#ae818f","#6c5f88").home;
  sign(parcelShop,"PARCELS",1.12,.24,"#f3d5bd","#685473",[0,1.50,.84]);
  building(root,3.60,-2.84,2.74,3.97,"#cf917d","#886776");
  building(root,-4.48,-3.29,2.38,4.02,"#8da9a8","#5f7388");
  building(root,6.18,-4.10,2.37,3.71,"#bb9f93","#907488");
  const awning=group(home,[0,1.39,.99]);
  for(let i=0;i<9;i++){
    const stripe=box(awning,i%2?"#f4d6a6":"#5e9a91",[.217,.05,.47],[-.868+i*.217,0,.13]);
    stripe.rotation.x=.21;
    box(awning,i%2?"#eed9ae":"#609a96",[.215,.10,.055],[-.868+i*.217,-.08,.37]);
  }
  shadowProps(awning);
  shadowProps(address);
  const foliage=new T.MeshLambertMaterial({color:"#9cbb77",map:grass()});
  for(const [x,z] of [[-3.34,.5],[2.53,-.27],[4.37,.48]]) {
    const plant=group(root,[x,.02,z]);
    disk(plant,"#a36768",[.24,.28,.24],[0,.14,0]);
    rod(plant,"#765b62",.045,[0,.16,0],[.03,.92,0]);
    for (const [dx,dy,dz] of [[0,.79,0],[-.14,.92,-.11],[.16,.91,.1],[.03,1.10,0]]) round(plant,foliage,[.23,.28,.24],[dx,dy,dz]);
    shadowProps(plant);
  }
  const pedestrian=new Character(root,"visitor",1.58,[-1.52,.025,1.71]);
  const pedestrianShadow=shadow(root,.57,.32,[-1.52,.012,1.71]);
  const counter=group(root,[-2.62,.58,.71]);
  box(counter,painted("#849f9c","#526d7c"),[1.25,1.04,.58],[0,0,0]);
  box(counter,wood(),[1.40,.11,.72],[0,.52,0]);
  sign(counter,"OWNER",.82,.25,cream,"#526d7c",[0,.19,.303]);
  const clerk=new Character(root,"clerk",1.90,[-2.70,.39,.24]);
  const owner=sign(counter,"SANMAY VED",1.14,.36,plum,orange,[0,.61,.44],{paper:true});
  shadowProps(counter);
  return {address,door,pedestrian,pedestrianShadow,clerk,owner};
}

export function rewardSet(root:T.Group) {
  const {office,staff}=buildGoogleOffice(root);
  const executive=new Character(office,"executive",2.68,[-1.25,.02,-.44]);
  const recipient=new Character(office,"sanmay",2.62,[1.28,.02,-.44]);
  const check=rewardCheck(office);
  const report=paper(office,1.31,1.05,"GLITCH REPORT",blue,mint,"↗",[.62,1.16,.57]);
  report.scale.setScalar(.65);

  const tabletop=group(root);
  box(tabletop,painted("#526d87","#334967"),[16,9,.16],[0,3,-2.65]);
  box(tabletop,wood(),[11,.20,9],[0,-.14,0]);
  bookcase(tabletop,[1.48,1.94,-2.40],.90);
  box(tabletop,"#657f96",[2.3,.068,.14],[-1.80,1.08,-2.51]);
  spotlight(tabletop,"#86b4ff",25,[1.70,2.57,.84],[.42,2.33,-2.54],.72,.85);
  deskLamp(tabletop).position.set(-1.64,.03,-.91);
  spotlight(tabletop,"#ffd6aa",7,[-1.44,1.13,-.79],[-.63,-.04,.10],.76,.75);
  spotlight(tabletop,"#ffe6c9",33,[-1.51,2.68,2.87],[0,.92,.24],.65,.82);
  const envelope=group(tabletop,[0,.80,.27]);
  box(envelope,"#e6af70",[2.46,1.34,.12],[0,0,0]);
  const face = art(768,432,g=>{
    g.fillStyle="#efc288";g.fillRect(0,0,768,432);
    g.strokeStyle="#a76e65";g.lineWidth=11;
    g.beginPath();g.moveTo(0,429);g.lineTo(380,186);g.lineTo(770,429);g.stroke();
    g.fillStyle="#ffe1a5";g.beginPath();g.moveTo(0,0);g.lineTo(768,0);g.lineTo(384,251);g.closePath();g.fill();g.stroke();
    g.lineWidth=9;g.fillStyle="#b86c67";g.strokeStyle="#884f5b";
    g.beginPath();g.ellipse(384,252,51,48,0,0,7);g.fill();g.stroke();
    g.fillStyle="#ffd1a3";g.fillRect(360,239,50,31);
    g.fillStyle="#a56b68";g.fillRect(379,243,13,24);
    g.fillStyle="#f6b68e";g.beginPath();g.moveTo(352,239);g.lineTo(384,218);g.lineTo(416,239);g.closePath();g.fill();
  },true);
  sheet(envelope,face,2.40,1.30,[0,0,.066]);
  const classroom = art(768,432,g=>{
    g.fillStyle="#f8e3b9";g.fillRect(0,0,768,432);
    g.fillStyle="#97b6b0";g.fillRect(35,34,698,268);
    g.fillStyle="#d6b782";g.fillRect(35,302,698,95);
    g.fillStyle="#bc8c69";g.fillRect(240,65,298,142);
    g.fillStyle="#4d726d";g.fillRect(254,79,270,113);
    g.fillStyle="#e6d6b4";g.font="bold 66px Arial";g.textAlign="center";g.fillText("A B C",386,158);
    for (const [x,y,c] of [[143,243,"#705d91"],[303,247,"#bd7d7b"],[459,245,"#769990"],[624,241,"#af7a5a"]] as const) {
      g.fillStyle=c;g.fillRect(x-41,y+51,82,68);
      g.fillStyle="#563c4a";g.beginPath();g.ellipse(x,y+9,38,41,0,0,7);g.fill();
      g.fillStyle="#825765";g.fillRect(x-50,y+98,100,17);
    }
  },true);
  const card = group(tabletop,[0,1.62,.15]);
  box(card,"#a88376",[1.79,1.01,.035],[0,0,0]);
  sheet(card,classroom,1.77,.99,[0,0,.022]);
  const final=sign(tabletop,"$12,012.26",2.62,.63,blue,mint,[0,.99,.50],{paper:true});
  const price=group(tabletop,[-.80,1.69,.65]);
  rod(price,"#d5ad77",.018,[0,.06,0],[0,-.21,0]);
  sign(price,"$12",.72,.40,plum,orange,[0,-.36,0],{paper:true});
  return {office,staff,executive,recipient,check,report,tabletop,envelope,card,final,price};
}
