import * as T from "three";
import {
  beamHD, cloudHD, ctex, facadeHD, grassHD, planksHD, rep, rng, roofHD, stoneHD, water,
} from "../../../templates/bridge/paint";
import {NOINK} from "../../../templates/bridge/ink";
import {box, group, label, mat, mesh, oval, pole} from "./props";
import {contact} from "./actors";

type Color = T.ColorRepresentation;
const pine = new T.ConeGeometry(1, 1, 7);
const rock = new T.IcosahedronGeometry(1, 1);
const plane = new T.PlaneGeometry(1, 1);

function flat<M extends T.Material>(parent: T.Object3D, material: M, x: number, y: number, z: number, w: number, d: number) {
  const item = mesh(parent, plane, material, x, y, z);
  item.rotation.x = -Math.PI / 2;
  item.scale.set(w, d, 1);
  return item;
}

export function sky(parent: T.Object3D) {
  const material = new T.ShaderMaterial({
    uniforms: {top: {value: new T.Color("#528fce")}, horizon: {value: new T.Color("#e8e5d7")}},
    vertexShader: `
      varying vec3 vPosition;
      void main() {
        vPosition = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 top;
      uniform vec3 horizon;
      varying vec3 vPosition;
      void main() {
        vec3 dir = normalize(vPosition);
        float height = smoothstep(-.13, .71, dir.y);
        gl_FragColor = vec4(mix(horizon, top, height), 1.0);
        #include <colorspace_fragment>
      }
    `,
    side: T.BackSide, depthWrite: false,
  });
  const globe = mesh(parent, new T.SphereGeometry(155, 36, 24), material);
  globe.renderOrder = -100;
  globe.layers.set(NOINK);
  const clouds = group(parent);
  for (let i = 0; i < 12; i++) {
    const theta = i * Math.PI * 2 / 12;
    const distance = 63 + (i % 3) * 8;
    const layer = mesh(clouds, plane, new T.MeshBasicMaterial({
      map: cloudHD(120 + i % 4), side: T.DoubleSide, transparent: true, depthWrite: false,
      opacity: .92, fog: false,
    }), Math.cos(theta) * distance, 13 + i % 4 * 4, Math.sin(theta) * distance);
    layer.scale.set(25 + i % 4 * 6, 9 + i % 3 * 2, 1);
    layer.lookAt(0, 7, 0);
    layer.layers.set(NOINK);
  }
  return {material, clouds};
}

function tree(parent: T.Object3D, x: number, z: number, h: number, seed: number, palette: T.Material[]) {
  const g = group(parent, x, 0, z);
  g.rotation.y = seed * 1.97;
  const trunk = palette[0];
  box(g, h * .075, h * .61, h * .075, trunk, 0, h * .29);
  for (let i = 0; i < 3; i++) {
    const fill = mesh(g, pine, palette[i + 1], h * .015 * (i - 1), h * (.47 + .177 * i));
    fill.scale.set(h * (.235 - i * .049), h * (.59 - i * .079), h * (.215 - i * .042));
    fill.rotation.y = i * .83;
  }
  return g;
}

const paintedSlopes = () => ctex("idaho-painted-slopes", 512, 512, (g, random) => {
  g.fillStyle = "#c8c8c6";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i++) {
    const x = random() * 546 - 17;
    const y = random() * 512;
    const length = 14 + random() * 72;
    g.strokeStyle = random() > .48 ? "#ebe9e420" : "#4b5c6631";
    g.lineWidth = 2 + random() * 12;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + length * .24, y + length * .41, x + length * .69, y + length);
    g.stroke();
  }
});

export function landscape(parent: T.Object3D, seed: number, grassColor: Color, clearing: number) {
  const root = group(parent);
  const r = rng(seed);
  flat(root, mat(grassColor, rep(grassHD(), 16, 16)), 0, -.036, 0, 214, 214);
  const slopes = paintedSlopes();
  const rim = ["#657fa5", "#788f9c", "#879cab", "#69858c"].map((color) => mat(color, slopes));
  const hills = ["#778c73", "#71896e", "#648b78"].map((color) => mat(color, slopes));
  for (let i = 0; i < 28; i++) {
    const angle = i / 28 * Math.PI * 2 + r() * .11;
    const dist = 60 + r() * 22;
    const mountain = mesh(root, rock, rim[i % 4],
      Math.cos(angle) * dist, 2.0 + r() * 2, Math.sin(angle) * dist);
    mountain.scale.set(13 + r() * 16, 8 + r() * 13, 10 + r() * 8);
    mountain.rotation.set(r() * .27, angle * 2, -.3 + r() * .6);
  }
  for (let i = 0; i < 23; i++) {
    const angle = i / 23 * Math.PI * 2 + r() * .15;
    const dist = clearing + 18 + r() * 13;
    const hill = mesh(root, rock, hills[i % 3], Math.cos(angle) * dist, -.8, Math.sin(angle) * dist);
    hill.scale.set(12 + r() * 14, 3.6 + r() * 7.2, 11 + r() * 10);
    hill.rotation.y = r() * 5;
  }
  const trees = [mat("#694b48"), mat("#385c54"), mat("#4d755c"), mat("#6a825e")];
  for (let i = 0; i < 77; i++) {
    const a = i * 2.39996;
    const d = clearing + r() * 30;
    tree(root, Math.cos(a) * d, Math.sin(a) * d, 2 + r() * 4.9, i, trees);
  }
  return root;
}

