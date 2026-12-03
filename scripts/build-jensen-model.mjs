import { mkdir, writeFile } from "node:fs/promises";
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// GLTFExporter reads the assembled binary Blob through the browser FileReader API.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};

const model = new THREE.Group();
model.name = "Prime Jensen";
const bones = [];
const pieces = new Map();

function bone(name, position, parent) {
  const joint = new THREE.Bone();
  joint.name = name;
  joint.position.fromArray(position);
  if (parent) {
    joint.position.sub(parent.getWorldPosition(new THREE.Vector3()));
    parent.add(joint);
  }
  bones.push(joint);
  return joint;
}

const hips = bone("Hips", [0, 0.76, 0]);
const spine = bone("Spine", [0, 0.91, 0], hips);
const chest = bone("Chest", [0, 1.13, 0], spine);
const head = bone("Head", [0, 1.37, 0], chest);
const arms = {};
for (const [side, sign] of [["Right", -1], ["Left", 1]]) {
  const shoulder = bone(side + "UpperArm", [0.255 * sign, 1.23, 0], chest);
  const elbow = bone(side + "Forearm", [0.328 * sign, 1.00, 0], shoulder);
  const hand = bone(side + "Hand", [0.365 * sign, 0.795, 0.016], elbow);
  const thigh = bone(side + "Thigh", [0.116 * sign, 0.755, 0], hips);
  const shin = bone(side + "Shin", [0.126 * sign, 0.44, 0.008], thigh);
  bone(side + "Foot", [0.142 * sign, 0.115, 0.015], shin);
  arms[side] = { shoulder, elbow, hand };
}

const palette = {};
for (const [name, color, roughness] of [
  ["Skin", "#d69464", 0.88], ["Ear", "#bd7953", 0.9], ["Lip", "#ab5d49", 0.9],
  ["Smile", "#592f29", 0.9], ["Brow", "#343035", 0.85],
  ["Hair", "#979499", 0.9], ["Hair light", "#bcb9bd", 0.9], ["Hair shade", "#64616a", 0.9],
  ["Frames", "#18181c", 0.54], ["Eye white", "#fbede0", 0.9], ["Iris", "#30201a", 0.65],
  ["Leather", "#25262e", 0.62], ["Lapel", "#33343d", 0.58], ["Shirt", "#17181e", 0.92],
  ["Zipper", "#8d909b", 0.48], ["Denim", "#373842", 0.95], ["Denim seam", "#292a33", 0.95],
  ["Sneaker", "#212229", 0.82], ["Laces", "#3a3b42", 0.95], ["Sole", "#c7beb0", 0.9],
  ["Clicker", "#252730", 0.62], ["Clicker button", "#81cf41", 0.65],
]) {
  palette[name] = new THREE.MeshStandardMaterial({ name, color, roughness });
}

// The prototype is modeled in rest-pose coordinates. Each polygon moves with its joint.
function add(joint, material, geometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute("uv");
  flat.computeVertexNormals();
  const count = flat.attributes.position.count;
  const indices = new Uint16Array(count * 4);
  const weights = new Float32Array(count * 4);
  const index = bones.indexOf(joint);
  for (let i = 0; i < count; i++) {
    indices[i * 4] = index;
    weights[i * 4] = 1;
  }
  flat.setAttribute("skinIndex", new THREE.BufferAttribute(indices, 4));
  flat.setAttribute("skinWeight", new THREE.BufferAttribute(weights, 4));
  if (!pieces.has(material)) pieces.set(material, []);
  pieces.get(material).push(flat);
}

const ring = [[-0.68, 1], [0.68, 1], [1, 0.59], [1, -0.57], [0.65, -1],
  [-0.65, -1], [-1, -0.57], [-1, 0.59]];

