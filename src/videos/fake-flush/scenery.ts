import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {ctex, jit} from "../../../templates/bridge/paint";
import {NOINK} from "../../../templates/bridge/ink";
import {ease} from "./story";
import {BOWL_INTERIOR, BowlWater, type FlushProfile} from "./water";

const TAU = Math.PI * 2;
export type XYZ = [number, number, number];
type Material = T.Material;
export const matte = (color: string) => new T.MeshLambertMaterial({color});
export const enamel = (color: string, roughness = .22, metalness = .08) =>
  new T.MeshStandardMaterial({color, roughness, metalness});

export function mesh<G extends T.BufferGeometry, M extends Material>(
  parent: T.Object3D, geometry: G, material: M, position: XYZ,
) {
  const piece = new T.Mesh(geometry, material);
  piece.position.set(...position);
  piece.receiveShadow = !material.transparent && !(material instanceof T.MeshBasicMaterial);
  parent.add(piece);
  return piece;
}

export function box(parent: T.Object3D, size: XYZ, position: XYZ, material: Material, radius = 0) {
  const geometry = radius ? new RoundedBoxGeometry(...size, 2, radius) : new T.BoxGeometry(...size);
  const piece = mesh(parent, geometry, material, position);
  piece.castShadow = !material.transparent && !(material instanceof T.MeshBasicMaterial);
  return piece;
}

export function panel(parent: T.Object3D, w: number, h: number, position: XYZ, material: Material, xRot = 0) {
  const piece = mesh(parent, new T.PlaneGeometry(w, h), material, position);
  piece.rotation.x = xRot;
  return piece;
}

export function tileMaterial(key: string, palette: string[], grout: string, columns: number, rows: number) {
  const source = ctex(key, 768, 768, (g, r) => {
    g.scale(1.5, 1.5);
    g.fillStyle = grout;
    g.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const x = i * 128, y = j * 128;
      g.fillStyle = jit(r, palette[(i + j * 3) % palette.length], .055, 3, .08);
      g.fillRect(x + 2, y + 2, 124, 124);
      const light = g.createLinearGradient(x, y, x + 100, y + 124);
      light.addColorStop(0, "#fff6de33");
      light.addColorStop(.55, "#ffffff00");
      light.addColorStop(1, "#28264934");
      g.fillStyle = light;
      g.fillRect(x + 2, y + 2, 124, 124);
      g.fillStyle = "#fff1d34c";
      g.fillRect(x + 4, y + 3, 120, 2);
      g.fillStyle = "#24263b38";
      g.fillRect(x + 3, y + 123, 122, 2);
      const wash = g.createRadialGradient(x + 71, y + 33, 5, x + 71, y + 33, 100);
      wash.addColorStop(0, "#fff2cc25");
      wash.addColorStop(1, "#343a5725");
      g.fillStyle = wash;
      g.fillRect(x + 2, y + 2, 124, 124);
      for (let n = 0; n < 95; n++) {
        const size = .5 + r() * 2;
        g.fillStyle = r() > .5 ? "#fff8dd20" : "#27395819";
        g.fillRect(x + 4 + r() * 118, y + 4 + r() * 118, size, size);
      }
    }
  }).clone();
  source.repeat.set(columns, rows);
  source.needsUpdate = true;
  const bump = ctex("fake-flush-tile-grout-relief", 512, 512, (g, r) => {
    g.fillStyle = "#686868";
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 128) for (let x = 0; x < 512; x += 128) {
      g.fillStyle = "#a0a0a0";
      g.fillRect(x + 2, y + 2, 124, 124);
      g.fillStyle = "#bbbbbb";
      g.fillRect(x + 4, y + 4, 120, 120);
      g.fillStyle = "#aaaaaa";
      for (let i = 0; i < 55; i++) g.fillRect(x + 7 + 113 * r(), y + 7 + 113 * r(), 1.7, 1.7);
    }
  }).clone();
  bump.colorSpace = T.NoColorSpace;
  bump.repeat.copy(source.repeat);
  bump.needsUpdate = true;
  return new T.MeshStandardMaterial({map: source, bumpMap: bump, bumpScale: .004, roughness: key.includes("floor") ? .53 : .42});
}

