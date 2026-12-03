import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {spotlight} from "./lighting";
import {art,box,Character,group,painted,rod,round,shadow,sheet,wood,type Point} from "./props";

const google=["#4c78cf","#d66656","#e4af47","#54966d"];
const frame="#536b81";
const trim="#a0abb2";
const ivory="#e2d6bb";
const litPanel=new T.MeshBasicMaterial({color:"#fff0d4"});

function planter(parent:T.Group,position:Point,scale:number) {
  const pot=group(parent,position);
  pot.scale.setScalar(scale);
  pot.add(new T.Mesh(new T.CylinderGeometry(.24,.18,.36,12),new T.MeshLambertMaterial({color:"#b88166"})));
  const canopy=["#4b795d","#77a56c","#3e705a"];
  for(const [i,x,y,z] of [[0,-.14,.67,.01],[1,.08,.93,-.06],[2,.19,.55,.14],[0,-.24,.48,-.06],[1,.06,.64,.19]]) {
    rod(pot,"#755a47",.017,[0,.15,0],[x,y,z]);
    const leaf=round(pot,canopy[i],[.108,.245,.074],[x,y,z]);
    leaf.rotation.z=-x*2.8;
  }
  shadow(pot,.66,.69,[0,-.172,0]);
}

function skyline(parent:T.Group) {
  const city=art(1200,480,g=>{
    const sky=g.createLinearGradient(0,0,0,480);
    sky.addColorStop(0,"#233454");sky.addColorStop(.63,"#57739e");sky.addColorStop(1,"#ba9399");
    g.fillStyle=sky;g.fillRect(0,0,1200,480);
    for(let i=0;i<19;i++) {
      const x=i*68-23;
      const h=58+(i*43)%159;
      g.fillStyle=i%3===0?"#384764":"#455574";
      g.fillRect(x,480-h,49,h);
      g.fillStyle="#938ba0";
      g.fillRect(x+6,477-h,35,4);
      for(let y=499-h;y<470;y+=18) {
        for(let side=0;side<3;side++) {
          if((i+side+Math.floor(y/18))%4===0) continue;
          g.fillStyle=(i+side)%4===0?"#d8ad86":"#829bbb";
          g.fillRect(x+7+side*13,y,5,7);
        }
      }
    }
  });
  sheet(parent,city,11.85,4.5,[0,2.30,-8.14]).layers.set(NOINK);
  for(let x=-6;x<=6;x+=1.5) box(parent,frame,[.075,4.56,.10],[x,2.29,-8.05]);
  for(const y of [.19,2.37,4.46]) box(parent,frame,[12,.085,.11],[0,y,-8.05]);
}

function chair(parent:T.Group,position:Point,accent:string,turn:number) {
  const seat=group(parent,position);
  seat.rotation.y=turn;
  box(seat,accent,[.50,.106,.51],[0,.46,0]);
  box(seat,accent,[.48,.47,.10],[0,.76,-.22]);
  for(const x of [-.17,.17]) {
    rod(seat,frame,.027,[x,.08,.18],[x,.43,.15]);
    rod(seat,frame,.027,[x,.08,-.21],[x,.68,-.22]);
  }
}

function monitor(parent:T.Group,position:Point,turn:number) {
  const screen=group(parent,position);
  screen.rotation.y=turn;
  box(screen,frame,[.27,.032,.20],[0,.02,0]);
  box(screen,frame,[.062,.24,.046],[0,.14,0]);
  box(screen,"#394659",[.65,.39,.052],[0,.40,0]);
  box(screen,"#8ca6bb",[.59,.33,.01],[0,.40,.030]);
  for(let i=0;i<3;i++) box(screen,i%2?"#7a9cad":"#afc2c8",[.31+i*.036,.024,.009],[-.075,.48-i*.067,.038]);
  box(screen,"#65778a",[.31,.020,.12],[.03,.022,.19]);
}

function meetingRoom(parent:T.Group) {
  const room=group(parent,[-2.77,0,-2.75]);
  box(room,"#617083",[2.75,.024,3.18],[0,.006,-1.40]);
  box(room,wood(),[1.45,.10,1.14],[.29,.83,-1.20]);
  for(const x of [-.20,.82]) box(room,frame,[.075,.83,.82],[x,.44,-1.20]);
  chair(room,[-.46,0,-.94],google[0],Math.PI*.42);
  chair(room,[.58,0,-.49],google[2],Math.PI);
  chair(room,[.86,0,-1.49],google[3],-.2);

  const board=art(380,220,g=>{
    g.fillStyle="#c1cac4";g.fillRect(0,0,380,220);
    g.strokeStyle="#6b879f";g.lineWidth=7;
    g.beginPath();g.moveTo(42,159);g.lineTo(42,53);g.moveTo(42,159);g.lineTo(334,159);g.stroke();
    g.strokeStyle="#7c9a83";
    g.beginPath();g.moveTo(52,137);g.lineTo(133,110);g.lineTo(186,123);g.lineTo(283,67);g.lineTo(327,82);g.stroke();
    for(const [i,x] of [102,213,260].entries()) {
      g.fillStyle=google[i];g.fillRect(x,32+i*11,32,29);
    }
  },true);
  box(room,trim,[1.64,1.04,.055],[.36,1.89,-2.65]);
  sheet(room,board,1.54,.94,[.36,1.89,-2.62]).layers.set(NOINK);
  for(const x of [-1.37,-.23,1.13]) box(room,frame,[.069,3.35,.16],[x,1.69,.05]);
  for(const y of [.08,3.34]) box(room,frame,[2.55,.07,.16],[-.12,y,.05]);
  rod(room,trim,.024,[.91,1.02,.18],[.91,1.42,.18]);

  const glass=art(256,512,g=>{
    g.fillStyle="#8db8d817";g.fillRect(0,0,256,512);
    for(const [x,y] of [[-48,8],[14,77],[55,248]]) {
      g.fillStyle="#bad4e82b";
      g.beginPath();g.moveTo(x,y+200);g.lineTo(x+164,y);g.lineTo(x+186,y);g.lineTo(x+24,y+200);g.fill();
    }
    g.fillStyle="#b9cbd746";g.fillRect(0,315,256,24);
  });
  glass.alphaTest=0;glass.depthWrite=false;
  sheet(room,glass,2.48,3.22,[-.12,1.71,.03]).layers.set(NOINK);
}

