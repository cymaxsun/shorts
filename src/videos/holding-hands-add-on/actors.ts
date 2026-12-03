import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {bodyFront, bodySide, Pen, type Expr, type FrontOpts, type Outfit} from "../../../templates/bridge/toon";

export const leadOutfit: Outfit = {
  jacket: "#3e8e83", pants: "#38374c", boots: "#383147", hat: "cap",
  cap: "#588582", skin: "#fff3de", buttons: "#d5c5a4",
};

const outfits: Outfit[] = [
  leadOutfit,
  {jacket: "#d76c66", pants: "#5d3a53", boots: "#48314b", hat: "bob",
    hair: "#683f53", hairClip: "#f6c478", skin: "#fff6e9", buttons: "#f9c28e"},
];

type Point = [number, number];
type Look = "ahead" | "over" | "down" | "surprised";
type Pose = {
  time: number; walking: number; reach: number; clasp: number; brush: number; petal: number;
  toward: number; look: Look; speaking: number; nod: number; seated: boolean;
  sneak?: number; glances?: [number, number]; petalWind?: number; linked?: boolean;
};

function expression(who: number, pose: Pose): Expr {
  if (pose.speaking === who) return "relief_open";
  if (pose.look === "surprised") return "shock";
  if ((pose.glances?.[who] ?? 0) > .36) return "smile";
  if (pose.nod > .15 && who === 1) return "grin";
  if (who === 1 && pose.look !== "down") return "smile";
  if (pose.look === "down" && who === 0) return "nervous";
  return pose.clasp > .25 || pose.toward > .4 ? "relief" : "neutral";
}

function drawPerson(pen: Pen, who: number, pose: Pose) {
  const side = who === 0 ? 1 : -1;
  const center = who === 0 ? 318 : 682;
  const scale = who === 0 ? .92 : .89;
  const left = center - 300 * scale;
  const floor = 834 - 975 * scale;
  const sneak = who === 0 ? pose.sneak ?? 0 : 0;
  const reach = Math.max(pose.reach, pose.clasp, sneak);
  const glance = pose.glances?.[who] ?? 0;
  const brush = who === 1 ? pose.brush : 0;
  const phase = pose.time * 1.48 + who * .18;
  const gaze = pose.look === "over" ? .80 : pose.look === "down" ? .56 : .12 + glance * .86;
  const gesture: FrontOpts["gesture"] = {
    side,
    pose: ([shoulder, elbow, hand]) => {
      if (pose.linked) {
        const step = 5 * Math.sin(pose.time * 9.3);
        const elbowX = 500 - side * 4;
        const wristX = 495 - side * 42;
        return [shoulder, [(elbowX - left) / scale, (536 + step - floor) / scale],
          [(wristX - left) / scale, (475 + step - floor) / scale]];
      }
      const meetingX = (who === 0 ? 480 : 520) + side * 16 * pose.clasp + sneak * 22;
      const meetingY = pose.seated ? 622 : 548 + who * 4 - 36 * sneak;
      const target: Point = [
        T.MathUtils.lerp((meetingX - left) / scale, (384 - left) / scale, brush),
        T.MathUtils.lerp((meetingY - floor) / scale, (409 - floor) / scale, brush),
      ];
      const amount = Math.max(reach, brush);
      const wrist: Point = [
        T.MathUtils.lerp(hand[0], target[0], amount),
        T.MathUtils.lerp(hand[1], target[1], amount),
      ];
      const bend: Point = [
        T.MathUtils.lerp(elbow[0], (shoulder[0] + wrist[0]) / 2 + side * 18, amount),
        T.MathUtils.lerp(elbow[1], (shoulder[1] + wrist[1]) / 2 + 16 + brush * 56, amount),
      ];
      return [shoulder, bend, wrist];
    },
  };
  const g = pen.g;
  g.save();
  g.translate(left, floor);
  g.scale(scale, scale);
  bodyFront(pen, outfits[who], {
    expr: expression(who, pose), mode: pose.seated ? "sit" : pose.walking > .15 ? "stroll" : "stand",
    phase, lift: 85 * pose.walking, look: side * gaze, facing: side,
    blink: (pose.time + who * .83) % 2.85 > 2.74,
    tilt: side * pose.toward * 1.1, headTilt: side * (1.5 + pose.toward * 4.8 + glance * 6.4 + sneak * 4) + pose.nod * who * 8,
    light: -2.08, seed: who === 0 ? 131 : 244, gesture,
  });
  g.restore();
}

