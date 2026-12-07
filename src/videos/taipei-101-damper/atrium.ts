import * as THREE from "three";
import {placePbrModel, type PbrBundle} from "../../lib/pbr3d";
import {addLightShaft, placeMesh, rbox, type XYZ} from "../../lib/smooth3d";

import {buildCityVista} from "./cityVista";
import {printTexture, sign} from "./setPieces";

const FRAME_Y = 7.5;
export const GALLERY_EDGE = 1.45;
export const BALL_AT: XYZ = [-2.15, 0.22, -1.52];
export const BALL_RADIUS = 2.24;
export const HOIST_STATION = {x: -1.36, z: 2.34};
const LIFT_TRAVEL = 1.17;
export const ATRIUM_DAY_KEY = {color: "#ffe8be", intensity: 2.62, shaftOpacity: 0.090};

function surface(color: string, roughness = 0.58, metalness = 0.1) {
  return new THREE.MeshStandardMaterial({color, roughness, metalness});
}

export function addRail(root: THREE.Group, xMin: number, xMax: number, z: number) {
  const metal = surface("#315367", 0.31, 0.62);
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#8ac7d8", transparent: true, opacity: 0.13, depthWrite: false,
    roughness: 0.22, metalness: 0.28, side: THREE.DoubleSide,
  });
  const center = (xMin + xMax) / 2;
  const width = xMax - xMin;
  rbox(root, [width, 0.07, 0.08], [center, 1.09, z], metal, 0.025, 2);
  rbox(root, [width, 0.045, 0.05], [center, 0.20, z], metal, 0.012, 2);
  const panels = Math.ceil(width / 1.45);
  for (let n = 0; n <= panels; n++) {
    const x = xMin + n * width / panels;
    rbox(root, [0.065, 1.10, 0.065], [x, 0.55, z], metal, 0.012, 2);
    rbox(root, [0.17, 0.03, 0.16], [x, 0.015, z], metal, 0.006, 1);
    if (n === panels) continue;
    placeMesh(root, new THREE.PlaneGeometry(width / panels - 0.075, 0.83), glass,
      [x + width / panels / 2, 0.65, z], false, false);
  }
}

function buildArchitecture(root: THREE.Group, assets: PbrBundle) {
  const {deck, wall, oak} = assets.materials;
  const steel = surface("#365368", 0.44, 0.52);
  const warmPanel = surface("#c3a88d", 0.77, 0.02);
  const edge = surface("#233648", 0.50, 0.3);
  const seam = surface("#637e87", 0.85, 0.04);
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#a4daee", transparent: true, opacity: 0.075, depthWrite: false,
    roughness: 0.19, metalness: 0.23, side: THREE.DoubleSide,
  });

  rbox(root, [15.4, 0.36, 7.7], [0, -0.18, GALLERY_EDGE + 3.85], deck, 0.03, 2);
  rbox(root, [15.2, 0.016, 0.74], [0, 0.007, GALLERY_EDGE + 0.40], oak, 0.006, 2, false);
  rbox(root, [5.9, 0.36, 8.5], [4.75, -0.18, GALLERY_EDGE - 4.25], deck, 0.03, 2);
  rbox(root, [15.4, 0.35, 9.1], [0, -3.68, -2.4], deck, 0.04, 2);
  rbox(root, [15.4, 0.28, 0.20], [0, -0.20, GALLERY_EDGE - 0.05], edge, 0.025, 2);
  addRail(root, -7.6, 1.75, GALLERY_EDGE);
  for (let x = -6; x < 7; x += 1.3) {
    rbox(root, [0.012, 0.01, 7.45], [x, 0.003, 5.23], seam, 0, 1, false, false);
  }

  for (let n = 0; n <= 10; n++) {
    const x = (n - 5) * 1.55;
    rbox(root, [n % 5 === 0 ? 0.28 : 0.095, 12.3, 0.22], [x, 2.28, -6.75], steel, 0.014, 2, false);
    if (n < 10) placeMesh(root, new THREE.PlaneGeometry(1.48, 11.4), glass,
      [x + 0.775, 2.42, -6.8], false, false);
  }
  for (const y of [-2.9, -0.2, 2.8, 5.65, 8.4]) {
    rbox(root, [15.7, 0.09, 0.23], [0, y, -6.73], steel, 0.015, 2, false);
  }
  for (const x of [-7.7, 7.7]) {
    rbox(root, [0.30, 12.0, 16.0], [x, 2.2, 1.01], wall, 0.03, 2);
    for (const z of [-6.4, -2.8, 1.0, 5.4]) {
      rbox(root, [0.40, 11.8, 0.26], [x * 0.97, 2.18, z], warmPanel, 0.025, 2);
    }
  }
  rbox(root, [15.6, 0.21, 15.8], [0, 8.5, 1.0], wall, 0.03, 2);
  for (const x of [-5.95, -2.15, 1.65, 5.45]) {
    rbox(root, [0.23, 0.42, 15.6], [x, 8.12, 1.02], steel, 0.025, 2);
  }
  rbox(root, [11.9, 0.48, 0.45], [-1.4, FRAME_Y + 0.28, BALL_AT[2]], steel, 0.045, 3);
  rbox(root, [14.8, 0.22, 1.8], [0, 3.45, -5.66], wall, 0.025, 2);
  rbox(root, [14.75, 0.34, 0.12], [0, 3.42, -4.76], oak, 0.025, 2);
  const soffitLight = new THREE.MeshStandardMaterial({
    color: "#f7dca6", emissive: "#ffbe72", emissiveIntensity: 0.70, roughness: 0.48,
  });
  for (let x = -6.2; x <= 6.2; x += 1.24) {
    rbox(root, [0.83, 0.018, 0.095], [x, 3.334, -4.96], soffitLight, 0.007, 1, false, false);
  }
  rbox(root, [14.8, 0.075, 0.13], [0, 4.33, -4.81], steel, 0.018, 2);
  for (let x = -7.1; x < 7.2; x += 1.30) {
    rbox(root, [0.065, 0.91, 0.066], [x, 3.90, -4.81], steel, 0.012, 2, false);
  }

  for (const x of [-3.3, -2.0, -0.5]) {
    rbox(root, [0.92, 0.018, 0.10], [x, 0.013, GALLERY_EDGE + 0.27], surface("#d6a136"), 0.005, 1, false);
  }
}

