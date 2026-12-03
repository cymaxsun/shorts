import * as T from "three";
import {ctex, rep, planksHD} from "../../../templates/bridge/paint";
import {NOINK} from "../../../templates/bridge/ink";

export type Point = [number, number, number];

export const material = (color: string, map?: T.Texture) =>
  new T.MeshLambertMaterial({color, map: map ?? null});

const cube = new T.BoxGeometry(1, 1, 1);
export function box(parent: T.Object3D, m: T.Material | T.Material[], pos: Point, size: Point) {
  const object = new T.Mesh(cube, m);
  object.position.set(...pos);
  object.scale.set(...size);
  parent.add(object);
  return object;
}

export function group(parent: T.Object3D, pos: Point = [0, 0, 0]) {
  const object = new T.Group();
  object.position.set(...pos);
  parent.add(object);
  return object;
}

export function shadow(parent: T.Object3D, width: number, depth: number, opacity: number) {
  const map = ctex("dictionary-contact", 128, 128, (g) => {
    const gradient = g.createRadialGradient(64, 64, 8, 64, 64, 62);
    gradient.addColorStop(0, "#372137");
    gradient.addColorStop(.50, "#372137a0");
    gradient.addColorStop(1, "#37213700");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 128, 128);
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(width, depth),
    new T.MeshBasicMaterial({map, transparent: true, depthWrite: false, opacity, polygonOffset: true, polygonOffsetFactor: -1}));
  mesh.position.y = .014;
  mesh.rotation.x = -Math.PI / 2;
  mesh.layers.set(NOINK);
  parent.add(mesh);
  return mesh;
}

const BOOK_WIDTH = .88;
const BOOK_DEPTH = .77;
const PAGE_COUNT = 18;
const LEAF_H = .0044;
const pageForm = new T.BoxGeometry(1, 1, 1, 2, 1, 1);
const pageVertices = pageForm.getAttribute("position").clone();
const PAGE_WIDTH = .79;
const COVER_H = .028;
const pageTurnGeometry = new T.BoxGeometry(1, 1, 1, 12, 1, 3);
const turnVertices = pageTurnGeometry.getAttribute("position").clone();
const BANK_BASE = .112;
const PAPER_EDGE = .050;

const turnEase = (t: number) => t * t * (3 - 2 * t);
const clamp = (v: number) => Math.max(0, Math.min(v, 1));
const COVERS = ["#9d433a", "#375a70"];

function bindingTexture(index: number) {
  return ctex("dictionary-binding-" + index, 512, 256, (g, random) => {
    g.fillStyle = COVERS[index];
    g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 3800; i++) {
      g.fillStyle = i % 3 === 0 ? "#fff2c226" : "#290c2421";
      g.fillRect(random() * 512, random() * 256, 1 + random() * 5, 1 + random() * 2);
    }
    g.strokeStyle = "#e5bb73";
    g.lineWidth = 3;
    g.strokeRect(23, 20, 466, 216);
    g.strokeRect(30, 27, 452, 202);
    g.fillStyle = "#f7d891";
    g.font = "bold 53px Georgia";
    g.textAlign = "center";
    g.fillText("DICTIONARY", 256, 137);
    g.font = "bold 21px Georgia";
    g.fillText(index === 0 ? "VOLUME I" : "VOLUME II", 256, 181);
  });
}

function printedPage() {
  return ctex("dictionary-printed-page", 512, 512, (g, random) => {
    const shade = g.createLinearGradient(0, 0, 512, 512);
    shade.addColorStop(0, "#fff1ce");
    shade.addColorStop(1, "#ecd7b2");
    g.fillStyle = shade;
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = "#77665a";
    g.font = "bold 17px Georgia";
    g.fillText("dictionary", 39, 39);
    g.fillText("page", 428, 39);
    g.fillRect(38, 48, 433, 2);
    for (const column of [39, 267]) {
      for (let row = 0; row < 37; row++) {
        let x = column;
        while (x < column + 182) {
          const width = 6 + 22 * random();
          g.fillStyle = row % 5 === 0 && x === column ? "#5a4d4a" : "#958173";
          g.fillRect(x, 69 + row * 10.5, width, row % 5 === 0 ? 2 : 1.45);
          x += width + 4 + random() * 6;
        }
      }
    }
  });
}

