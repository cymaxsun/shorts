import * as THREE from "three";
import {
  addPuffyCloud, brickWallMat, buildSmoothBush, buildSmoothTree, enamelToon, matteToon,
  placeMesh, rbox, woodPlankMat, type XYZ,
} from "../../lib/smooth3d";
import {ComicParticles, ImpactRing} from "../../lib/vfx";
import {StickActor} from "../../lib/stick2d";
import {clamp, ease, group, instances, mix, oval, paint, picture, rod, slats} from "./geometry";
import {bossSpec} from "./interiors";
import {buildTrack, buildTrain} from "./train";

export const EXIT = 0;
export const ENTRANCE = -23.8;
export const ARCH_RADIUS = 1.39;
export const ARCH_SPRING = 1.26;
const HOUSE: XYZ = [6.7, .014, -4.25];

const archPoint = (a: number, r: number) => new THREE.Vector2(Math.cos(a) * r, ARCH_SPRING + Math.sin(a) * r);

function archStone(a: number, b: number, inner: number, outer: number) {
  const shape = new THREE.Shape();
  const arc = (start: number, end: number, radius: number, first = false) => {
    for (let j = 0; j <= 5; j++) {
      const p = archPoint(mix(start, end, j / 5), radius);
      if (first && j === 0) shape.moveTo(p.x, p.y);
      else shape.lineTo(p.x, p.y);
    }
  };
  arc(a, b, outer, true);
  arc(b, a, inner);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {depth: .26, bevelSize: .022, bevelThickness: .016, bevelSegments: 2});
}

export function portal(parent: THREE.Group, at: XYZ, yaw: number) {
  const root = group(parent, at);
  root.rotation.y = yaw;
  const concrete = matteToon("#868e96");
  const trim = matteToon("#9a9d9c");
  const shadow = matteToon("#585d69");
  const palette = ["#a4a8aa", "#9ca3a8", "#adb0ac", "#929ca5", "#a8afae"].map((c) => matteToon(c));
  const inner = ARCH_RADIUS;
  const outer = inner + .315;
  for (let i = 0; i < 13; i++) {
    const a = i * Math.PI / 13 + .007;
    const b = (i + 1) * Math.PI / 13 - .007;
    placeMesh(root, archStone(a, b, inner, outer), palette[i % palette.length], [0, 0, 0]);
  }
  for (const sign of [-1, 1]) {
    rbox(root, [.319, ARCH_SPRING, .297], [sign * (inner + .159), ARCH_SPRING / 2, .132], concrete, .024);
    for (let j = 0; j < 4; j++) {
      rbox(root, [.321, .014, .016], [sign * (inner + .16), .18 + .27 * j, .285], shadow, .004);
    }
    rbox(root, [.48, .18, .43], [sign * (inner + .165), .11, .14], trim, .027);
    rbox(root, [1.85, .64, .34], [sign * 2.58, .34, -.019], concrete, .029);
    rbox(root, [1.89, .083, .40], [sign * 2.58, .69, -.019], trim, .027);
    for (let j = 0; j < 5; j++) {
      rbox(root, [.013, .49, .014], [sign * (1.99 + j * .28), .347, .156], shadow, .004);
    }
  }
  const marker = paint("tunnel_sign", 512, 128, (g) => {
    g.fillStyle = "#2b5356";
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = "#c9ccac";
    g.lineWidth = 6;
    g.strokeRect(11, 11, 490, 106);
    g.font = "bold 57px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#ebedd8";
    g.fillText("山 陽 新 幹 線", 256, 66);
  });
  rbox(root, [.70, .174, .047], [0, 2.83, .285], shadow, .017);
  picture(root, [.65, .148], [0, 2.83, .31], marker);
  return root;
}

