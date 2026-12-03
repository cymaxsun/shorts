import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {box, group, round, sheet} from "./props";
import {ease, mix} from "./story";

type Stroke = {
  start: [number, number];
  curves: [number, number, number, number, number, number][];
};

const line = (x: number, y: number): Stroke["curves"][number] => [x,y,x,y,x,y];
const six: Stroke = {
  start:[.79,.16],
  curves:[
    [.54,-.02,.27,.09,.18,.38], [.10,.62,.18,.85,.40,.91],
    [.64,.99,.86,.82,.86,.65], [.86,.48,.72,.42,.55,.42], [.41,.42,.28,.47,.19,.58],
  ],
};
const gee: Stroke = {
  start:[.82,.20],
  curves:[
    [.63,.03,.31,.07,.20,.32], [.09,.51,.16,.76,.33,.87],
    [.47,.96,.73,.95,.85,.78], [.85,.70,.85,.61,.85,.54], [.74,.54,.62,.54,.53,.54],
  ],
};
const zero: Stroke = {
  start:[.5,.09],
  curves:[
    [.76,.09,.87,.28,.87,.50], [.87,.75,.76,.91,.50,.91],
    [.24,.91,.13,.75,.13,.50], [.13,.28,.24,.09,.50,.09],
  ],
};
const one: Stroke[] = [
  {start:[.27,.25], curves:[line(.53,.10),line(.53,.90)]},
  {start:[.28,.90], curves:[line(.78,.90)]},
];
const ell: Stroke[] = [
  {start:[.18,.10], curves:[line(.18,.10),line(.18,.90)]},
  {start:[.18,.90], curves:[line(.83,.90)]},
];
const three: Stroke[] = [
  {start:[.16,.19], curves:[
    [.33,.03,.82,.03,.84,.28], [.85,.43,.71,.49,.50,.49],
    [.76,.49,.90,.61,.86,.77], [.80,.98,.35,.98,.16,.82],
  ]},
  {start:[.50,.49], curves:[line(.50,.49)]},
];
const e: Stroke[] = [
  {start:[.84,.10], curves:[
    line(.18,.10), line(.18,.50), line(.18,.90), line(.84,.90),
  ]},
  {start:[.18,.49], curves:[line(.74,.49)]},
];

const glyphs: {from: Stroke[]; to: Stroke[]; x: number}[] = [
  {from:[six],to:[gee],x:178},
  {from:[zero],to:[zero],x:314},
  {from:[zero],to:[zero],x:417},
  {from:[six],to:[gee],x:520},
  {from:one,to:ell,x:658},
  {from:three,to:e,x:761},
];

export function rewardCheck(parent: T.Group) {
  const root = group(parent);
  const width = 1.79;
  const height = .81;
  box(root,"#49384a",[width,height,.026],[0,0,0]);
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 432;
  const g = canvas.getContext("2d")!;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=false;
  map.minFilter=T.LinearFilter;
  const surface=sheet(root,new T.MeshLambertMaterial({map}),width*.986,height*.976,[0,0,.018]);
  surface.layers.set(NOINK);
  const grips=[
    round(root,"#423041",[.060,.043,.024],[-width*.49,.025,.028]),
    round(root,"#423041",[.060,.043,.024],[width*.49,-.045,.028]),
  ];
  grips.forEach(grip=>grip.layers.set(NOINK));

  // Keep the printed check fixed while the ink in the amount field moves.
  const stock = document.createElement("canvas");
  stock.width=canvas.width;
  stock.height=canvas.height;
  const paper=stock.getContext("2d")!;
  paper.fillStyle="#f6deb0";
  paper.fillRect(0,0,960,432);
  paper.fillStyle="#d9e3ca";
  paper.fillRect(22,22,916,388);
  paper.fillStyle="#f9edd2";
  paper.fillRect(30,30,900,372);
  paper.strokeStyle="#a2ad9e";
  paper.lineWidth=3;
  paper.beginPath();
  paper.moveTo(54,111); paper.lineTo(906,111);
  paper.moveTo(54,346); paper.lineTo(906,346);
  paper.stroke();
  paper.fillStyle="#284057";
  paper.font="900 38px Arial";
  paper.fillText("GOOGLE",54,83);
  paper.font="bold 26px Arial";
  paper.textAlign="right";
  paper.fillText("SECURITY REWARD",905,80);
  paper.textAlign="left";
  paper.font="bold 28px Arial";
  paper.fillText("PAY TO   SANMAY VED",54,162);
  paper.fillStyle="#606f73";
  paper.font="bold 22px Arial";
  paper.fillText("DOMAIN REPORT",54,386);
  paper.textAlign="right";
  paper.fillText("2015",905,386);

  let lastProgress = -1;
  function draw(progress: number) {
    if (progress === lastProgress) return;
    lastProgress=progress;
    g.drawImage(stock,0,0);
    g.strokeStyle=g.fillStyle="#293449";
    g.lineWidth=21;
    g.lineCap=g.lineJoin="round";
    glyphs.forEach(({from,to,x},i)=>{
      const shape=ease(i*.053,.73+i*.053,progress);
      const left=mix(x,98+i*129,shape);
      const span=mix(88,111,shape);
      const px=(v: number)=>left+v*span;
      const py=(v: number)=>194+v*124;
      from.forEach(({start,curves},j)=>{
        const target=to[j];
        g.beginPath();
        g.moveTo(px(mix(start[0],target.start[0],shape)),py(mix(start[1],target.start[1],shape)));
        curves.forEach((curve,k)=>{
          const points=curve.map((v,l)=>mix(v,target.curves[k][l],shape));
          g.bezierCurveTo(px(points[0]),py(points[1]),px(points[2]),py(points[3]),px(points[4]),py(points[5]));
        });
        g.stroke();
      });
    });
    g.globalAlpha=1-ease(.02,.53,progress);
    g.font="bold 124px Menlo, monospace";
    g.fillText("$",79,305);
    g.fillText(",",257,305);
    g.fillText(".",602,305);
    g.globalAlpha=1;
    map.needsUpdate=true;
  }
  draw(0);
  return {root,width,draw,grips};
}
