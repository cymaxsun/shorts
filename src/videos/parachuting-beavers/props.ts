import * as T from "three";
import {beamHD, ctex, planksHD} from "../../../templates/bridge/paint";
import {twoTone} from "../../../templates/bridge/shade";
import {NOINK} from "../../../templates/bridge/ink";
import {contact} from "./actors";

export const mat = (color: T.ColorRepresentation, map?: T.Texture) =>
  twoTone(new T.MeshLambertMaterial({color, map: map ?? null}));

export function mesh<M extends T.Material | T.Material[]>(parent: T.Object3D, geometry: T.BufferGeometry, material: M,
  x = 0, y = 0, z = 0) {
  const part = new T.Mesh(geometry, material);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

export function box(parent: T.Object3D, sx: number, sy: number, sz: number, material: T.Material | T.Material[],
  x = 0, y = 0, z = 0) {
  return mesh(parent, new T.BoxGeometry(sx, sy, sz), material, x, y, z);
}

export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const result = new T.Group();
  result.position.set(x, y, z);
  parent.add(result);
  return result;
}

const sphere = new T.SphereGeometry(1, 24, 14);
const cylinder = new T.CylinderGeometry(1, 1, 1, 12);
const up = new T.Vector3(0, 1, 0);

export function oval(parent: T.Object3D, material: T.Material, x: number, y: number, z: number,
  sx: number, sy: number, sz: number) {
  const part = mesh(parent, sphere, material, x, y, z);
  part.scale.set(sx, sy, sz);
  return part;
}

export function rod(parent: T.Object3D, material: T.Material) {
  return mesh(parent, cylinder, material);
}

export function aimRod(part: T.Mesh, start: T.Vector3, end: T.Vector3, radius: number) {
  const direction = end.clone().sub(start);
  part.position.copy(start).lerp(end, .5);
  part.scale.set(radius, Math.max(.001, direction.length()), radius);
  part.quaternion.setFromUnitVectors(up, direction.normalize());
}

export function pole(parent: T.Object3D, material: T.Material, start: [number, number, number],
  end: [number, number, number], radius: number) {
  const part = rod(parent, material);
  aimRod(part, new T.Vector3(...start), new T.Vector3(...end), radius);
  return part;
}

export function label(parent: T.Object3D, name: string, lines: string[], w: number, h: number,
  x: number, y: number, z: number, faceBack = false, ground = "#473747", ink = "#ffdead") {
  const map = ctex(name, 512, 256, (g) => {
    g.fillStyle = ground;
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = ink;
    g.lineWidth = 4;
    g.strokeRect(11, 10, 490, 236);
    g.fillStyle = ink;
    g.textAlign = "center";
    g.textBaseline = "middle";
    lines.forEach((line, i) => {
      g.font = i ? "bold 43px Arial" : "900 66px Arial";
      g.fillText(line, 256, lines.length === 1 ? 132 : 96 + i * 79, 449);
    });
  });
  const plate = mesh(parent, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({map}), x, y, z);
  if (faceBack) plate.rotation.y = Math.PI;
  return plate;
}

export function cabin(parent: T.Object3D) {
  const g = group(parent);
  const metal = mat("#527d79");
  const rim = mat("#93aaa2");
  const beam = mat("#466861");
  const rubber = mat("#34494a");
  const floor = mat("#93887c", planksHD());
  box(g, 5.8, .11, 3.45, floor, 0, -.06, -.83);
  box(g, 5.8, .085, 1.33, metal, 0, 2.2, .53);
  box(g, 5.8, .09, 2.2, rubber, 0, 2.28, -1.19);
  box(g, 5.8, .22, .16, beam, 0, 2.06, .89);
  box(g, 1.95, 2.13, .13, metal, -1.87, 1.02, .92);
  box(g, 1.94, 2.13, .13, metal, 1.87, 1.02, .92);
  for (const x of [-.91, .91]) box(g, .085, 2.03, .12, rim, x, 1.02, .825);
  box(g, 1.8, .064, .23, rim, 0, .004, .872);
  for (const x of [-2.63, -1.33, 1.33, 2.63]) {
    box(g, .052, 1.95, .084, rim, x, 1, .82);
    box(g, .08, .085, 3.22, metal, x, .012, -.82);
  }
  for (const x of [-1.91, 1.91]) {
    box(g, .82, .48, .08, rim, x, 1.51, .816);
    box(g, .71, .36, .082, mat("#9fcde1"), x, 1.51, .768);
    box(g, .055, .35, .092, metal, x, 1.51, .722);
    for (const y of [.2, .62, 1.08, 1.91]) {
      oval(g, rim, x - .71, y, .817, .023, .023, .012);
      oval(g, rim, x + .71, y, .817, .023, .023, .012);
    }
  }
  box(g, .94, .16, .37, mat("#ad7158"), -1.63, .51, .16);
  pole(g, beam, [-1.94, .1, .13], [-1.94, .52, .13], .035);
  pole(g, beam, [-1.32, .1, .13], [-1.32, .52, .13], .035);
  return g;
}

