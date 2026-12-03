import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {ctex} from "../../../templates/bridge/paint";
import {NOINK} from "../../../templates/bridge/ink";
import {box, lambert, shadow} from "./kitchen";

export const CARD_W = .227;
export const CARD_L = .317;
export const DIE = .248;
export const PIP_COLORS = ["#f0dcc0","#e8aa56","#7898ba"];

type Suit = "hearts" | "spades" | "diamonds" | "clubs";
const suits: Suit[] = ["hearts","spades","diamonds","clubs"];
export const hand = [
  ["5","hearts"], ["6","spades"], ["7","diamonds"], ["8","clubs"], ["Q","clubs"],
] as const;

const dots: Record<number, number[][]> = {
  1:[[0,0]], 2:[[-1,-1],[1,1]], 3:[[-1,-1],[0,0],[1,1]], 4:[[-1,-1],[1,-1],[-1,1],[1,1]],
  5:[[-1,-1],[1,-1],[0,0],[-1,1],[1,1]], 6:[[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]],
};
const cube = new RoundedBoxGeometry(DIE,DIE,DIE,2,.027);
const dieFaces = [3,4,6,1,2,5]; // Geometry material groups +X, -X, +Y, -Y, +Z, -Z.
const diceMaterials = () => PIP_COLORS.map((color) => dieFaces.map((number) => {
  const texture = ctex("cursed-die-" + color + number,192,192,(g,r) => {
    g.fillStyle = color;
    g.fillRect(0,0,192,192);
    for (const [x,y] of dots[number]) {
      const px = 96 + x*46, py = 96 + y*46;
      g.beginPath(); g.arc(px,py+1.6,12.5,0,Math.PI*2);
      g.fillStyle = "rgba(253,229,185,.47)"; g.fill();
      g.beginPath(); g.arc(px,py,11.1,0,Math.PI*2);
      g.fillStyle = "#3c333b"; g.fill();
      g.beginPath(); g.arc(px,py-.8,7.4,0,Math.PI*2);
      g.fillStyle = "#292834"; g.fill();
    }
    for(let j=0;j<70;j++) {
      g.fillStyle = j%2 ? "rgba(255,246,224,.11)" : "rgba(117,82,72,.084)";
      g.fillRect(r()*192,r()*192,2+r()*3,2+r()*3);
    }
  });
  return lambert("#fff7ef", texture);
}));
let dieMaterialCache: ReturnType<typeof diceMaterials> | undefined;
export function die(parent:T.Group, index:number) {
  dieMaterialCache ??= diceMaterials();
  const mesh = new T.Mesh(cube,dieMaterialCache[index]);
  parent.add(mesh);
  return mesh;
}

export function tray(parent:T.Group) {
  const group = new T.Group();
  parent.add(group);
  const walnut = lambert("#995e45");
  const felt = ctex("cursed-dice-tray",256,256,(g,r) => {
    g.fillStyle = "#8a4c55"; g.fillRect(0,0,256,256);
    for(let i=0;i<2450;i++) {
      g.fillStyle = i%2 ? "rgba(240,195,175,.18)" : "rgba(50,22,40,.16)";
      g.fillRect(r()*256,r()*256,1+r()*2,1+r()*2);
    }
  });
  box(group,walnut,[1.30,.054,.65],[0,.025,0],.023);
  box(group,lambert("#d7af9a",felt),[1.23,.009,.58],[0,.056,0],.009);
  for (const z of [-.319,.319]) box(group,walnut,[1.31,.086,.060],[0,.069,z],.021);
  for (const x of [-.627,.627]) box(group,walnut,[.065,.086,.61],[x,.069,0],.021);
  const contact = shadow(group,1.64,.95,.48);
  contact.position.y = .004;
  return group;
}

