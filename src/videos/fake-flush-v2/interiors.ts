import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {addLightShaft, buildSmoothChair, buildSmoothPottedPlant, buildSmoothWindow, enamelToon, matteToon, placeMesh, rbox, tileSurface, woodPlankMat, type XYZ} from "../../lib/smooth3d";
import {archPanel, SoundDevice, wallSign} from "./restrooms";

const lightMat = (hex: string, intensity: number) => new T.MeshBasicMaterial({color: new T.Color(hex).multiplyScalar(intensity), toneMapped: false});

function pipe(parent: T.Object3D, points: XYZ[], radius: number, material: T.Material) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  return placeMesh(parent, new T.TubeGeometry(curve, 32, radius, 12), material, [0, 0, 0]);
}

export class PeriodOffice {
  readonly root = new T.Group();
  readonly door = new T.Group();

  constructor(parent: T.Object3D) {
    parent.add(this.root);
    const room = this.root;
    const plaster = matteToon("#e2b38e");
    const trim = matteToon("#624b52");
    const brick = tileSurface("flush-office-skirt", ["#a56d65", "#ac7880", "#996364"], "#6b545b", 4, .6, true);
    const wood = woodPlankMat("flush-office-walnut", ["#9f714e", "#89593b", "#a77956"], 1.3, 1.35);
    const beige = enamelToon("#d6c7ac", 26);
    const steel = enamelToon("#9e7457", 40);
    const led = lightMat("#9cdbce", 1.03);

    rbox(room, [9, .12, 9], [-.95, -.061, 1.5], tileSurface("flush-office-floor", ["#b9a497", "#cbb7a1", "#a39196"], "#7a6c70", 4.5, 6), .012, 2, false);
    rbox(room, [6.45, 3.41, .14], [-2.19, 1.68, -2.24], plaster, .021, 2, false);
    rbox(room, [6.45, .90, .12], [-2.19, .46, -2.16], brick, .017, 3, false);
    rbox(room, [6.45, .07, .15], [-2.19, .93, -2.11], trim, .022, 3, false);
    rbox(room, [1.52, 1.08, .14], [1.73, 2.83, -2.22], plaster, .024, 3, false);
    rbox(room, [.15, 3.43, 7.8], [2.56, 1.69, 1.63], plaster, .025, 3, false);
    rbox(room, [.14, .91, 7.8], [2.47, .46, 1.63], brick, .027, 3, false);
    rbox(room, [8.1, .12, 7.6], [-1.37, 3.39, 1.47], matteToon("#e4cbb2"), .022, 3, false);
    for (const [i,x] of [-4.17, -2.54, -.91].entries()) {
      buildSmoothWindow(room, {at: [x, 2.03, -2.15], w: 1.37, h: 1.23, frameColor: "#7b5f59", vistaKey: "flush-period-midrise", warm: true});
      rbox(room, [1.42, .058, .19], [x, 2.64, -1.999], steel, .020, 3, false);
      for (const y of [2.48, 2.57]) rbox(room, [1.31, .028, .083], [x, y, -2.066], beige, .009, 2, false);
      if (i < 2) rbox(room, [1.75, .095, .29], [x + .45, 3.22, .28 + .51 * i], beige, .036, 3, false);
      if (i < 2) rbox(room, [1.64, .027, .23], [x + .45, 3.162, .28 + .51 * i], lightMat("#ffe6ad", 1.17), .012, 2, false, false);
    }

    for (const x of [1.036, 2.425]) rbox(room, [.136, 2.48, .22], [x, 1.24, -2.081], trim, .033, 4);
    rbox(room, [1.57, .149, .23], [1.73, 2.46, -2.081], trim, .033, 4);
    archPanel(room, 1.38, 2.48, [1.73, 0, -3.21], matteToon("#ac7758"));
    wallSign(room, [1.73, 2.66, -2.137], .65, .16, "お手洗い", "#694f5c", "#fff1c8");
    room.add(this.door);
    this.door.position.set(2.422, 0, -2.041);
    rbox(this.door, [1.37, 2.38, .107], [-.686, 1.21, 0], matteToon("#9b836a"), .042, 5);
    archPanel(this.door, 1.08, 1.88, [-.686, .23, .059], wood);
    rbox(this.door, [.141, .052, .073], [-1.19, 1.025, .098], steel, .020, 4);
    buildSmoothPottedPlant(room, [2.07, 0, .10], 1.35);

    for (const [i, [x, z]] of [[-2.24, -.80], [-.46, -.70], [-2.15, 1.30], [-.65, 2.03]].entries()) {
      rbox(room, [1.45, .11, .744], [x, .77, z], wood, .041, 4);
      rbox(room, [.38, .65, .63], [x - .47, .373, z], trim, .031, 3);
      for (const y of [.24, .44, .63]) {
        rbox(room, [.34, .16, .052], [x - .47, y, z + .323], matteToon("#9b6f68"), .015);
        rbox(room, [.082, .021, .028], [x - .47, y + .012, z + .357], steel, .008);
      }
      rbox(room, [.092, .737, .64], [x + .58, .381, z], trim, .018);
      buildSmoothChair(room, [x - .12, 0, z - .62], Math.PI, i % 2 ? "#aa7a56" : "#a35452");
      // Oblique monitor fronts give the room depth and leave the clerks' faces visible.
      const terminal = new T.Group();
      room.add(terminal);
      terminal.position.set(x + .295, .84, z - .015);
      terminal.rotation.y = -.34;
      rbox(terminal, [.42, .34, .43], [0, .215, -.02], beige, .059, 5);
      rbox(terminal, [.365, .275, .066], [0, .22, .188], trim, .047, 5);
      rbox(terminal, [.303, .211, .047], [0, .226, .220], enamelToon("#426761", 65), .039, 5);
      for (const [j, width] of [.188, .146, .172].entries()) rbox(terminal, [width, .008, .004], [-.018, .271 - j * .036, .246], led, .003);
      rbox(terminal, [.398, .041, .139], [-.018, .013, .26], beige, .014, 3);
      for (let j = 0; j < 4; j++) rbox(terminal, [.32, .006, .012], [-.026, .038, .216 + j * .025], trim, .002);
      rbox(room, [.217, .052, .17], [x - .36, .848, z + .185], matteToon(i % 2 ? "#a8bd97" : "#d5a765"), .014, 3);
      rbox(room, [.185, .036, .13], [x - .385, .879, z + .17], matteToon("#eee3c8"), .012, 3).rotation.y = .19;
    }
  }
}

