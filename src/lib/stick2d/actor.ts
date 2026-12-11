// Three.js StickActor: mounts a crisp Retina 2D hand-drawn stick figure onto a camera-facing card in 3D space,
// complete with scene-integrated cardShade lighting, real alpha-cutout cast shadows, soft ground contact blob,
// NOINK isolation, and 3D world-space hand reaching (so a 2D stick arm reaches straight onto 3D handles/props!).
import * as THREE from "three";
import { Pen } from "../../../templates/bridge/toon";
import { NOINK } from "../../../templates/bridge/ink";
import { cardShade, CARD_K, blobMaterial } from "../../../templates/bridge/cardshade";
import { ctex } from "../../../templates/bridge/paint";
import { drawStickCharacter } from "./draw";
import { StickCharacterSpec, StickPoseOpts } from "./types";

const CANVAS_SCALE = 1.25; // 750x1250 Retina canvas mapped cleanly from 600x1000 design units
const CW = Math.round(600 * CANVAS_SCALE);
const CH = Math.round(1000 * CANVAS_SCALE);

const CARD_W = 1.24;
const CARD_H = 2.067; // exact 600:1000 aspect, sole at y = 975/1000 -> offset 0.052m below bottom

let SHARED_BLOB_TEX: THREE.CanvasTexture | null = null;
function getContactBlobTex() {
  if (!SHARED_BLOB_TEX) {
    SHARED_BLOB_TEX = ctex("stick2d_contact_blob", 128, 128, (g) => {
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, 128, 128);
      const gr = g.createRadialGradient(64, 64, 4, 64, 64, 58);
      gr.addColorStop(0, "rgba(32, 22, 48, 0.34)");
      gr.addColorStop(0.6, "rgba(32, 22, 48, 0.16)");
      gr.addColorStop(1, "rgba(32, 22, 48, 0.0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
    });
  }
  return SHARED_BLOB_TEX;
}

type WorldReach = {side: -1 | 1; target: [number, number, number]; amount?: number; lockTip?: boolean};

export type StickActorPose = StickPoseOpts & {
  at?: [number, number, number];
  /** Optional 3D world point [x, y, z] for a hand to reach toward (projects smoothly onto the 2D card!). */
  reachWorld?: WorldReach;
  offHandWorld?: WorldReach;
  feetWorld?: readonly {ankle: [number, number, number]; toe: [number, number, number]}[];
  /** Override billboard yaw (rad); omit to face camera smoothly. */
  yaw?: number;
  /** World direction the character faces, as a yaw in radians (Math.atan2(dx, dz), the same convention as `yaw`).
   *  Converted to the 2D `turn` angle from the real camera every frame, so the drawing swaps between front,
   *  3/4, profile and back views while the card keeps facing the lens. Overrides `turn`. */
  heading?: number;
  /** Keep contact blob visible (false when seated in a chair or perched above floor). */
  showContact?: boolean;
};

export class StickActor {
  public readonly root = new THREE.Group();
  public readonly card: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
  public readonly blob: THREE.Mesh;
  private readonly spec: StickCharacterSpec;
  private readonly canvas: HTMLCanvasElement;
  private readonly pen: Pen;
  private readonly tex: THREE.CanvasTexture;
  private readonly cardScale: number;
  private lastKey = "";