export function liner(
  parent: THREE.Object3D, from: number, to: number, nearSide = true,
  mat: THREE.Material = matteToon("#474a58"),
) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const segments = nearSide ? 48 : 26;
  const start = nearSide ? 0 : Math.PI * .44;
  for (let i = 0; i <= segments; i++) {
    const p = archPoint(mix(start, Math.PI, i / segments), ARCH_RADIUS);
    for (const x of [from, to]) {
      positions.push(x, p.y, p.x);
      uvs.push(x === from ? 0 : 1, i / segments);
    }
    if (i < segments) {
      const j = i * 2;
      indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  mat.side = THREE.DoubleSide;
  placeMesh(parent, geo, mat, [0, 0, 0], false);
  rbox(parent, [to - from, ARCH_SPRING, .071], [(from + to) / 2, ARCH_SPRING / 2, -ARCH_RADIUS], mat, .025, 2, false);
  if (nearSide) rbox(parent, [to - from, ARCH_SPRING, .071], [(from + to) / 2, ARCH_SPRING / 2, ARCH_RADIUS], mat, .025, 2, false);
}

function mountain(parent: THREE.Group) {
  const green = new THREE.Color("#67964b");
  const moss = new THREE.Color("#326b59");
  const dry = new THREE.Color("#8da75c");
  const rock = new THREE.Color("#7d867e");
  const cross = (x: number, z: number) => {
    const arch = 3.14 * Math.exp(-((z / 4.0) ** 2));
    const taper = Math.sin(Math.PI * clamp((x - ENTRANCE) / -ENTRANCE, 0, 1)) ** .63;
    const spine = 6.9 * Math.exp(-(((z + 3.2) / 7.9) ** 2)) + 3.0 * Math.exp(-(((z - 5.0) / 7) ** 2));
    const texture = Math.sin(x * .64 + z * .6) * .32 + Math.cos(x * .28 - z * 1.3) * .20;
    return .025 + arch + (spine + texture) * taper;
  };
  const hill = new THREE.PlaneGeometry(-ENTRANCE, 40, 80, 112);
  hill.rotateX(-Math.PI / 2);
  hill.translate(ENTRANCE / 2, 0, -2);
  const p = hill.getAttribute("position");
  const colours: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    p.setY(i, cross(x, z));
    const bands = .53 + Math.sin(x * .37 + z * .51) * .27 + Math.cos(z * 1.1 - x * .8) * .118;
    c.copy(green).lerp(moss, bands).lerp(dry, Math.max(0, Math.cos(x * .42 + z * .75) * .21));
    if (Math.abs(z) < 3.3) c.lerp(rock, .54 * (1 - Math.sin(Math.PI * (x - ENTRANCE) / -ENTRANCE)));
    colours.push(c.r, c.g, c.b);
  }
  hill.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  hill.computeVertexNormals();
  const hillMat = matteToon("#ffffff");
  hillMat.vertexColors = true;
  placeMesh(parent, hill, hillMat, [0, 0, 0]);

  for (const x of [EXIT, ENTRANCE]) {
    const front = new THREE.Shape();
    for (let i = 0; i <= 180; i++) {
      const z = -19.5 + i * 39 / 180;
      const y = cross(x, z);
      if (i === 0) front.moveTo(z, y);
      else front.lineTo(z, y);
    }
    front.lineTo(19.5, 0);
    front.lineTo(ARCH_RADIUS, 0);
    for (let i = 0; i <= 36; i++) {
      const p = archPoint(i * Math.PI / 36, ARCH_RADIUS);
      front.lineTo(p.x, p.y);
    }
    front.lineTo(-ARCH_RADIUS, 0);
    front.lineTo(-19.5, 0);
    front.closePath();
    const shale = paint("rock_wall", 1024, 512, (g, rand) => {
      g.fillStyle = "#667972";
      g.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 340; i++) {
        const x = rand() * 1024;
        const y = rand() * 512;
        g.fillStyle = i % 2 ? "#b5ac943e" : "#4e5b6266";
        g.beginPath();
        g.ellipse(x, y, 12 + rand() * 210, 2 + rand() * 8, -.14, 0, 7);
        g.fill();
      }
    });
    const face = new THREE.ShapeGeometry(front);
    const uv = face.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 19.5) / 39, uv.getY(i) / 3.3);
    const mesh = placeMesh(parent, face, shale, [x, 0, 0], false);
    mesh.rotation.y = x === EXIT ? Math.PI / 2 : -Math.PI / 2;
  }

  const trees: {at: XYZ; scale: XYZ; color: string}[] = [];
  for (let i = 0; i < 260; i++) {
    const x = ENTRANCE + .95 + (i * 2.139337 % 21.8);
    const z = -17.5 + (i * 3.37612 % 34.6);
    const y = cross(x, z);
    if (y < .69 || (Math.abs(z) < 2.2 && (x < ENTRANCE + 1.6 || x > -2))) continue;
    const w = .23 + .25 * (Math.sin(i * 2.58) + 1) / 2;
    const h = .42 + .54 * (Math.cos(i * 7.7) + 1) / 2;
    trees.push({at: [x, y + h * .55, z], scale: [w, h, w * .9], color: ["#234f46", "#397448", "#4f8750", "#70994d", "#547150"][i % 5]});
  }
  instances(parent, new THREE.SphereGeometry(1, 14, 10), matteToon("#ffffff"), trees);
}