function workstations(parent:T.Group) {
  for(const [i,x,z] of [[0,1.53,-3.26],[1,2.48,-4.75],[2,.67,-5.67]]) {
    const workstation=group(parent,[x,0,z]);
    box(workstation,wood(),[1.34,.084,.67],[0,.82,0]);
    for(const side of [-1,1]) box(workstation,frame,[.078,.80,.60],[side*.59,.42,0]);
    monitor(workstation,[-.26,.865,-.08],-.18);
    monitor(workstation,[.35,.865,-.10],.24);
    box(workstation,google[i],[1.35,.29,.09],[0,.66,.335]);
    chair(workstation,[.02,0,.52],google[(i+1)%google.length],Math.PI);
  }
}

export function buildGoogleOffice(parent:T.Group) {
  const office=group(parent);
  const floor=painted("#78949c","#546b7d");
  box(office,floor,[13,.18,20],[0,-.09,.72]);
  box(office,painted("#577485","#415b73"),[.20,4.26,13],[-4.2,2.09,-2.3]);
  box(office,painted("#7b969e","#566f80"),[.20,4.26,13],[4.2,2.09,-2.3]);
  box(office,"#6a8395",[8.5,.14,12],[0,3.83,-2.3]);
  for(const z of [-6.9,-4.8,-2.58,-.45,1.18]) {
    box(office,frame,[8.54,.12,.13],[0,3.72,z]);
    box(office,litPanel,[1.85,.025,.17],[0,3.65,z+.18]);
  }
  for(const x of [-3.54,-1.48,1.48,3.54]) {
    box(office,frame,[.095,.085,9.5],[x,3.73,-2.6]);
    box(office,"#899ba2",[.15,3.66,.24],[x,1.83,-5.6]);
  }
  for(const [i,x] of [-.96,-.32,.32,.96].entries()) {
    box(office,google[i],[.631,.012,6.35],[x,.006,-.65]);
  }
  skyline(office);
  meetingRoom(office);
  workstations(office);

  const signboard=group(office,[0,3.12,-2.18]);
  for(const x of [-.91,.91]) rod(signboard,frame,.019,[x,.19,0],[x,.60,0]);
  box(signboard,frame,[2.38,.56,.095],[0,0,0]);
  const wordmark=art(576,148,g=>{
    g.fillStyle="#e6ddc9";g.fillRect(0,0,576,148);
    g.font="900 59px Arial";
    const title="GOOGLE";
    let x=289-g.measureText(title).width/2;
    for(const [i,letter] of Array.from(title).entries()) {
      g.fillStyle=google[[0,1,2,0,3,1][i]];g.fillText(letter,x,76);x+=g.measureText(letter).width;
    }
    g.fillStyle="#425a69";g.font="bold 29px Arial";g.textAlign="center";
    g.fillText("SECURITY",288,118);
  },true);
  sheet(signboard,wordmark,2.31,.50,[0,0,.051]).layers.set(NOINK);

  box(office,wood(),[3.89,.105,.84],[0,.70,.10]);
  box(office,ivory,[3.78,.58,.12],[0,.32,.45]);
  box(office,frame,[3.78,.075,.10],[0,.065,.476]);
  for(let i=0;i<29;i++) box(office,i%4===0?"#ae9b82":"#b9ac98",[.027,.44,.023],[-1.78+i*.127,.326,.516]);
  for(const [i,x] of [-1.37,-.46,.46,1.37].entries()){
    box(office,google[i],[.912,.050,.035],[x,.601,.52]);
  }
  box(office,frame,[.37,.029,.27],[-1.68,.774,.30]);
  box(office,"#a5bac4",[.31,.032,.20],[-1.68,.789,.30]).rotation.y=.12;
  monitor(office,[1.76,.753,-.14],-.38);
  planter(office,[-2.30,.24,-.72],1.16);
  planter(office,[2.66,.22,-1.16],1.04);
  box(office,google[0],[1.13,.23,.66],[2.65,.27,-2.04]);
  box(office,google[0],[1.13,.47,.13],[2.65,.57,-2.34]);
  box(office,frame,[.15,.18,.53],[2.22,.09,-2.03]);
  box(office,frame,[.15,.18,.53],[3.07,.09,-2.03]);
  shadow(office,4.04,1.44,[0,.002,.14]);

  const staff=[
    new Character(office,"clerk",1.65,[-.44,.01,-5.15]),
    new Character(office,"visitor",1.68,[1.90,.51,-3.84]),
  ];
  shadow(office,.46,.34,[-.44,.005,-5.15]);
  spotlight(office,"#ffecce",37,[-1.87,3.53,-2.65],[-1.30,1.32,-4.10],.92,.77);
  spotlight(office,"#aed5fc",34,[2.80,3.58,-4.70],[1.35,1.40,-5.93],.84,.79);
  spotlight(office,"#ffe0bb",46,[-1.13,3.20,2.96],[0,1.46,.30],.78,.80);
  spotlight(office,"#a6c8ff",16,[2.10,2.58,1.74],[1.1,1.55,.05],.70,.85);
  return {office,staff};
}
