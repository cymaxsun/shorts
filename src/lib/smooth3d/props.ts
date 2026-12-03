// Smooth, Curved, Soft-Beveled 3D Props & Architectural Sets (Rick's Clips Blender-grade look — ZERO low-poly blocks!).
// Uses 48-64 segment LatheGeometry, RoundedBoxGeometry bevels, curved TubeGeometry, and smooth foliage clouds.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { NOINK } from "../../../templates/bridge/ink";
import { brickWallMat, enamelToon, matteToon, paintedSignMat, windowVistaMat, woodPlankMat } from "./materials";

export type XYZ = [number, number, number];

export function rbox(
  parent: THREE.Object3D,
  size: XYZ,
  at: XYZ,
  mat: THREE.Material,
  radius = 0.025,
  segs = 3,
  cast = true,
  recv = true,
) {
  const geo = radius > 0
    ? new RoundedBoxGeometry(size[0], size[1], size[2], segs, Math.min(radius, size[0] * 0.45, size[1] * 0.45, size[2] * 0.45))
    : new THREE.BoxGeometry(size[0], size[1], size[2]);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...at);
  m.castShadow = cast;
  m.receiveShadow = recv;
  parent.add(m);
  return m;
}

export function placeMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  at: XYZ,
  cast = true,
  recv = true,
) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...at);
  m.castShadow = cast;
  m.receiveShadow = recv;
  parent.add(m);
  return m;
}

// =============================================================================
// 1. SMOOTH CURVED BATHROOM HERO PROPS (Space Flush / Fake Flush Upgrade!)
// =============================================================================
export function buildSmoothToilet(parent: THREE.Object3D, at: XYZ, rotY = 0) {
  const root = new THREE.Group();
  root.position.set(...at);
  root.rotation.y = rotY;
  parent.add(root);

  const porcelain = enamelToon("#fcfaf5", 52, "#ffffff");
  const seatMat = enamelToon("#e8f0ec", 42, "#ffffff");
  const chrome = enamelToon("#aebcc4", 72, "#ffffff");
  const waterMat = enamelToon("#5cc8e8", 68, "#d8f8ff");

  // 64-segment smooth curved porcelain toilet bowl + pedestal!
  const profile: [number, number][] = [
    [0.001, 0.0], [0.185, 0.0], [0.205, 0.035], [0.175, 0.11], [0.168, 0.20],
    [0.195, 0.27], [0.255, 0.34], [0.305, 0.42], [0.320, 0.485], [0.308, 0.505],
    [0.265, 0.505], [0.235, 0.43], [0.175, 0.34], [0.11, 0.29], [0.001, 0.28],
  ];
  const bowl = placeMesh(root, new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 56), porcelain, [0, 0, 0.08]);
  bowl.scale.set(0.95, 1.0, 1.18);

  // Smooth water inside bowl
  const water = placeMesh(root, new THREE.CircleGeometry(0.195, 36), waterMat, [0, 0.365, 0.08], false, true);
  water.rotation.x = -Math.PI / 2;
  water.scale.set(0.92, 1.12, 1);

  // Smooth oval curved torus toilet seat
  const seat = placeMesh(root, new THREE.TorusGeometry(0.265, 0.032, 14, 48), seatMat, [0, 0.518, 0.09]);
  seat.rotation.x = Math.PI / 2;
  seat.scale.set(0.96, 1.16, 0.72);

  // Softly beveled porcelain cistern tank + tank lid + pedestal neck (cleanly visible above bowl!)
  rbox(root, [0.50, 0.44, 0.23], [0, 0.72, -0.32], porcelain, 0.055, 4);
  rbox(root, [0.54, 0.058, 0.26], [0, 0.96, -0.32], seatMat, 0.024, 3);
  rbox(root, [0.30, 0.38, 0.22], [0, 0.28, -0.26], porcelain, 0.048, 3);

  // Chrome flush handle clearly visible on the left front corner of the tank!
  rbox(root, [0.055, 0.055, 0.026], [-0.21, 0.85, -0.195], chrome, 0.014, 2);
  const lever = rbox(root, [0.135, 0.026, 0.026], [-0.28, 0.85, -0.185], chrome, 0.010, 2);
  lever.rotation.z = 0.08;

  // Compute exact world position of the flush handle tip for 2D stick-figure reach!
  root.updateMatrixWorld(true);
  const handlePos = new THREE.Vector3(-0.34, 0.85, -0.18);
  root.localToWorld(handlePos);

  return { root, handleWorldPos: [handlePos.x, handlePos.y, handlePos.z] as XYZ };
}