export class Workshop {
  readonly root = new T.Group();
  private readonly column: T.Mesh;
  private readonly flow: T.Mesh[];

  constructor(parent: T.Object3D) {
    parent.add(this.root);
    const shop = this.root;
    const copper = enamelToon("#a76a4e", 56);
    const metal = enamelToon("#47636a", 45);
    const cream = enamelToon("#d7c7a1", 66);
    const rubber = matteToon("#38434f");
    const deck = woodPlankMat("flush-lab-workbench", ["#ad7b50", "#bc9259", "#a87745"], 2.8, 1.55);
    const acrylic = new T.MeshPhongMaterial({color: "#b5fbfb", shininess: 92, specular: "#ffffff", transparent: true, opacity: .19, depthWrite: false, side: T.FrontSide});
    const water = enamelToon("#54aeb4", 80, "#dff9ff");
    rbox(shop, [8.6, .12, 8], [0, -.062, 1.3], matteToon("#697579"), .02, 3, false);
    rbox(shop, [8.6, 3.51, .13], [0, 1.74, -1.20], tileSurface("flush-lab-wall", ["#96aaa0", "#8e9b95", "#a2aaa1"], "#677b78", 3.0, 2.0, true), .024, 3, false);
    archPanel(shop, 1.25, 1.48, [-1.73, 1.51, -1.115], copper);
    archPanel(shop, 1.10, 1.38, [-1.73, 1.55, -1.09], lightMat("#fff1c1", 1.4));
    for (const y of [1.8, 2.11, 2.42]) rbox(shop, [1.09, .044, .054], [-1.73, y, -1.037], copper, .012, 2, false);
    rbox(shop, [3.84, .083, .42], [.62, 2.31, -.92], metal, .026, 4);
    for (const [i, x] of [-.70, -.18, .34, .86, 1.38, 1.90].entries()) {
      const drawer = i % 2 ? cream : metal;
      rbox(shop, [.42, .245, .30], [x, 2.477, -.91], drawer, .036, 4);
      rbox(shop, [.133, .048, .019], [x, 2.466, -.747], copper, .009);
    }

    rbox(shop, [4.98, .122, 1.29], [0, .939, .091], deck, .043, 4);
    rbox(shop, [4.71, .46, .157], [0, .69, .692], metal, .046, 4);
    for (const x of [-2.26, 2.26]) rbox(shop, [.12, .91, 1.11], [x, .50, .10], rubber, .027, 3);
    for (const x of [-1.91, -1.62, 1.66, 1.94]) rbox(shop, [.17, .025, .030], [x, .754, .793], copper, .010);

    const pipeStartY = 1.096;
    const vesselXs = [-.98, -.48];
    const waterHeight = .43;
    const fill = new T.CylinderGeometry(.137, .135, 1, 48);
    fill.translate(0, .5, 0);
    const fillColumn = (x: number) => placeMesh(shop, fill, water, [x, pipeStartY, .37], false);
    fillColumn(vesselXs[0]).scale.y = waterHeight;
    this.column = fillColumn(vesselXs[1]);
    for (const x of vesselXs) {
      rbox(shop, [.37, .093, .38], [x, 1.047, .37], copper, .035, 4);
      const shell = placeMesh(shop, new T.CylinderGeometry(.149, .149, .53, 48, 1, true), acrylic, [x, 1.358, .37], false, false);
      shell.layers.set(NOINK);
      for (const y of [1.119, 1.626]) {
        const rim = placeMesh(shop, new T.TorusGeometry(.149, .013, 10, 48), cream, [x, y, .37]);
        rim.rotation.x = Math.PI / 2;
      }
      for (let i = 0; i < 6; i++) rbox(shop, [i % 2 ? .029 : .047, .008, .008], [x + .039, 1.20 + i * .068, .517], metal, .002, 2, false);
    }
    pipe(shop, [[-.48, 1.08, .56], [-.48, 1.08, .66], [-.48, 1.014, .714], [-.48, .909, .729]], .032, copper);
    pipe(shop, [[-.48, .91, .734], [-.48, .69, .773], [-.48, .53, .774], [-.48, .42, .701]], .033, acrylic).layers.set(NOINK);
    const droplets = new T.SphereGeometry(.022, 12, 8);
    const dropletMat = new T.MeshBasicMaterial({color: "#9feef0"});
    this.flow = Array.from({length: 6}, () => placeMesh(shop, droplets, dropletMat, [-.48, .91, .765], false, false));

    rbox(shop, [1.45, .084, .74], [1.08, 1.03, .28], copper, .039, 4);
    rbox(shop, [1.26, .042, .62], [1.08, 1.074, .28], metal, .021, 3);
    const speaker = new SoundDevice(shop, [1.07, 1.312, .27], true);
    speaker.root.scale.setScalar(1.64);
    wallSign(shop, [1.075, .923, .783], .54, .126, "OTOHIME", "#405d63", "#fff0b8");
    wallSign(shop, [1.43, 1.841, -1.115], .72, .23, "1988", "#3e575a", "#ffe8ae");
    pipe(shop, [[2.19, 1.0, .0], [2.19, 1.66, .0], [2.07, 1.99, .05], [1.78, 2.00, .20]], .026, copper);
    const lamp = placeMesh(shop, new T.CylinderGeometry(.106, .252, .186, 40), copper, [1.77, 1.94, .21]);
    lamp.rotation.z = -.20;
    placeMesh(shop, new T.SphereGeometry(.121, 22, 12), lightMat("#ffe8af", 1.65), [1.76, 1.859, .223], false, false).scale.y = .18;
    addLightShaft(shop, {from: [1.77, 1.87, .2], to: [1.18, 1.08, .32], rTop: .04, rBot: .68, color: "#ffd698", opacity: .13});
  }