function scenery(parent: THREE.Group) {
  const meadow = paint("meadow", 512, 512, (g, rand) => {
    g.fillStyle = "#72934c";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1850; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      g.globalAlpha = .16 + rand() * .18;
      g.fillStyle = ["#536b3f", "#a1ad56", "#2d6f51", "#b2ae63"][i % 4];
      g.beginPath();
      g.ellipse(x, y, 2 + rand() * 10, 1 + rand() * 3, -.2, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }, 4);
  if (meadow.map) {
    meadow.map = meadow.map.clone();
    meadow.map.wrapS = meadow.map.wrapT = THREE.RepeatWrapping;
    meadow.map.repeat.set(16, 16);
  }
  rbox(parent, [210, .27, 140], [-3, -.16, 0], meadow, .09, 2, false);
  const ridges = [
    [-72, -2.8, -60, 46, 26, 19, "#638b94"],
    [-20, -5, -69, 48, 30, 21, "#557d89"],
    [30, -5, -59, 42, 26, 22, "#608c95"],
    [58, -2, -49, 38, 22, 17, "#6e9c97"],
    [-48, -2, -35, 30, 20.1, 13, "#427665"],
    [33, -2, -35, 28, 13.5, 12, "#497854"],
    [5, -2, -26, 14, 13, 11, "#508263"],
    [53, -2, 20, 18, 9, 11, "#6e9c61"],
    [-49, -2, 15, 12, 9, 18, "#659548"],
  ] as const;
  for (const [x, y, z, rx, ry, rz, color] of ridges) {
    const hill = oval(parent, [x, y, z], [rx, ry, rz], matteToon(color), false);
    hill.rotation.z = Math.sin(x) * .2;
  }
  [[-48, 24, -52], [-23, 27, -63], [2, 23, -47], [29, 22, -55], [55, 32, -72], [-68, 29, -75]].forEach(([x, y, z], i) => {
    addPuffyCloud(parent, [x, y, z], 2.4 + (i % 3) * .45);
  });

  const row = paint("rice_rows", 512, 512, (g, random) => {
    g.fillStyle = "#8b9a48";
    g.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 21; j++) {
      g.fillStyle = "#577341";
      g.fillRect(j * 25, 0, 7, 512);
      for (let i = 0; i < 32; i++) {
        const x = j * 25 + random() * 14;
        const y = (i * 16 + random() * 7) % 512;
        g.fillStyle = ["#c9b651", "#a5aa43", "#bdb652"][i % 3];
        g.fillRect(x, y, 9, 15);
        g.fillStyle = "#dde68277";
        g.fillRect(x + 1, y, 3, 12);
      }
    }
  }, 6);
  const berm = matteToon("#819d52");
  for (const [start, count] of [[3.5, 17], [-51, 9]]) {
    for (let i = 0; i < count; i++) {
      const x = start + (i % 5) * 7.65;
      const terrace = Math.floor(i / 5);
      const z = -7.12 - terrace * 4.5;
      rbox(parent, [7.52, .16, 4.36], [x, .039 + terrace * .17, z], berm, .067, 2, false);
      const field = picture(parent, [7.36, 4.19], [x, .12 + terrace * .17, z], row);
      field.rotation.x = -Math.PI / 2;
    }
  }
  const path = matteToon("#b7a780");
  rbox(parent, [38, .035, 2.7], [9, -.005, -3.92], path, .014, 2, false);
  rbox(parent, [34, .04, 1.22], [9, .011, 3.0], matteToon("#a9a883"), .014, 2, false);

  const poles = matteToon("#698179");
  const wire = matteToon("#394652");
  for (const x of [-43, -36, -29, 2.85, 10.5, 18.1, 25.8, 33.5, 41.2, 48.9, 56.6]) {
    rbox(parent, [.28, .14, .30], [x, .05, -1.54], matteToon("#969c90"), .035);
    rbox(parent, [.11, 3.55, .12], [x, 1.8, -1.54], poles, .027, 2);
    rod(parent, [x, 3.33, -1.55], [x, 3.10, .49], .04, poles);
    rod(parent, [x, 2.56, -1.55], [x, 3.18, -.16], .028, poles);
    for (const z of [-.39, .39]) rod(parent, [x, 3.14, z], [x, 2.86, z], .023, wire, false);
  }
  for (const z of [-.39, .39]) {
    rod(parent, [-54, 2.86, z], [63, 2.86, z], .014, wire, false);
    rod(parent, [-54, 3.11, z], [63, 3.11, z], .011, wire, false);
  }

  for (const [x, z, h, seed] of [[2.9, -3.4, 2.9, 8], [9.1, -6.9, 3.5, 14], [12.4, -4.9, 3.2, 20],
    [-2.2, -4.7, 2.6, 28], [1.7, -4.4, 2.9, 32], [-27.6, -2.9, 3.8, 2], [-30.5, -9.1, 4.7, 5],
    [-34, 5.7, 3.9, 13], [-34.6, -4.6, 3.2, 22], [-39.0, -6.3, 3.8, 17], [-41.4, -4.9, 3.5, 36],
    [18.4, -6.8, 3.1, 21], [24.1, -4.9, 3.2, 30], [27.2, -5.2, 3.4, 18], [38.04, -5.4, 4.2, 13],
    [42.8, -4.3, 3.4, 29], [47.3, -6.7, 5.6, 24], [8.4, 5, 2.7, 19]]) {
    buildSmoothTree(parent, [x, .015, z], h, seed);
    buildSmoothBush(parent, [x + .58, .013, z + .1], h * .26, seed);
  }
  const fence = matteToon("#8f9281");
  const stakes = Array.from({length: 21}, (_, i): XYZ => [1.75 + i * .50, .35, 1.53]);
  slats(parent, [.065, .73, .071], stakes, fence, .014);
  for (const y of [.24, .62]) rbox(parent, [10.24, .05, .055], [6.74, y, 1.53], fence, .016);
}