function paperBlock() {
  return material("#fffaf4", ctex("dictionary-edge-grain", 512, 256, (g, random) => {
    g.fillStyle = "#e9d5ad";
    g.fillRect(0,0,512,256);
    for (let i=0;i<70;i++) {
      const y=i*3.67 + random()*1.5;
      g.fillStyle = ["#80644c33","#a58a612d","#fff5ce94","#9b7a5635"][i%4];
      g.fillRect(0,y,512,i%7===0 ? 1.7 : .8);
      if(i%3===0) g.fillRect(random()*320,y+1,32+random()*140,1.3);
    }
  }));
}

export class Books {
  readonly root: T.Group;
  private readonly sides: T.Group[];
  private readonly pages: T.Mesh<T.BoxGeometry, T.Material[]>[][];
  private readonly covers: T.Mesh[][];
  private readonly spines: T.Mesh[];
  private readonly leaf: T.Mesh<T.BoxGeometry, T.Material[]>;
  private readonly turnMaterials: T.Material[][];
  private readonly blocks: T.Mesh[];
  private readonly grip = new T.Vector3();
  private readonly crease = new T.Vector3();
  private readonly paper = [material("#e8cc9f"), material("#fff1cf")];
  private readonly printed = material("#fffaf2", printedPage());

  constructor(parent: T.Object3D) {
    this.root = group(parent);
    this.sides = COVERS.map(() => group(this.root));
    this.spines = this.sides.map((side, i) =>
      box(side, material(COVERS[i]), [0, 0, 0], [.09, .30, BOOK_DEPTH]));
    this.covers = this.sides.map((side, i) => {
      const leather = material(COVERS[i]);
      const gilt = material("#ffffff", bindingTexture(i));
      return [
        box(side, leather, [0, 0, 0], [0, 0, 0]),
        box(side, [leather, leather, gilt, leather, leather, leather], [0, 0, 0], [0, 0, 0]),
      ];
    });
    this.pages = this.sides.map((side, i) => Array.from({length: PAGE_COUNT}, (_, j) => {
      const page = new T.Mesh(pageForm.clone(), this.pageFaces(i));
      page.rotation.y = i === 1 ? Math.PI : 0;
      page.frustumCulled = false;
      page.layers.set(NOINK);
      side.add(page);
      // Slightly different paper colors make the alternating leaves legible in profile.
      if (j % 8 === 0) page.material = this.pageFaces(1 - i);
      return page;
    }));
    const edge = paperBlock();
    this.blocks = this.sides.map(side =>
      box(side, [edge, edge, this.printed, this.printed, edge, edge], [0, 0, 0], [0, 0, 0]));
    this.turnMaterials = [0, 1].map(i => this.pageFaces(i).map(face => {
      const twoSided = face.clone();
      twoSided.side = T.DoubleSide;
      return twoSided;
    }));
    this.leaf = new T.Mesh(pageTurnGeometry.clone(), this.turnMaterials[0]);
    this.leaf.frustumCulled = false;
    this.leaf.layers.set(NOINK);
    this.root.add(this.leaf);
  }

  private pageFaces(i: number) {
    const edge = this.paper[i];
    return [edge, edge, this.printed, this.printed, edge, edge];
  }