export function buildSmoothSinkAndMirror(parent: THREE.Object3D, at: XYZ, wallZ: number, rotY = 0) {
  const root = new THREE.Group();
  root.position.set(...at);
  root.rotation.y = rotY;
  parent.add(root);

  const porcelain = enamelToon("#fcfaf5", 50, "#ffffff");
  const chrome = enamelToon("#aebcc4", 72, "#ffffff");
  const wood = matteToon("#a86a3a");
  const glass = enamelToon("#b8dcf0", 85, "#ffffff");

  // Curved porcelain pedestal column
  const pedPts: [number, number][] = [
    [0.001, 0], [0.16, 0], [0.15, 0.06], [0.105, 0.14], [0.095, 0.45],
    [0.125, 0.68], [0.22, 0.78], [0.30, 0.84], [0.31, 0.89], [0.25, 0.89], [0.18, 0.77], [0.001, 0.76],
  ];
  const sink = placeMesh(root, new THREE.LatheGeometry(pedPts.map(([x, y]) => new THREE.Vector2(x, y)), 48), porcelain, [0, 0, 0]);
  sink.scale.set(1.12, 1.0, 0.86);

  // Curved chrome gooseneck faucet
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.88, -0.18),
    new THREE.Vector3(0, 1.04, -0.16),
    new THREE.Vector3(0, 1.07, -0.06),
    new THREE.Vector3(0, 1.00, -0.02),
  ]);
  placeMesh(root, new THREE.TubeGeometry(curve, 24, 0.017, 12, false), chrome, [0, 0, 0]);
  for (const sx of [-0.09, 0.09]) {
    placeMesh(root, new THREE.CylinderGeometry(0.022, 0.026, 0.04, 16), chrome, [sx, 0.91, -0.18]);
  }

  // Smooth beveled wood-framed wall mirror above sink
  const mWrap = new THREE.Group();
  mWrap.position.set(at[0], 1.72, wallZ + 0.06);
  parent.add(mWrap);
  rbox(mWrap, [0.68, 0.84, 0.055], [0, 0, 0], wood, 0.032, 3);
  rbox(mWrap, [0.56, 0.72, 0.025], [0, 0, 0.026], glass, 0.018, 2);
  // Subtle diagonal cartoon glass sheen
  const sheen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, 0.52),
    new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.42 }),
  );
  sheen.position.set(-0.08, 0.02, 0.044);
  sheen.rotation.z = -0.35;
  sheen.layers.set(NOINK);
  mWrap.add(sheen);

  return root;
}

export function buildSmoothPottedPlant(parent: THREE.Object3D, at: XYZ, scale = 1.0) {
  const g = new THREE.Group();
  g.position.set(...at);
  g.scale.setScalar(scale);
  parent.add(g);

  const potMat = matteToon("#c46a45");
  const soilMat = matteToon("#4a3328");
  const leafA = matteToon("#4fb045");
  const leafB = matteToon("#64c44e");

  const potPts: [number, number][] = [
    [0.001, 0], [0.095, 0], [0.135, 0.21], [0.148, 0.22], [0.148, 0.26], [0.128, 0.26], [0.12, 0.22], [0.001, 0.22],
  ];
  placeMesh(g, new THREE.LatheGeometry(potPts.map(([x, y]) => new THREE.Vector2(x, y)), 32), potMat, [0, 0, 0]);
  const soil = placeMesh(g, new THREE.CircleGeometry(0.125, 24), soilMat, [0, 0.225, 0]);
  soil.rotation.x = -Math.PI / 2;

  // Smooth organic arching leaves
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2 + 0.3;
    const h = 0.24 + (i % 2) * 0.08;
    const leaf = new THREE.SphereGeometry(0.068, 16, 12);
    leaf.scale(0.55, 1.85, 0.32);
    const m = placeMesh(g, leaf, i % 2 ? leafA : leafB, [Math.cos(ang) * 0.065, 0.24 + h * 0.45, Math.sin(ang) * 0.065]);
    m.rotation.set(Math.sin(ang) * 0.36, -ang, -Math.cos(ang) * 0.36);
  }
  return g;
}

