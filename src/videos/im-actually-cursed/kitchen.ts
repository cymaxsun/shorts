import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {ctex, planksHD, rep} from "../../../templates/bridge/paint";
import {NOINK} from "../../../templates/bridge/ink";
import {TABLE_Y, type Point} from "./story";

export const lambert = (color: T.ColorRepresentation, map?: T.Texture) =>
  new T.MeshLambertMaterial({color, map:map ?? null});

export function box(
  parent: T.Object3D, material: T.Material, size: Point, pos: Point, radius = 0,
) {
  const geometry = radius === 0 ? new T.BoxGeometry(...size) :
    new RoundedBoxGeometry(...size, 2, radius);
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(...pos);
  parent.add(mesh);
  return mesh;
}

const plaster = ctex("cursed-plaster", 768, 768, (g, r) => {
  g.fillStyle = "#dce1dc";
  g.fillRect(0, 0, 768, 768);
  for (let i = 0; i < 220; i++) {
    const x = r() * 768, y = r() * 768, radius = 8 + r() * 102;
    const gray = r() < .55 ? "108,139,134" : "255,252,224";
    const haze = g.createRadialGradient(x, y, 0, x, y, radius);
    haze.addColorStop(0, "rgba(" + gray + ",.13)");
    haze.addColorStop(1, "rgba(" + gray + ",0)");
    g.fillStyle = haze;
    g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
});

function windowAt(root: T.Group) {
  const group = new T.Group();
  group.position.set(-1.64, 2.36, -3.00);
  root.add(group);
  const frame = lambert("#51777a"), bevel = lambert("#81a29b");
  const sky = ctex("cursed-window", 384, 384, (g, r) => {
    const fade = g.createLinearGradient(0, 0, 0, 384);
    fade.addColorStop(0, "#273352");
    fade.addColorStop(1, "#8e7082");
    g.fillStyle = fade;
    g.fillRect(0, 0, 384, 384);
    for (let i = 0; i < 11; i++) {
      const x = i * 38 - 4 + Math.round(r() * 8), y = 170 + r() * 160;
      g.fillStyle = ["#343852", "#47435c", "#414058"][i % 3];
      g.fillRect(x, y, 34, 384 - y);
      for (let yy = y + 10; yy < 382; yy += 15) {
        for (let xx = x + 6; xx < x + 30; xx += 9) {
          if (r() > .55) {
            g.fillStyle = r() > .28 ? "#dbab7d" : "#9d9fc0";
            g.fillRect(xx, yy, 4, 5);
          }
        }
      }
    }
  });
  box(group, new T.MeshBasicMaterial({map: sky}), [1.58, 1.39, .025], [0, 0, 0]);
  for (const x of [-.82, 0, .82]) box(group, frame, [x === 0 ? .035 : .105, 1.52, .13], [x, 0, .06], .014);
  for (const y of [-.74, .08, .74]) box(group, frame, [1.72, y === .08 ? .045 : .10, .13], [0, y, .06], .014);
  box(group, bevel, [1.91, .06, .37], [0, -.79, .10], .018);
}

export function shadow(parent: T.Object3D, width: number, length: number, opacity: number) {
  const texture = ctex("cursed-contact", 128, 128, (g) => {
    const p = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    p.addColorStop(0, "rgba(31,16,33,.9)");
    p.addColorStop(.33, "rgba(31,16,33,.61)");
    p.addColorStop(1, "rgba(31,16,33,0)");
    g.fillStyle = p;
    g.fillRect(0, 0, 128, 128);
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(width, length),
    new T.MeshBasicMaterial({map:texture, transparent:true, depthWrite:false, opacity, polygonOffset:true,
      polygonOffsetFactor:-1, polygonOffsetUnits:-1}));
  mesh.rotation.x = -Math.PI / 2;
  mesh.layers.set(NOINK);
  parent.add(mesh);
  return mesh;
}

function chair(root: T.Group, x: number, z: number) {
  const group = new T.Group();
  group.position.set(x, 0, z);
  root.add(group);
  const wood = lambert("#9c6248", plaster), cushion = lambert("#4e7973", plaster);
  box(group, wood, [.64, .08, .57], [0, .50, 0], .034);
  box(group, cushion, [.61, .055, .54], [0, .557, .01], .030);
  for (const legX of [-.26,.26]) {
    for (const legZ of [-.22,.22]) box(group, wood, [.06, .50, .06], [legX, .25, legZ], .011);
    box(group, wood, [.067, .61, .065], [legX, .81, -.25], .012);
  }
  box(group, wood, [.60, .24, .069], [0, 1.03, -.25], .025);
  shadow(group,.92,.85,.39).position.y = .008;
  return group;
}

export function mug(parent: T.Object3D, pos: Point) {
  const group = new T.Group();
  group.position.set(...pos);
  parent.add(group);
  const ceramic = lambert("#e7cba2"), inside = lambert("#aa8c75");
  const profile = [
    [.067, .004], [.090, .015], [.099, .04], [.102, .17], [.099, .18],
    [.087, .18], [.084, .16], [.082, .037], [.067, .022], [0, .022],
  ].map(([x,y]) => new T.Vector2(x,y));
  const walls = new T.Mesh(new T.LatheGeometry(profile, 28), ceramic);
  group.add(walls);
  const handle = new T.Mesh(new T.TorusGeometry(.051, .012, 8, 18, Math.PI * 2), ceramic);
  handle.position.set(.105, .099, 0);
  group.add(handle);
  const coffee = new T.Mesh(new T.CircleGeometry(.084, 28), lambert("#50323b"));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = .143;
  group.add(coffee);
  box(group, inside, [.035, .026, .007], [0, .086, .099], .003);
  return group;
}

function plant(root: T.Object3D, x: number, y: number, z: number) {
  const pot = new T.Mesh(new T.CylinderGeometry(.125,.085,.19,14), lambert("#bb7461"));
  pot.position.set(x, y + .095, z);
  root.add(pot);
  const leaves = [lambert("#748d5b"), lambert("#42715b"), lambert("#60875e")];
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.398;
    const leaf = new T.Mesh(new T.SphereGeometry(1, 8, 5), leaves[i % 3]);
    leaf.position.set(x + Math.sin(angle) * (.05 + .011*i), y + .22 + .015*i, z + Math.cos(angle) * (.05 + .01*i));
    leaf.scale.set(.053,.149,.024);
    leaf.rotation.set(.7*Math.sin(angle), angle, .8*Math.cos(angle));
    root.add(leaf);
  }
}

export function buildKitchen() {
  const root = new T.Group();
  const wall = lambert("#749597", plaster), trim = lambert("#a8b8a8", plaster);
  const floor = lambert("#80696b", rep(planksHD(), 2, 2));
  const wood = lambert("#ba967b", planksHD());
  const legWood = lambert("#a97351", plaster);
  box(root, floor, [8, .12, 8], [0, -.06, -.12]);
  box(root, wall, [7.4, 3.7, .15], [0, 1.85, -3.16]);
  box(root, lambert("#779196", plaster), [.14, 3.7, 7.4], [-3.51, 1.85, .46]);
  box(root, trim, [7.25,.10,.083], [0,.06,-3.05], .01);
  windowAt(root);

  const tile = ctex("cursed-backsplash", 512, 210, (g, r) => {
    g.fillStyle = "#738d92";
    g.fillRect(0,0,512,210);
    for (let y = 0; y < 3; y++) for (let x = -1; x < 8; x++) {
      const pale = 184 + Math.floor(r()*23);
      g.fillStyle = "rgb(" + pale + "," + (pale + 17) + "," + (pale + 15) + ")";
      g.fillRect(x*68 + (y%2)*34+1,y*70+2,65,67);
    }
  });
  box(root, lambert("#dde4ce", tile), [3.25,.75,.036], [1.16,1.45,-3.05]);
  const cabinet = lambert("#5c7980", plaster), knob = lambert("#b59265"), counter = lambert("#b0a298", plaster);
  box(root, cabinet, [3.21,.84,.62], [1.08,.44,-2.72], .025);
  box(root, counter, [3.29,.095,.69], [1.08,.89,-2.71], .025);
  for (let i = 0; i < 4; i++) {
    const x = -.115 + .796*i;
    box(root, cabinet, [.747,.70,.06], [x,.45,-2.39], .028);
    box(root, knob, [.17,.032,.064], [x+.16,.70,-2.34], .012);
  }
  const fridge = lambert("#aebeb1", plaster);
  box(root, fridge, [1.01,2.28,.82], [2.73,1.14,-2.43], .09);
  box(root, lambert("#c9d2ba", plaster), [.94,.57,.075], [2.73,1.97,-1.986], .041);
  box(root, lambert("#bfcab8", plaster), [.94,1.57,.075], [2.73,.87,-1.986], .05);
  for (const y of [.99,1.87]) box(root, lambert("#819489"), [.06,.29,.08], [2.39,y,-1.927], .021);
  const note = box(root, lambert("#e0a961"), [.18,.14,.009], [2.78,1.54,-1.936], .010);
  note.rotation.z = -.15;
  box(root, lambert("#be6b6a"), [.045,.035,.012], [2.77,1.61,-1.925], .006);
  box(root, legWood, [1.59,.067,.35], [.88,2.20,-2.82], .018);
  for (let i = 0; i < 6; i++) {
    const book = box(root, lambert(["#d69c6a","#7f8762","#a85e60","#637486"][i%4],plaster),
      [.11,.24 + .015*(i%3),.20], [.26+.126*i,2.37,-2.80], .014);
    book.rotation.z = i === 5 ? -.22 : .017*(i%3);
  }
  plant(root,1.46,2.235,-2.79);
  plant(root,-2.13,1.61,-2.88);
  mug(root,[1.43,.945,-2.57]).scale.setScalar(.9);
  box(root, lambert("#987a62", plaster), [.36,.28,.032], [-.35,2.47,-3.024], .018);
  box(root, lambert("#d3c5a1", plaster), [.28,.20,.017], [-.35,2.47,-3.001], .004);
  box(root, lambert("#7c9f91"), [.057,.098,.005], [-.33,2.46,-2.989], .004);

  const table = new T.Group();
  root.add(table);
  box(table, wood, [3.10,.115,1.77], [0,TABLE_Y-.0575,0], .042);
  box(table, legWood, [2.94,.15,1.62], [0,.89,0], .026);
  for (const x of [-1.35,1.35]) for (const z of [-.70,.70]) {
    box(table, legWood, [.113,.89,.114], [x,.451,z], .014);
  }
  shadow(root,3.77,2.28,.42).position.y = .005;
  const playerChair = chair(root,-.68,-1.12);
  chair(root,.70,-1.04);
  const tableMug = mug(root,[1.33,TABLE_Y,-.66]);
  tableMug.rotation.y = -.7;

  const brass = lambert("#b27b51");
  const shadeProfile = [[.37,0],[.37,.033],[.35,.055],[.26,.16],[.17,.25],[.08,.285],[0,.30]]
    .map(([x,y]) => new T.Vector2(x,y));
  brass.side = T.DoubleSide;
  const shade = new T.Mesh(new T.LatheGeometry(shadeProfile,32),brass);
  shade.position.set(.08,2.75,-.71);
  root.add(shade);
  box(root, lambert("#685756"), [.021,.8,.021], [.08,3.31,-.71]);
  const bulb = new T.Mesh(new T.SphereGeometry(.098,20,12),
    new T.MeshBasicMaterial({color:new T.Color(2.3,1.32,.56)}));
  bulb.position.set(.08,2.745,-.71);
  root.add(bulb);

  const key = new T.DirectionalLight("#ffe8ce",1.63);
  key.position.set(-2.8,4.9,3.7);
  root.add(key, new T.HemisphereLight("#cbdfff","#8e7278",1.36));
  const practical = new T.PointLight("#ffd6a8",8.5,5.1,1.8);
  practical.position.set(.02,2.64,-.68);
  const fill = new T.PointLight("#9db9ff",8.0,5.6,1.7);
  fill.position.set(-1.94,2.32,-1.89);
  root.add(practical,fill);
  return {root,playerChair,tableMug};
}
