import * as T from "three";
import {Pen, INK, blobPts, headBlob, thickAngle} from "../../../templates/bridge/toon";
import {NOINK} from "../../../templates/bridge/ink";
import {lambert, shadow} from "./kitchen";
import {type Point} from "./story";

export type Expression = "calm" | "hope" | "alarm" | "flat" | "smirk";
type Role = "player" | "friend";

const palette = {
  player: {skin:"#f8c598", shade:"#d99879", cloth:"#dca94d", clothShade:"#ad703a", hair:"#763f40"},
  friend: {skin:"#e7b491", shade:"#c88977", cloth:"#697eab", clothShade:"#515a81", hair:"#393249"},
};
const spriteWidth = 1.44;
const spriteHeight = 2.24;
const WIDTH = 480;
const HEIGHT = 746;
const up = new T.Vector3(0, 1, 0);
const tube = new T.CylinderGeometry(1, 1, 1, 9);
const sphere = new T.SphereGeometry(1, 12, 8);

function ribbon(mesh:T.Mesh, from:T.Vector3, to:T.Vector3, thickness:number) {
  const direction = to.clone().sub(from);
  mesh.scale.set(thickness, Math.max(.001,direction.length()), thickness);
  mesh.position.copy(from).lerp(to,.5);
  mesh.quaternion.setFromUnitVectors(up,direction.normalize());
}

function portrait(p: Pen, role: Role, expr: Expression, tilt: number, gaze: number, blink: number) {
  const g = p.g;
  const {skin,shade,cloth,clothShade,hair} = palette[role];
  const player = role === "player";
  g.clearRect(0,0,WIDTH,HEIGHT);
  p.rot = null;

  // The player's and friend's shoes and torso get cropped naturally by the table.
  p.line([[207,470],[192,551],[164,633]], "#504555", 15, false);
  p.line([[267,470],[280,555],[296,632]], "#504555", 15, false);
  p.ell(157,636,27,10, "#53404a", 7);
  p.ell(296,635,27,10, "#53404a", 7);
  p.rot = [tilt,240,438];

  const torso = blobPts(239,372, {
    a:92, b:122, nTop:2.2, nBot:2.4, egg:-.08, asym:.035,
    rot:.065, noise:.011, seed:player ? 34 : 42,
  });
  p.gradFill(torso,cloth,clothShade,-2.1,.16);
  p.inkRing(torso,7,thickAngle(-2.1),.27);
  if (player) {
    p.poly([[173,282],[187,257],[279,254],[302,283],[274,313],[221,321]], "#bf823e", 7);
    p.stroke([[193,282],[230,303],[281,279]],5,"#f4c76f");
    p.stroke([[228,305],[222,344]],5,"#6d4b42");
    p.stroke([[250,303],[261,339]],5,"#6d4b42");
    p.dot(222,345,3.8); p.dot(261,339,3.8);
    p.stroke([[208,432],[218,416],[266,416],[275,432]],4,"#986138");
  } else {
    p.arc(241,274,50,30,10,165,11,"#474861");
    for (const y of [330,351,372,392])
      p.stroke([[173,y+3],[232,y],[303,y-2]],3,"#606d97");
  }

  const head = headBlob(player ? 229 : 431, player ? 104 : 98, player ? 1 : -1);
  head.b *= player ? 1.01 : .94;
  head.rot = player ? .08 : -.03;
  const outline = blobPts(240,202,head);
  p.gradFill(outline,skin,shade,-2.15,.21);
  p.inkRing(outline,7.0,thickAngle(-2.1),.33);
  // A small ear keeps the right-facing and left-facing profiles distinct in the two-shot.
  const earX = player ? 145 : 331;
  p.ell(earX,215,14,18,skin,6);
  p.arc(earX+1,217,6,7,89,270,3,"#a0685b");

  if (player) {
    p.poly([[144,188],[145,151],[159,121],[190,103],[232,91],[267,92],[275,74],
      [295,69],[314,85],[315,104],[328,123],[334,148],[316,166],[288,156],
      [276,136],[251,148],[215,148],[194,159],[167,153],[163,187]],hair,7);
    p.arc(287,98,12,15,204,425,4,"#512c38");
    p.stroke([[163,127],[192,115],[225,109]],4,"#96585a");
  } else {
    p.poly([[144,177],[140,147],[156,121],[141,116],[171,100],[190,101],[180,87],
      [222,89],[242,96],[252,79],[281,97],[306,98],[330,118],[339,136],[334,172],
      [311,163],[305,144],[279,152],[257,135],[218,151],[196,141],[176,160],[170,183]],hair,7);
    p.stroke([[181,121],[215,112],[244,113]],4,"#53475e");
  }

  const wide = expr === "alarm" || expr === "hope";
  const eyeHeight = wide ? (expr === "alarm" ? 26 : 22) : 12;
  const spread = 56;
  const mx = 241 + (player ? 11 : -10);
  for (const s of [-1,1]) {
    const x = mx + s * spread / 2, y = 195 + s * (player ? 2 : -2);
    const h = Math.max(1,eyeHeight*(1-blink));
    if (h <= 3.5) p.stroke([[x-14,y],[x+15,y+1]],5);
    else {
      p.ell(x,y,wide ? 23 : 20,h,"#fff3de",5);
      const px = x + Math.max(-10,Math.min(10,gaze*8));
      p.dot(px,y+Math.min(h*.43,3+Math.abs(gaze)),wide ? 5.6 : 6.2);
      if (!wide) p.stroke([[x-18,y-3],[x+15,y-4]],4);
    }
    const brow = expr === "alarm" ? 158 : expr === "hope" ? 163 : 173;
    const slant = expr === "flat" ? 5*s : (player ? -4 : 2)*s;
    p.stroke([[x-15,brow+slant],[x-3,brow-2],[x+14,brow-slant]],6);
  }
  p.arc(mx,221,8,5,-85,90,3.5,"#963f48");
  if (expr === "alarm") p.ell(mx-1,253,12,9,"#603441",4);
  else if (expr === "hope" || expr === "smirk") p.arc(mx,239,18,11,21,156,5);
  else if (expr === "flat") p.arc(mx,256,21,10,207,338,5);
  else p.stroke([[mx-15,249],[mx+10,250]],4.5);
  p.rot = null;
}

