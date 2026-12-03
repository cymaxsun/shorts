import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {ctex, rep, rng} from "../../../templates/bridge/paint";

const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

export function overlookPath() {
  return rep(ctex("overlook-path-wear", 512, 768, (g, r) => {
    const shoulder = g.createLinearGradient(0, 0, 512, 0);
    for (const [x, color] of [[0, "#876c51"], [.08, "#b9966d"], [.24, "#d5b286"],
      [.48, "#dec4a1"], [.76, "#d2ae81"], [.92, "#b38e66"], [1, "#876b53"]] as const)
      shoulder.addColorStop(x, color);
    g.fillStyle = shoulder;
    g.fillRect(0, 0, 512, 768);
    for (let i = 0; i < 165; i++) {
      const x = r() * 512, y = r() * 768, w = 10 + r() * 54, h = 4 + r() * 22;
      const stain = g.createRadialGradient(x, y, 0, x, y, w);
      stain.addColorStop(0, i % 3 ? "#8c654324" : "#ffdbb741");
      stain.addColorStop(1, "#b99c7900");
      g.fillStyle = stain;
      g.beginPath();
      g.ellipse(x, y, w, h, -.15, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 540; i++) {
      const x = i % 3 ? (i % 2 ? 1 - r() ** 2 * .29 : r() ** 2 * .29) * 512 : r() * 512;
      const y = r() * 768, size = 1.1 + r() * 4.4;
      g.fillStyle = ["#765a4c60", "#9f795c68", "#efd8ad80", "#fff0ca90"][i % 4];
      g.beginPath();
      g.ellipse(x, y, size, .85 + size * .54, r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
  }), 1, 8);
}

function taperedLimb(root: T.Group, wood: T.Material, points: T.Vector3[], width: number, tip: number) {
  const path = new T.CatmullRomCurve3(points);
  const rows = 12, sides = 10;
  const frames = path.computeFrenetFrames(rows, false);
  const vertices: number[] = [], uvs: number[] = [], triangles: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, p = path.getPointAt(t);
    const radius = T.MathUtils.lerp(width, tip, t ** .68);
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * Math.PI * 2;
      const rough = radius * (1 + .09 * Math.sin(a * 3 + t * 5) + .035 * Math.cos(5 * a));
      const offset = frames.normals[i].clone().multiplyScalar(rough * Math.cos(a))
        .addScaledVector(frames.binormals[i], rough * Math.sin(a));
      vertices.push(p.x + offset.x, p.y + offset.y, p.z + offset.z);
      uvs.push(j / sides, t);
      if (i === rows || j === sides) continue;
      const k = i * (sides + 1) + j, n = k + sides + 1;
      triangles.push(k, k + 1, n, k + 1, n + 1, n);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, wood);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
}

const blossomSkin = () => ctex("overlook-blossom-light", 512, 256, (g, r) => {
  g.fillStyle = "#e9a2b3";
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 125; i++) {
    const x = r() * 512, y = r() * 256, size = 7 + r() * 25;
    for (const lap of [-512, 0, 512]) {
      g.fillStyle = ["#b75d8748", "#f7c6cc68", "#ffdfd86e", "#d981a347"][i % 4];
      g.beginPath();
      g.ellipse(x + lap, y, size, size * .58, .4, 0, Math.PI * 2);
      g.fill();
    }
  }
  for (let i = 0; i < 290; i++) {
    const x = r() * 512, y = r() * 256, size = 1.5 + r() * 3.6, a = r() * 6.28;
    g.fillStyle = ["#f9e2d7", "#f8c9c5", "#cb789c", "#f1a8b3"][i % 4];
    for (let j = 0; j < 5; j++) {
      const angle = a + j * 1.2566;
      g.beginPath();
      g.ellipse(x + Math.cos(angle) * size, y + Math.sin(angle) * size, size, .57 * size, angle, 0, Math.PI * 2);
      g.fill();
    }
  }
});

function canopyGeometry() {
  const geometry = new T.IcosahedronGeometry(1, 6);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
    const r = 1 + .13 * Math.sin(7 * x + 2 * z) * Math.cos(6 * z - y * 4)
      + .07 * Math.cos(10 * y + 4 * x) * Math.sin(11 * z);
    points.setXYZ(i, r * x, r * y, r * z);
  }
  return geometry;
}

