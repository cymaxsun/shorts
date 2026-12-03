import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {enamelToon, matteToon, paintedSignMat, placeMesh, rbox, tileSurface, woodPlankMat, type XYZ} from "../../lib/smooth3d";
import {Toilet} from "../fake-flush/scenery";
import {ease} from "../fake-flush/story";

const SPACING = 1.78;
const DOOR_Z = 1.66;
const DEVICE_AT: XYZ = [.27, 1.37, .14];
export const SENSOR: XYZ = [DEVICE_AT[0] + .124, DEVICE_AT[1] - .04, DEVICE_AT[2] + .16];

export function archPanel(parent: T.Object3D, width: number, height: number, at: XYZ, material: T.Material) {
  const half = width / 2;
  const s = new T.Shape();
  s.moveTo(-half, 0);
  s.lineTo(half, 0);
  s.lineTo(half, height - half);
  s.absarc(0, height - half, half, 0, Math.PI, false);
  s.lineTo(-half, 0);
  return placeMesh(parent, new T.ExtrudeGeometry(s, {depth: .022, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 3, curveSegments: 32}), material, at, false);
}

export function wallSign(parent: T.Object3D, at: XYZ, width: number, height: number, text: string, background: string, fg: string) {
  return placeMesh(parent, new T.PlaneGeometry(width, height), paintedSignMat(text, background, fg, background, 89), at, false, false);
}

function disc(parent: T.Object3D, at: XYZ, radius: number, thick: number, material: T.Material) {
  const part = placeMesh(parent, new T.CylinderGeometry(radius, radius, thick, 32), material, at);
  part.rotation.x = Math.PI / 2;
  return part;
}

/** The in-room device and its cutaway share the same casing, circuit board, cone and grille. */
export class SoundDevice {
  readonly root = new T.Group();
  private readonly casing = new T.Group();
  private readonly circuit = new T.Group();
  private readonly driver = new T.Group();
  private readonly face = new T.Group();
  private readonly waveRoot = new T.Group();
  private readonly signal = new T.MeshBasicMaterial({color: "#839682"});
  private readonly waves: T.Mesh<T.TorusGeometry, T.MeshBasicMaterial>[];

  constructor(parent: T.Object3D, at: XYZ, vintage = false) {
    parent.add(this.root);
    this.root.position.set(...at);
    this.root.add(this.casing, this.circuit, this.driver, this.face, this.waveRoot);
    const white = enamelToon(vintage ? "#f4cf8f" : "#f3f5e4", 54);
    const trim = enamelToon(vintage ? "#a35a3a" : "#839a98", 48);
    const dark = matteToon("#242643");
    const brass = enamelToon("#e2af64", 76);
    const sensor = enamelToon("#385b76", 80, "#d9f2ff");
    rbox(this.casing, [.405, .283, .07], [0, 0, 0], trim, .032, 4);
    rbox(this.casing, [.382, .261, .046], [0, 0, .031], white, .024, 4);
    rbox(this.circuit, [.330, .222, .014], [0, 0, .048], matteToon("#488d75"), .01);
    for (const [x, y, w] of [[.085, .052, .11], [.052, .018, .090], [.105, -.061, .079], [-.074, -.075, .065]]) {
      rbox(this.circuit, [w, .005, .004], [x, y, .057], brass, .001);
    }
    for (const [x, y] of [[.103, .048], [.081, -.062], [-.137, .082], [-.136, -.076]]) {
      rbox(this.circuit, [.019, .026, .018], [x, y, .066], dark, .004);
    }
    disc(this.driver, [-.048, -.025, .070], .079, .025, dark);
    const cone = placeMesh(this.driver, new T.LatheGeometry([
      new T.Vector2(.002, -.011), new T.Vector2(.025, -.008), new T.Vector2(.058, .014),
      new T.Vector2(.070, .016), new T.Vector2(.078, .010), new T.Vector2(.078, -.007),
    ], 40), enamelToon("#494858", 26), [-.048, -.025, .082]);
    cone.rotation.x = Math.PI / 2;
    disc(this.driver, [-.048, -.025, .079], .021, .020, matteToon("#e0a857"));

    rbox(this.face, [.396, .276, .036], [0, 0, .108], white, .032, 4);
    disc(this.face, [-.049, -.025, .128], .074, .008, trim);
    for (let i = -3; i <= 3; i++) {
      const length = 2 * Math.sqrt(.065 ** 2 - (i * .016) ** 2);
      rbox(this.face, [length, .0072, .005], [-.049, -.025 + i * .016, .134], dark, .003);
    }
    rbox(this.face, [.076, .066, .016], [.113, -.034, .126], trim, .015);
    rbox(this.face, [.063, .052, .010], [.113, -.034, .136], sensor, .012);
    wallSign(this.face, [.040, .089, .128], .177, .044, "音姫", vintage ? "#f1ce8e" : "#edf1dd", "#394653");
    disc(this.face, [.117, .044, .131], .009, .007, this.signal);

    this.waves = Array.from({length: 3}, () => {
      const wave = new T.Mesh(new T.TorusGeometry(1, .033, 10, 44, 1.36),
        new T.MeshBasicMaterial({color: "#ffcf79", transparent: true, depthWrite: false}));
      wave.geometry.rotateZ(-.68);
      wave.layers.set(NOINK);
      this.waveRoot.add(wave);
      return wave;
    });
    this.sound(-1, 0);
  }

