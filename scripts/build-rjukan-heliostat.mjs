import {writeFile} from "node:fs/promises";
import * as T from "three";
import {GLTFExporter} from "three/addons/exporters/GLTFExporter.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};

// One continuous sheet of glass for silhouette clarity, mounted on a truss and
// central elevation joint like the Solspeil installation.
const mast = new T.Group();
mast.name = "Solspeil heliostat";
const tilt = new T.Group();
tilt.name = "ElevationJoint";
tilt.position.set(0, 2.82, 0.62);
mast.add(tilt);

const materials = Object.fromEntries([
  ["Galvanized steel", "#5b6c7a", 0.44, 0.76],
  ["Painted motor housing", "#3e535d", 0.54, 0.34],
  ["Concrete foot", "#a5acb6", 0.90, 0],
  ["Stone foundation", "#6c7682", 0.92, 0],
  ["Silvered glass", "#e5ebed", 0.045, 1],
  ["Antique gold", "#b67a2c", 0.42, 0.80],
  ["Gold ornament", "#f5c763", 0.24, 0.78],
].map(([name, color, roughness, metalness]) => [name, new T.MeshStandardMaterial({name, color, roughness, metalness})]));

const steel = materials["Galvanized steel"];
const motor = materials["Painted motor housing"];
const concrete = materials["Concrete foot"];
const glass = materials["Silvered glass"];
const point = (x, y, z) => new T.Vector3(x, y, z);

function profile(width, height, corner) {
  const x = width / 2;
  const y = height / 2;
  return new T.Shape([
    [-x + corner, -y], [x - corner, -y], [x, -y + corner], [x, y - corner],
    [x - corner, y], [-x + corner, y], [-x, y - corner], [-x, -y + corner],
  ].map(p => new T.Vector2(...p)));
}

function plate(parent, name, material, center, width, height, depth, corner = 0.025) {
  const bevel = Math.min(corner / 3, depth / 4);
  const geometry = new T.ExtrudeGeometry(profile(width, height, corner), {
    depth: depth - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2,
  });
  geometry.translate(0, 0, -depth / 2 + bevel);
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...center);
  parent.add(mesh);
  return mesh;
}

function beam(parent, name, a, b, width, depth, material = steel) {
  const from = point(...a);
  const to = point(...b);
  const middle = from.clone().lerp(to, 0.5);
  const part = plate(parent, name, material, middle.toArray(), width, from.distanceTo(to), depth, width * 0.12);
  part.quaternion.setFromUnitVectors(point(0, 1, 0), to.sub(from).normalize());
}

function shaft(parent, name, center, radius, length, direction, material, sides = 24) {
  const ring = new T.LatheGeometry([
    [0, -0.5], [0.88, -0.5], [1, -0.42], [1, 0.42], [0.88, 0.5], [0, 0.5],
  ].map(([x, y]) => new T.Vector2(radius * x, length * y)), sides);
  const mesh = new T.Mesh(ring, material);
  mesh.name = name;
  mesh.position.set(...center);
  mesh.quaternion.setFromUnitVectors(point(0, 1, 0), point(...direction));
  parent.add(mesh);
}

const stone = materials["Stone foundation"];
// Heavy reinforced alpine concrete foundation plinth & bolted steel anchor deck
// Front edge sits at local z <= 1.28 (~1.74m scaled) so workers standing at z=2.11 stand cleanly in front.
plate(mast, "Stone mounting pad", stone, [0, -.04, .22], 3.74, .34, 2.12, .085);
plate(mast, "Raised stone footing", concrete, [0, .17, .22], 3.44, .14, 1.88, .048);
plate(mast, "Chamfered foundation", concrete, [0, .25, -0.22], 1.62, .28, 1.32, .065);
plate(mast, "Anchor plate", steel, [0, 0.40, -0.22], 1.04, 0.06, 0.96, 0.015);
beam(mast, "Box-section mast", [0, 0.42, -0.22], [0, 2.68, -0.22], 0.38, 0.42);
for (const x of [-0.38, 0.38]) {
  for (const z of [-0.58, 0.14]) shaft(mast, "Hex anchor", [x, 0.44, z], 0.045, 0.075, [0, 1, 0], steel, 6);
  beam(mast, "Mast foot gusset", [x, 0.42, -0.22], [x * 0.45, 0.85, -0.22], 0.09, 0.28);
}

