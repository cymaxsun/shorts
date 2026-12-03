import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {ctex} from "../../../templates/bridge/paint";
import {twoTone} from "../../../templates/bridge/shade";
import {evalEase} from "../../lib/camera";
import {enamelToon, placeMesh, rbox, type XYZ} from "../../lib/smooth3d";

export const mix = THREE.MathUtils.lerp;
export const clamp = THREE.MathUtils.clamp;
export const ease = (t: number, a: number, b: number) => evalEase((t - a) / (b - a));

export function group(parent: THREE.Object3D, at: XYZ = [0, 0, 0]) {
  const node = new THREE.Group();
  node.position.set(...at);
  parent.add(node);
  return node;
}

const ball = new THREE.SphereGeometry(1, 28, 18);
export function oval(parent: THREE.Object3D, at: XYZ, radii: XYZ, material: THREE.Material, cast = true) {
  const mesh = placeMesh(parent, ball, material, at, cast);
  mesh.scale.set(...radii);
  return mesh;
}

export function rod(parent: THREE.Object3D, a: XYZ, b: XYZ, radius: number, mat: THREE.Material, cast = true) {
  const start = new THREE.Vector3(...a);
  const delta = new THREE.Vector3(...b).sub(start);
  const at = start.addScaledVector(delta, .5).toArray();
  const mesh = placeMesh(parent, new THREE.CylinderGeometry(radius, radius, delta.length(), 12), mat, at, cast);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  return mesh;
}

type Instance = {at: XYZ; scale?: XYZ; yaw?: number; color?: string};

export function instances(
  parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material,
  placements: readonly Instance[], cast = false,
) {
  const batch = new THREE.InstancedMesh(geo, mat, placements.length);
  const marker = new THREE.Object3D();
  const unit: XYZ = [1, 1, 1];
  for (const [index, {at, scale = unit, yaw = 0, color}] of placements.entries()) {
    marker.position.set(...at);
    marker.scale.set(...scale);
    marker.rotation.y = yaw;
    marker.updateMatrix();
    batch.setMatrixAt(index, marker.matrix);
    if (color) batch.setColorAt(index, new THREE.Color(color));
  }
  batch.castShadow = cast;
  batch.receiveShadow = true;
  parent.add(batch);
  return batch;
}

export function slats(parent: THREE.Object3D, size: XYZ, at: XYZ[], mat: THREE.Material, radius = .016) {
  return instances(parent, new RoundedBoxGeometry(...size, 2, radius), mat, at.map((p) => ({at: p})));
}

export function paint(
  key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, rand: () => number) => void,
  sheen = 17,
) {
  const map = ctex(`beak_${key}`, w, h, draw);
  map.anisotropy = 8;
  return twoTone(new THREE.MeshPhongMaterial({map, specular: "#c3d6dd", shininess: sheen}));
}

export function glaze(parent: THREE.Object3D, at: XYZ, color: string, radius: number, kind: "plate" | "cup") {
  const shape: [number, number][] = kind === "plate"
    ? [[.001, 0], [.48, 0], [.59, .035], [.76, .09], [.93, .23], [1, .29], [1, .32],
      [.96, .34], [.90, .28], [.71, .17], [.51, .115], [.001, .111]]
    : [[.001, 0], [.73, 0], [.80, .05], [.93, .78], [1, 1.33], [.93, 1.35],
      [.85, 1.25], [.78, .67], [.64, .13], [.001, .13]];
  const geo = new THREE.LatheGeometry(shape.map(([x, y]) => new THREE.Vector2(x * radius, y * radius)), 44);
  return placeMesh(parent, geo, enamelToon(color, 57, "#fff6e0"), at);
}

// Sections are measured along X. The texture wraps once around each section.
type Profile = [x: number, centerY: number, radiusY: number, radiusZ: number];

export function loft(sections: readonly Profile[], lengthSegments = 68, sides = 48) {
  const vertical = new THREE.CatmullRomCurve3(sections.map(([x, y, r]) => new THREE.Vector3(x, y, r)));
  const horizontal = new THREE.CatmullRomCurve3(sections.map(([x, , , r]) => new THREE.Vector3(x, r, 0)));
  const first = sections[0][0];
  const length = sections[sections.length - 1][0] - first;
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const span = sides + 1;
  const v = new THREE.Vector3();
  const h = new THREE.Vector3();
  for (let row = 0; row <= lengthSegments; row++) {
    vertical.getPoint(row / lengthSegments, v);
    horizontal.getPoint(row / lengthSegments, h);
    for (let side = 0; side <= sides; side++) {
      const u = side / sides;
      const angle = (u - .25) * 2 * Math.PI;
      positions.push(v.x, v.y + Math.sin(angle) * Math.max(.001, v.z), Math.cos(angle) * Math.max(.001, h.y));
      uvs.push((v.x - first) / length, u);
      if (row < lengthSegments && side < sides) {
        const a = row * span + side;
        indices.push(a, a + span, a + 1, a + 1, a + span, a + span + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // Weld each UV seam's normal while preserving both texture coordinates.
  const normal = geometry.getAttribute("normal");
  for (let row = 0; row <= lengthSegments; row++) {
    const a = row * span;
    const b = a + sides;
    v.fromBufferAttribute(normal, a).add(h.fromBufferAttribute(normal, b)).normalize();
    normal.setXYZ(a, v.x, v.y, v.z);
    normal.setXYZ(b, v.x, v.y, v.z);
  }
  return geometry;
}

export function picture(parent: THREE.Object3D, size: [number, number], at: XYZ, material: THREE.Material) {
  return placeMesh(parent, new THREE.PlaneGeometry(...size), material, at, false);
}

export function framePicture(
  parent: THREE.Object3D, size: [number, number], at: XYZ, art: THREE.Material, border: THREE.Material,
) {
  const frame = group(parent, at);
  rbox(frame, [size[0] + .056, size[1] + .056, .043], [0, 0, 0], border, .015);
  picture(frame, size, [0, 0, .024], art);
  return frame;
}