function buildDamper(root: THREE.Group) {
  const ball = new THREE.Group();
  ball.position.set(...BALL_AT);
  root.add(ball);
  const plates = 41;
  const brushedSteel = printTexture(512, 512, ctx => {
    for (let y = 0; y < 512; y++) {
      const grain = Math.sin(y * 43.81) * 8 + Math.cos(y * 8.65) * 5;
      const band = Math.floor(y / 512 * plates);
      const level = 191 + grain + Math.sin(band * 2.39) * 10;
      ctx.fillStyle = `rgb(${level},${level},${level})`;
      ctx.fillRect(0, y, 512, 1);
    }
    for (let i = 0; i < 1180; i++) {
      const x = (i * 113.9) % 512, y = (i * 71.8) % 512;
      ctx.fillStyle = i % 2 ? "#86868644" : "#fafafa64";
      ctx.fillRect(x, y, 3 + i % 16, 0.8);
    }
  });
  brushedSteel.colorSpace = THREE.NoColorSpace;
  const gold = new THREE.MeshPhysicalMaterial({
    color: "#b68a47", metalness: 0.83, roughness: 0.58, clearcoat: 0.11, clearcoatRoughness: 0.43,
    envMapIntensity: 0.83, roughnessMap: brushedSteel, vertexColors: true,
  });
  const profile: THREE.Vector2[] = [];
  const shades: number[] = [];
  const step = BALL_RADIUS * 2 / plates;
  for (let plate = 0; plate < plates; plate++) {
    const tint = 0.86 + 0.13 * Math.sin(plate * 1.93) ** 2;
    for (const [fraction, depth, shade] of [[0, 0.008, 0.53], [0.033, 0.002, 0.86], [0.09, 0, 1],
      [0.47, 0, 1], [0.91, 0, 1], [0.97, 0.002, 0.84]] as const) {
      const y = -BALL_RADIUS + (plate + fraction) * step;
      const radius = Math.sqrt(Math.max(0, BALL_RADIUS ** 2 - y ** 2));
      profile.push(new THREE.Vector2(Math.max(0, radius - depth), y));
      shades.push(shade * tint);
    }
  }
  profile.push(new THREE.Vector2(0, BALL_RADIUS));
  shades.push(0.83);
  const shell = new THREE.LatheGeometry(profile, 96);
  shell.setAttribute("color", new THREE.Float32BufferAttribute(
    Array.from({length: shell.attributes.position.count}, (_, i) => {
      const gray = shades[i % shades.length];
      return [gray, gray * 0.97, gray * 0.93];
    }).flat(), 3));
  placeMesh(ball, shell, gold, [0, 0, 0]);

  const rig = surface("#455c69", 0.31, 0.76);
  const highlight = surface("#b2bdba", 0.37, 0.68);
  const cable = surface("#37434a", 0.38, 0.76);
  rbox(ball, [1.22, 0.28, 0.95], [0, BALL_RADIUS - 0.08, 0], rig, 0.055, 3);
  rbox(ball, [0.96, 0.12, 0.71], [0, BALL_RADIUS + 0.12, 0], highlight, 0.034, 3);

  const wireGeo = new THREE.CylinderGeometry(0.019, 0.019, 1, 8);
  const wires: {mesh: THREE.Mesh; x: number; z: number}[] = [];
  for (const dx of [-0.42, 0.42]) {
    for (const dz of [-0.27, 0.27]) {
      placeMesh(ball, new THREE.CylinderGeometry(0.072, 0.085, 0.2, 16), highlight,
        [dx, BALL_RADIUS + 0.21, dz]);
      const x = BALL_AT[0] + dx;
      const z = BALL_AT[2] + dz;
      for (const [ox, oz] of [[0, 0.026], [-0.024, -0.012], [0.024, -0.012]]) {
        const mesh = placeMesh(root, wireGeo, cable, [x + ox, 0, z + oz], false, false);
        wires.push({mesh, x: x + ox, z: z + oz});
      }
      for (const boltX of [-0.11, 0.11]) {
        placeMesh(ball, new THREE.CylinderGeometry(0.026, 0.026, 0.035, 6), rig,
          [dx + boltX, BALL_RADIUS + 0.17, dz]);
      }
      rbox(root, [0.26, 0.20, 0.25], [x, FRAME_Y, z], rig, 0.045, 3);
    }
  }

  const supports = new THREE.Group();
  supports.position.set(BALL_AT[0], BALL_AT[1] - BALL_RADIUS - 0.20, BALL_AT[2]);
  root.add(supports);
  const safetyPaint = surface("#ad6b28", 0.62, 0.12);
  rbox(supports, [1.59, 0.38, 1.18], [0, 0, 0], safetyPaint, 0.06, 3);
  rbox(supports, [1.44, 0.08, 1.03], [0, 0.17, 0], rig, 0.022, 2);
  for (const x of [-0.58, 0.58]) {
    for (const z of [-0.41, 0.41]) {
      placeMesh(supports, new THREE.CylinderGeometry(0.13, 0.21, 1.30, 12), rig, [x, -0.77, z]);
    }
  }

  const up = new THREE.Vector3(0, 1, 0);
  const wireAxis = new THREE.Vector3();
  const setLift = (progress: number, side = 0, forward = 0) => {
    const hangLength = FRAME_Y - BALL_AT[1] - progress * LIFT_TRAVEL;
    const rise = hangLength - Math.sqrt(hangLength ** 2 - side ** 2 - forward ** 2);
    ball.position.set(BALL_AT[0] + side, BALL_AT[1] + progress * LIFT_TRAVEL + rise, BALL_AT[2] + forward);
    const bottom = ball.position.y + BALL_RADIUS + 0.30;
    wireAxis.set(-side, FRAME_Y - bottom, -forward);
    const length = wireAxis.length();
    wireAxis.divideScalar(length);
    for (const {mesh, x, z} of wires) {
      mesh.position.set(x + side / 2, (FRAME_Y + bottom) / 2, z + forward / 2);
      mesh.scale.y = length;
      mesh.quaternion.setFromUnitVectors(up, wireAxis);
    }
  };
  return {ball, setLift, supports};
}