// Visible sturdy side steel A-frame yoke stanchions, gusset brackets & tilt pivot bearings
for (const side of [-1, 1]) {
  const sx = side * 1.54;
  // Bolted steel base shoe on the concrete plinth
  plate(mast, "Side anchor shoe", steel, [sx, 0.265, 0.38], 0.44, 0.07, 1.08, 0.02);
  for (const bx of [-0.14, 0.14]) {
    for (const bz of [-0.02, 0.80]) {
      shaft(mast, "Footing bolt", [sx + bx, 0.315, bz], 0.044, 0.075, [0, 1, 0], steel, 6);
    }
  }
  // Heavy main vertical steel A-frame legs rising to mid-frame side trunnion hub
  beam(mast, "Side A-frame front leg", [sx, 0.28, 0.82], [sx * 0.97, 2.82, 0.62], 0.135, 0.145, steel);
  beam(mast, "Side A-frame rear leg", [sx, 0.28, -0.04], [sx * 0.97, 2.82, 0.62], 0.135, 0.145, steel);
  // Diagonal cross-brace & triangular lower gusset plate for rock-solid wind resistance
  beam(mast, "Side cross brace", [sx, 1.28, 0.72], [sx, 1.28, 0.16], 0.085, 0.095, steel);
  beam(mast, "Side knee strut", [sx, 0.28, 1.06], [sx, 0.98, 0.76], 0.095, 0.11, motor);
  // Heavy cylindrical trunnion pivot bearing clamping onto the mirror's side steel housing
  plate(mast, "Trunnion bearing cap", motor, [sx * 0.96, 2.82, 0.62], 0.20, 0.34, 0.34, 0.045);
  shaft(mast, "Side trunnion axle", [sx * 0.92, 2.82, 0.62], 0.105, 0.42, [1, 0, 0], steel, 16);
}
// Front concrete curb bolts for crisp structural detail right above ground level
for (const x of [-1.05, 0, 1.05]) {
  plate(mast, "Front steel tie cleat", steel, [x, 0.255, 1.02], 0.28, 0.06, 0.24, 0.015);
  shaft(mast, "Front cleat bolt", [x, 0.30, 1.02], 0.038, 0.065, [0, 1, 0], steel, 6);
}
shaft(mast, "Azimuth slew ring", [0, 2.69, -0.22], 0.25, 0.16, [0, 1, 0], steel);
plate(mast, "Gearbox", motor, [0, 2.82, -0.19], 0.51, 0.29, 0.53, 0.055);
shaft(mast, "Drive motor", [-0.37, 2.83, -0.26], 0.13, 0.38, [1, 0, 0], motor);
for (const x of [-0.50, -0.44, -0.38, -0.32]) shaft(mast, "Motor cooling fins", [x, 2.83, -0.26], 0.144, 0.016, [1, 0, 0], motor);
for (const x of [-0.18, 0.18]) {
  beam(mast, "Elevation fork", [x, 2.82, 0.0], [x, 2.82, 0.62], 0.095, 0.14);
  beam(mast, "Fork brace", [x, 2.15, -0.12], [x, 2.77, 0.51], 0.085, 0.10);
}
shaft(mast, "Elevation pin", [0, 2.82, 0.62], 0.101, 0.61, [1, 0, 0], steel);