export class Couple {
  private readonly canvas = document.createElement("canvas");
  private readonly paint: Pen;
  private readonly texture: T.CanvasTexture;
  readonly mesh: T.Mesh<T.PlaneGeometry, T.MeshLambertMaterial>;

  constructor() {
    this.canvas.width = 1000;
    this.canvas.height = 900;
    this.paint = new Pen(this.canvas.getContext("2d")!);
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    this.texture.minFilter = T.LinearFilter;
    this.texture.generateMipmaps = false;
    this.mesh = new T.Mesh(new T.PlaneGeometry(2.66, 2.394), new T.MeshLambertMaterial({
      map: this.texture, transparent: true, alphaTest: .12,
    }));
    this.mesh.layers.set(NOINK);
    this.mesh.position.y = 1.045;
  }

  draw(pose: Pose) {
    const pen = this.paint;
    pen.g.clearRect(0, 0, 1000, 900);
    drawPerson(pen, 0, pose);
    drawPerson(pen, 1, pose);
    if (pose.petal > 0 || pose.petalWind) {
      pen.g.save();
      const drop = pose.petal, wind = pose.petalWind ?? 0;
      const flutter = Math.sin(drop * Math.PI * 2.6) * (1 - drop) * 36;
      pen.g.globalAlpha = wind ? 1 - wind : Math.min(1, drop * 8);
      pen.ell(382 + flutter + (1 - drop) * 212 + wind * 172, 409 - (1 - drop) * 388 + wind * wind * 107,
        14 - wind * 4, 8 - wind * 4, "#fbd4ec", 2.6, 0, 360, -27 + flutter + wind * 266);
      pen.g.restore();
    }
    this.texture.needsUpdate = true;
  }
}

const witnessOutfit: Outfit = {
  jacket: "#bc864f", pants: "#4c465d", boots: "#4d3545", hat: "hair",
  hair: "#574039", skin: "#fff1d9", buttons: "#dcac6c",
};

export class ParkWitness {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.MeshLambertMaterial>;
  private readonly canvas = document.createElement("canvas");
  private readonly pen: Pen;
  private readonly texture: T.CanvasTexture;

  constructor() {
    this.canvas.width = 600;
    this.canvas.height = 1000;
    this.pen = new Pen(this.canvas.getContext("2d")!);
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    this.texture.minFilter = T.LinearFilter;
    this.texture.generateMipmaps = false;
    this.mesh = new T.Mesh(new T.PlaneGeometry(1.32, 2.20), new T.MeshLambertMaterial({
      map: this.texture, alphaTest: .12, transparent: true,
    }));
    this.mesh.layers.set(NOINK);
    this.mesh.position.set(-2.56, 1.041, -3.92);
  }

  pose(time: number, cam: T.PerspectiveCamera, attention: number) {
    const {x, z} = this.mesh.position;
    this.mesh.rotation.y = Math.atan2(cam.position.x - x, cam.position.z - z);
    const g = this.pen.g;
    g.clearRect(0, 0, 600, 1000);
    g.save();
    g.translate(600, 0);
    g.scale(-1, 1);
    bodySide(this.pen, witnessOutfit, {
      mode: "stand", seed: 227, light: -2.1,
      expr: attention > .48 ? "smile" : "neutral",
      blink: (time + .84) % 2.63 < .093,
    });
    g.restore();
    this.texture.needsUpdate = true;
  }
}