function loft(joint, material, levels) {
  const rings = levels.map(([y, halfWidth, front, back, x = 0]) =>
    ring.map(([u, v], i) => [x + u * halfWidth, Array.isArray(y) ? y[i] : y,
      v * (v > 0 ? front : back)]));
  const positions = [];
  const triangle = (a, b, c) => positions.push(...a, ...b, ...c);
  for (let i = 1; i < rings.length; i++) {
    const lower = rings[i - 1];
    const upper = rings[i];
    for (let k = 0; k < ring.length; k++) {
      const next = (k + 1) % ring.length;
      triangle(lower[k], lower[next], upper[next]);
      triangle(lower[k], upper[next], upper[k]);
    }
  }
  const bottom = rings[0];
  const top = rings.at(-1);
  for (let k = 1; k < ring.length - 1; k++) {
    triangle(bottom[0], bottom[k + 1], bottom[k]);
    triangle(top[0], top[k], top[k + 1]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  add(joint, material, geo);
}

function box(joint, material, size, center, rotation = [0, 0, 0]) {
  const geo = new THREE.BoxGeometry(...size);
  geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)));
  add(joint, material, geo.translate(...center));
}

function facet(joint, material, center, scale, rotation = [0, 0, 0]) {
  const geo = new THREE.IcosahedronGeometry(1, 0);
  geo.scale(...scale);
  geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)));
  add(joint, material, geo.translate(...center));
}

function stroke(joint, material, points, radius) {
  for (let i = 1; i < points.length; i++) {
    const start = new THREE.Vector3(...points[i - 1]);
    const end = new THREE.Vector3(...points[i]);
    const direction = end.clone().sub(start);
    const geo = new THREE.CylinderGeometry(radius, radius, direction.length(), 5);
    const rotation = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0), direction.normalize(),
    );
    geo.applyQuaternion(rotation);
    add(joint, material, geo.translate(...start.lerp(end, 0.5).toArray()));
  }
}

function path(points, Constructor = THREE.Shape) {
  const result = new Constructor();
  result.moveTo(...points[0]);
  for (const point of points.slice(1)) result.lineTo(...point);
  result.closePath();
  return result;
}

function panel(joint, material, points, z, depth = 0.002, hole) {
  const shape = path(points);
  if (hole) shape.holes.push(path(hole, THREE.Path));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  if (typeof z === "function") {
    const position = geo.attributes.position;
    for (let i = 0; i < position.count; i++) {
      position.setZ(i, position.getZ(i) + z(position.getY(i)));
    }
  } else {
    geo.translate(0, 0, z);
  }
  add(joint, material, geo);
}

loft(chest, "Skin", [[1.24, 0.079, 0.074, 0.062], [1.425, 0.097, 0.08, 0.076]]);
loft(head, "Skin", [
  [1.372, 0.108, 0.126, 0.11], [1.399, 0.158, 0.159, 0.137],
  [1.459, 0.205, 0.188, 0.151], [1.54, 0.228, 0.205, 0.167],
  [1.624, 0.23, 0.193, 0.18], [1.723, 0.217, 0.188, 0.185],
  [1.816, 0.207, 0.165, 0.174], [1.861, 0.16, 0.117, 0.131],
]);
for (const side of [-1, 1]) {
  facet(head, "Skin", [side * 0.228, 1.547, 0.002], [0.051, 0.076, 0.055]);
  facet(head, "Ear", [side * 0.25, 1.553, 0.029], [0.02, 0.04, 0.02]);
}
const hairPart = [[1.765, 1.744, 1.728, 1.711, 1.706, 1.705, 1.716, 1.73],
  0.234, 0.193, 0.196, -0.005];
loft(head, "Hair shade", [
  [[1.746, 1.728, 1.61, 1.604, 1.602, 1.602, 1.604, 1.631], 0.233, 0.194, 0.189],
  hairPart,
]);
loft(head, "Hair", [hairPart, [1.817, 0.236, 0.193, 0.195, -0.015],
  [1.894, 0.213, 0.149, 0.171, -0.032], [1.948, 0.13, 0.09, 0.109, -0.053]]);
facet(head, "Hair light", [-0.105, 1.841, 0.105], [0.147, 0.089, 0.104], [0, 0, 0.39]);
facet(head, "Hair", [0.078, 1.867, 0.099], [0.132, 0.073, 0.095], [0, 0, -0.17]);

// Angular eyes on the face, inset behind fully modeled frames and arms.
const rim = [[-0.085, 0.034], [-0.074, 0.047], [0.065, 0.048], [0.084, 0.035],
  [0.08, -0.027], [0.064, -0.044], [-0.061, -0.043], [-0.08, -0.027]];
