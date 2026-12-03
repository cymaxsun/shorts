import * as T from "three";
import {ctex, planks, rep} from "../../../templates/bridge/paint";
import {NOINK} from "../../../templates/bridge/ink";
import {bodyFront, Pen, type Expr, type FrontOpts, type Outfit} from "../../../templates/bridge/toon";

export type Point = [number, number, number];
type Material = T.Material;
const cube = new T.BoxGeometry();
const plane = new T.PlaneGeometry();
const cylinder = new T.CylinderGeometry(1, 1, 1, 18);
const ball = new T.SphereGeometry(1, 14, 10);
const palette = new Map<string, T.MeshLambertMaterial>();

export function color(hex: string) {
  let material = palette.get(hex);
  if (!material) {
    material = new T.MeshLambertMaterial({color: hex});
    palette.set(hex, material);
  }
  return material;
}

export function group(parent: T.Object3D, p: Point = [0, 0, 0]) {
  const result = new T.Group();
  result.position.set(...p);
  parent.add(result);
  return result;
}

function add(parent: T.Object3D, geometry: T.BufferGeometry, paint: string | Material, size: Point, p: Point) {
  const mesh = new T.Mesh(geometry, typeof paint === "string" ? color(paint) : paint);
  mesh.scale.set(...size);
  mesh.position.set(...p);
  parent.add(mesh);
  return mesh;
}

export const box = (parent: T.Object3D, paint: string | Material, size: Point, p: Point) => add(parent, cube, paint, size, p);
export const sheet = (parent: T.Object3D, paint: string | Material, w: number, h: number, p: Point) => add(parent, plane, paint, [w, h, 1], p);
export const round = (parent: T.Object3D, paint: string | Material, size: Point, p: Point) => add(parent, ball, paint, size, p);
export const disk = (parent: T.Object3D, paint: string | Material, size: Point, p: Point) => add(parent, cylinder, paint, size, p);

const up = new T.Vector3(0, 1, 0);
export function rod(parent: T.Object3D, paint: string | Material, radius: number, start: Point, end: Point) {
  const a = new T.Vector3(...start);
  const b = new T.Vector3(...end);
  const delta = b.clone().sub(a);
  const mesh = disk(parent, paint, [radius, delta.length(), radius], a.lerp(b, .5).toArray());
  mesh.quaternion.setFromUnitVectors(up, delta.normalize());
  return mesh;
}

export const wood = () => new T.MeshLambertMaterial({color:"#aaaebd", map:rep(planks(), 1, 2)});

export function painted(hex: string, accent: string) {
  const map = ctex(hex + accent + "google-domain", 256, 256, (ctx, random) => {
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 256, 256);
    for (let i=0; i<290; i++) {
      const x = random()*256, y = random()*256;
      ctx.globalAlpha = .022 + random()*.10;
      ctx.fillStyle = i%3 ? accent : "#ffeac4";
      ctx.beginPath();
      ctx.ellipse(x,y,2+random()*55,.6+random()*6,-.22,0,Math.PI*2);
      ctx.fill();
    }
  });
  return new T.MeshLambertMaterial({map});
}

export function art(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, lit = false) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return lit
    ? new T.MeshLambertMaterial({map, transparent:true, alphaTest:.17})
    : new T.MeshBasicMaterial({map, transparent:true, alphaTest:.17});
}

export function sign(parent: T.Object3D, text: string, w: number, h: number, ink: string, fill: string, p: Point,
  {paper=false, display=false}: {paper?:boolean;display?:boolean} = {}) {
  const plate = group(parent,p);
  const depth = paper ? .025 : .095;
  box(plate, ink, [w,h,depth], [0,0,0]);
  const material = art(768, 256, g => {
    g.fillStyle = fill;
    g.fillRect(0,0,768,256);
    g.fillStyle = "#ffffff24";
    g.fillRect(0,0,768,17);
    g.fillStyle = "#2914351c";
    g.fillRect(0,234,768,22);
    g.fillStyle = ink;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `900 129px ${text.match(/\$|:/) ? "Menlo" : "Arial"}`;
    g.fillText(text,384,133,704);
  },!display);
  const label = sheet(plate,material,w*.975,h*.93,[0,0,depth/2+.004]);
  label.layers.set(NOINK);
  return plate;
}

const shadeMaterial = () => art(128,128,ctx => {
  const gradient = ctx.createRadialGradient(64,64,5,64,64,63);
  gradient.addColorStop(0,"#27223fa0");
  gradient.addColorStop(.57,"#27223f54");
  gradient.addColorStop(1,"#27223f00");
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,128,128);
});

export function shadow(parent: T.Object3D, w: number, d: number, p: Point) {
  const ground = sheet(parent,shadeMaterial(),w,d,p);
  ground.material.depthWrite = false;
  ground.material.alphaTest = 0;
  ground.layers.set(NOINK);
  ground.rotation.x = -Math.PI/2;
  return ground;
}