  explode(amount: number, vibration: number) {
    this.casing.position.set(-.26 * amount, .43 * amount, -.16 * amount);
    this.circuit.position.set(-.085 * amount, .15 * amount, -.04 * amount);
    this.driver.position.set(.09 * amount, -.09 * amount, .11 * amount + vibration);
    this.face.position.set(.27 * amount, -.38 * amount, .21 * amount);
    this.waveRoot.position.copy(this.driver.position);
  }

  sound(age: number, duration: number) {
    const active = age >= 0 && age < duration;
    this.signal.color.set(active ? "#ffedaf" : "#839682");
    for (const [index, wave] of this.waves.entries()) {
      const start = age - index * .15;
      const phase = ((start * 1.65) % 1 + 1) % 1;
      wave.visible = active && start >= 0;
      wave.position.set(.04 + phase * .04, -.026, .17 + phase * .025);
      wave.scale.setScalar(.095 + phase * .26);
      wave.material.opacity = Math.sin(phase * Math.PI) * (1 - ease(age, duration - .23, duration)) * .88;
    }
  }
}

export class ModernRestroom {
  readonly root = new T.Group();
  readonly toilet: Toilet;
  readonly speaker: SoundDevice;

  constructor(parent: T.Object3D) {
    parent.add(this.root);
    const room = this.root;
    const deep = matteToon("#435984");
    const wall = tileSurface("flush-lapis", ["#657a9a", "#788dae", "#5d7294"], "#465977", 2.0, 1.3, true);
    const cream = matteToon("#ded4b1");
    const wood = woodPlankMat("flush-oak", ["#b99561", "#caa571", "#d3ac72"], 1.8, .65);
    const brass = enamelToon("#ba864b", 68, "#ffe7ae");
    const glow = new T.MeshBasicMaterial({color: new T.Color("#ffe7a8").multiplyScalar(1.55), toneMapped: false});
    const panel = tileSurface("flush-inset", ["#d2bf94", "#e5d7b2", "#d9caa4"], "#b6a17b", 1.3, 1.0);
    rbox(room, [6, .12, 6], [0, -.066, 1.8], tileSurface("flush-dusty-blue-floor", ["#a0aeaf", "#8a9da5", "#acb9b7"], "#5d6b7a", 2.8, 2.8), .014, 2, false);
    rbox(room, [5.2, 3.16, .13], [0, 1.56, -.077], wall, .026, 2, false);
    archPanel(room, 1.76, 2.48, [-.10, .10, .004], deep);
    archPanel(room, 1.61, 2.35, [-.10, .15, .033], glow);
    archPanel(room, 1.55, 2.29, [-.10, .178, .055], panel);
    rbox(room, [5.2, .17, .11], [0, .093, .007], brass, .011, 2, false);
    rbox(room, [.15, 2.91, .16], [1.00, 1.47, .02], deep, .036, 3, false);
    rbox(room, [.11, 2.46, 1.41], [1.04, 1.28, .74], wood, .034, 4, false);
    for (let i = 0; i < 11; i++) {
      rbox(room, [.032, 2.35, .036], [.970, 1.29, .136 + i * .12], brass, .014, 2, false);
    }
    rbox(room, [.11, 2.61, .22], [-1.04, 1.33, 1.11], deep, .023, 3, false);
    rbox(room, [.47, .065, .145], [-.54, .99, .117], wood, .020);
    const roll = placeMesh(room, new T.CylinderGeometry(.062, .062, .14, 32), enamelToon("#f7efdc", 20), [-.53, .905, .135]);
    roll.rotation.z = Math.PI / 2;
    rbox(room, [.145, .102, .016], [-.53, .856, .177], cream, .007);
    this.toilet = new Toilet(room, [-.19, 0, .64]);
    this.speaker = new SoundDevice(room, DEVICE_AT);
  }
}

