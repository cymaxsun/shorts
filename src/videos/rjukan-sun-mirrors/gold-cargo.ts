// Comical avalanche of bulging `$` money sacks, strapped green `$100` cash bricks,
// and fluttering dollar bills piling up across the mirror-assembly blueprint.
import * as T from "three";
import {NOINK, type PbrBundle} from "../../lib/pbr3d";

function clothMap() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ink = canvas.getContext("2d")!;
  const dye = ink.createLinearGradient(0, 0, 0, 256);
  dye.addColorStop(0, "#e6af3c");
  dye.addColorStop(0.68, "#ebb448");
  dye.addColorStop(1, "#a86724");
  ink.fillStyle = dye;
  ink.fillRect(0, 0, 512, 256);
  for (let x = 0; x < 512; x += 4) {
    ink.fillStyle = x % 12 === 0 ? "#f4d68a77" : "#83491932";
    ink.fillRect(x, 0, 1, 256);
  }
  ink.fillStyle = "#fff1ab43";
  for (let y = 0; y < 256; y += 4) ink.fillRect(0, y, 512, 1);
  ink.fillStyle = "#6c3c18";
  ink.font = "bold 83px Georgia, serif";
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  for (const x of [0, 128, 256, 384, 512]) ink.fillText("$", x, 132);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function billFaceMap() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#dce8cc";
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = "#69a65d";
  ctx.fillRect(8, 8, 240, 112);
  ctx.strokeStyle = "#2d5a2b";
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 232, 104);
  ctx.strokeStyle = "#d9ecc4";
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 220, 92);
  // Central medallion
  ctx.fillStyle = "#d8e9c6";
  ctx.beginPath();
  ctx.ellipse(128, 64, 34, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2d5a2b";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#254d24";
  ctx.font = "bold 46px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("$", 128, 66);
  ctx.font = "bold 20px Georgia, serif";
  ctx.fillText("100", 42, 34);
  ctx.fillText("100", 214, 34);
  ctx.fillText("100", 42, 96);
  ctx.fillText("100", 214, 96);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function billEdgeMap() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#d7e6c6";
  ctx.fillRect(0, 0, 128, 64);
  for (let y = 0; y < 64; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? "#85ab74" : "#b9d2a3";
    ctx.fillRect(0, y, 128, 2);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function sackBody() {
  const profile = new T.SplineCurve(
    [
      [0, 0.025], [0.26, 0.025], [0.38, 0.12], [0.41, 0.29], [0.38, 0.47], [0.29, 0.64],
      [0.14, 0.76], [0.095, 0.79], [0.15, 0.92], [0.10, 0.95], [0, 0.92],
    ].map(([r, y]) => new T.Vector2(r, y)),
  );
  const geo = new T.LatheGeometry(profile.getPoints(34), 32);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(x, z);
    const folds = 1 + 0.046 * Math.sin(a * 7 + y * 4) + 0.067 * Math.sin(a * 3 + 0.2);
    pos.setXYZ(i, x * folds, y, z * folds);
  }
  geo.computeVertexNormals();
  return geo;
}

// 11 bulging money bags (base row + stacked second tier forming a ridiculous pile!)
const sackLandings: readonly [impact: number, x: number, yOff: number, z: number, size: number, yaw: number][] = [
  [20.22, -0.52, 0.0, 0.22, 0.44, -0.16],
  [20.42, 0.22, 0.0, -0.24, 0.43, 0.28],
  [20.62, -0.88, 0.0, -0.22, 0.39, -0.22],
  [20.80, 0.62, 0.0, 0.24, 0.42, 0.17],
  [20.98, -0.18, 0.0, -0.32, 0.41, -0.29],
  [21.15, 0.92, 0.0, -0.18, 0.40, 0.31],
  [21.34, 0.14, 0.0, 0.28, 0.46, 0.05],
  [21.52, -0.44, 0.0, -0.02, 0.42, 0.42],
  // Second-tier stacked bags perched comically on top of the heap (kept clear of protagonist's face on left)
  [21.74, 0.16, 0.31, -0.04, 0.41, -0.14],
  [21.92, 0.56, 0.29, 0.02, 0.39, 0.22],
  [22.12, 0.32, 0.27, 0.18, 0.37, -0.35],
];

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function makeCostBags(root: T.Group, assets: PbrBundle) {
  const gold = assets.materials.plaster.clone();
  gold.color.set("#eee0bb");
  gold.map = clothMap();
  gold.roughness = 0.83;
  gold.normalScale.set(0.13, 0.13);
  const twine = assets.materials.oak.clone();
  twine.color.set("#e4ba54");
  const tieGeometry = new T.TorusGeometry(0.11, 0.027, 8, 24);
  tieGeometry.rotateX(Math.PI / 2);
  const body = sackBody();

  const sacks = sackLandings.map(([impact, x, yOff, z, size, yaw], i) => {
    const sack = new T.Group();
    const surface = new T.Mesh(body, gold);
    const tie = new T.Mesh(tieGeometry, twine);
    tie.position.y = 0.785;
    surface.castShadow = surface.receiveShadow = true;
    tie.castShadow = true;
    sack.add(surface, tie);
    root.add(sack);
    const release = impact - 0.38;
    const direction = i % 2 === 0 ? 1 : -1;
    return (t: number) => {
      sack.visible = t >= release;
      if (!sack.visible) return;
      const fall = T.MathUtils.clamp((t - release) / 0.38, 0, 1);
      const bounce = T.MathUtils.clamp((t - impact) / 0.18, 0, 1);
      const hop = Math.sin(Math.PI * bounce) * 0.10;
      const squash = 0.24 * (1 - T.MathUtils.smoothstep(t, impact, impact + 0.13)) * T.MathUtils.smoothstep(fall, 0.88, 1);
      const lean = 0.55 * direction * (1 - fall) + 0.22 * direction * Math.sin(bounce * Math.PI);
      sack.position.set(x + direction * 0.30 * (1 - fall), 0.918 + yOff + 2.65 * (1 - fall * fall) + hop, z - 0.12 * (1 - fall));
      sack.rotation.set(-0.28 * (1 - fall), yaw + 0.45 * direction * (1 - fall), lean);
      sack.scale.set(size * (1 + squash * 0.39), size * (1 - squash), size * (1 + squash * 0.39));
    };
  });

  // 34 strapped green $100 cash brick bundles piling up into ridiculous leaning towers across the table!
  const faceTex = billFaceMap();
  const edgeTex = billEdgeMap();
  const brickTop = new T.MeshStandardMaterial({map: faceTex, roughness: 0.78, envMapIntensity: 0.22});
  const brickSide = new T.MeshStandardMaterial({map: edgeTex, roughness: 0.82, envMapIntensity: 0.2});
  const brickMats = [brickSide, brickSide, brickTop, brickTop, brickSide, brickSide];
  const strapMat = new T.MeshStandardMaterial({color: "#e6b84c", roughness: 0.72, envMapIntensity: 0.2});
  const brickGeo = new T.BoxGeometry(0.27, 0.068, 0.135);
  const strapGeo = new T.BoxGeometry(0.055, 0.072, 0.141);

  const rand = seeded(800000);
  const bricks: ((t: number) => void)[] = [];
  // Build clustered leaning stacks of cash bricks around and atop the blueprint
  const stackCenters: [x: number, z: number, count: number, startImpact: number][] = [
    [-0.95, 0.34, 5, 20.32],
    [-0.22, 0.42, 4, 20.52],
    [0.44, 0.40, 5, 20.72],
    [0.98, 0.30, 5, 20.92],
    [-0.66, -0.42, 4, 21.08],
    [0.54, -0.40, 5, 21.26],
    [0.92, -0.44, 4, 21.46],
    [0.12, 0.06, 4, 21.66],
  ];

  for (const [cx, cz, count, baseImpact] of stackCenters) {
    for (let k = 0; k < count; k++) {
      const impact = baseImpact + k * 0.14 + rand() * 0.05;
      const release = impact - 0.34;
      const x = cx + (rand() - 0.5) * 0.16;
      const z = cz + (rand() - 0.5) * 0.14;
      const yRest = 0.954 + k * 0.069;
      const yaw = (rand() - 0.5) * 1.15;
      const tiltZ = (rand() - 0.5) * 0.09;
      const spinDir = rand() > 0.5 ? 1 : -1;

      const brick = new T.Group();
      const bodyMesh = new T.Mesh(brickGeo, brickMats);
      bodyMesh.castShadow = bodyMesh.receiveShadow = true;
      const strap = new T.Mesh(strapGeo, strapMat);
      brick.add(bodyMesh, strap);
      root.add(brick);

      bricks.push((t: number) => {
        brick.visible = t >= release;
        if (!brick.visible) return;
        const fall = T.MathUtils.clamp((t - release) / 0.34, 0, 1);
        const bounce = T.MathUtils.clamp((t - impact) / 0.13, 0, 1);
        const hop = Math.sin(Math.PI * bounce) * 0.06;
        brick.position.set(
          x + spinDir * 0.24 * (1 - fall),
          yRest + 2.55 * (1 - fall * fall) + hop,
          z + (1 - fall) * 0.12,
        );
        brick.rotation.set(
          (1 - fall) * 1.8 * spinDir,
          yaw + (1 - fall) * 1.6 * spinDir,
          tiltZ + (1 - fall) * 0.9,
        );
      });
    }
  }

  // 36 fluttering single $100 bills raining softly across the table & floor (continuous comic chaos!)
  const billGeo = new T.PlaneGeometry(0.24, 0.115, 4, 2);
  // Subtle natural paper curl
  const bPos = billGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const bx = bPos.getX(i);
    bPos.setZ(i, Math.sin((bx / 0.12) * Math.PI * 0.65) * 0.014);
  }
  billGeo.computeVertexNormals();
  const billMat = new T.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.84,
    side: T.DoubleSide,
    envMapIntensity: 0.18,
  });

  const bills: ((t: number) => void)[] = [];
  for (let i = 0; i < 36; i++) {
    const startT = 20.35 + (i / 36) * 2.85;
    const fallDur = 1.45 + rand() * 0.85;
    const endX = (rand() - 0.5) * 2.18;
    const endZ = (rand() - 0.5) * 1.12;
    const onFloor = i % 6 === 0;
    const restY = onFloor ? 0.032 + (i % 4) * 0.004 : 0.942 + (i % 5) * 0.016;
    const finalX = onFloor ? (i % 2 === 0 ? -1.45 : 1.42) + (rand() - 0.5) * 0.55 : endX;
    const finalZ = onFloor ? 0.62 + (rand() - 0.5) * 0.75 : endZ;
    const phase = rand() * Math.PI * 2;
    const yaw = rand() * Math.PI * 2;
    const sway = 0.18 + rand() * 0.22;

    const bill = new T.Mesh(billGeo, billMat);
    bill.layers.set(NOINK);
    bill.castShadow = false;
    bill.receiveShadow = true;
    root.add(bill);

    bills.push((t: number) => {
      bill.visible = t >= startT;
      if (!bill.visible) return;
      const u = T.MathUtils.clamp((t - startT) / fallDur, 0, 1);
      const easeY = 1 - Math.pow(1 - u, 1.35);
      const flutter = (1 - u) * Math.sin(t * 7.2 + phase);
      const swayX = (1 - u) * Math.sin(t * 4.4 + phase) * sway;
      const swayZ = (1 - u) * Math.cos(t * 3.8 + phase) * sway * 0.6;
      bill.position.set(finalX + swayX, T.MathUtils.lerp(3.25, restY, easeY), finalZ + swayZ);
      bill.rotation.set(-Math.PI / 2 + flutter * 0.65, yaw + (1 - u) * 2.2, flutter * 0.45);
    });
  }

  return (t: number) => {
    for (const pose of sacks) pose(t);
    for (const pose of bricks) pose(t);
    for (const pose of bills) pose(t);
  };
}