const width = 2.36;
const height = 4.82;
function roundedMirror(w, h, radius) {
  const x = w / 2;
  const y = h / 2;
  const shape = new T.Shape();
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y);
  shape.quadraticCurveTo(x, -y, x, -y + radius);
  shape.lineTo(x, y - radius);
  shape.quadraticCurveTo(x, y, x - radius, y);
  shape.lineTo(-x + radius, y);
  shape.quadraticCurveTo(-x, y, -x, y - radius);
  shape.lineTo(-x, -y + radius);
  shape.quadraticCurveTo(-x, -y, -x + radius, -y);
  return shape;
}
// Heavy structural steel outer chassis behind the gold moulding so the mirror has real thickness
const backing = new T.Mesh(new T.ExtrudeGeometry(roundedMirror(width + .52, height + .52, .27), {
  depth: .22, bevelEnabled: true, bevelSize: .028, bevelThickness: .026, bevelSegments: 3,
}), steel);
backing.name = "Mirror backing";
backing.position.z = -.085;
tilt.add(backing);

// Side mounting lugs bolted to the steel chassis where the side trunnions clamp on
for (const side of [-1, 1]) {
  plate(tilt, "Side chassis lug", motor, [side * (width / 2 + 0.26), 0, 0.02], 0.16, 0.44, 0.28, 0.03);
  for (const y of [-1.65, 1.65]) {
    plate(tilt, "Side steel clamp", steel, [side * (width / 2 + 0.24), y, 0.12], 0.12, 0.26, 0.18, 0.02);
  }
}

function moulding(name, outer, inner, z, depth, material) {
  const frame = roundedMirror(width + outer, height + outer, .16 + outer * .45);
  const opening = roundedMirror(width + inner, height + inner, .145 + inner * .45);
  frame.holes.push(new T.Path(opening.getPoints(10).reverse()));
  const bevel = Math.min(depth * .46, (outer - inner) * .18);
  const mesh = new T.Mesh(new T.ExtrudeGeometry(frame, {
    depth, curveSegments: 10, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3,
  }), material);
  mesh.name = name;
  mesh.position.z = z;
  tilt.add(mesh);
}

const gold = materials["Antique gold"];
const ornament = materials["Gold ornament"];
// Deeply stepped 3D moulding with dark recessed inner shadow cove around the mirror glass
moulding("Steel shadow collar", .51, .39, .105, .075, motor);
moulding("Gilded frame", .46, -.026, .135, .115, gold);
moulding("Raised outer gold bead", .445, .335, .240, .048, ornament);
moulding("Recessed mid gold channel", .315, .130, .210, .035, gold);
moulding("Raised inner gold bead", .110, -.016, .235, .045, ornament);
// Recessed dark inner gasket lip so the glass sits visibly DEEP inside the frame
moulding("Inner glass bezel", .010, -.035, .175, .055, motor);