  constructor(spec: StickCharacterSpec, opts: { scale?: number; at?: [number, number, number] } = {}) {
    this.spec = spec;
    this.cardScale = opts.scale ?? 1.0;

    this.canvas = document.createElement("canvas");
    this.canvas.width = CW;
    this.canvas.height = CH;
    this.pen = new Pen(this.canvas.getContext("2d")!);

    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.minFilter = THREE.LinearFilter;
    this.tex.magFilter = THREE.LinearFilter;
    this.tex.generateMipmaps = false;

    const mat = cardShade(new THREE.MeshLambertMaterial({
      map: this.tex,
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
    }));

    const w = CARD_W * this.cardScale;
    const h = CARD_H * this.cardScale;
    const geo = new THREE.PlaneGeometry(w, h);
    // Align sole (design y=975 / 1000) exactly onto local y = 0!
    geo.translate(0, h * (0.5 - 0.025), 0);

    this.card = new THREE.Mesh(geo, mat);
    this.card.castShadow = true;
    this.card.receiveShadow = true;
    this.card.layers.set(NOINK);
    // Real alpha-cutout depth material so the 2D stick figure casts an exact stick-figure shadow!
    this.card.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: this.tex,
      alphaTest: 0.45,
    });
    this.card.onBeforeRender = (renderer) => {
      const rt = renderer.getRenderTarget();
      const rh = rt ? rt.height : renderer.domElement.height;
      CARD_K.uPx.value = rh / 1920;
    };
    this.root.add(this.card);

    // Subtle ground contact shadow oval under feet
    this.blob = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62 * this.cardScale, 0.24 * this.cardScale),
      blobMaterial(getContactBlobTex()),
    );
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.position.set(0, 0.012, 0);
    this.blob.layers.set(NOINK);
    this.blob.renderOrder = 1;
    this.root.add(this.blob);

    if (opts.at) this.root.position.set(...opts.at);
  }

  /** Update actor position, billboard facing, 2D light angle, optional 3D hand reach, and redraw canvas. */
  pose(cam: THREE.PerspectiveCamera, opts: StickActorPose = {}) {
    if (opts.at) this.root.position.set(...opts.at);
    this.blob.visible = opts.showContact !== false && opts.mode !== "sit";

    const p = this.root.position;
    const yaw = opts.yaw !== undefined ? opts.yaw : Math.atan2(cam.position.x - p.x, cam.position.z - p.z);
    this.card.rotation.y = yaw;

    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const dxCamera = p.x - cam.position.x;
    const dzCamera = p.z - cam.position.z;
    const planeDepth = dxCamera * sin + dzCamera * cos;
    const width = CARD_W * this.cardScale;
    const height = CARD_H * this.cardScale;
    const projectContact = ([x, y, z]: [number, number, number]): [number, number] => {
      const dx = x - cam.position.x;
      const dy = y - cam.position.y;
      const dz = z - cam.position.z;
      const depth = dx * sin + dz * cos;
      const fraction = Math.abs(depth) > .001 ? planeDepth / depth : 1;
      const localX = (dx * fraction - dxCamera) * cos - (dz * fraction - dzCamera) * sin;
      const localY = cam.position.y + dy * fraction - p.y;
      return [300 + localX * 600 / width, 975 - localY * 1000 / height];
    };

    // Project optional 3D world point onto the 2D card's 600x1000 design space!
    const projectReach = (contact: WorldReach): NonNullable<StickPoseOpts["reach"]> => {
      const [tx, ty, tz] = contact.target;
      const dx = tx - p.x;
      const dy = ty - p.y;
      const dz = tz - p.z;
      // Local X on rotated billboard plane: right vector = [cos(yaw), 0, -sin(yaw)]
      const localX = dx * cos - dz * sin;
      return {side: contact.side, amount: contact.amount ?? 1,
        tip: contact.lockTip ? projectContact(contact.target) : [300 + localX * 600 / width, 975 - dy * 1000 / height],
        lockTip: contact.lockTip};
    };
    const reach = opts.reachWorld ? projectReach(opts.reachWorld) : opts.reach;
    const offHand = opts.offHandWorld ? projectReach(opts.offHandWorld) : opts.offHand;

    // The billboard's hips are screen-left and screen-right. As the camera
    // orbits, world-space contacts can project in the opposite order.
    const feet = opts.feetWorld?.map(({ankle, toe}) => ({ankle: projectContact(ankle), toe: projectContact(toe)}))
      .sort((a, b) => a.ankle[0] - b.ankle[0]) ?? opts.feet;
    let turn = opts.turn;
    if (opts.heading !== undefined) {
      // turn = heading relative to the direction from the character to the camera, wrapped to [-180, 180].
      const toCamera = Math.atan2(cam.position.x - p.x, cam.position.z - p.z);
      turn = THREE.MathUtils.radToDeg(Math.atan2(Math.sin(opts.heading - toCamera), Math.cos(opts.heading - toCamera)));
    }
    const drawOpts: StickPoseOpts = { ...opts, reach, offHand, feet, turn };
    // Redraw cleanly at Retina 750x1250
    const key = JSON.stringify({
      m: drawOpts.mode, ph: Math.round((drawOpts.phase ?? 0) * 60),
      t: Math.round((drawOpts.t ?? 0) * 30), f: drawOpts.facing, lk: Math.round((drawOpts.look ?? 0) * 20),
      e: drawOpts.expr, fl: drawOpts.faceFlush, tk: drawOpts.talk, bl: drawOpts.blink, sw: drawOpts.sweat,
      tl: drawOpts.tilt, ht: drawOpts.headTilt, gd: drawOpts.lookDown, la: drawOpts.leftArm, ra: drawOpts.rightArm,
      lp: drawOpts.leftProp, rp: drawOpts.rightProp, lt: Math.round((drawOpts.light ?? -2.35) * 10),
      ec: drawOpts.coverEars, rear: drawOpts.rearView, flip: drawOpts.flipX,
      tn: drawOpts.turn === undefined ? undefined : Math.round(drawOpts.turn * 2) / 2,
      rc: [reach, offHand].map(contact => contact && [
        contact.side, Math.round(contact.tip[0]), Math.round(contact.tip[1]),
        Math.round((contact.amount ?? 1) * 20), contact.lockTip,
      ]),
      ft: feet?.flatMap(({ankle, toe}) => [...ankle, ...toe].map(Math.round)), hl: drawOpts.hideLegs, ha: drawOpts.hideArms,
    });
    if (key === this.lastKey) return;
    this.lastKey = key;

    const g = this.pen.g;
    g.setTransform(CANVAS_SCALE, 0, 0, CANVAS_SCALE, 0, 0);
    g.clearRect(0, 0, 600, 1000);
    if (drawOpts.flipX) {
      g.translate(600, 0);
      g.scale(-1, 1);
    }
    drawStickCharacter(this.pen, this.spec, drawOpts);
    this.tex.needsUpdate = true;
  }

  dispose() {
    this.tex.dispose();
    this.card.geometry.dispose();
    this.card.material.dispose();
    (this.card.customDepthMaterial as THREE.Material | undefined)?.dispose();
  }
}