export function aircraft(parent: T.Object3D) {
  const g = group(parent);
  const teal = mat("#4e8885");
  const cream = mat("#f2c995");
  const stripe = mat("#aa5345");
  const glass = mat("#46586c");
  const bolt = mat("#383948");
  const wing = oval(g, cream, -.29, .53, 0, 1.12, .102, 3.4);
  wing.rotation.y = .08;
  oval(g, teal, -.08, .05, 0, 2.29, .53, .55);
  oval(g, cream, -.72, .11, 0, 1.47, .477, .571);
  oval(g, stripe, -.53, -.115, 0, 1.52, .13, .56);
  oval(g, glass, -.93, .37, 0, .67, .238, .431);
  oval(g, teal, -1.92, .04, 0, .505, .344, .437);
  oval(g, cream, 1.81, .12, 0, .62, .052, 1.11);
  oval(g, stripe, 1.92, .37, 0, .37, .62, .078).rotation.z = .26;
  box(g, .67, .455, .04, mat("#363744"), .29, .055, -.55);
  box(g, .67, .455, .04, mat("#363744"), .29, .055, .55);
  for (const z of [-.43, .43]) {
    pole(g, teal, [-.58, -.7, z * 1.6], [-.9, -.19, z], .047);
    const tire = oval(g, bolt, -.57, -.73, z * 1.6, .188, .188, .085);
    oval(g, cream, -.57, -.73, z * 1.6 + Math.sign(z) * .068, .084, .084, .035);
    tire.rotation.x = .08;
    pole(g, teal, [.45, .01, z], [-.35, .5, z * 5], .035);
  }
  const propeller = group(g, -2.38, .04, 0);
  oval(propeller, bolt, 0, 0, 0, .053, .73, .096);
  oval(propeller, cream, -.035, .63, 0, .049, .103, .062);
  oval(propeller, cream, -.035, -.63, 0, .049, .103, .062);
  oval(g, stripe, -2.43, .04, 0, .153, .127, .127);
  return {root: g, propeller};
}