  pose(flipping: number | null = null, diagram = false, squeeze = 0) {
    const opening = flipping !== null;
    const spineFactor = diagram ? 1.57 : 1;
    const spread = opening ? .535 : .56 + squeeze * .16;
    const bindingTop = .361 * spineFactor;
    const spacing = diagram ? .01145 - squeeze * .00535 : .0078 - squeeze * .0015;
    const activeTurn = Math.min(12, Math.max(0, flipping ?? 0));
    const completed = Math.floor(activeTurn);
    const activeSide = completed % 2;
    this.sides.forEach((side, i) => {
      const sign = i ? 1 : -1;
      side.position.x = sign * spread;
      const inserted = opening ? 8 + Math.floor((completed + (i === 0 ? 1 : 0)) / 2) : PAGE_COUNT;
      const bankHeight = .080 + .013 * Math.max(0, PAGE_COUNT - inserted);
      const spineBottom = i * .034;
      const spineTop = opening ? BANK_BASE + bankHeight + .006 : bindingTop + .031 + i * .040;
      this.spines[i].position.y = (spineBottom + spineTop) * .5;
      this.spines[i].scale.y = spineTop - spineBottom;

      // Stagger both hardcover pairs in height. Opposing lids overlap in plan,
      // so putting them on the same plane makes the leather faces fight.
      this.covers[i].forEach((cover, j) => {
        const extendsOutward = opening;
        const outward = extendsOutward ? sign : -sign;
        const pitch = opening && j === 1 ? sign * .046 : 0;
        const inset = BOOK_WIDTH / 2 - .026;
        const deck = j === 1 ? bindingTop + .019 + i * .041 : COVER_H * .51 + i * .035;
        const openDeck = j ? .064 + Math.abs(Math.sin(pitch)) * inset : .0175;
        cover.position.set(outward * Math.cos(pitch) * inset, opening ? openDeck : deck, j ? -.005 : .005);
        if (opening && j === 0) {
          cover.position.x = -sign * inset;
          cover.position.y += i * .034;
        }
        cover.rotation.z = pitch;
        cover.scale.set(BOOK_WIDTH, COVER_H, BOOK_DEPTH - (j === 1 ? 0 : .012));
      });

      const block = this.blocks[i];
      block.visible = opening;
      block.position.set(sign * (PAGE_WIDTH * .50 + .001), BANK_BASE + bankHeight / 2, 0);
      block.scale.set(PAGE_WIDTH - .009, bankHeight, BOOK_DEPTH - .080);

      this.pages[i].forEach((page, j) => {
        page.visible = j < inserted;
        if (!page.visible) return;
        const outerY = (.079 + j * .0146) * spineFactor;
        const centerY = .215 * spineFactor + (2 * j + i - (PAGE_COUNT * 2 - 1) / 2) * spacing;
        const x = [.021, spread - .241, spread + .222 - i * .005];
        const y = [outerY, centerY, centerY];
        const positions = page.geometry.getAttribute("position");
        for (let vertex = 0; vertex < positions.count; vertex++) {
          const step = Math.round((pageVertices.getX(vertex) + .5) * 2);
          positions.setXYZ(vertex, x[step], y[step] + pageVertices.getY(vertex) * LEAF_H,
            pageVertices.getZ(vertex) * (BOOK_DEPTH - .075 - .002 * (j % 3)));
        }
        positions.needsUpdate = true;
        page.geometry.computeVertexNormals();
      });
    });

    this.leaf.visible = opening && activeTurn < 11.999;
    if (this.leaf.visible) {
      const sign = activeSide ? 1 : -1;
      const inserted = 8 + Math.floor((completed + (activeSide === 0 ? 1 : 0)) / 2);
      const progress = activeTurn - completed;
      const angle = Math.PI * turnEase(clamp((progress - .09) / .80));
      const sourceY = BANK_BASE + .083 + .013 * Math.max(0, PAGE_COUNT - inserted);
      const targetY = .215 + (2 * inserted + activeSide - (PAGE_COUNT * 2 - 1) / 2) * spacing;
      const curl = Math.sin(angle) * (.105 + .042 * Math.sin(progress * 2 * Math.PI));
      const hingeY = T.MathUtils.lerp(sourceY, targetY, angle / Math.PI);
      const leafShape = (u: number, z: number) => {
        const bend = angle + Math.sin(u * Math.PI * .65) * curl * 1.8;
        const d = PAGE_WIDTH * u;
        const y = hingeY + Math.sin(bend) * d * .70
          + curl * Math.sin(Math.PI * u) + curl * z * u * .18;
        return new T.Vector3(sign * (spread + Math.cos(bend) * d), y, z);
      };
      this.leaf.material = this.turnMaterials[activeSide];
      const positions = this.leaf.geometry.getAttribute("position");
      for (let vertex = 0; vertex < positions.count; vertex++) {
        const p = leafShape(turnVertices.getX(vertex) + .5, turnVertices.getZ(vertex) * (BOOK_DEPTH - .081));
        positions.setXYZ(vertex, p.x, p.y + turnVertices.getY(vertex) * .0051, p.z);
      }
      positions.needsUpdate = true;
      this.leaf.geometry.computeVertexNormals();
      this.grip.copy(leafShape(.70, -.29)).y += .026;
      this.crease.copy(leafShape(.32, -.26)).y += .017;
    }
  }