function roof(parent: THREE.Group, w: number, d: number, y: number) {
  const tiles = paint("kawara", 512, 512, (g, rand) => {
    g.fillStyle = "#3d536a";
    g.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 10; j++) {
      for (let i = -1; i < 25; i++) {
        const x = i * 22 + (j % 2 ? 11 : 0);
        const y = j * 52;
        g.fillStyle = "#223145";
        g.fillRect(x, y, 21, 51);
        const grad = g.createLinearGradient(x, 0, x + 17, 0);
        grad.addColorStop(0, "#27384a");
        grad.addColorStop(.37, i % 4 ? "#617488" : "#708495");
        grad.addColorStop(1, "#3b4b61");
        g.fillStyle = grad;
        g.beginPath();
        g.roundRect(x + 2, y + 2, 18, 49, 6);
        g.fill();
        g.fillStyle = "#b2bfca65";
        g.fillRect(x + 7, y + 6, 2, 25 + rand() * 15);
      }
    }
  }, 48);
  tiles.side = THREE.DoubleSide;
  const ends = matteToon("#3c4b5b");
  const radius = d / 2 + .24;
  for (const sign of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(w + .48, radius, 30, 18);
    const pos = geo.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const u = clamp((pos.getY(i) + radius / 2) / radius, 0, 1);
      pos.setXYZ(i, pos.getX(i) * (1 + .025 * u), y + .65 * (1 - u) ** 1.55 - .05 * Math.sin(u * Math.PI), sign * u * radius);
    }
    geo.computeVertexNormals();
    placeMesh(parent, geo, tiles, [0, 0, 0]);
    rod(parent, [-w / 2 - .28, y, sign * radius], [w / 2 + .28, y, sign * radius], .055, ends);
  }
  rod(parent, [-w / 2 - .29, y + .676, 0], [w / 2 + .29, y + .676, 0], .083, ends);
  for (const s of [-1, 1]) {
    oval(parent, [s * (w / 2 + .296), y + .676, 0], [.063, .096, .096], ends);
    const gable = new THREE.Shape();
    gable.moveTo(-radius + .15, y);
    gable.lineTo(0, y + .64);
    gable.lineTo(radius - .15, y);
    gable.closePath();
    const face = placeMesh(parent, new THREE.ShapeGeometry(gable), ends, [s * w / 2, 0, 0]);
    face.rotation.y = s * Math.PI / 2;
  }
}