function eyeAtPeephole(parent: T.Object3D) {
  const map = ctex("beaver-peephole", 256, 256, (g) => {
    g.fillStyle = "#2d202e";
    g.beginPath(); g.arc(128, 128, 122, 0, Math.PI * 2); g.fill();
    g.save(); g.clip();
    g.fillStyle = "#ac6a52";
    g.beginPath(); g.ellipse(152, 170, 147, 101, .12, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#f4dfbd";
    g.strokeStyle = "#3d2437";
    g.lineWidth = 11;
    g.beginPath(); g.ellipse(138, 135, 58, 44, .03, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = "#2a1c2c";
    g.beginPath(); g.ellipse(151, 136, 23, 28, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  });
  const eye = mesh(parent, new T.CircleGeometry(.153, 36),
    new T.MeshBasicMaterial({map, side: T.DoubleSide}), .27, .412, -.446);
  eye.rotation.y = Math.PI;
  eye.layers.set(NOINK);
  const rim = mesh(eye, new T.TorusGeometry(.152, .014, 8, 36), mat("#57364a"), 0, 0, .005);
  rim.layers.set(NOINK);
  return eye;
}

export class Crate {
  readonly root: T.Group;
  private readonly left: T.Group;
  private readonly right: T.Group;
  private readonly canopy: T.Group;
  private readonly ropes: T.Mesh[][];
  private readonly eye: T.Mesh;
  private readonly shadow: T.Mesh;
  private readonly lugs: T.Object3D[];
  private readonly endpoints: T.Object3D[];

  constructor(parent: T.Object3D) {
    this.root = group(parent);
    this.shadow = contact(1.8, 1.22, .46);
    parent.add(this.shadow);
    const wood = mat("#c18556", planksHD());
    const trim = mat("#edbf87", beamHD());
    const hinge = mat("#625552");
    const lining = mat("#86604f", planksHD());
    const dark = new T.MeshBasicMaterial({color: "#372434", side: T.DoubleSide});
    const rope = mat("#b88559");
    box(this.root, 1.02, .049, .85, lining, 0, .035);
    this.left = group(this.root, -.515, .06);
    this.right = group(this.root, .515, .06);
    this.lugs = [];
    const leftBoards = group(this.left, .515);
    const rightBoards = group(this.right, -.515);
    for (const [side, half] of [[-1, leftBoards], [1, rightBoards]] as const) {
      box(half, .042, .54, .86, wood, side * .51, .295);
      box(half, .50, .048, .86, wood, side * .265, .565);
      for (const z of [-.412, .412]) {
        box(half, .49, .53, .04, wood, side * .267, .296, z);
        box(half, .062, .55, .037, trim, side * .506, .292, z * 1.045);
        box(half, .495, .05, .034, trim, side * .265, .085, z * 1.048);
        box(half, .495, .047, .034, hinge, side * .265, .544, z * 1.048);
        const frontRight = side > 0 && z < 0;
        const vent = mesh(half, new T.CircleGeometry(frontRight ? .072 : .042, 21), dark,
          frontRight ? .27 : side * .126, frontRight ? .412 : .34, z * 1.071);
        if (z < 0) vent.rotation.y = Math.PI;
        oval(half, hinge, side * .105, .605, z, .036, .042, .034);
        this.lugs.push(group(half, side * .105, .605, z));
      }
      box(half, .042, .046, .83, trim, side * .498, .604);
    }
    this.eye = eyeAtPeephole(rightBoards);
    this.canopy = group(this.root, 0, 2.75);
    const profile = [
      new T.Vector2(0, .82), new T.Vector2(.32, .8), new T.Vector2(.69, .73),
      new T.Vector2(1.05, .59), new T.Vector2(1.32, .36), new T.Vector2(1.47, .12),
      new T.Vector2(1.50, 0),
    ];
    this.endpoints = [];
    for (let i = 0; i < 10; i++) {
      const theta = i * Math.PI / 5;
      const cloth = mat(i % 2 ? "#efd3a2" : "#c96851");
      cloth.side = T.DoubleSide;
      mesh(this.canopy, new T.LatheGeometry(profile, 5, theta, Math.PI / 5), cloth);
    }
    for (const [x, z] of [[-1.11, -.72], [1.11, -.72], [-1.11, .72], [1.11, .72]]) {
      this.endpoints.push(group(this.canopy, x, .09, z));
    }
    this.ropes = this.lugs.map(() => Array.from({length: 4}, () => rod(this.root, rope)));
  }

  pose(x: number, y: number, z: number, yaw: number, roll: number, opening: number, chute: number,
    settled: number, eye: boolean, grounding = true) {
    this.root.position.set(x, y, z);
    this.root.rotation.set(0, yaw, roll);
    this.left.rotation.z = opening * 2.15;
    this.right.rotation.z = -opening * 2.15;
    this.eye.visible = eye;
    this.shadow.visible = grounding && this.root.visible;
    this.shadow.position.set(x, .017, z);
    this.shadow.scale.setScalar(1 + Math.min(y, 10) * .055);
    (this.shadow.material as T.MeshBasicMaterial).opacity = .46 / (1 + y * .47);
    this.canopy.visible = chute > .01;
    this.canopy.position.set(settled * 1.3, .73 + (1 - settled) * 1.91 * chute, settled * .25);
    this.canopy.scale.setScalar(Math.max(.01, chute * (1 - .63 * settled)));
    this.canopy.scale.y *= 1 - .74 * settled;
    this.canopy.rotation.set(.17 * settled, 0, -1.05 * settled);
    this.root.updateMatrixWorld(true);
    for (let i = 0; i < this.ropes.length; i++) {
      const from = this.root.worldToLocal(this.lugs[i].getWorldPosition(new T.Vector3()));
      const to = this.root.worldToLocal(this.endpoints[[0, 2, 1, 3][i]].getWorldPosition(new T.Vector3()));
      for (let j = 0; j < 4; j++) {
        const part = this.ropes[i][j];
        part.visible = this.canopy.visible;
        const point = (u: number) => from.clone().lerp(to, u)
          .add(new T.Vector3(Math.sin(u * Math.PI) * settled * .14, -Math.sin(u * Math.PI) * settled * .40, 0));
        aimRod(part, point(j / 4), point((j + 1) / 4), .0125);
      }
    }
  }

  hide() {
    this.root.visible = false;
    this.shadow.visible = false;
  }

  show() {
    this.root.visible = true;
  }
}
