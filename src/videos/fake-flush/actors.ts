import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {bodyFront, bodySide, Pen, type Expr, type Outfit} from "../../../templates/bridge/toon";
import {ctex} from "../../../templates/bridge/paint";
import {mesh, type XYZ} from "./scenery";

const visitor: Outfit = {
  jacket: "#3f6a96", buttons: "#f4cd84", pants: "#2e3d4f", boots: "#342938",
  hat: "hair", hair: "#43302c", skin: "#ffe5cb", build: "adult",
};
const earlier: Outfit = {
  ...visitor, jacket: "#4f5a7d", buttons: "#ecd188", pants: "#35394a", hair: "#2e2730",
};

type Reach = {side: -1 | 1; tip: XYZ; amount: number; crouch?: number};
type Acting = {head?: number; gaze?: number; blinkAt?: number; walkDistance?: number};
const CARD_WIDTH = 1.21;
const CARD_HEIGHT = 2.02;

export class Visitor {
  readonly root = new T.Group();
  private readonly card: T.Mesh;
  private readonly texture: T.CanvasTexture;
  private readonly pen: Pen;
  private readonly shadow: T.Mesh;
  private readonly outfit: Outfit;
  private readonly seed: number;

  constructor(parent: T.Object3D, vintage = false, details: Partial<Outfit> = {}) {
    this.outfit = {...(vintage ? earlier : visitor), ...details};
    this.seed = details.jacket ? 305 + Number.parseInt(details.jacket.slice(1), 16) % 517 : 305;
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 1000;
    this.pen = new Pen(canvas.getContext("2d")!);
    this.texture = new T.CanvasTexture(canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    this.texture.minFilter = T.LinearFilter;
    this.texture.generateMipmaps = false;
    this.card = mesh(this.root, new T.PlaneGeometry(CARD_WIDTH, CARD_HEIGHT), new T.MeshLambertMaterial({
      map: this.texture, emissiveMap: this.texture, emissive: "#fff8ef", emissiveIntensity: .31,
      alphaTest: .12, transparent: true, side: T.DoubleSide,
    }), [0, CARD_HEIGHT / 2, 0]);
    this.card.layers.set(NOINK);
    this.card.castShadow = true;
    const contact = ctex("fake-flush-visitor-contact", 64, 64, (g) => {
      const fade = g.createRadialGradient(32, 32, 1, 32, 32, 31);
      fade.addColorStop(0, "#24182f9a");
      fade.addColorStop(1, "#24182f00");
      g.fillStyle = fade;
      g.fillRect(0, 0, 64, 64);
    });
    this.shadow = mesh(this.root, new T.PlaneGeometry(.82, .53),
      new T.MeshBasicMaterial({map: contact, transparent: true, depthWrite: false}), [0, .017, 0]);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.layers.set(NOINK);
    parent.add(this.root);
  }

  pose(camera: T.PerspectiveCamera, time: number, point: XYZ, expression: Expr,
    look: -1 | 0 | 1 = 0, walking = false, gesture = 0, reach?: Reach, acting: Acting = {}) {
    this.root.position.set(...point);
    const yaw = reach ? .10 : Math.atan2(camera.position.x - point[0], camera.position.z - point[2]);
    this.card.rotation.y = yaw;
    // The same drawn arm is used in close and wide shots. Project the fixture onto the character card.
    const tipX = reach && 300 + 600 * (
      (reach.tip[0] - point[0]) * Math.cos(yaw) - (reach.tip[2] - point[2]) * Math.sin(yaw)
    ) / CARD_WIDTH;
    const tipY = reach && 1000 * (1 - (reach.tip[1] - point[1]) / CARD_HEIGHT);
    const {g} = this.pen;
    g.resetTransform();
    g.clearRect(0, 0, 600, 1000);
    const blinkAge = acting.blinkAt === undefined ? (time + .71 + this.seed % 8 / 9) % 2.31 : time - acting.blinkAt;
    const blink = blinkAge < 0 || blinkAge > .125 ? 0 : blinkAge < .034 || blinkAge > .094 ? .5 : 1;
    if (acting.walkDistance !== undefined) {
      if (look === -1) g.setTransform(-1, 0, 0, 1, 600, 0);
      bodySide(this.pen, this.outfit, {
        mode: walking ? "march" : "stand", stride: .72, stomp: .74,
        phase: acting.walkDistance / 1.08, blink, expr: expression, light: -2.04, seed: this.seed,
      });
      this.texture.needsUpdate = true;
      return;
    }
    bodyFront(this.pen, this.outfit, {
      phase: time * 1.73 % 1,
      facing: look,
      look: acting.gaze ?? look * .58,
      mode: walking ? "stroll" : "stand",
      expr: expression,
      blink,
      headTilt: acting.head === undefined ? look * 2 : acting.head * 36,
      hairOverFace: this.outfit.hat === "bob" || this.outfit.hat === "hair",
      tilt: gesture * look * 4,
      stance: reach ? {spread: .05, crouch: (reach.crouch ?? 0) * reach.amount} : undefined,
      light: -2.04,
      seed: this.seed,
      gesture: {
        side: reach?.side ?? (look === -1 ? -1 : 1),
        pose: ([shoulder, elbow, hand]) => {
          if (reach && tipX !== undefined && tipY !== undefined) {
            const amount = reach.amount;
            const bendX = (shoulder[0] + tipX) / 2 + 9 * reach.side;
            const bendY = (shoulder[1] + tipY) / 2 + 41;
            return [shoulder, [T.MathUtils.lerp(elbow[0], bendX, amount), T.MathUtils.lerp(elbow[1], bendY, amount)],
              [T.MathUtils.lerp(hand[0], tipX, amount), T.MathUtils.lerp(hand[1], tipY, amount)]];
          }
          const direction = look === -1 ? -1 : 1;
          return [
            shoulder,
            [elbow[0] + direction * 35 * gesture, elbow[1] - 52 * gesture],
            [hand[0] + direction * 94 * gesture, hand[1] - 142 * gesture],
          ];
        },
      },
    });
    this.texture.needsUpdate = true;
  }
}