function cabinHouse(parent: T.Object3D, x: number, z: number, sc: number, color: string, rotate = 0) {
  const g = group(parent, x, 0, z);
  g.scale.setScalar(sc);
  g.rotation.y = rotate;
  const timber = mat("#86614e", beamHD());
  const roof = mat("#a95e4f", roofHD("#a95e4f"));
  const facade = mat("#fff6e8", facadeHD(`idaho-house-${color}`, 4.1, 2.7, {
    wall: color, shutter: "#547677", door: true, timber: true,
  }));
  box(g, 4.1, .31, 3.1, mat("#aa9e87", stoneHD()), 0, .14);
  const walls = mat(color, planksHD());
  box(g, 4.02, 2.53, 2.95, [walls, walls, walls, walls, walls, facade], 0, 1.51);
  for (const dir of [-1, 1]) {
    box(g, 4.55, .18, 2.16, roof, 0, 3.01, dir * .94).rotation.x = dir * .37;
    box(g, 4.59, .20, .14, timber, 0, 2.62, dir * 1.95);
  }
  box(g, 4.46, .14, .16, timber, 0, 3.42, 0);
  box(g, .42, 1.25, .42, mat("#98675b", stoneHD()), .99, 3.35, .49);
  box(g, .49, .13, .52, mat("#7b514a"), .99, 4, .49);
  box(g, 1.71, .26, .67, timber, 0, .19, -1.72);
  return g;
}

export function truck(parent: T.Object3D) {
  const g = group(parent);
  const body = mat("#557b79");
  const roof = mat("#76948b");
  const frame = mat("#484350");
  const glass = mat("#a6c7cc");
  const black = mat("#373341");
  const chrome = mat("#988e88");
  const wood = mat("#987454", planksHD());
  const headlight = mat("#f6d9a0");
  box(g, 3.57, .15, 1.46, frame, 0, .41);
  box(g, 1.77, .38, 1.41, body, .84, .64);
  box(g, 1.75, .08, 1.35, wood, .84, .86);
  for (const z of [-.66, .66]) box(g, 1.71, .26, .11, wood, .84, .99, z);
  box(g, .09, .30, 1.38, wood, 1.70, .96);
  box(g, .95, .69, 1.25, body, -.45, .92);
  box(g, .68, .54, 1.17, roof, -.40, 1.46);
  box(g, .74, .13, 1.25, roof, -.41, 1.75);
  box(g, .047, .37, 1.0, glass, -.756, 1.47);
  for (const z of [-.589, .589]) {
    box(g, .52, .36, .028, glass, -.43, 1.44, z);
    box(g, .18, .042, .045, chrome, -.27, 1.06, z * 1.067);
  }
  oval(g, body, -1.22, .94, 0, .66, .29, .59);
  box(g, .56, .25, 1.13, body, -1.29, .75);
  box(g, .065, .39, .76, chrome, -1.75, .83);
  for (let i = 0; i < 7; i++) box(g, .021, .32, .023, frame, -1.79, .83, -.27 + i * .09);
  box(g, .135, .093, 1.48, chrome, -1.81, .52);
  for (const z of [-.65, .65]) oval(g, headlight, -1.54, 1, z, .115, .109, .109);
  const wheels: T.Mesh[] = [];
  const tireShape = new T.CylinderGeometry(.32, .32, .19, 22);
  const hubShape = new T.CylinderGeometry(.137, .137, .036, 16);
  tireShape.rotateX(Math.PI / 2);
  hubShape.rotateX(Math.PI / 2);
  for (const x of [-1.19, 1.06]) {
    for (const z of [-.72, .72]) {
      const wheel = mesh(g, tireShape, black, x, .33, z);
      mesh(wheel, hubShape, chrome, 0, 0, Math.sign(z) * .105);
      mesh(wheel, new T.BoxGeometry(.12, .041, .028), frame, 0, 0, Math.sign(z) * .129);
      wheels.push(wheel);
      oval(g, body, x, .64, z * .98, .43, .18, .23);
    }
  }
  return {root: g, wheels};
}

function fence(parent: T.Object3D, z: number) {
  const wood = mat("#a68061", beamHD());
  const top = mat("#c19871", planksHD());
  for (let i = 0; i < 8; i++) {
    const x = -6.5 + i * 1.7;
    box(parent, .145, 1.13, .16, wood, x, .51, z).rotation.z = .08 * Math.sin(i * 31);
    if (i < 7) for (const y of [.44, .79]) box(parent, 1.74, .092, .072, top, x + .85, y, z - .02);
  }
}