function dressGallery(root: THREE.Group, assets: PbrBundle, publicDeck: boolean) {
  placePbrModel(root, assets.models, "potted_plant_01", {at: [4.20, 0, 0.58], height: 1.43, rotY: 0.8});
  const yellow = surface("#c58c32", 0.49, 0.12);
  const metal = surface("#4b6575", 0.41, 0.52);
  const black = surface("#27343b", 0.7, 0.12);
  const green = new THREE.MeshStandardMaterial({
    color: "#5eb97b", emissive: "#40884c", emissiveIntensity: 0.30, roughness: 0.43,
  });
  const control = new THREE.Group();
  control.position.set(HOIST_STATION.x, 0, HOIST_STATION.z);
  if (publicDeck) control.visible = false;
  root.add(control);
  rbox(control, [0.53, 0.05, 0.45], [0, 0.025, 0], black, 0.015, 2);
  rbox(control, [0.13, 0.77, 0.15], [0, 0.43, 0], metal, 0.02, 2);
  rbox(control, [0.43, 0.21, 0.36], [0, 0.89, 0], yellow, 0.043, 3);
  const controlButton = placeMesh(control, new THREE.CylinderGeometry(0.075, 0.083, 0.045, 20),
    green, [0.10, 1.01, 0.065]);
  placeMesh(control, new THREE.CylinderGeometry(0.045, 0.055, 0.04, 20),
    surface("#a63e32", 0.41), [-0.10, 1.01, 0.065]);
  for (const x of publicDeck ? [] : [-3.3, 4.55]) {
    const toolCase = new THREE.Group();
    toolCase.position.set(x, 0, 1.86);
    toolCase.rotation.y = x > 0 ? 0.23 : -0.17;
    root.add(toolCase);
    rbox(toolCase, [0.74, 0.35, 0.47], [0, 0.18, 0], black, 0.052, 3);
    rbox(toolCase, [0.76, 0.063, 0.49], [0, 0.33, 0], metal, 0.025, 2);
    for (const dx of [-0.25, 0.25]) rbox(toolCase, [0.075, 0.09, 0.037], [dx, 0.28, 0.25], yellow, 0.01, 2);
  }
  for (const x of [-5.48, 3.27]) {
    rbox(root, [1.69, 0.13, 0.48], [x, 0.48, 3.0], assets.materials.oak, 0.04);
    for (const dx of [-0.61, 0.61]) rbox(root, [0.09, 0.47, 0.34], [x + dx, 0.22, 3.0], metal, 0.018);
  }
  if (publicDeck) {
    const post = rbox(root, [0.35, 0.78, 0.35], [1.10, 0.39, 2.05], metal, 0.018);
    post.rotation.y = 0.10;
    sign(root, "MASS DAMPER", 0.72, 0.15, [1.10, 0.83, 2.08], "#213842", "#efcb87").rotation.x = -0.38;
  }
  return controlButton;
}