export function buildSmoothToiletPaper(parent: THREE.Object3D, at: XYZ) {
  const g = new THREE.Group();
  g.position.set(...at);
  parent.add(g);
  const chrome = enamelToon("#aebcc4", 70, "#ffffff");
  const paper = matteToon("#fbfaf7");
  rbox(g, [0.18, 0.03, 0.04], [0, 0.03, 0], chrome, 0.008);
  const roll = placeMesh(g, new THREE.CylinderGeometry(0.068, 0.068, 0.12, 28), paper, [0, 0, 0.06]);
  roll.rotation.z = Math.PI / 2;
  rbox(g, [0.11, 0.14, 0.008], [0, -0.07, 0.12], paper, 0.003);
  return g;
}

// =============================================================================
// 2. SMOOTH FRAMED WINDOW WITH PAINTED SCENIC VISTA + CURTAINS
// =============================================================================
export function buildSmoothWindow(
  parent: THREE.Object3D,
  opts: { at: XYZ; w: number; h: number; frameColor?: string; vistaKey?: string; warm?: boolean; curtains?: string },
) {
  const g = new THREE.Group();
  g.position.set(...opts.at);
  parent.add(g);

  const frameMat = matteToon(opts.frameColor ?? "#ede4d3");
  const vista = placeMesh(g, new THREE.PlaneGeometry(opts.w, opts.h), windowVistaMat(opts.vistaKey ?? "town", opts.warm !== false), [0, 0, 0], false, false);
  vista.layers.set(NOINK);

  const t = 0.085, d = 0.10;
  rbox(g, [opts.w + t * 2.2, t, d], [0, opts.h * 0.5 + t * 0.5, 0.035], frameMat, 0.022);
  rbox(g, [opts.w + t * 2.8, t * 1.25, d * 1.45], [0, -opts.h * 0.5 - t * 0.5, 0.055], frameMat, 0.026);
  rbox(g, [t, opts.h, d], [-opts.w * 0.5 - t * 0.5, 0, 0.035], frameMat, 0.022);
  rbox(g, [t, opts.h, d], [opts.w * 0.5 + t * 0.5, 0, 0.035], frameMat, 0.022);
  // Cross mullions
  rbox(g, [0.048, opts.h, 0.055], [0, 0, 0.03], frameMat, 0.012);
  rbox(g, [opts.w, 0.048, 0.055], [0, 0.06, 0.03], frameMat, 0.012);

  if (opts.curtains) {
    const cMat = matteToon(opts.curtains);
    const rod = placeMesh(g, new THREE.CylinderGeometry(0.02, 0.02, opts.w + 0.58, 16), matteToon("#593a24"), [0, opts.h * 0.5 + 0.14, 0.10]);
    rod.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) {
      const drape = placeMesh(g, new THREE.CylinderGeometry(0.11, 0.16, opts.h + 0.24, 18), cMat, [s * (opts.w * 0.5 + 0.12), -0.02, 0.10]);
      drape.scale.set(1.0, 1.0, 0.45);
    }
  }
  return g;
}