  pageGrip(): Point | undefined {
    if (!this.leaf.visible) return;
    this.root.updateWorldMatrix(true, false);
    const p = this.grip.clone().lerp(this.crease, .15);
    return this.root.localToWorld(p).toArray() as Point;
  }

}

export class Line {
  private readonly mesh: T.Mesh;
  constructor(parent: T.Object3D, color: string, private readonly radius: number) {
    this.mesh = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 8), material(color));
    parent.add(this.mesh);
  }

  pose(a: Point, b: Point) {
    const start = new T.Vector3(...a);
    const end = new T.Vector3(...b);
    const vector = end.clone().sub(start);
    this.mesh.position.copy(start).lerp(end, .5);
    this.mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), vector.clone().normalize());
    this.mesh.scale.set(this.radius, Math.max(.001, vector.length()), this.radius);
  }
}

const tire = new T.CylinderGeometry(.39, .39, .30, 21);
const hub = new T.CylinderGeometry(.20, .20, .318, 16);
const dark = () => material("#352c3a");

function carTexture(color: string) {
  return ctex("dictionary-motor-" + color, 512, 256, (g, r) => {
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(.52, "#f5e4d7");
    grad.addColorStop(1, "#aa9aaa");
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);
    for (let j = 0; j < 850; j++) {
      g.fillStyle = j % 3 === 0 ? "#ffffff1d" : "#62536513";
      g.fillRect(r() * 512, r() * 256, 2 + r() * 12, 1 + r() * 3);
    }
  });
}

function cabinGeometry(shape: Point[], depth: number) {
  const profile = new T.Shape(shape.map(([x, y]) => new T.Vector2(x, y)));
  const mesh = new T.ExtrudeGeometry(profile, {depth, bevelEnabled: true, bevelSize: .035, bevelThickness: .035, bevelSegments: 1});
  mesh.translate(0, 0, -depth / 2);
  return mesh;
}

function pane(parent: T.Object3D, points: [number, number][], z: number, m: T.Material) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
  const mesh = new T.Mesh(new T.ShapeGeometry(shape), m);
  mesh.position.z = z;
  mesh.material.side = T.DoubleSide;
  parent.add(mesh);
}

export class Vehicle {
  readonly root: T.Group;
  readonly body: T.Group;
  private readonly wheels: T.Group[] = [];
  private readonly contact: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;