for (const side of [-1, 1]) {
  const x = side * 0.099;
  const align = (points, y, sx = 1, sy = 1) =>
    points.map(([u, v]) => [x + u * sx, y + v * sy]);
  panel(head, "Eye white", align([[-0.052, -0.001], [-0.028, 0.013], [0.014, 0.016],
    [0.05, 0.001], [0.031, -0.012], [-0.03, -0.012]], 1.617), 0.202);
  facet(head, "Iris", [x + 0.006, 1.617, 0.205], [0.018, 0.016, 0.008]);
  box(head, "Eye white", [0.007, 0.007, 0.003], [x + 0.011, 1.623, 0.213]);
  stroke(head, "Brow", [[x - 0.055, 1.676, 0.201], [x - 0.014, 1.685, 0.205],
    [x + 0.053, 1.679, 0.196]], 0.007);
  panel(head, "Frames", align(rim, 1.616), 0.229, 0.012, align(rim, 1.616, 0.88, 0.78));
  stroke(head, "Frames", [[side * 0.177, 1.648, 0.234], [side * 0.22, 1.652, 0.125],
    [side * 0.225, 1.63, -0.035]], 0.007);
}
stroke(head, "Frames", [[-0.02, 1.642, 0.238], [0, 1.65, 0.246], [0.02, 1.642, 0.238]], 0.006);
facet(head, "Skin", [0, 1.587, 0.207], [0.043, 0.064, 0.07], [0.28, 0, 0]);
facet(head, "Skin", [0, 1.556, 0.231], [0.055, 0.025, 0.045]);
stroke(head, "Smile", [[-0.06, 1.491, 0.193], [-0.039, 1.481, 0.204], [0.015, 1.481, 0.213],
  [0.058, 1.489, 0.201], [0.072, 1.5, 0.197]], 0.004);
stroke(head, "Lip", [[-0.032, 1.475, 0.201], [0.017, 1.474, 0.208], [0.05, 1.481, 0.201]], 0.004);

loft(hips, "Denim", [[0.672, 0.193, 0.088, 0.113], [0.765, 0.221, 0.116, 0.12],
  [0.846, 0.213, 0.111, 0.114]]);
loft(spine, "Leather", [[0.781, 0.209, 0.124, 0.124], [0.84, 0.223, 0.127, 0.133],
  [1.00, 0.219, 0.128, 0.125], [1.067, 0.226, 0.121, 0.12]]);
const upperJacket = [[1.003, 0.223, 0.13, 0.126], [1.15, 0.249, 0.146, 0.133],
  [1.23, 0.264, 0.123, 0.12], [1.28, 0.155, 0.084, 0.087], [1.292, 0.09, 0.069, 0.081]];
loft(chest, "Leather", upperJacket);
function chestDepth(y) {
  const upperIndex = upperJacket.findIndex(([height]) => height >= y);
  if (upperIndex === 0) return upperJacket[0][2];
  if (upperIndex === -1) return upperJacket.at(-1)[2];
  const [low, , lowDepth] = upperJacket[upperIndex - 1];
  const [high, , highDepth] = upperJacket[upperIndex];
  return THREE.MathUtils.lerp(lowDepth, highDepth, (y - low) / (high - low));
}
panel(spine, "Shirt", [[-0.079, 0.816], [0.079, 0.816], [0.08, 1.005], [-0.075, 1.005]], 0.132);
// Break the insert at the jacket's depth changes so it follows the chest in profile.
for (const [low, high, bottom, top] of [[1.003, 1.15, 0.08, 0.111],
  [1.15, 1.23, 0.111, 0.101], [1.23, 1.28, 0.101, 0.071], [1.28, 1.292, 0.071, 0.049]]) {
  panel(chest, "Shirt", [[-bottom, low], [bottom, low], [top, high], [-top, high]],
    (y) => chestDepth(y) + 0.0015);
}
for (const side of [-1, 1]) {
  const lapel = [[0.069, 1.282], [0.116, 1.269], [0.151, 1.196], [0.113, 1.165], [0.092, 1.23]];
  panel(chest, "Lapel", lapel.map(([x, y]) => [side * x, y]), (y) => chestDepth(y) + 0.005, 0.009);
  stroke(chest, "Zipper", [[0.079, 1.01], [0.11, 1.15], [0.12, 1.18]]
    .map(([x, y]) => [side * x, y, chestDepth(y) + 0.007]), 0.0024);
  stroke(spine, "Zipper", [[side * 0.077, 0.819, 0.137], [side * 0.079, 1.009, 0.143]], 0.0024);
  stroke(spine, "Lapel", [[side * 0.126, 0.908, 0.133], [side * 0.176, 0.937, 0.116]], 0.007);
}
box(spine, "Zipper", [0.015, 0.025, 0.009], [-0.08, 0.819, 0.142]);