// =============================================================================
// 3. SMOOTH CURVED KITCHEN & INTERIOR FURNITURE
// =============================================================================
export function buildSmoothTable(parent: THREE.Object3D, at: XYZ, w = 1.65, d = 0.92, h = 0.76) {
  const g = new THREE.Group();
  g.position.set(...at);
  parent.add(g);
  const topWood = woodPlankMat("table", ["#d48a46", "#c97d3b", "#dc9350", "#c47736"], 2, 2);
  const legWood = matteToon("#8a5228");
  rbox(g, [w, 0.085, d], [0, h - 0.042, 0], topWood, 0.032, 3);
  rbox(g, [w - 0.16, 0.08, d - 0.16], [0, h - 0.11, 0], legWood, 0.018);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      placeMesh(g, new THREE.CylinderGeometry(0.036, 0.026, h - 0.06, 18), legWood, [sx * (w * 0.5 - 0.12), (h - 0.06) * 0.5, sz * (d * 0.5 - 0.12)]);
    }
  }
  return g;
}

export function buildSmoothChair(parent: THREE.Object3D, at: XYZ, rotY = 0, cushionColor = "#c9594b") {
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.y = rotY;
  parent.add(g);
  const wood = matteToon("#94592c");
  const cush = matteToon(cushionColor);
  // Rounded seat + plush cushion
  rbox(g, [0.46, 0.055, 0.44], [0, 0.44, 0], wood, 0.022);
  rbox(g, [0.42, 0.065, 0.40], [0, 0.485, 0.01], cush, 0.030, 3);
  // Tapered smooth legs
  for (const sx of [-0.18, 0.18]) {
    for (const sz of [-0.17, 0.17]) {
      placeMesh(g, new THREE.CylinderGeometry(0.022, 0.016, 0.44, 14), wood, [sx, 0.22, sz]);
    }
  }
  // Curved spindle backrest
  for (const sx of [-0.18, 0.18]) {
    placeMesh(g, new THREE.CylinderGeometry(0.020, 0.022, 0.54, 14), wood, [sx, 0.72, -0.19]);
  }
  rbox(g, [0.44, 0.14, 0.045], [0, 0.92, -0.19], wood, 0.022, 3);
  rbox(g, [0.38, 0.06, 0.035], [0, 0.74, -0.19], wood, 0.016, 2);
  return g;
}