const outfits = {
  sanmay:{jacket:"#e49a4e", pants:"#45445d", boots:"#2b263b", hat:"hair", hair:"#312334", skin:"#e1a97e", buttons:"#f3c37c"},
  visitor:{jacket:"#67a99b", pants:"#554572", boots:"#353048", hat:"cap", cap:"#d86453", skin:"#edbf9c"},
  clerk:{jacket:"#6578ac", pants:"#3e384f", boots:"#31263e", hat:"hair", hair:"#3c2a36", skin:"#cc8e70"},
  executive:{jacket:"#485777", pants:"#343044", boots:"#262333", hat:"cap", cap:"#4075ba", skin:"#f0c7a6", buttons:"#e1d1b0", build:"stout"},
} satisfies Record<string, Outfit>;
const seeds = {sanmay:131,visitor:43,clerk:72,executive:187};

type Grip = {side:-1|1; target:T.Vector3; amount:number};

const googleColors=["#416fc7","#cc493e","#e0942d","#416fc7","#2c945f","#cc493e"];

function drawExecutiveMerch(g:CanvasRenderingContext2D,headTilt:number) {
  g.save();
  g.translate(300,251);
  g.rotate(T.MathUtils.degToRad(headTilt-1));
  g.fillStyle="#fff7e6";
  g.beginPath();g.roundRect(-73,-21,146,42,10);g.fill();
  g.font="900 32px Arial";
  const word="Google";
  let x=-g.measureText(word).width/2;
  for(const [i,letter] of Array.from(word).entries()) {
    g.fillStyle=googleColors[i];
    g.fillText(letter,x,9);
    x+=g.measureText(letter).width;
  }
  g.restore();

  g.fillStyle="#f5dec1";
  g.beginPath();g.roundRect(317,465,59,42,5);g.fill();
  googleColors.slice(0,4).forEach((color,i)=>{
    g.fillStyle=color;
    g.fillRect(323+i*12,492,12,7);
  });
  g.fillStyle="#335381";
  g.font="900 24px Arial";
  g.fillText("G",337,488);
}

export class Character {
  readonly root: T.Group;
  private readonly card: T.Mesh;
  private readonly pen: Pen;
  private readonly texture: T.CanvasTexture;
  private poseKey = "";

  constructor(parent: T.Object3D, private role: keyof typeof outfits, scale: number, p: Point) {
    this.root = group(parent,p);
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 1000;
    this.pen = new Pen(canvas.getContext("2d")!);
    this.texture = new T.CanvasTexture(canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = T.LinearFilter;
    const material = new T.MeshLambertMaterial({
      map:this.texture, transparent:true, alphaTest:.13,
      emissive:"#fff4ef", emissiveMap:this.texture, emissiveIntensity:.15,
    });
    this.card = sheet(this.root,material,scale*.60,scale,[0,scale*.475,0]);
    this.card.layers.set(NOINK);
  }

  pose(camera: T.Camera, time: number, expr: Expr, mode: "sit" | "stand" | "stroll", look = 0, wave?: number, grip?: Grip) {
    this.card.rotation.y = Math.atan2(camera.position.x-this.root.position.x, camera.position.z-this.root.position.z);
    const step = Math.floor(time*24);
    const blink = (step+7)%57 < 3;
    const next = `${step}:${expr}:${mode}:${look}:${wave}:${grip ? time : ""}`;
    if (next === this.poseKey) return;
    this.poseKey = next;
    this.pen.g.clearRect(0,0,600,1000);
    const headTilt=Math.sin(time*2.6)*1.8;
    bodyFront(this.pen, outfits[this.role], {
      expr, mode, look, wave, blink, phase:time*1.65, seed:seeds[this.role],
      tilt:grip ? 0 : Math.sin(time*2)*1.6,
      headTilt, facing:look < -.15 ? -1 : look > .15 ? 1 : 0,
      gesture:grip && this.gripGesture(camera,grip),
    });
    if (this.role==="executive") drawExecutiveMerch(this.pen.g,headTilt);
    this.texture.needsUpdate = true;
  }

  private gripGesture(camera: T.Camera, {side,target,amount}: Grip): FrontOpts["gesture"] {
    const local=this.card.worldToLocal(target.clone());
    const eye=this.card.worldToLocal(camera.getWorldPosition(new T.Vector3()));
    // Project the check's actual edge onto the character card so hands meet it on screen.
    local.lerp(eye,-local.z/(eye.z-local.z));
    const x=(local.x+.5)*600;
    const y=(.5-local.y)*1000;
    return {side,pose:([shoulder,elbow,hand])=>{
      const hx=T.MathUtils.lerp(hand[0],x,amount);
      const hy=T.MathUtils.lerp(hand[1],y,amount);
      return [shoulder,[
        T.MathUtils.lerp(elbow[0],(shoulder[0]+hx)*.5,amount),
        T.MathUtils.lerp(elbow[1],(shoulder[1]+hy)*.5+33,amount),
      ],[hx,hy]];
    }};
  }
}