const suitColor = (suit:Suit) => suit === "hearts" || suit === "diamonds" ? "#882f41" : "#323141";
function suitPath(g:CanvasRenderingContext2D, suit:Suit, x:number, y:number, radius:number) {
  g.save(); g.translate(x,y); g.scale(radius,radius);
  g.fillStyle = suitColor(suit);
  g.beginPath();
  if (suit === "diamonds") {
    g.moveTo(0,-1.08); g.lineTo(.76,0); g.lineTo(0,1.08); g.lineTo(-.76,0);
  } else if (suit === "hearts") {
    g.moveTo(0,1.02); g.bezierCurveTo(-.15,.85,-1.13,.12,-.96,-.43);
    g.bezierCurveTo(-.84,-1.06,-.20,-1.06,0,-.55);
    g.bezierCurveTo(.20,-1.06,.84,-1.06,.96,-.43);
    g.bezierCurveTo(1.13,.12,.15,.85,0,1.02);
  } else if (suit === "spades") {
    g.moveTo(0,-1.035); g.bezierCurveTo(-.22,-.67,-1.11,-.17,-.92,.40);
    g.bezierCurveTo(-.78,.84,-.20,.76,-.09,.42);
    g.lineTo(-.28,.98); g.lineTo(.28,.98); g.lineTo(.09,.42);
    g.bezierCurveTo(.20,.76,.78,.84,.92,.40);
    g.bezierCurveTo(1.11,-.17,.22,-.67,0,-1.035);
  } else {
    for(const [xx,yy] of [[0,-.53],[-.52,.10],[.52,.10]]) {
      g.moveTo(xx+.535,yy); g.arc(xx,yy,.535,0,Math.PI*2);
    }
    g.moveTo(-.13,.25); g.lineTo(-.35,.98); g.lineTo(.35,.98); g.lineTo(.13,.25);
  }
  g.closePath(); g.fill(); g.restore();
}

const W = 256, H = 356;
const paper = (g:CanvasRenderingContext2D, r:() => number) => {
  const fill = g.createLinearGradient(0,0,W,H);
  fill.addColorStop(0,"#fff1d7"); fill.addColorStop(1,"#dcc4a7");
  g.fillStyle = fill; g.fillRect(0,0,W,H);
  for (let j=0;j<425;j++) {
    g.fillStyle = j%2 ? "rgba(168,120,95,.095)" : "rgba(255,250,226,.32)";
    g.fillRect(r()*W,r()*H,1+r()*2,1);
  }
  g.strokeStyle = "#ad896f"; g.lineWidth = 2;
  g.beginPath(); g.roundRect(8,8,W-16,H-16,11); g.stroke();
};

function queenPortrait(g:CanvasRenderingContext2D) {
  g.save();
  g.beginPath(); g.roundRect(54,69,148,219,7); g.clip();
  g.fillStyle = "#f1d199"; g.fillRect(54,69,148,219);
  for(const angle of [0,Math.PI]) {
    g.save(); g.translate(128,178); g.rotate(angle);
    g.strokeStyle = "#473340"; g.lineJoin = "round"; g.lineWidth = 3;
    const shape = (coords:number[][], color:string) => {
      g.beginPath(); coords.forEach(([x,y],i) => i === 0 ? g.moveTo(x,y) : g.lineTo(x,y));
      g.closePath(); g.fillStyle=color; g.fill(); g.stroke();
    };
    shape([[-71,6],[-52,-32],[-13,-43],[17,-41],[44,-25],[72,3]],"#933f50");
    shape([[-44,-14],[-22,-36],[-5,-40],[12,-24],[40,2],[19,21],[-16,10]],"#53878a");
    shape([[-23,-35],[-36,-66],[-22,-92],[13,-93],[32,-75],[28,-45],[11,-29]],"#f2c289");
    shape([[-40,-68],[-45,-103],[-31,-93],[-24,-110],[-6,-100],[13,-111],[19,-91],[34,-101],[32,-68]],"#d6a64e");
    shape([[15,-68],[32,-68],[35,-45],[26,-23],[17,-35],[18,-49]],"#d1a253");
    g.beginPath(); g.moveTo(-11,-62); g.lineTo(-2,-63); g.moveTo(-14,-47); g.lineTo(-4,-46); g.stroke();
    g.restore();
  }
  g.restore();
  g.strokeStyle = "#8f5c50"; g.lineWidth = 3; g.strokeRect(53,68,150,220);
}

function face(rank:string, suit:Suit) {
  return ctex("cursed-card-" + rank + suit,W,H,(g,r) => {
    paper(g,r);
    const color = suitColor(suit);
    for(const turn of [0,Math.PI]) {
      g.save(); g.translate(W/2,H/2); g.rotate(turn); g.translate(-W/2,-H/2);
      g.fillStyle=color; g.font="800 51px Georgia"; g.textAlign="center";
      g.fillText(rank,35,62); suitPath(g,suit,35,83,14); g.restore();
    }
    if(rank === "Q") queenPortrait(g);
    else {
      g.fillStyle=color; g.font="800 136px Georgia"; g.textAlign="center";
      g.fillText(rank,129,193); suitPath(g,suit,128,251,36);
    }
  });
}