export function overlookCherries() {
  const canopy = canopyGeometry();
  const petals = ["#ffded7", "#ffd0d6", "#f2b6cb", "#f8bdca"].map(color =>
    new T.MeshLambertMaterial({color, map: blossomSkin(), emissive: "#91546a", emissiveIntensity: .22}));
  return (parent: T.Group, x: number, z: number, scale: number, profile: number, bark: T.Material) => {
    const root = new T.Group();
    root.position.set(x, 0, z);
    root.scale.setScalar(scale);
    parent.add(root);
    const random = rng(701 + profile * 83);
    const lean = [-.94, .63, -.33][profile];
    const top = [3.04, 3.83, 3.47][profile];
    const fork = v(lean * .25, top * .54, -.04);
    taperedLimb(root, bark, [v(0, -.05, 0), v(.085, .53, -.05), fork, v(lean * .87, top, -.12)], .30, .045);
    for (let i = 0; i < 5; i++) {
      const angle = .64 + i * Math.PI * 2 / 5 + profile * .57;
      const length = (.66 + random() * 1.15) * (profile === 0 ? 1.3 : .94);
      const end = v(lean * .73 + Math.cos(angle) * length,
        top + (random() - .5) * .90 - (i % 2 ? .45 : 0), Math.sin(angle) * length * .73);
      const elbow = fork.clone().lerp(end, .67);
      elbow.y -= .39;
      taperedLimb(root, bark, [fork.clone().add(v(0, (i - 2) * .09, 0)), elbow, end], .113, .022);
      for (let j = 0; j < 5; j++) {
        const cluster = new T.Mesh(canopy, petals[(i + j + profile) % petals.length]);
        cluster.position.copy(end).add(v((random() - .5) * 1.24, .11 + j * .12, (random() - .5) * 1.02));
        const radius = j < 2 ? .52 + random() * .38 : .23 + random() * .35;
        cluster.scale.set(radius * (1.14 + random() * .73), radius * (.61 + random() * .37), radius * (.84 + random() * .46));
        cluster.rotation.set(random() * 2, random() * Math.PI, random() * 2);
        cluster.layers.set(NOINK);
        cluster.castShadow = true;
        root.add(cluster);
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = .4 + i * Math.PI / 2 + profile * .7;
      const run = .32 + random() * .41;
      taperedLimb(root, bark, [v(0, .24, 0), v(Math.cos(a) * .25, .087, Math.sin(a) * .25),
        v(Math.cos(a) * run, -.012, Math.sin(a) * run)], .127, .018);
    }
  };
}

function grassTuft() {
  const blade = new T.BufferGeometry();
  blade.setAttribute("position", new T.Float32BufferAttribute([
    -.020, -.065, 0, .017, -.065, 0, .005, .10, .023,
    -.031, -.063, -.015, -.007, -.063, -.020, -.064, .057, -.031,
    .006, -.067, .018, .032, -.067, .017, .058, .071, .038,
  ], 3));
  blade.computeVertexNormals();
  return blade;
}

export function setPathEdge(root: T.Group) {
  const material = new T.MeshLambertMaterial({color: "#ffffff"});
  const bank = new T.InstancedMesh(new RoundedBoxGeometry(.23, .145, .42, 1, .035), material, 72);
  const groundPetals = new T.InstancedMesh(new T.CircleGeometry(1, 6),
    new T.MeshLambertMaterial({color: "#ffffff", side: T.DoubleSide}), 245);
  const weeds = new T.InstancedMesh(grassTuft(),
    new T.MeshLambertMaterial({color: "#ffffff", side: T.DoubleSide}), 122);
  const dummy = new T.Object3D(), r = rng(741);
  const tint = new T.Color();
  for (let i = 0; i < bank.count; i++) {
    const side = i < 36 ? -1 : 1, z = -16.2 + i % 36 * .438;
    dummy.position.set(side * (2.086 + (r() - .5) * .035), .042 + r() * .029, z + (r() - .5) * .022);
    dummy.rotation.set((r() - .5) * .075, (r() - .5) * .13, (r() - .5) * .069);
    dummy.scale.set(.91 + r() * .16, .85 + r() * .21, .88 + r() * .12);
    dummy.updateMatrix();
    bank.setMatrixAt(i, dummy.matrix);
    bank.setColorAt(i, tint.set(["#8b8274", "#b7a88d", "#8d9189", "#a19580", "#a99d8d"][i % 5]));
  }
  for (let i = 0; i < groundPetals.count; i++) {
    const center = [-12.4, -8.6, -6.1, -4.4, -2.9][i % 5];
    const side = i % 2 ? -1 : 1, x = 2.03 + (r() - .5) * 1.31;
    dummy.position.set(side * x, .018 + r() * .004, center + (r() - .5) * 1.45);
    dummy.rotation.set(-Math.PI / 2, 0, r() * Math.PI);
    const size = .016 + r() * .033;
    dummy.scale.set(size, size * (.34 + r() * .40), 1);
    dummy.updateMatrix();
    groundPetals.setMatrixAt(i, dummy.matrix);
    groundPetals.setColorAt(i, tint.set(["#e6b2aa", "#f7ccba", "#f1bac2", "#ad6e86"][i % 4]));
  }
  for (let i = 0; i < weeds.count; i++) {
    const side = i % 2 ? -1 : 1, z = -15.2 + Math.floor(i / 5) * .55 + r() * .25;
    dummy.position.set(side * (2.25 + r() * .30), .055, z);
    dummy.rotation.set((r() - .5) * .76, r() * Math.PI, (r() - .5) * .86);
    dummy.scale.set(.52 + r() * .63, .46 + r() * .68, .66 + r() * .42);
    dummy.updateMatrix();
    weeds.setMatrixAt(i, dummy.matrix);
    weeds.setColorAt(i, tint.set(["#79804c", "#718350", "#a7a660", "#979554"][i % 4]));
  }
  bank.castShadow = true;
  bank.receiveShadow = true;
  groundPetals.receiveShadow = true;
  weeds.castShadow = true;
  weeds.receiveShadow = true;
  root.add(bank, groundPetals, weeds);
}