function house(parent: THREE.Group, at: XYZ, variant = false) {
  const root = group(parent, at);
  const w = variant ? 2.24 : 3.02;
  const d = variant ? 1.65 : 2.07;
  const wood = woodPlankMat("cottage", ["#8b6251", "#97745a", "#886456", "#946e54"], 2, 1);
  const plaster = matteToon(variant ? "#e1ba8a" : "#ddd2ad");
  const sash = matteToon("#604e43");
  const glass = enamelToon("#6c9caa", 73, "#d5fbfd");
  const porch = brickWallMat("cottage_base", ["#777b7a", "#9c948b", "#86847d"], "#595c64", 4, 1);
  rbox(root, [w + .15, .18, d + .13], [0, .095, 0], porch, .047);
  rbox(root, [w, 1.65, d], [0, .95, 0], plaster, .045);
  rbox(root, [w + .022, .54, d + .031], [0, .398, 0], wood, .027);
  for (const x of [-w / 2 + .071, w / 2 - .071]) rbox(root, [.136, 1.57, d + .065], [x, .99, 0], sash, .017);
  rbox(root, [w + .103, .133, d + .079], [0, 1.64, 0], sash, .024);
  roof(root, w, d, 1.76);

  const windows = group(root, [-.47, 1.10, d / 2 + .026]);
  rbox(windows, [1.0, .72, .065], [0, 0, 0], sash, .028);
  rbox(windows, [.89, .61, .03], [0, 0, .048], glass, .018);
  slats(windows, [.035, .626, .051], [-.29, 0, .29].map((x) => [x, 0, .07]), sash, .008);
  rbox(windows, [.90, .035, .05], [0, 0, .071], sash, .008);
  rbox(windows, [1.14, .077, .151], [0, -.365, .029], wood, .022);
  const door = group(root, [w * .28, .83, d / 2 + .05]);
  rbox(door, [.64, 1.23, .088], [0, 0, 0], sash, .026);
  rbox(door, [.52, 1.11, .064], [0, 0, .052], wood, .02);
  rbox(door, [.42, .58, .014], [0, .18, .09], enamelToon("#d8bf91", 19), .009);
  slats(door, [.017, .575, .026], [-.128, 0, .128].map((x) => [x, .18, .107]), sash, .005);
  rbox(door, [.42, .026, .028], [0, .155, .107], sash, .007);
  rbox(door, [.052, .09, .032], [.155, -.20, .09], enamelToon("#aa9162"), .009);
  rbox(root, [.96, .127, .47], [w * .28, .09, d / 2 + .19], porch, .033);
  if (!variant) {
    rbox(root, [.24, .26, .27], [w * .43, 1.41, d / 2 + .16], enamelToon("#cd844b"), .063);
    rbox(root, [.15, .13, .028], [w * .43, 1.4, d / 2 + .305], enamelToon("#f8da9a"), .018);
  }
  return {root, windows};
}

export class Countryside {
  readonly root: THREE.Group;
  readonly blunt: THREE.Group;
  readonly pointed: THREE.Group;
  readonly house;
  private readonly exitRing;
  private readonly exitDust;
  private readonly resident;
  private readonly neighbor;
  private readonly boss;
  private readonly trialBaffles;

