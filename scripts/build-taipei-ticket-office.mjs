import {writeFile} from "node:fs/promises";
import * as THREE from "three";
import {GLTFExporter} from "three/addons/exporters/GLTFExporter.js";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};

const office = new THREE.Group();
office.name = "Street ticket office";
const materials = new Map(Object.entries({
  Terrazzo: ["#c5b392", 0.78, 0.03],
  Enamel: ["#265e53", 0.44, 0.24],
  Steel: ["#22363a", 0.32, 0.61],
  Brass: ["#bc8643", 0.38, 0.58],
  Timber: ["#7f593c", 0.62, 0.05],
  Cream: ["#e5cfa0", 0.59, 0.03],
  Rubber: ["#192d2e", 0.80, 0],
  Paper: ["#fff2ce", 0.89, 0],
  Screen: ["#9fdbb6", 0.37, 0.05],
}).map(([name, [color, roughness, metalness]]) => [name,
  new THREE.MeshStandardMaterial({name, color, roughness, metalness,
    emissive: name === "Screen" ? "#84bfa0" : "#000000", emissiveIntensity: 0.66}),
]));
const pieces = new Map();

function add(material, geometry, at, rotation = [0, 0, 0]) {
  const transform = new THREE.Matrix4().compose(new THREE.Vector3(...at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), new THREE.Vector3(1, 1, 1));
  geometry.applyMatrix4(transform);
  const triangles = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!pieces.has(material)) pieces.set(material, []);
  pieces.get(material).push(triangles);
}
function panel(material, size, at, radius = 0.022, rotation) {
  add(material, new RoundedBoxGeometry(...size, 1, radius), at, rotation);
}
function pin(material, radius, length, at, rotation) {
  add(material, new THREE.CylinderGeometry(radius, radius, length, 12), at, rotation);
}

// The service window is a true opening between the sill and lintel.
panel("Terrazzo", [3.38, 0.14, 2.14], [0, 0.07, 0], 0.032);
panel("Terrazzo", [3.11, 0.94, 0.16], [0, 0.60, 0.93]);
panel("Terrazzo", [3.08, 2.41, 0.14], [0, 1.325, -0.89]);
for (const side of [-1, 1]) {
  const x = side * 1.46;
  panel("Terrazzo", [0.16, 0.97, 1.79], [x, 0.625, 0]);
  panel("Terrazzo", [0.16, 1.40, 1.13], [x, 1.80, -0.34]);
  panel("Timber", [0.17, 0.12, 0.68], [x, 1.12, 0.54]);
  panel("Steel", [0.14, 0.10, 0.69], [x, 2.24, 0.55]);
  for (const z of [0.23, 0.54, 0.86]) panel("Steel", [0.12, 1.12, 0.049], [x, 1.69, z]);
  panel("Steel", [0.09, 1.24, 0.12], [1.35 * side, 1.69, 0.94]);
  panel("Brass", [0.055, 1.26, 0.049], [1.40 * side, 1.70, 1.005]);
  panel("Enamel", [0.92, 0.60, 0.032], [0.98 * side, 0.64, 1.018]);
  for (let i = 0; i < 5; i++) panel("Steel", [0.72, 0.018, 0.020], [0.98 * side, 0.51 + 0.053 * i, 1.043], 0.006);
}
panel("Steel", [3.02, 0.085, 0.10], [0, 2.23, 0.93]);
panel("Steel", [0.056, 1.09, 0.058], [0, 1.67, 0.89]);
panel("Timber", [3.17, 0.098, 0.51], [0, 1.09, 0.94], 0.04);
panel("Brass", [3.13, 0.024, 0.044], [0, 1.09, 1.201], 0.012);
panel("Enamel", [3.25, 0.45, 1.94], [0, 2.52, 0], 0.034);
panel("Steel", [3.46, 0.084, 2.18], [0, 2.778, 0.035], 0.036);

// Standing-seam canopy swept down over the counter and rounded underneath.
const profile = new THREE.Shape();
profile.moveTo(-1.04, 2.79);
profile.lineTo(-0.97, 2.90);
profile.bezierCurveTo(-0.37, 3.12, 0.74, 3.11, 1.49, 2.90);
profile.quadraticCurveTo(1.56, 2.86, 1.50, 2.77);
profile.bezierCurveTo(0.81, 2.97, -0.39, 2.99, -1.04, 2.79);
const canopy = new THREE.ExtrudeGeometry(profile, {depth: 3.45, bevelEnabled: false, curveSegments: 22});
canopy.rotateY(-Math.PI / 2);
add("Enamel", canopy, [1.725, 0, 0]);
for (const x of [-1.39, -0.92, -0.46, 0, 0.46, 0.92, 1.39]) {
  const seam = new THREE.CubicBezierCurve3(new THREE.Vector3(x, 2.896, -0.96),
    new THREE.Vector3(x, 3.132, -0.37), new THREE.Vector3(x, 3.125, 0.74), new THREE.Vector3(x, 2.912, 1.50));
  add("Steel", new THREE.TubeGeometry(seam, 14, 0.012, 6, false), [0, 0, 0]);
}
panel("Brass", [3.47, 0.041, 0.058], [0, 2.808, 1.507], 0.015);
panel("Cream", [2.32, 0.049, 0.16], [0, 2.29, 0.62]);
panel("Cream", [2.80, 0.021, 0.046], [0, 2.405, 1.001], 0.009);

// Staff side. Keep the left half open for the clerk and the transaction.
panel("Timber", [2.72, 0.074, 0.40], [0, 0.92, -0.60]);
panel("Timber", [2.72, 0.061, 0.34], [0, 1.63, -0.68]);
panel("Cream", [0.59, 0.70, 0.029], [-0.63, 1.49, -0.809]);
for (const x of [-0.16, 0.07, 0.31, 0.46, 0.69, 0.87]) {
  panel("Paper", [0.16, 0.20 + Math.abs(Math.sin(x * 32)) * 0.14, 0.13], [x, 1.77, -0.57], 0.012);
}
panel("Rubber", [0.31, 0.045, 0.26], [0.79, 1.17, 0.91]);
panel("Steel", [0.25, 0.15, 0.14], [0.79, 1.26, 0.86], 0.033, [-0.29, 0, 0]);
panel("Screen", [0.19, 0.091, 0.018], [0.79, 1.276, 0.938], 0.009, [-0.29, 0, 0]);
for (let row = 0; row < 3; row++) {
  for (let col = 0; col < 4; col++) panel("Cream", [0.034, 0.013, 0.019],
    [0.723 + col * 0.043, 1.20, 0.974 + row * 0.029], 0.005);
}
panel("Steel", [0.25, 0.12, 0.21], [0.43, 1.20, 0.87], 0.024);
panel("Paper", [0.11, 0.013, 0.11], [0.43, 1.267, 0.94], 0.004, [0.12, 0, 0]);
pin("Paper", 0.065, 0.090, [1.10, 1.215, 0.84], [0, 0, Math.PI / 2]);
pin("Rubber", 0.025, 0.093, [1.10, 1.215, 0.84], [0, 0, Math.PI / 2]);

for (const [name, geometries] of pieces) {
  const mesh = new THREE.Mesh(mergeGeometries(geometries), materials.get(name));
  mesh.name = name;
  office.add(mesh);
}

const glb = await new GLTFExporter().parseAsync(office, {binary: true});
await writeFile(new URL("../public/taipei-101-damper/street/ticket-office.glb", import.meta.url), Buffer.from(glb));