export function buildSmoothKitchenRow(parent: THREE.Object3D, wallZ: number) {
  const g = new THREE.Group();
  g.position.set(0, 0, wallZ + 0.38);
  parent.add(g);

  const cream = enamelToon("#f2ece0", 40, "#ffffff");
  const mintFridge = enamelToon("#9ad1c6", 54, "#ffffff");
  const counter = matteToon("#c48448");
  const chrome = enamelToon("#b0bcc4", 72, "#ffffff");
  const darkMetal = enamelToon("#2f3542", 48, "#b8c4d4");
  const cabWood = matteToon("#d8b68c");

  // 1. Retro Smooth-Beveled Mint Refrigerator (left)
  const fridge = new THREE.Group();
  fridge.position.set(-1.38, 0, 0.04);
  g.add(fridge);
  rbox(fridge, [0.74, 1.88, 0.68], [0, 0.94, 0], mintFridge, 0.095, 4);
  rbox(fridge, [0.70, 0.56, 0.06], [0, 1.54, 0.34], mintFridge, 0.045, 3);
  rbox(fridge, [0.70, 1.16, 0.06], [0, 0.64, 0.34], mintFridge, 0.045, 3);
  rbox(fridge, [0.032, 0.22, 0.045], [0.24, 1.48, 0.39], chrome, 0.014);
  rbox(fridge, [0.032, 0.28, 0.045], [0.24, 0.92, 0.39], chrome, 0.014);

  // 2. Left & Right Lower Cabinets with Beveled Doors & Countertops
  for (const cx of [-0.66, 0.86]) {
    rbox(g, [0.68, 0.88, 0.62], [cx, 0.44, 0], cabWood, 0.025);
    rbox(g, [0.74, 0.065, 0.68], [cx, 0.91, 0.02], counter, 0.025);
    rbox(g, [0.60, 0.20, 0.035], [cx, 0.72, 0.31], cream, 0.014);
    rbox(g, [0.60, 0.48, 0.035], [cx, 0.34, 0.31], cream, 0.016);
    placeMesh(g, new THREE.SphereGeometry(0.022, 14, 10), chrome, [cx, 0.72, 0.34]);
    placeMesh(g, new THREE.SphereGeometry(0.022, 14, 10), chrome, [cx + 0.18, 0.46, 0.34]);
  }

  // 3. Smooth Curved Gas Range Stove (center)
  const stove = new THREE.Group();
  stove.position.set(0.10, 0, 0);
  g.add(stove);
  rbox(stove, [0.78, 0.90, 0.66], [0, 0.45, 0], cream, 0.036, 3);
  rbox(stove, [0.76, 0.16, 0.10], [0, 0.96, -0.27], cream, 0.028);
  rbox(stove, [0.62, 0.44, 0.04], [0, 0.38, 0.33], darkMetal, 0.024);
  rbox(stove, [0.56, 0.035, 0.05], [0, 0.64, 0.37], chrome, 0.014);
  // 4 circular stove burners + dials
  for (const bx of [-0.19, 0.19]) {
    for (const bz of [-0.12, 0.14]) {
      const ring = placeMesh(stove, new THREE.TorusGeometry(0.105, 0.014, 10, 28), darkMetal, [bx, 0.915, bz]);
      ring.rotation.x = Math.PI / 2;
      placeMesh(stove, new THREE.CylinderGeometry(0.05, 0.05, 0.02, 20), darkMetal, [bx, 0.91, bz]);
    }
  }
  for (let i = 0; i < 4; i++) {
    const knob = placeMesh(stove, new THREE.CylinderGeometry(0.025, 0.025, 0.03, 16), darkMetal, [-0.24 + i * 0.16, 0.80, 0.34]);
    knob.rotation.x = Math.PI / 2;
  }

  // 4. Smooth Retro Espresso / Coffee Machine on right counter
  const cm = new THREE.Group();
  cm.position.set(0.86, 0.94, 0.0);
  g.add(cm);
  rbox(cm, [0.26, 0.34, 0.24], [0, 0.17, 0], enamelToon("#d64b42", 52, "#ffffff"), 0.042, 3);
  rbox(cm, [0.24, 0.08, 0.18], [0, 0.04, 0.06], darkMetal, 0.016);
  placeMesh(cm, new THREE.CylinderGeometry(0.045, 0.038, 0.09, 20), enamelToon("#fcfaf5"), [0, 0.125, 0.08]);

  return g;
}

export function buildSmoothTableProps(parent: THREE.Object3D, tableY: number, tableZ: number) {
  const g = new THREE.Group();
  parent.add(g);

  // Smooth curved porcelain plate + coffee cup
  const porcelain = enamelToon("#fcfaf5", 50, "#ffffff");
  const platePts: [number, number][] = [[0.001, 0], [0.09, 0], [0.135, 0.018], [0.132, 0.024], [0.088, 0.008], [0.001, 0.008]];
  placeMesh(g, new THREE.LatheGeometry(platePts.map(([x, y]) => new THREE.Vector2(x, y)), 40), porcelain, [0.22, tableY, tableZ + 0.02]);

  const cupPts: [number, number][] = [[0.001, 0], [0.042, 0], [0.052, 0.10], [0.047, 0.10], [0.038, 0.01], [0.001, 0.01]];
  placeMesh(g, new THREE.LatheGeometry(cupPts.map(([x, y]) => new THREE.Vector2(x, y)), 32), enamelToon("#e8b848", 48, "#ffffff"), [0.02, tableY, tableZ + 0.08]);
  const handle = placeMesh(g, new THREE.TorusGeometry(0.028, 0.008, 10, 20), enamelToon("#e8b848"), [0.072, tableY + 0.055, tableZ + 0.08]);
  handle.scale.set(0.85, 1.1, 1);

  // Stacked beveled hardcover books (Dictionary Bet nod!)
  const books: [number, string, number, number][] = [
    [0.026, "#41678f", 0.18, 0.0],
    [0.076, "#c94f45", -0.14, 0.05],
    [0.124, "#58915c", 0.08, 0.10],
  ];
  for (const [dy, col, ry] of books) {
    const bk = new THREE.Group();
    bk.position.set(-0.24, tableY + dy, tableZ - 0.02);
    bk.rotation.y = ry;
    g.add(bk);
    rbox(bk, [0.24, 0.048, 0.18], [0, 0, 0], matteToon(col), 0.010, 2);
    rbox(bk, [0.22, 0.038, 0.168], [0.008, 0, 0], matteToon("#f7f1de"), 0.004, 2);
  }
  return g;
}