for (const [side, sign] of [["Right", -1], ["Left", 1]]) {
  const { shoulder, elbow, hand } = arms[side];
  const thigh = bones.find(({ name }) => name === side + "Thigh");
  const shin = bones.find(({ name }) => name === side + "Shin");
  const foot = bones.find(({ name }) => name === side + "Foot");
  loft(shoulder, "Leather", [[0.969, 0.062, 0.058, 0.061, sign * 0.333],
    [1.038, 0.074, 0.063, 0.07, sign * 0.321], [1.171, 0.083, 0.076, 0.086, sign * 0.282],
    [1.229, 0.08, 0.075, 0.073, sign * 0.257], [1.258, 0.044, 0.045, 0.045, sign * 0.253]]);
  loft(elbow, "Leather", [[0.793, 0.05, 0.048, 0.026, sign * 0.367],
    [0.834, 0.055, 0.054, 0.038, sign * 0.358],
    [0.953, 0.062, 0.062, 0.059, sign * 0.339], [1.027, 0.056, 0.053, 0.051, sign * 0.324]]);
  loft(elbow, "Lapel", [[0.787, 0.051, 0.05, 0.032, sign * 0.368],
    [0.823, 0.052, 0.051, 0.033, sign * 0.362]]);
  loft(hand, "Skin", [[0.691, 0.035, 0.048, 0.003, sign * 0.371],
    [0.722, 0.05, 0.061, 0.015, sign * 0.373], [0.766, 0.046, 0.062, 0.02, sign * 0.372],
    [0.803, 0.038, 0.045, 0.015, sign * 0.366]]);
  facet(hand, "Skin", [sign * 0.337, 0.756, 0.048], [0.024, 0.043, 0.023], [0, 0, sign * 0.23]);

  loft(thigh, "Denim", [[0.413, 0.088, 0.081, 0.064, sign * 0.127],
    [0.48, 0.093, 0.09, 0.068, sign * 0.124], [0.62, 0.104, 0.092, 0.082, sign * 0.114],
    [0.746, 0.11, 0.086, 0.092, sign * 0.108], [0.797, 0.092, 0.086, 0.089, sign * 0.107]]);
  loft(shin, "Denim", [[0.109, 0.072, 0.07, 0.059, sign * 0.141],
    [0.162, 0.077, 0.073, 0.064, sign * 0.137], [0.297, 0.083, 0.068, 0.064, sign * 0.132],
    [0.4, 0.086, 0.077, 0.065, sign * 0.13], [0.467, 0.082, 0.076, 0.062, sign * 0.125]]);
  stroke(shin, "Denim seam", [[sign * 0.21, 0.16, 0.018], [sign * 0.215, 0.296, 0.019],
    [sign * 0.216, 0.397, 0.021]], 0.002);

  const x = sign * 0.144;
  loft(foot, "Sole", [[0, 0.081, 0.19, 0.083, x], [0.014, 0.095, 0.207, 0.087, x],
    [0.037, 0.093, 0.205, 0.085, x]]);
  loft(foot, "Sneaker", [[0.035, 0.087, 0.202, 0.083, x], [0.064, 0.087, 0.2, 0.08, x],
    [0.095, 0.075, 0.158, 0.075, x], [0.135, 0.065, 0.074, 0.068, x]]);
  for (const [y, z] of [[0.089, 0.163], [0.101, 0.145], [0.112, 0.123]]) {
    box(foot, "Laces", [0.076, 0.005, 0.007], [x, y, z]);
  }
}