  constructor(parent: THREE.Group) {
    this.root = group(parent);
    scenery(this.root);
    mountain(this.root);
    liner(this.root, ENTRANCE, EXIT);
    portal(this.root, [EXIT, 0, 0], Math.PI / 2);
    portal(this.root, [ENTRANCE, 0, 0], -Math.PI / 2);
    buildTrack(this.root, -54, 64);
    this.blunt = buildTrain(this.root, false, 4);
    this.pointed = buildTrain(this.root, true, 4);
    this.house = house(this.root, HOUSE);
    house(this.root, [11.0, .01, -6.25], true).root.rotation.y = .16;
    house(this.root, [15.45, .01, -7.32], true).root.rotation.y = -.18;
    house(this.root, [-35.2, .01, -6.61], true).root.rotation.y = -.11;
    house(this.root, [32.5, .01, -5.37], true).root.rotation.y = -.14;
    house(this.root, [39.7, .01, -6.94], true).root.rotation.y = .21;
    buildSmoothBush(this.root, [5.00, .013, -3.38], .62, 7);
    this.trialBaffles = group(this.root, [ENTRANCE - .40, 0, -.02]);
    for (const x of [-.08, -.46, -.84]) {
      rbox(this.trialBaffles, [.18, .24, 3.03], [x, 2.80, 0], matteToon("#7e8d92"), .052);
      for (const z of [-1.53, 1.53]) rbox(this.trialBaffles, [.19, 2.83, .24], [x, 1.40, z], matteToon("#687a83"), .048);
    }
    this.exitRing = new ImpactRing(this.root, "#f5e1bd");
    this.exitDust = new ComicParticles(this.root, "dust", 12, .42, 31);

    this.resident = new StickActor({
      seed: 48, outfit: {style: "sweater", primary: "#dc8a48", secondary: "#7e5937"},
      headgear: {hair: "bun", hairColor: "#3a2b42", hairClip: "#e0aa6d"},
    }, {scale: .98});
    this.neighbor = new StickActor({
      seed: 29, build: "tall", outfit: {style: "overalls", primary: "#60a08d", secondary: "#336184"},
      headgear: {hair: "parted", hairColor: "#584353", hat: "boater", hatColor: "#b5a066", hatBand: "#6a584b"},
      mustache: "bushy",
    }, {scale: 1.03});
    this.boss = new StickActor(bossSpec, {scale: 1.08});
    this.root.add(this.resident.root, this.neighbor.root, this.boss.root);
  }

  animate(cam: THREE.PerspectiveCamera, time: number, action: {
    legacyX?: number; beakX?: number; boomAge?: number; crowdAge?: number; baffles?: boolean;
  }) {
    this.blunt.visible = action.legacyX !== undefined;
    this.blunt.position.x = action.legacyX ?? ENTRANCE;
    this.pointed.visible = action.beakX !== undefined;
    this.pointed.position.x = action.beakX ?? ENTRANCE;
    this.trialBaffles.visible = action.baffles ?? false;

    const age = action.boomAge ?? -10;
    const delay = age - .50;
    const shake = delay > 0 ? Math.sin(delay * 93) * Math.exp(-delay * 5.3) : 0;
    this.house.root.position.x = HOUSE[0] + .08 * shake;
    this.house.root.rotation.z = .024 * shake;
    this.house.windows.rotation.y = .15 * shake;
    this.exitRing.update(cam, [Math.max(0, age) * 3.6, 1.36, 0], age, .56, 3.64);
    this.exitRing.mesh.rotation.set(0, Math.PI / 2, 0);
    this.exitDust.update(cam, [.20, .38, .34], age, {life: .69, spread: 3.1, rise: 1.0, gravity: 2.7});

    const crowdAge = action.crowdAge;
    this.resident.root.visible = crowdAge !== undefined;
    this.neighbor.root.visible = crowdAge !== undefined;
    this.boss.root.visible = crowdAge !== undefined;
    if (crowdAge === undefined) return;
    const release = ease(crowdAge, .19, .63);
    const relief = ease(crowdAge, .61, .88);
    const eyes = mix(-.73, .87, ease(crowdAge, -.1, .77));
    const cover = ease(crowdAge, -2.86, -2.08) * (1 - release);
    this.boss.pose(cam, {
      t: time + .33, at: [5.02, .041, 2.19], facing: cover > .25 ? 0 : eyes > 0 ? 1 : -1, look: eyes,
      expr: cover > .45 ? "pained" : relief > .45 ? "smile" : crowdAge > .25 ? "shock" : "stern",
      leftArm: "rest", rightArm: "rest", coverEars: cover,
      headTilt: -8 * cover + 9 * release, tilt: -5 * cover + 4 * release,
    });
    this.resident.pose(cam, {
      t: time, at: [5.81, .04, 2.08], facing: crowdAge < .56 ? -1 : 1, look: eyes,
      expr: relief > .56 ? "smile" : release < .34 ? "skeptical" : "shock",
      leftArm: "cross", rightArm: "cross", rightProp: "mug",
      headTilt: mix(12, -7, release), tilt: mix(6, 0, release), lookDown: .22 * (1 - release),
    });
    this.neighbor.pose(cam, {
      t: time + .19, at: [7.03, .046, 2.08], facing: 1, look: eyes,
      expr: release < .31 ? "skeptical" : release < .78 ? "shock" : "teeth_grin",
      leftArm: release < .3 ? "raise" : "hip", rightArm: release < .45 ? "raise" : "wave",
      headTilt: mix(-6, 7, release),
    });
  }
}