export function buildAtrium(assets: PbrBundle, publicDeck = false) {
  const root = new THREE.Group();
  const city = new THREE.Group();
  const room = new THREE.Group();
  root.add(city, room);
  const shadeCity = buildCityVista(city, assets, publicDeck);
  buildArchitecture(room, assets);
  const {ball, setLift, supports} = buildDamper(room);
  supports.visible = !publicDeck;
  const button = dressGallery(room, assets, publicDeck);

  const sun = new THREE.DirectionalLight(ATRIUM_DAY_KEY.color, ATRIUM_DAY_KEY.intensity);
  sun.position.set(-4, 9, -3.5);
  sun.target.position.set(-0.4, 0, 1.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.024;
  Object.assign(sun.shadow.camera, {left: -8, right: 8, top: 7, bottom: -7, near: 0.4, far: 26});
  root.add(sun, sun.target);
  const fill = new THREE.DirectionalLight("#c3e2ff", 0.45);
  fill.position.set(4, 4, 6);
  const ambient = new THREE.HemisphereLight("#d7eeff", "#705843", 0.54);
  root.add(fill, ambient);
  const goldBounce = new THREE.PointLight("#ffd087", 14, 10, 2);
  goldBounce.position.set(-3.7, 3.6, 1.15);
  root.add(goldBounce);

  const shafts = [-4.2, 0.8].map(x => addLightShaft(room, {
    from: [x, 5.8, -6.48], to: [x + 2.6, 0, 3.8], rTop: 0.27, rBot: 1.04,
    opacity: ATRIUM_DAY_KEY.shaftOpacity, color: "#ffdc9e",
  }));
  const warmPractical = new THREE.PointLight("#ffbd78", 16, 8, 2);
  warmPractical.position.set(2.9, 3.4, -1.51);
  root.add(warmPractical);
  return {root, room, city, shadeCity, ball, supports, setLift, button, sun, fill, ambient, goldBounce, shafts};
}