// =============================================================================
// 4. SMOOTH CURVED VEHICLES, ORGANIC TREES & CHARMING TOWN STOREFRONTS
// =============================================================================
export function buildSmoothCar(
  parent: THREE.Object3D,
  style: "police" | "taxi" | "sedan",
  at: XYZ,
  rotY = 0,
  color?: string,
) {
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.y = rotY;
  parent.add(g);

  const bodyCol = color ?? (style === "police" ? "#26324d" : style === "taxi" ? "#f2c138" : "#d94b45");
  const bodyMat = enamelToon(bodyCol, 56, "#ffffff");
  const whiteMat = enamelToon("#f8f9fc", 52, "#ffffff");
  const glassMat = enamelToon("#74a8cc", 75, "#ffffff");
  const chrome = enamelToon("#c4ced9", 72, "#ffffff");
  const tireMat = matteToon("#252730");

  // Smooth beveled lower body
  rbox(g, [1.82, 0.56, 3.85], [0, 0.54, 0], bodyMat, 0.18, 4);
  if (style === "police") {
    // Classic white police side doors & roof cap!
    rbox(g, [1.85, 0.44, 1.65], [0, 0.55, 0.05], whiteMat, 0.10, 3);
  }
  // Smooth rounded upper greenhouse cabin
  rbox(g, [1.56, 0.54, 1.95], [0, 1.04, -0.14], style === "police" ? whiteMat : bodyMat, 0.22, 4);
  // Glossy curved windshield & side windows
  rbox(g, [1.42, 0.38, 1.72], [0, 1.04, -0.12], glassMat, 0.12, 3);
  // Bumpers + chrome grille
  rbox(g, [1.86, 0.16, 0.24], [0, 0.34, 1.92], chrome, 0.06, 3);
  rbox(g, [1.86, 0.16, 0.24], [0, 0.34, -1.92], chrome, 0.06, 3);
  rbox(g, [0.76, 0.22, 0.10], [0, 0.54, 1.92], chrome, 0.04, 2);

  // Round glowing headlights & red tail lights
  const hlMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 1.38, 1.05) });
  const tlMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.35, 0.25, 0.22) });
  for (const sx of [-0.62, 0.62]) {
    const hl = placeMesh(g, new THREE.CylinderGeometry(0.13, 0.13, 0.08, 24), hlMat, [sx, 0.58, 1.91], false, false);
    hl.rotation.x = Math.PI / 2;
    const tl = placeMesh(g, new THREE.CylinderGeometry(0.11, 0.11, 0.08, 24), tlMat, [sx, 0.58, -1.91], false, false);
    tl.rotation.x = Math.PI / 2;
  }

  // Smooth cylindrical tires + silver hubcaps
  for (const sx of [-0.88, 0.88]) {
    for (const sz of [-1.18, 1.18]) {
      const wheel = placeMesh(g, new THREE.CylinderGeometry(0.35, 0.35, 0.26, 28), tireMat, [sx, 0.35, sz]);
      wheel.rotation.z = Math.PI / 2;
      const hub = placeMesh(g, new THREE.CylinderGeometry(0.18, 0.18, 0.28, 22), chrome, [sx, 0.35, sz]);
      hub.rotation.z = Math.PI / 2;
    }
  }

  // Roof badge: glowing red/blue police lightbar OR yellow taxi dome
  if (style === "police") {
    rbox(g, [0.96, 0.14, 0.24], [0, 1.36, -0.05], chrome, 0.05);
    rbox(g, [0.36, 0.14, 0.22], [-0.28, 1.38, -0.05], new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.22, 0.22) }), 0.05, 2, false, false);
    rbox(g, [0.36, 0.14, 0.22], [0.28, 1.38, -0.05], new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 0.62, 1.8) }), 0.05, 2, false, false);
  } else if (style === "taxi") {
    rbox(g, [0.56, 0.18, 0.24], [0, 1.38, -0.05], new THREE.MeshBasicMaterial({ color: new THREE.Color(1.35, 1.18, 0.45) }), 0.06, 2, false, false);
  }

  return g;
}