export class PeriodRestroom {
  readonly root = new T.Group();
  readonly toilet: Toilet;
  readonly toilets: Toilet[];
  readonly doors: T.Group[] = [];
  readonly latches: T.Mesh[] = [];
  readonly occupancy: T.MeshBasicMaterial[] = [];
  readonly ceiling: T.Mesh;

  constructor(parent: T.Object3D) {
    parent.add(this.root);
    const room = this.root;
    const olive = enamelToon("#66735b", 28);
    const lightOlive = matteToon("#8f9468");
    const dark = matteToon("#454838");
    const clay = matteToon("#c18a64");
    const china = enamelToon("#e9c999", 53);
    const brass = enamelToon("#c79550", 58);
    const brick = tileSurface("flush-clay", ["#c49776", "#d2a183", "#bd8c70"], "#986451", 2.8, 2.0, true);
    const lamps = new T.MeshBasicMaterial({color: new T.Color("#fff2b3").multiplyScalar(1.25), toneMapped: false});
    rbox(room, [10.1, .1, 7.8], [0, -.055, 2.8], tileSurface("flush-terrazzo", ["#ba9d7a", "#a68d73", "#ccad89"], "#817762", 4, 4), .018, 2, false);
    rbox(room, [10.1, 3.1, .12], [0, 1.54, -.063], brick, .017, 2, false);
    rbox(room, [10.1, .08, .14], [0, .97, .026], lightOlive, .014, 2, false);
    this.ceiling = rbox(room, [10.0, .12, 4.7], [0, 3.13, .74], clay, .021, 2, false);
    for (const x of [-4.92, 4.92]) rbox(room, [.13, 3.10, 6.4], [x, 1.55, 2.49], clay, .021, 2, false);
    for (const x of [-1.5, -.5, .5, 1.5].map((i) => i * SPACING)) {
      rbox(room, [.11, 1.89, 1.64], [x, 1.14, .81], lightOlive, .048, 4, false);
      rbox(room, [.12, 2.22, .13], [x, 1.14, DOOR_Z], dark, .028, 4);
      rbox(room, [.162, .084, .15], [x, .13, DOOR_Z], brass, .020);
    }
    this.toilets = [-SPACING, 0, SPACING].map((x) => new Toilet(room, [x - .19, 0, .64], true));
    this.toilet = this.toilets[1];
    for (const [index, x] of [-SPACING, 0, SPACING].entries()) {
      const door = new T.Group();
      room.add(door);
      door.position.set(x - .82, .16, DOOR_Z);
      rbox(door, [1.62, 1.94, .100], [.82, .98, 0], olive, .076, 5);
      rbox(door, [1.43, 1.64, .035], [.82, .98, .055], lightOlive, .056, 5);
      rbox(door, [1.33, .22, .035], [.82, 1.63, .064], olive, .015);
      wallSign(door, [.82, 1.624, .084], .28, .13, `0${index + 1}`, "#66735b", "#f4db9f");
      rbox(door, [.143, .214, .045], [1.42, .93, .082], brass, .027, 4);
      rbox(door, [.107, .058, .031], [1.42, .964, .115], dark, .011);
      const flag = new T.MeshBasicMaterial({color: "#acd9a7"});
      rbox(door, [.081, .034, .016], [1.42, .965, .140], flag, .006, 3, false, false);
      this.occupancy.push(flag);
      this.latches.push(rbox(door, [.16, .032, .043], [1.40, .88, .116], brass, .012));
      this.doors.push(door);
      archPanel(room, .72, .63, [x, 2.31, .007], brass);
      archPanel(room, .61, .55, [x, 2.352, .034], lamps);
    }
    archPanel(room, 1.07, 1.32, [3.65, 1.02, .019], brass);
    archPanel(room, .96, 1.23, [3.65, 1.06, .048], enamelToon("#a1bbaf", 95, "#f6e3b6"));
    rbox(room, [1.49, .72, .73], [3.65, .41, .53], olive, .048, 4);
    rbox(room, [1.56, .11, .80], [3.65, .82, .57], china, .043, 4);
    const basin = placeMesh(room, new T.TorusGeometry(.24, .018, 16, 44), china, [3.65, .88, .66]);
    basin.rotation.x = -Math.PI / 2;
    basin.scale.y = .75;
    const curve = new T.CatmullRomCurve3([[3.65, .88, .46], [3.65, 1.03, .46], [3.65, 1.06, .58], [3.65, 1.00, .65]].map((p) => new T.Vector3(...p)));
    placeMesh(room, new T.TubeGeometry(curve, 21, .019, 10), brass, [0, 0, 0]);
  }
}