const carvedLeaves = new Map();
function carveLeaf(curve, width, material) {
  const positions = [];
  const uv = [];
  const indices = [];
  const lengthSegments = 24;
  const crossSegments = 10;
  for (let i = 0; i <= lengthSegments; i++) {
    const t = i / lengthSegments;
    const center = curve.getPoint(t);
    const tangent = curve.getTangent(t);
    const spread = width * (.056 + Math.pow(Math.sin(Math.PI * t), .76));
    for (let j = 0; j <= crossSegments; j++) {
      const u = 2 * j / crossSegments - 1;
      const ridge = .054 * (1 - Math.abs(u)) * Math.sin(Math.PI * t);
      positions.push(center.x - tangent.y * u * spread, center.y + tangent.x * u * spread, center.z + ridge);
      uv.push((u + 1) * .5, t);
      if (i > 0 && j > 0) {
        const a = i * (crossSegments + 1) + j;
        const b = a - (crossSegments + 1);
        indices.push(a, a - 1, b, a - 1, b - 1, b);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  if (geometry.attributes.normal.getZ(geometry.attributes.normal.count >> 1) < 0) {
    for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
  }
  if (!carvedLeaves.has(material)) carvedLeaves.set(material, []);
  carvedLeaves.get(material).push(geometry);
}

const crest = height / 2 + .10;
const zLeaf = 0.075; // shift carved ornaments forward to match the deeper sculpted moulding
carveLeaf(new T.CubicBezierCurve3(
  point(0, crest - .22, .215 + zLeaf), point(.07, crest + .02, .278 + zLeaf),
  point(-.08, crest + .49, .268 + zLeaf), point(0, crest + .71, .238 + zLeaf),
), .118, ornament);
for (const side of [-1, 1]) {
  for (let i = 0; i < 5; i++) {
    carveLeaf(new T.CubicBezierCurve3(
      point(side * .055, crest - .045, .233 + zLeaf), point(side * (.17 + .056 * i), crest + .11, .270 + zLeaf),
      point(side * (.12 + .112 * i), crest + .34 - .041 * i, .252 + zLeaf),
      point(side * (.19 + .121 * i), crest + .59 - .078 * i, .228 + zLeaf),
    ), .076 - .003 * i, i % 2 === 0 ? ornament : gold);
  }
  for (const vertical of [-1, 1]) {
    const cornerX = side * (width / 2 + .105);
    const cornerY = vertical * (height / 2 + .077);
    for (let i = 0; i < 3; i++) {
      carveLeaf(new T.CubicBezierCurve3(
        point(cornerX - side * (.070 + .06 * i), cornerY - vertical * (.38 - .04 * i), .233 + zLeaf),
        point(cornerX + side * (.26 - .065 * i), cornerY - vertical * (.24 - .04 * i), .275 + zLeaf),
        point(cornerX + side * (.04 - .09 * i), cornerY + vertical * .29, .260 + zLeaf),
        point(cornerX - side * (.23 + .17 * i), cornerY + vertical * (.08 + .075 * i), .215 + zLeaf),
      ), .056 + .012 * i, i % 2 ? gold : ornament);
    }
  }
  const curl = new T.CubicBezierCurve3(
    point(side * .26, crest + .055, .214 + zLeaf), point(side * .56, crest + .56, .262 + zLeaf),
    point(side * 1.07, crest + .47, .244 + zLeaf), point(side * 1.24, crest + .01, .214 + zLeaf),
  );
  const scroll = new T.Mesh(new T.TubeGeometry(curl, 32, .048, 10, false), gold);
  scroll.name = "Open scroll shoulder";
  tilt.add(scroll);
}
for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
  const y = -height / 2 - .085;
  carveLeaf(new T.CubicBezierCurve3(
    point(side * .04, y - .25, .215 + zLeaf), point(side * (.09 + .03 * i), y - .15, .266 + zLeaf),
    point(side * (.11 + .09 * i), y + .035, .256 + zLeaf), point(side * (.14 + .13 * i), y + .25 - .065 * i, .223 + zLeaf),
  ), .078, i % 2 ? gold : ornament);
}
for (const [metal, leaves] of carvedLeaves) {
  const carving = new T.Mesh(mergeGeometries(leaves), metal);
  carving.name = `Carved foliage | ${metal.name}`;
  tilt.add(carving);
}
const face = new T.ShapeGeometry(roundedMirror(width, height, 0.14), 16);
const uv = face.attributes.uv;
for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / width + 0.5, uv.getY(i) / height + 0.5);
const mirror = new T.Mesh(face, glass);
mirror.name = "MirrorGlass";
mirror.position.z = 0.185;
tilt.add(mirror);

for (const y of [-2.18, -1.06, 0, 1.06, 2.18]) {
  beam(tilt, "Rear crossmember", [-1.16, y, 0.063], [1.16, y, 0.063], 0.054, 0.09);
}

for (const x of [-.98, .98]) {
  beam(tilt, "Rear longitudinal rail", [x, -2.32, 0.029], [x, 2.32, 0.029], 0.075, 0.11);
  for (const y of [-2.19, 2.19]) {
    beam(tilt, "Diagonal rear truss", [0, 0, -0.20], [x, y, -0.02], 0.068, 0.10);
  }
}
plate(tilt, "Truss hub", steel, [0, 0, -0.05], 0.63, 0.39, 0.31, 0.045);

const bytes = await new GLTFExporter().parseAsync(mast, {binary: true});
await writeFile(new URL("../public/rjukan-sun-mirrors/models/heliostat.glb", import.meta.url), Buffer.from(bytes));