export function buildSmoothTree(parent: THREE.Object3D, at: XYZ, height = 5.0, seed = 0) {
  const g = new THREE.Group();
  g.position.set(...at);
  const s = height / 5.0;
  g.scale.setScalar(s);
  g.rotation.y = seed * 1.37;
  parent.add(g);

  const bark = matteToon("#8c5838");
  const greens = ["#5cb844", "#4ea83e", "#6dc44e", "#449a3a"];
  const leafA = matteToon(greens[seed % greens.length]);
  const leafB = matteToon(greens[(seed + 1) % greens.length]);

  // Smooth curved tapered trunk (LatheGeometry — zero blocky cylinders!)
  const trunkPts: [number, number][] = [
    [0.42, 0], [0.30, 0.45], [0.24, 1.4], [0.20, 2.5], [0.14, 3.1],
  ];
  placeMesh(g, new THREE.LatheGeometry(trunkPts.map(([x, y]) => new THREE.Vector2(x, y)), 20), bark, [0, 0, 0]);

  // Soft lush multi-puff organic foliage cloud (Rick's Clips rounded storybook trees!)
  const puffs: [number, number, number, number, number][] = [
    [0.0,  3.55,  0.0,  1.42, 0],
    [-0.95, 3.05,  0.42, 1.05, 1],
    [0.92,  3.12, -0.35, 1.08, 0],
    [0.32,  3.18,  0.88, 0.98, 1],
    [-0.38, 3.22, -0.82, 1.02, 1],
    [0.12,  4.25,  0.10, 1.00, 0],
  ];
  for (const [px, py, pz, r, mIdx] of puffs) {
    const sp = placeMesh(g, new THREE.SphereGeometry(r, 22, 18), mIdx ? leafB : leafA, [px, py, pz]);
    sp.scale.set(1.06, 0.88, 1.02);
  }
  return g;
}

export function buildSmoothBush(parent: THREE.Object3D, at: XYZ, scale = 1.0, seed = 0) {
  const g = new THREE.Group();
  g.position.set(...at);
  g.scale.setScalar(scale);
  parent.add(g);
  const mA = matteToon(seed % 2 ? "#55b042" : "#64be4a");
  const mB = matteToon("#489c3c");
  for (const [x, y, z, r, k] of [[0, 0.36, 0, 0.48, 0], [-0.36, 0.28, 0.12, 0.36, 1], [0.36, 0.30, -0.08, 0.38, 0]] as const) {
    const sp = placeMesh(g, new THREE.SphereGeometry(r, 18, 14), k ? mB : mA, [x, y, z]);
    sp.scale.set(1.1, 0.82, 1.0);
  }
  return g;
}