export function placard(label: string, color = "#f8edd7", background = "#35545d", font = 65) {
  const map = ctex(`fake-flush-sign-${label}-${background}`, 512, 128, (g) => {
    g.fillStyle = background;
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = color + "75";
    g.lineWidth = 3;
    g.strokeRect(9, 9, 494, 110);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `bold ${font}px Arial, sans-serif`;
    g.fillStyle = color;
    g.fillText(label, 256, 68, 456);
  });
  return new T.MeshLambertMaterial({map});
}

export function contact(parent: T.Object3D, width: number, depth: number, position: XYZ) {
  const map = ctex("fake-flush-contact", 128, 128, (g) => {
    const fade = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    fade.addColorStop(0, "#222034b5");
    fade.addColorStop(.47, "#2928427d");
    fade.addColorStop(1, "#29284200");
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
  });
  const shade = panel(parent, width, depth, position,
    new T.MeshBasicMaterial({map, transparent: true, depthWrite: false}), -Math.PI / 2);
  shade.layers.set(NOINK);
  return shade;
}

function band(parent: T.Object3D, radius: number, tube: number, position: XYZ, material: Material) {
  const ring = mesh(parent, new T.TorusGeometry(radius, tube, 8, 56), material, position);
  ring.rotation.x = -Math.PI / 2;
  return ring;
}

export class Toilet {
  readonly root = new T.Group();
  readonly handle = new T.Group();
  private readonly water: BowlWater;

  constructor(parent: T.Object3D, position: XYZ, vintage = false) {
    this.root.position.set(...position);
    parent.add(this.root);
    const ceramic = enamel(vintage ? "#f5e1bf" : "#fff8e9");
    const seat = enamel(vintage ? "#dcaa80" : "#dde9df");
    const steel = enamel(vintage ? "#a98972" : "#829e9e");
    const profile = [
      [.001, .018], [.187, .018], [.215, .044], [.185, .117], [.181, .205], [.204, .27],
      [.267, .33], [.320, .412], [.339, .501], [.334, .525], [.306, .533], BOWL_INTERIOR[0],
      ...BOWL_INTERIOR.slice(1),
    ].map(([x, y]) => new T.Vector2(x, y));
    const bowl = mesh(this.root, new T.LatheGeometry(profile, 64), ceramic, [0, 0, 0]);
    bowl.scale.z = 1.22;
    bowl.castShadow = true;
    band(this.root, .306, .027, [0, .538, 0], seat).scale.y = 1.23;
    box(this.root, [.54, .42, .23], [0, .572, -.38], ceramic, .051);
    box(this.root, [.57, .054, .254], [0, .795, -.38], seat, .020);
    box(this.root, [.34, .28, .22], [0, .248, -.34], ceramic, .048);
    box(this.root, [.13, .056, .022], [-.155, .706, -.251], steel, .013);
    this.handle.position.set(-.155, .708, -.228);
    this.root.add(this.handle);
    box(this.handle, [.105, .028, .032], [.028, 0, 0], steel, .012);

    this.water = new BowlWater(vintage);
    this.root.add(this.water.surface);
    contact(this.root, .96, 1.25, [0, .013, -.047]);
  }

  flush(age: number, profile?: FlushProfile) {
    this.water.update(age, profile);
    this.handle.rotation.z = -.53 * (ease(age, -.025, .085) - ease(age, .18, .39));
  }
}

export class Speaker {
  readonly root = new T.Group();
  private readonly indicator: T.MeshBasicMaterial;
  private readonly waves: T.Mesh<T.TorusGeometry, T.MeshBasicMaterial>[];