  measure(drained: number, age: number) {
    this.column.scale.y = .43 - .400 * drained;
    for (const [i, drop] of this.flow.entries()) {
      const progress = ((age * 2.4 - i * .14) % 1 + 1) % 1;
      drop.visible = drained > .025 && drained < .98;
      drop.position.y = .89 - .457 * progress * progress;
      drop.position.z = .763 - .061 * progress ** 7;
      drop.scale.set(.73, .55 + 1.15 * progress, .73);
    }
  }
}

export class PlaybackCutaway {
  readonly root = new T.Group();
  readonly device: SoundDevice;

  constructor(parent: T.Object3D) {
    parent.add(this.root);
    const stage = this.root;
    const navy = matteToon("#29364e", .78);
    const dial = enamelToon("#526787", 36);
    const bronze = enamelToon("#ad754e", 54);
    rbox(stage, [10, .12, 8], [0, -.062, 1.4], navy, .03, 3, false);
    rbox(stage, [10, 5, .15], [0, 2.45, -1.50], navy, .031, 3, false);
    archPanel(stage, 2.07, 2.52, [-.13, .16, -1.39], dial);
    archPanel(stage, 1.94, 2.43, [-.13, .205, -1.354], navy);
    for (const x of [-.89, -.64, -.39, -.14, .11, .36, .61]) {
      rbox(stage, [.009, 1.39, .005], [x, 1.105, -1.320], dial, .002, 2, false);
    }
    for (const y of [.43, .68, .93, 1.18, 1.43, 1.68]) {
      rbox(stage, [1.56, .009, .005], [-.14, y, -1.318], dial, .002, 2, false);
    }
    placeMesh(stage, new T.CylinderGeometry(.66, .76, .208, 64), dial, [0, .105, .20]);
    const lip = placeMesh(stage, new T.TorusGeometry(.631, .017, 12, 64), bronze, [0, .209, .20]);
    lip.rotation.x = Math.PI / 2;
    this.device = new SoundDevice(stage, [0, 1.285, .19], true);
    this.device.root.scale.setScalar(1.50);
  }
}