const back = () => ctex("cursed-card-back",W,H,(g,r) => {
  paper(g,r);
  g.beginPath(); g.roundRect(11,11,W-22,H-22,13);
  g.fillStyle="#842f49"; g.fill();
  g.save(); g.clip();
  g.lineWidth=1.25; g.strokeStyle="rgba(247,208,170,.48)";
  for(let i=-350;i<500;i+=13) {
    g.beginPath(); g.moveTo(i,0); g.lineTo(i+360,356); g.stroke();
    g.beginPath(); g.moveTo(i+360,0); g.lineTo(i,356); g.stroke();
  }
  g.restore();
  g.strokeStyle="#f1c8aa"; g.lineWidth=2;
  g.beginPath(); g.roundRect(20,20,W-40,H-40,10); g.stroke();
  g.beginPath(); g.ellipse(W/2,H/2,36,54,0,0,Math.PI*2);
  g.fillStyle="#843a50"; g.fill(); g.stroke();
  g.beginPath(); g.ellipse(W/2,H/2,23,39,0,0,Math.PI*2); g.stroke();
  g.beginPath(); g.moveTo(128,146); g.lineTo(146,178); g.lineTo(128,210); g.lineTo(110,178);
  g.closePath(); g.fillStyle="#f0cfb2"; g.fill();
});

const outline = new T.Shape();
const x = CARD_W/2, y = CARD_L/2, r = .014;
outline.moveTo(-x+r,-y); outline.lineTo(x-r,-y); outline.quadraticCurveTo(x,-y,x,-y+r);
outline.lineTo(x,y-r); outline.quadraticCurveTo(x,y,x-r,y);
outline.lineTo(-x+r,y); outline.quadraticCurveTo(-x,y,-x,y-r);
outline.lineTo(-x,-y+r); outline.quadraticCurveTo(-x,-y,-x+r,-y);
const surface = new T.ShapeGeometry(outline,5);
const uv = surface.attributes.uv;
for(let i=0;i<uv.count;i++) uv.setXY(i,(uv.getX(i)+x)/(2*x),(uv.getY(i)+y)/(2*y));

const paperEdge = lambert("#ceb599");
export function card(parent:T.Object3D, rank:string, suit:Suit) {
  const group = new T.Group();
  parent.add(group);
  box(group,paperEdge,[CARD_W,.006,CARD_L],[0,0,0],.003);
  const top = new T.Mesh(surface,lambert("#fff8f0",face(rank,suit)));
  top.rotation.x=-Math.PI/2; top.position.y=.0034;
  const reverse = new T.Mesh(surface,lambert("#fff3e8",back()));
  reverse.rotation.x=Math.PI/2; reverse.position.y=-.0034;
  top.layers.set(NOINK); reverse.layers.set(NOINK);
  group.add(top,reverse);
  return group;
}

export function outs(parent:T.Group) {
  return ["4","9"].flatMap((rank) => suits.map((suit) => card(parent,rank,suit)));
}

export function cardStack(parent:T.Group,count:number,top:readonly [string,Suit], faceDown=false) {
  const group = new T.Group();
  parent.add(group);
  const height = count * .0087;
  const edges = ctex("cursed-stack-" + count,128,Math.max(64,count*8),(g,r) => {
    const h=g.canvas.height;
    g.fillStyle="#ebd4b3"; g.fillRect(0,0,128,h);
    for(let i=0;i<count;i++) {
      const y=i*h/count;
      g.fillStyle=i%2===0 ? "#b4947b" : "#c1a286";
      g.fillRect(0,y,128,1.45);
      g.fillStyle="rgba(135,82,67,.19)";
      g.fillRect(r()*115,y+2,11,1.35);
    }
  });
  box(group,lambert("#fff2e2",edges),[CARD_W,height,CARD_L],[0,height/2,0],.004);
  const topCard=card(group,...top);
  topCard.position.y=height+.002;
  topCard.rotation.y=.013;
  if(faceDown) topCard.rotation.x=Math.PI;
  return group;
}