export class Actor {
  readonly group = new T.Group();
  private readonly canvas = document.createElement("canvas");
  private readonly map: T.CanvasTexture;
  private readonly pen: Pen;
  private readonly card: T.Mesh;
  private readonly contact: T.Mesh;
  private readonly upper: T.Mesh;
  private readonly fore: T.Mesh;
  private readonly elbow: T.Mesh;
  private readonly hand: T.Mesh;

  constructor(readonly role: Role, parent: T.Group) {
    parent.add(this.group);
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
    this.map = new T.CanvasTexture(this.canvas);
    this.map.colorSpace = T.SRGBColorSpace;
    this.map.minFilter = T.LinearFilter;
    this.map.generateMipmaps = false;
    this.pen = new Pen(this.canvas.getContext("2d")!);
    this.card = new T.Mesh(new T.PlaneGeometry(spriteWidth,spriteHeight),
      new T.MeshBasicMaterial({map:this.map, transparent:true, alphaTest:.085, depthWrite:true,
        color:role === "player" ? "#f6e0c9" : "#eee3e1"}));
    this.card.layers.set(NOINK);
    this.card.position.y = 1.15;
    this.group.add(this.card);

    const ink = lambert(INK), handMaterial = lambert(palette[role].skin);
    this.upper = new T.Mesh(tube,ink);
    this.fore = new T.Mesh(tube,ink);
    this.elbow = new T.Mesh(sphere,ink);
    this.hand = new T.Mesh(sphere,handMaterial);
    this.group.add(this.upper,this.fore,this.elbow,this.hand);
    this.contact = shadow(this.group,.78,.60,.38);
    this.contact.position.y = .008;
  }

  pose(camera:T.PerspectiveCamera, t:number, x:number, z:number, tilt:number, expr:Expression,
    gaze:number, anchor:Point, reach:Point | undefined, lower=0) {
    this.group.position.set(x,0,z);
    this.card.position.y = 1.12 + Math.sin(t*2.8 + (this.role === "player" ? .7 : 2.9))*.011 - lower;
    this.card.rotation.y = Math.atan2(camera.position.x-x,camera.position.z-z) * .71;
    const blinkPhase = ((t + (this.role === "player" ? .37 : 1.46)) % 3.17) / .125;
    const blink = blinkPhase < 1 ? Math.sin(Math.PI * blinkPhase) : 0;
    portrait(this.pen,this.role,expr,tilt,gaze,blink);
    this.map.needsUpdate = true;

    const shoulder = new T.Vector3(anchor[0]-x,anchor[1]-lower,anchor[2]-z);
    const idle = new T.Vector3(this.role === "player" ? .14 : .245, .97-lower,.29);
    const hand = reach ? new T.Vector3(reach[0]-x,reach[1],reach[2]-z) : idle;
    const elbow = shoulder.clone().lerp(hand,.51);
    elbow.y -= reach ? .085 : .15;
    elbow.x += this.role === "player" ? .06 : .10;
    ribbon(this.upper,shoulder,elbow,.023);
    ribbon(this.fore,elbow,hand,.019);
    this.elbow.position.copy(elbow);
    this.elbow.scale.setScalar(.023);
    this.hand.position.copy(hand);
    this.hand.scale.set(.052,.032,.038);
    this.hand.rotation.y = this.card.rotation.y;
  }
}