const materials = [...pieces.keys()].map((name) => palette[name]);
const merged = mergeGeometries([...pieces.values()].map((group) => mergeGeometries(group)), true);
const mesh = new THREE.SkinnedMesh(merged, materials);
mesh.name = "Jensen body";
mesh.add(hips);
model.add(mesh);
model.updateMatrixWorld(true);
mesh.bind(new THREE.Skeleton(bones));
mesh.frustumCulled = false;

const clicker = new THREE.Group();
clicker.name = "Presentation clicker";
clicker.position.set(-0.006, -0.055, 0.056);
clicker.rotation.x = -0.09;
clicker.add(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.093, 0.025), palette.Clicker));
const button = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.014, 0.004), palette["Clicker button"]);
button.position.set(0, 0.028, 0.014);
clicker.add(button);
arms.Right.hand.add(clicker);

function rotation(joint, times, angles) {
  const quaternions = angles.flatMap(([x, y, z]) =>
    new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)).toArray());
  return new THREE.QuaternionKeyframeTrack(joint + ".quaternion", times, quaternions);
}

const rest = [0, 0, 0];
const elbowPose = [-0.94, -0.14, -0.08];
const shoulderPose = [-0.13, 0.02, -0.1];
const wristPose = [-0.08, -0.07, 0.12];
const idle = new THREE.AnimationClip("Keynote Idle", 3, [
  rotation("RightUpperArm", [0, 3], [shoulderPose, shoulderPose]),
  rotation("RightForearm", [0, 1.5, 3], [elbowPose, [-0.9, -0.14, -0.08], elbowPose]),
  rotation("RightHand", [0, 3], [wristPose, wristPose]),
  rotation("Chest", [0, 1.5, 3], [rest, [0.02, 0, 0.017], rest]),
  rotation("Head", [0, 1.5, 3], [[0, 0.07, 0], [-0.02, -0.04, -0.018], [0, 0.07, 0]]),
]);
const click = new THREE.AnimationClip("Press Clicker", 1.4, [
  rotation("RightUpperArm", [0, 0.43, 0.86, 1.4], [shoulderPose, [-0.37, 0.04, -0.13],
    [-0.33, 0.04, -0.13], shoulderPose]),
  rotation("RightForearm", [0, 0.43, 0.86, 1.4], [elbowPose, [-1.2, -0.22, -0.12],
    [-1.09, -0.22, -0.12], elbowPose]),
  rotation("RightHand", [0, 0.49, 0.59, 0.79, 1.4], [wristPose, [-0.21, -0.09, 0.11],
    [0.15, -0.05, 0.11], [-0.1, -0.07, 0.11], wristPose]),
  rotation("Head", [0, 0.5, 0.85, 1.4], [[0, 0.07, 0], [0.19, -0.13, 0], [0.15, -0.13, 0], [0, 0.07, 0]]),
]);
const walkTimes = [0, 0.25, 0.5, 0.75, 1];
const walkTracks = [];
for (const [side, sign] of [["Right", 1], ["Left", -1]]) {
  walkTracks.push(
    rotation(side + "Thigh", walkTimes, [0.46, 0, -0.46, 0, 0.46].map((angle) => [angle * sign, 0, 0])),
    rotation(side + "Shin", walkTimes, (sign === 1 ? [0.11, 0.68, 0.05, 0.24, 0.11] :
      [0.05, 0.24, 0.11, 0.68, 0.05]).map((angle) => [angle, 0, 0])),
    rotation(side + "UpperArm", walkTimes, [-0.29, 0, 0.29, 0, -0.29].map((angle) => [angle * sign, 0, 0])),
  );
}
const walk = new THREE.AnimationClip("Walk In Place", 1, walkTracks);

const binary = await new GLTFExporter().parseAsync(model, {
  binary: true,
  animations: [idle, click, walk],
  trs: true,
});
const destination = new URL("../public/jensen/prime-jensen.glb", import.meta.url);
await mkdir(new URL("./", destination), { recursive: true });
await writeFile(destination, new Uint8Array(binary));
console.log(`Exported ${bones.length} joints, ${Math.round(merged.attributes.position.count / 3)} body triangles and three animations.`);