export function buildSmoothStorefront(
  parent: THREE.Object3D,
  opts: { at: XYZ; rotY?: number; wallPalette: string[]; trimColor: string; awningColor: string; signText: string; height?: number },
) {
  const g = new THREE.Group();
  g.position.set(...opts.at);
  g.rotation.y = opts.rotY ?? 0;
  parent.add(g);

  const h = opts.height ?? 6.8;
  const w = 5.4, d = 4.6;
  const wallMat = brickWallMat(opts.signText, opts.wallPalette, "#c7bdb0", 3, 4);
  const trimMat = matteToon(opts.trimColor);
  const glassMat = enamelToon("#7bb4d8", 68, "#ffffff");
  const doorMat = matteToon("#6e432c");

  // Main softly beveled storefront volume + stone plinth + roof cornice
  rbox(g, [w, h, d], [0, h * 0.5, 0], wallMat, 0.10, 3);
  rbox(g, [w + 0.18, 0.45, d + 0.18], [0, 0.22, 0], trimMat, 0.06);
  rbox(g, [w + 0.36, 0.38, d + 0.36], [0, h + 0.08, 0], trimMat, 0.08);
  rbox(g, [w + 0.12, 0.22, d + 0.12], [0, 3.15, 0], trimMat, 0.05);

  // Ground-floor display windows + recessed shop door
  const fz = d * 0.5;
  rbox(g, [1.55, 1.65, 0.14], [-1.35, 1.45, fz + 0.02], trimMat, 0.04);
  rbox(g, [1.35, 1.45, 0.08], [-1.35, 1.45, fz + 0.08], glassMat, 0.02);
  rbox(g, [1.22, 2.25, 0.14], [1.25, 1.15, fz + 0.02], trimMat, 0.04);
  rbox(g, [1.02, 2.08, 0.08], [1.25, 1.10, fz + 0.08], doorMat, 0.02);

  // Curved striped storefront awning!
  const awningA = matteToon(opts.awningColor);
  const awningB = matteToon("#faf6ed");
  for (let i = 0; i < 7; i++) {
    const sx = -2.1 + i * 0.70;
    const slat = rbox(g, [0.71, 0.12, 1.05], [sx, 2.68, fz + 0.48], i % 2 ? awningB : awningA, 0.04);
    slat.rotation.x = 0.32;
  }

  // Painted wooden shop sign above awning!
  rbox(g, [2.85, 0.76, 0.14], [0, 3.68, fz + 0.08], trimMat, 0.04);
  const sign = placeMesh(g, new THREE.PlaneGeometry(2.65, 0.62), paintedSignMat(opts.signText), [0, 3.68, fz + 0.16], false, true);
  void sign;

  // Upper floor arched/beveled windows
  for (const wx of [-1.45, 0, 1.45]) {
    rbox(g, [0.98, 1.38, 0.14], [wx, 5.12, fz + 0.02], trimMat, 0.04);
    rbox(g, [0.80, 1.20, 0.08], [wx, 5.12, fz + 0.08], glassMat, 0.02);
    rbox(g, [1.10, 0.12, 0.22], [wx, 4.42, fz + 0.08], trimMat, 0.03);
  }
  return g;
}

export function buildSmoothStreetLamp(parent: THREE.Object3D, at: XYZ, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.y = rotY;
  parent.add(g);
  const iron = enamelToon("#384254", 54, "#b8c4d4");
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 1.35, 1.05) });
  placeMesh(g, new THREE.CylinderGeometry(0.08, 0.14, 0.75, 18), iron, [0, 0.375, 0]);
  placeMesh(g, new THREE.CylinderGeometry(0.05, 0.07, 3.4, 16), iron, [0, 2.4, 0]);
  // Smooth curved lamp neck
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 4.05, 0),
    new THREE.Vector3(0, 4.55, 0.22),
    new THREE.Vector3(0, 4.45, 0.85),
  ]);
  placeMesh(g, new THREE.TubeGeometry(curve, 18, 0.042, 10, false), iron, [0, 0, 0]);
  placeMesh(g, new THREE.SphereGeometry(0.18, 18, 14), glow, [0, 4.32, 0.88], false, false);
  return g;
}

export function addPuffyCloud(parent: THREE.Object3D, at: XYZ, scale = 1.0) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: "#fdfeff" });
  const puffs: [number, number, number, number][] = [
    [0, 0.15, 0, 1.35], [-1.15, -0.05, 0.1, 1.0], [1.15, -0.02, -0.1, 1.05],
    [-0.55, 0.45, -0.1, 0.95], [0.65, 0.40, 0.12, 0.92],
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
    m.scale.set(1.15, 0.72, 0.85);
    m.position.set(x, y, z);
    m.layers.set(NOINK);
    g.add(m);
  }
  g.position.set(...at);
  g.scale.setScalar(scale);
  parent.add(g);
  return g;
}