  constructor(parent: T.Object3D, color: string, kind: "pickup" | "tow" | "car") {
    this.root = group(parent);
    this.body = group(this.root);
    const car = kind === "car";
    const paint = material(color, carTexture(color));
    const rubber = dark();
    const silver = material("#b6b7af");
    const glass = material("#63899f");
    const chrome = material("#8c8d9c");
    const cream = material("#f9d98a");
    const red = material("#a43238");
    const length = car ? 3.10 : 3.92;
    const width = car ? 1.33 : 1.55;
    const floor = car ? .50 : .64;
    this.contact = shadow(this.root, length * 1.37, width * 2.1, .64) as typeof this.contact;
    box(this.body, paint, [0, floor + .15, 0], [length, .62, width]);
    box(this.body, rubber, [0, .39, 0], [length - .06, .13, width - .07]);
    box(this.body, silver, [length / 2, floor -.05, 0], [.12, .19, width + .10]);
    box(this.body, silver, [-length / 2, floor -.05, 0], [.12, .19, width + .10]);
    box(this.body, rubber, [length / 2 + .015, floor + .22, 0], [.09, .24, width * .56]);
    for (const sign of [-1, 1]) {
      box(this.body, cream, [length / 2 + .023, floor + .25, sign * width * .36], [.085, .22, .31]);
      box(this.body, red, [-length / 2 -.025, floor + .23, sign * width * .38], [.085, .19, .23]);
      box(this.body, rubber, [.34, floor + .37, sign * width * .515], [.17, .039, .027]);
      const mirror = box(this.body, paint, [.70, floor + .49, sign * width * .54], [.19, .13, .14]);
      mirror.rotation.y = sign * .14;
    }
    for (let j = 0; j < 3; j++) {
      box(this.body, chrome, [length / 2 + .062, floor + .146 + .068 * j, 0], [.03, .021, width * .53]);
    }
    const top = car ? 1.40 : 1.74;
    const rear = car ? -1.27 : -.64;
    const cabDepth = width * .91;
    const cab = new T.Mesh(cabinGeometry([
      [rear, floor + .37, 0], [rear + .17, top, 0], [.34, top, 0], [.95, floor + .39, 0],
    ], cabDepth), paint);
    this.body.add(cab);
    for (const sign of [-1, 1]) {
      const z = sign * (cabDepth / 2 + .044);
      pane(this.body, [[rear + .10, floor + .46], [rear + .24, top - .08], [-.13, top - .08], [-.13, floor + .46]], z, glass);
      pane(this.body, [[-.06, floor + .46], [-.06, top - .08], [.30, top - .08], [.76, floor + .46]], z, glass);
      pane(this.body, [[.27, top - .09], [.33, top - .11], [.69, floor + .48], [.59, floor + .48]], z + sign * .003, material("#9fc1c3"));
    }
    const windscreen = box(this.body, glass, [.66, (top + floor + .36) / 2, 0], [.73, .020, cabDepth - .14]);
    windscreen.rotation.z = -Math.atan2(top - floor - .39, .61);

    if (!car) {
      box(this.body, dark(), [-1.24, 1.087, 0], [1.27, .023, width - .20]);
      for (const sign of [-1, 1]) {
        box(this.body, paint, [-1.26, 1.15, sign * (width / 2 - .05)], [1.34, .17, .095]);
      }
      box(this.body, paint, [-1.90, 1.16, 0], [.10, .17, width]);
    }
    for (const x of [car ? -.96 : -1.26, car ? 1.00 : 1.19]) {
      for (const z of [-width / 2, width / 2]) {
        const wheel = group(this.body, [x, car ? .33 : .40, z]);
        if (car) wheel.scale.setScalar(.84);
        const rubberMesh = new T.Mesh(tire, rubber);
        const hubMesh = new T.Mesh(hub, silver);
        rubberMesh.rotation.x = Math.PI / 2;
        hubMesh.rotation.x = Math.PI / 2;
        wheel.add(rubberMesh, hubMesh);
        for (const sign of [-1, 1]) {
          for (let spoke = 0; spoke < 5; spoke++) {
            const a = spoke / 5 * Math.PI * 2;
            const detail = box(wheel, rubber, [.091 * Math.cos(a), .091 * Math.sin(a), sign * .163], [.108, .033, .016]);
            detail.rotation.z = a;
          }
        }
        this.wheels.push(wheel);
      }
    }

    if (kind === "tow") {
      const beam = new Line(this.body, "#4b5261", .12);
      beam.pose([-1.49, .94, 0], [.02, 3.29, 0]);
      box(this.body, chrome, [-1.36, 1.38, 0], [.69, .57, .52]);
      const jib = group(this.body, [-1.70, 3.62, 0]);
      const rail = box(jib, paint, [0, 0, 0], [3.25, .28, .30]);
      rail.rotation.z = -.44;
      const inner = box(jib, chrome, [-1.35, .64, 0], [1.38, .16, .18]);
      inner.rotation.z = -.44;
      box(this.body, material("#e39931"), [-.19, 1.83, 0], [.39, .12, .96]);
    }
    box(this.body, rubber, [-length / 2 - .14, floor - .065, 0], [.23, .13, .20]);
  }