export function town(parent: T.Object3D) {
  const root = landscape(parent, 27, "#c9bc99", 12);
  const pool = flat(root, mat("#75b2c0", rep(water(), 4, 4)), .2, .029, 2.45, 13.5, 6.4);
  const waterEdge = mat("#87a379", rep(grassHD(), 4, 4));
  oval(root, waterEdge, -5.8, -.085, 1.35, 2.8, .23, 2.6);
  oval(root, waterEdge, 4.87, -.096, 1.1, 4.4, .2, 1.8);
  cabinHouse(root, -.1, 5.0, 1.06, "#ecd19e", -.04);
  cabinHouse(root, -5.7, 7.5, .86, "#c58a6e", -.09);
  cabinHouse(root, 5.8, 8.2, .92, "#92a49a", .18);
  fence(root, 2.55);
  const road = flat(root, mat("#ceae83", rep(stoneHD("beaver-road", ["#a78c70", "#b09472", "#ba9876"], "#9b805f"), 7, 1)), 0, .002, -3.67, 23, 3.1);
  road.position.y = .001;
  pole(root, mat("#794e46"), [-2.3, 0, 3.4], [-2.3, 2.75, 3.4], .103);
  label(root, "mccall-fish-game", ["McCALL", "IDAHO"], 2, .91, -2.3, 2.4, 3.28, true, "#526e68");
  return {root, pool};
}

export function airfield(parent: T.Object3D) {
  const root = landscape(parent, 18, "#aab8a9", 16);
  const dirt = mat("#b29a78", rep(stoneHD("beaver-air-strip", ["#bfa487", "#baa082", "#b89c78", "#ae9879"], "#9d866f"), 6, 2));
  const runway = flat(root, dirt, 0, .011, 2.95, 34, 3.7);
  runway.rotation.z = .034;
  const shed = group(root, -4.32, 0, 7.42);
  shed.rotation.y = -.12;
  const hangar = mat("#778d87", rep(planksHD(), 1, 2));
  const steel = mat("#aaa896");
  const barrel = new T.CylinderGeometry(2.7, 2.7, 4.05, 22, 1, false, 0, Math.PI);
  barrel.rotateZ(Math.PI / 2);
  barrel.rotateY(Math.PI / 2);
  box(shed, 5.37, 1.75, 4.1, hangar, 0, .87);
  mesh(shed, barrel, hangar, 0, 1.71);
  box(shed, 3.41, 2.21, .10, steel, 0, 1.09, -2.07);
  const door = mat("#455b5d", planksHD());
  for (const side of [-1, 1]) {
    box(shed, 1.64, 2.12, .088, door, side * .83, 1.06, -2.14);
    box(shed, .065, .3, .05, steel, side * .13, 1.04, -2.20);
  }
  label(shed, "beaver-hangar-sign", ["FISH & GAME", "AIRFIELD"], 2.17, .55, 0, 2.47, -2.035, true);
  const post = mat("#6c644f");
  pole(root, post, [3.19, 0, 5.5], [3.19, 3.05, 5.5], .04);
  const sock = mesh(root, new T.CylinderGeometry(.18, .065, .74, 11, 1, true),
    mat("#c77556"), 3.55, 2.94, 5.5);
  sock.rotation.z = Math.PI / 2 + .17;
  return {root, sock};
}

export function wilderness(parent: T.Object3D) {
  const root = landscape(parent, 96, "#a7bba3", 12);
  const creek = flat(root, mat("#79b7ba", rep(water(), 3, 11)), .98, .012, 1.4, 4.1, 29);
  creek.rotation.z = -.11;
  const wood = mat("#805343", beamHD());
  const bark = mat("#a46b4c", beamHD());
  const stones = [mat("#8c8b88"), mat("#ad9d86"), mat("#8c9697")];
  const rand = rng(19);
  for (let i = 0; i < 53; i++) {
    const z = -8 + i * .36;
    const side = i % 2 ? -1 : 1;
    const x = .93 + side * (2.05 + rand() * .33) + z * .106;
    const stone = mesh(root, rock, stones[i % 3], x, -.016, z);
    stone.scale.set(.12 + rand() * .43, .103 + rand() * .24, .17 + rand() * .51);
    stone.rotation.z = rand() - .6;
  }
  const dam = group(root, .79, .06, .63);
  for (let i = 0; i < 31; i++) {
    const x = -1.86 + rand() * 3.8;
    const y = rand() * .41;
    const z = -.22 + rand() * .62;
    pole(dam, i % 4 ? wood : bark, [x, y, z], [x + .31 + rand() * 1.11, y + rand() * .17 - .03, z - .17 + rand() * .55],
      .047 + rand() * .067);
  }
  const branch = group(root);
  pole(branch, bark, [-.34, 0, 0], [.58, 0, 0], .07);
  pole(branch, wood, [.03, 0, 0], [.26, .18, -.04], .035);
  pole(branch, wood, [.2, 0, .02], [.27, -.15, .21], .03);
  const beaverShadow = contact(1.35, 1, .25);
  beaverShadow.position.set(-1.43, .02, -.14);
  root.add(beaverShadow);
  return {root, creek, branch, dam};
}