  constructor(parent: T.Object3D, position: XYZ, vintage = false) {
    this.root.position.set(...position);
    parent.add(this.root);
    const shell = enamel(vintage ? "#ead3ad" : "#f3e9d9");
    const surround = enamel(vintage ? "#ad7350" : "#778683");
    const face = enamel(vintage ? "#fff1ce" : "#eff3df");
    const grille = matte("#465951");
    box(this.root, [.374, .265, .077], [0, 0, 0], surround, .035);
    box(this.root, [.366, .254, .070], [0, 0, .035], shell, .034);
    box(this.root, [.311, .198, .014], [0, -.004, .074], face, .012);
    panel(this.root, .155, .039, [-.044, .039, .084], placard("音姫", "#425850", "#eee7cf", 74));
    for (let i = 0; i < 5; i++) {
      box(this.root, [.123 - i * .012, .007, .005], [-.063, -.019 - .013 * i, .083], grille, .002);
    }
    const glass = box(this.root, [.080, .071, .012], [.093, -.018, .084], matte("#42655e"), .012);
    glass.layers.set(NOINK);
    this.indicator = new T.MeshBasicMaterial({color: "#a9cfaa"});
    mesh(this.root, new T.SphereGeometry(.008, 12, 8), this.indicator, [.093, .059, .085]);
    this.waves = Array.from({length: 3}, () => {
      const stroke = mesh(this.root, new T.TorusGeometry(1, .029, 7, 36, 1.28),
        new T.MeshBasicMaterial({color: "#ffd56b", transparent: true, depthWrite: false}), [-.075, -.043, .115]);
      stroke.geometry.rotateZ(-.64);
      stroke.layers.set(NOINK);
      return stroke;
    });
    this.sound(-1, 0);
  }

  sound(age: number, duration: number) {
    const active = age >= 0 && age < duration;
    this.indicator.color.set(active ? "#fff170" : "#a9cfaa");
    this.waves.forEach((wave, index) => {
      const progress = ((age * 1.51 - index * .23) % 1 + 1) % 1;
      wave.visible = active && age >= index * .12;
      wave.rotation.z = -.11;
      wave.scale.setScalar(.11 + progress * .22);
      wave.material.opacity = Math.sin(Math.PI * progress) * .93;
    });
  }
}

const SPACING = 1.78;
const DOOR_Z = 1.66;
const MAIN_SPEAKER: XYZ = [.31, 1.33, .095];
export {MAIN_SPEAKER, SPACING, DOOR_Z};

export class Bathroom {
  readonly root = new T.Group();
  readonly toilet: Toilet;
  readonly speakers: Speaker[];
  readonly doors: T.Group[] = [];
  readonly latches: T.Mesh[] = [];
  readonly occupancy: T.MeshBasicMaterial[] = [];
  readonly faucet: T.Group;
  private readonly water: T.Mesh;