  pose(x: number, z: number, heading: number, spin: number, lift = 0, pitch = 0, rumble = 0) {
    this.root.position.set(x, 0, z);
    this.root.rotation.y = heading;
    this.body.position.y = lift + rumble;
    this.body.rotation.z = pitch;
    this.wheels.forEach((wheel) => { wheel.rotation.z = spin; });
    this.contact.material.opacity = .64 / (1 + lift * .62);
    this.contact.scale.setScalar(1 + lift * .17);
  }
}

export function table(parent: T.Object3D) {
  const root = group(parent);
  const wood = material("#e2a779", rep(planksHD(), 1.5, 1.5));
  const dark = material("#80503f");
  box(root, wood, [0, 0, 0], [2.21, .125, 1.26]);
  box(root, dark, [0, -.10, 0], [2.05, .13, 1.13]);
  for (const x of [-.94, .94]) {
    for (const z of [-.50, .50]) {
      const leg = box(root, wood, [x, -.58, z], [.105, 1.08, .105]);
      leg.rotation.z = x * .055;
    }
  }
  return root;
}

export function coins(parent: T.Object3D) {
  const root = group(parent);
  const gold = material("#efb440");
  const stamp = material("#ffda74");
  const rim = new T.CylinderGeometry(.087, .087, .027, 20);
  const inner = new T.CylinderGeometry(.069, .069, .031, 18);
  return {root, pieces: Array.from({length: 26}, (_, i) => {
    const coin = group(root);
    coin.add(new T.Mesh(rim, gold), new T.Mesh(inner, stamp));
    box(coin, gold, [0, .016, 0], [.065, .008, .017]).rotation.y = i * 1.37;
    return coin;
  })};
}

export function coinPouch(parent: T.Object3D, color: string) {
  const root = group(parent);
  const fabric = material(color, ctex("dictionary-coin-pouch", 256, 256, (g, random) => {
    g.fillStyle = "#c6a081"; g.fillRect(0,0,256,256);
    for (let i=0;i<8000;i++) {
      g.fillStyle=i%2?"#6b4f5d25":"#fff0ac39";
      g.fillRect(random()*256,random()*256,1.4,2.7);
    }
  }));
  const bag = new T.Mesh(new T.LatheGeometry([
    new T.Vector2(.008,.032),new T.Vector2(.093,.028),new T.Vector2(.135,.08),
    new T.Vector2(.127,.172),new T.Vector2(.085,.243),new T.Vector2(.069,.285),
    new T.Vector2(.102,.323),new T.Vector2(.074,.331),
  ],16),fabric);
  bag.scale.z = .73;
  root.add(bag);
  const mouth = new T.Mesh(new T.CylinderGeometry(.075,.064,.009,17),material("#614a51"));
  mouth.position.y = .318;
  mouth.scale.z = .72;
  root.add(mouth);
  const thread = new T.Mesh(new T.TorusGeometry(.068,.008,7,20),material("#cfb58c"));
  thread.position.y = .269;
  thread.rotation.x = Math.PI / 2;
  thread.scale.y = .73;
  root.add(thread);
  return root;
}

export function fork(parent: T.Object3D) {
  const root = group(parent);
  const steel = material("#bfc4c8");
  box(root, steel, [0, 0, 0], [.035, .024, .28]);
  box(root, steel, [0, 0, -.157], [.115, .024, .077]);
  for (let i = 0; i < 4; i++) box(root, steel, [(i - 1.5) * .033, 0, -.228], [.015, .021, .093]);
  return root;
}
