import * as T from "three";
import {bodyFront, Expr, FrontOpts, Outfit, Pen} from "../../../templates/bridge/toon";
import {NOINK} from "../../../templates/bridge/ink";
import {Point, group, shadow} from "./props";

const cast: Outfit[] = [
  {jacket:"#81a293", pants:"#4c6571", boots:"#493b47", hat:"hair", hair:"#7e5246", skin:"#f4d2a7", buttons:"#ede2b9"},
  {jacket:"#db875d", pants:"#585277", boots:"#43313d", hat:"cap", cap:"#ba574b", hair:"#613b42", skin:"#e9b18c", build:"stout"},
  {jacket:"#867baf", pants:"#4a6283", boots:"#493b47", hat:"hair", hair:"#3e2e41", skin:"#bf825e", buttons:"#d7bb86"},
  {jacket:"#d3a557", pants:"#567571", boots:"#514249", hat:"hair", hair:"#703f51", skin:"#e8b88e", hairClip:"#e5bb6f"},
];
const cardWidth = 1.49;
const cardHeight = 2.48;
const geometry = new T.PlaneGeometry(cardWidth, cardHeight);
const limb = new T.CylinderGeometry(1, 1, 1, 9);
const joint = new T.SphereGeometry(1, 12, 9);
const axis = new T.Vector3(0, 1, 0);
type GripTargets = {left: Point; right: Point};
type Reach = {group: T.Group; upper: T.Mesh; lower: T.Mesh; cuff: T.Mesh; hand: T.Mesh};

function moveLimb(mesh: T.Mesh, a: T.Vector3, b: T.Vector3) {
  const delta = new T.Vector3().subVectors(b, a);
  mesh.position.copy(a).lerp(b, .5);
  mesh.scale.set(.016, delta.length() + .026, .016);
  mesh.quaternion.setFromUnitVectors(axis, delta.normalize());
}

export class Actor {
  readonly root: T.Group;
  private readonly card: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  private readonly canvas = document.createElement("canvas");
  private readonly texture: T.CanvasTexture;
  private readonly pen: Pen;
  private readonly arms: [Reach, Reach];

  constructor(parent: T.Object3D, private readonly index: number) {
    this.root = group(parent);
    this.canvas.width = 600;
    this.canvas.height = 1000;
    this.pen = new Pen(this.canvas.getContext("2d")!);
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    this.texture.minFilter = T.LinearFilter;
    this.texture.generateMipmaps = false;
    this.card = new T.Mesh(geometry, new T.MeshBasicMaterial({
      map: this.texture, transparent:true, alphaTest:.11, depthWrite:true,
    }));
    this.card.layers.set(NOINK);
    this.card.position.y = 1.174;
    this.root.add(this.card);
    const contact = shadow(this.root, .76, .46, .57);
    contact.position.set(.055, .014, -.045);
    shadow(this.root, 1.27, .61, .23).position.set(.38, .012, -.12);

    const ink = new T.MeshBasicMaterial({color: "#433544"});
    const skin = new T.MeshBasicMaterial({color: cast[index].skin});
    const arm = (): Reach => {
      const reach = group(parent);
      const upper = new T.Mesh(limb, ink);
      const lower = new T.Mesh(limb, ink);
      const cuff = new T.Mesh(joint, ink);
      const hand = new T.Mesh(joint, skin);
      cuff.scale.set(.055, .047, .056);
      hand.scale.set(.042, .032, .042);
      for (const part of [upper, lower, cuff, hand]) {
        part.layers.set(NOINK);
        reach.add(part);
      }
      return {group:reach, upper, lower, cuff, hand};
    };
    this.arms = [arm(), arm()];
  }

  hide() {
    this.root.visible = false;
    this.arms.forEach(arm => { arm.group.visible = false; });
  }

  pose(camera: T.PerspectiveCamera, time: number, x: number, z: number, expr: Expr,
    look = 0, tilt = 0, target?: Point | GripTargets, color = "#ffe9d8", walk = 0, bounce = 0, reachSide?: -1 | 1, stance?: FrontOpts["stance"]) {
    this.root.visible = true;
    this.root.position.set(x, 0, z);
    const yaw = Math.atan2(camera.position.x - x, camera.position.z - z);
    this.card.rotation.y = yaw;
    this.card.material.color.set(color);
    const laugh = expr === "laugh" ? Math.sin(time * Math.PI * 6) * .022 : 0;
    this.card.position.y = 1.178 + laugh + bounce;
    this.card.updateWorldMatrix(true, false);
    const single = Array.isArray(target) ? new T.Vector3(...target) : null;
    const side = reachSide ?? (single && this.card.worldToLocal(single.clone()).x > 0 ? 1 : -1);
    const tiltDegrees = tilt * 48 + (expr === "laugh" ? Math.sin(time * 9) * 2.4 : 0);
    const hidden: (-1 | 1)[] = [];
    this.arms.forEach((arm, i) => {
      const which = i === 0 ? -1 : 1;
      const aim = target && !Array.isArray(target) ? new T.Vector3(...(i === 0 ? target.left : target.right))
        : which === side ? single : null;
      arm.group.visible = aim !== null;
      if (!aim) return;
      if (!single) hidden.push(which);
      const shoulder = this.card.localToWorld(new T.Vector3(
        which * .181 + tiltDegrees * (single ? -.010 : .008),
        .235 - (stance?.crouch ?? 0) * .53, single ? .029 : .035));
      const elbow = shoulder.clone().lerp(aim, single ? .51 : .50);
      elbow.add(new T.Vector3(Math.cos(yaw) * which * (single ? .069 : .08), (single ? -.12 : -.096) + bounce * .5, -.024));
      moveLimb(arm.upper, shoulder, elbow);
      moveLimb(arm.lower, elbow, aim);
      arm.cuff.position.copy(aim);
      arm.hand.position.copy(aim).y += .008;
    });

    const eye = (time + this.index * .51) % (2.11 + this.index * .14);
    this.pen.g.clearRect(0, 0, 600, 1000);
    bodyFront(this.pen, cast[this.index], {
      seed: 53 + this.index * 67,
      mode: walk ? "stroll" : "stand",
      phase: walk,
      expr,
      look,
      tilt: tiltDegrees,
      headTilt: expr === "laugh" ? 5.8 : -tiltDegrees * .32,
      blink: eye < .13 ? Math.sin(Math.PI * eye / .13) : 0,
      facing: look > .19 ? 1 : look < -.19 ? -1 : 0,
      light: -2.13,
      gesture: single ? {side, pose: ([point]) => [point, point, point]} : undefined,
      hiddenArms: hidden.length ? hidden : undefined,
      stance,
    });
    this.texture.needsUpdate = true;
  }
}