  constructor(parent: T.Object3D, vintage = false) {
    parent.add(this.root);
    const floor = tileMaterial(vintage ? "old-floor-ochre" : "new-floor-mint",
      vintage ? ["#8b6969", "#c08f78", "#bc8876", "#896767"] : ["#45867f", "#64a79d", "#78b3a2", "#518b8d"],
      vintage ? "#644663" : "#3a606c", 5.7, 4.2);
    const wall = tileMaterial(vintage ? "old-wall-peach" : "new-wall-cream",
      vintage ? ["#f2c69a", "#e8b092", "#f6cca1"] : ["#bde5d2", "#95cfbe", "#b1dbcf"],
      vintage ? "#936972" : "#5a908f", 8, 3.65);
    const wainscot = tileMaterial(vintage ? "old-porcelain-skirt" : "new-porcelain-skirt",
      vintage ? ["#bd8869", "#c89676", "#bf8473"] : ["#568a8f", "#6fa49c", "#609596"],
      vintage ? "#986a67" : "#446a6d", 10.1, 1.23);
    const plaster = matte(vintage ? "#a65f60" : "#4d797a");
    const trim = matte(vintage ? "#836268" : "#426d70");
    const partition = matte(vintage ? "#c17c69" : "#569587");
    const door = matte(vintage ? "#c6876a" : "#df9c73");
    const border = matte(vintage ? "#a06256" : "#b56a57");
    const hardware = enamel(vintage ? "#caa077" : "#c49c60", .20, .30);
    const latchMetal = enamel(vintage ? "#e6d2b5" : "#d8e3e0", .18, .36);
    const china = enamel(vintage ? "#ead1a6" : "#fff4db");

    panel(this.root, 10, 7.6, [0, 0, 2.13], floor, -Math.PI / 2);
    box(this.root, [10, 3.05, .13], [0, 1.51, -.092], plaster);
    panel(this.root, 10, 2.48, [0, 1.24, -.020], wall);
    panel(this.root, 10, .665, [0, .355, -.011], wainscot);
    box(this.root, [10, .045, .034], [0, .696, .000], enamel(vintage ? "#a06d60" : "#5d8a87"), .008);
    box(this.root, [10, .106, .071], [0, 2.51, .012], trim, .015);
    box(this.root, [10, .10, .09], [0, .047, .020], trim, .01);
    for (const x of [-4.98, 4.98]) {
      box(this.root, [.12, 2.9, 7.7], [x, 1.45, 2.12], plaster);
      box(this.root, [.16, .12, 7.7], [x, .06, 2.12], trim);
    }

    const bath = this.root;
    for (let i = -1; i <= 2; i++) {
      const x = (i - .50) * SPACING;
      box(bath, [.091, 2.05, DOOR_Z - .094], [x, 1.23, DOOR_Z / 2 - .03], partition, .018);
      box(bath, [.112, 2.10, .13], [x, 1.19, DOOR_Z], trim, .015);
      box(bath, [.095, .20, .089], [x, .116, DOOR_Z], hardware, .011);
    }
    box(bath, [3 * SPACING + .12, .081, .13], [0, 2.265, DOOR_Z], trim, .024);

    this.toilet = new Toilet(bath, [-.19, 0, .64], vintage);
    for (const x of [-SPACING, SPACING]) new Toilet(bath, [x - .19, 0, .64], vintage);
    this.speakers = vintage ? [] : [
      new Speaker(bath, MAIN_SPEAKER),
      new Speaker(bath, [MAIN_SPEAKER[0] + SPACING, MAIN_SPEAKER[1], MAIN_SPEAKER[2]]),
    ];

    for (let i = -1; i <= 1; i++) {
      const x = i * SPACING;
      const pivot = new T.Group();
      bath.add(pivot);
      pivot.position.set(x - .82, .18, DOOR_Z);
      box(pivot, [1.64, 1.94, .072], [.82, .97, 0], door, .029);
      for (const face of [-1, 1]) {
        box(pivot, [1.36, 1.60, .026], [.82, .97, face * .040], border, .016);
        box(pivot, [1.30, 1.53, .027], [.82, .97, face * .053], door, .015);
        box(pivot, [.15, .24, .032], [1.45, .90, face * .073], hardware, .022);
        const lock = box(pivot, [.19, .042, .052], [1.40, .89, face * .108], latchMetal, .014);
        lock.name = "Latch";
        if (face === 1) this.latches.push(lock);
      }
      for (const y of [.30, 1.70]) box(pivot, [.092, .15, .10], [.05, y, 0], hardware, .013);
      box(pivot, [.124, .068, .010], [1.45, .972, .092], trim, .005);
      const flag = new T.MeshBasicMaterial({color: "#9ec9ad"});
      box(pivot, [.106, .052, .008], [1.45, .972, .099], flag, .004);
      this.occupancy.push(flag);
      this.doors.push(pivot);
      const holderX = x - .60;
      box(bath, [.164, .138, .025], [holderX, .91, .025], hardware, .022);
      const roll = mesh(bath, new T.CylinderGeometry(.060, .060, .14, 28), china, [holderX, .858, .093]);
      roll.rotation.z = Math.PI / 2;
      const spool = mesh(bath, new T.CircleGeometry(.021, 18), matte("#746253"), [holderX + .071, .858, .093]);
      spool.rotation.y = Math.PI / 2;
      box(bath, [.178, .039, .093], [holderX, .924, .074], hardware, .014).rotation.x = .14;
      box(bath, [.129, .069, .003], [holderX, .821, .146], china, .0015).rotation.x = -.284;
      box(bath, [.07, .071, .041], [x + .59, 1.86, .028], hardware, .011);
      box(bath, [.025, .071, .066], [x + .59, 1.877, .067], hardware, .011).rotation.x = -.24;
    }

    // Low, warm fixtures and high frosted panes define the direction of the light.
    for (const x of [-3.5, -.55, 2.4]) {
      box(bath, [1.10, .25, .048], [x, 2.715, .027], trim, .017);
      box(bath, [1.00, .184, .049], [x, 2.723, .055],
        new T.MeshBasicMaterial({color: vintage ? "#ffeab4" : "#f9efc9"}), .016);
      box(bath, [.018, .21, .059], [x, 2.72, .05], trim);
    }
    for (const x of [-3.44, 3.37]) {
      box(bath, [1.52, .05, .31], [x, 2.76, 2.95], trim, .019);
      box(bath, [1.34, .057, .21], [x, 2.725, 2.95], new T.MeshBasicMaterial({color: "#fff2c9"}), .025);
    }

    // The end of the row opens into a washbasin area.
    const sink = new T.Group();
    sink.position.set(3.66, 0, .55);
    bath.add(sink);
    box(sink, [1.44, .72, .70], [0, .396, .03], partition, .042);
    box(sink, [1.53, .10, .80], [0, .803, .023], china, .031);
    const drain = mesh(sink, new T.CircleGeometry(.216, 40), matte("#6d9e97"), [0, .855, .105]);
    drain.rotation.x = -Math.PI / 2;
    drain.scale.y = .74;
    band(sink, .221, .013, [0, .861, .102], china).scale.y = .74;
    box(sink, [1.03, .79, .075], [0, 1.59, -.51], hardware, .044);
    panel(sink, .92, .67, [0, 1.60, -.469], new T.MeshLambertMaterial({
      map: ctex("fake-flush-mirror", 256, 256, (g) => {
        const sheen = g.createLinearGradient(0, 0, 180, 256);
        sheen.addColorStop(0, "#8dbebe");
        sheen.addColorStop(.32, "#b4d4cb");
        sheen.addColorStop(.62, "#93b5b4");
        sheen.addColorStop(1, "#769691");
        g.fillStyle = sheen;
        g.fillRect(0, 0, 256, 256);
        g.strokeStyle = "#fff5d75b";
        g.lineWidth = 12;
        g.beginPath();
        g.moveTo(65, 218);
        g.lineTo(190, 28);
        g.stroke();
      })
    }));
    panel(sink, .61, .15, [0, 2.18, -.46], placard("手洗い", "#ffedca", "#36565e"));
    this.faucet = new T.Group();
    sink.add(this.faucet);
    this.faucet.position.set(0, .86, -.13);
    const tap = new T.CatmullRomCurve3([[0, 0, 0], [0, .154, 0], [0, .189, .073], [0, .128, .155]]
      .map(([x, y, z]) => new T.Vector3(x, y, z)));
    mesh(this.faucet, new T.TubeGeometry(tap, 20, .022, 8, false), hardware, [0, 0, 0]);
    this.water = mesh(this.faucet, new T.CylinderGeometry(.014, .019, .125, 8),
      new T.MeshBasicMaterial({color: "#c4f9ed", transparent: true, opacity: .83}), [0, .07, .153]);
    this.water.layers.set(NOINK);
    this.water.visible = false;
    contact(sink, 1.58, 1.4, [0, .016, .23]);
  }

  setFaucet(running: boolean, time: number) {
    this.water.visible = running;
    this.water.scale.x = .89 + Math.sin(time * 62) * .14;
  }
}

