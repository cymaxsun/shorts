import * as THREE from "three";

function mulberry(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Build a curved 3-blade grass tuft geometry with dark base -> sunlit tip vertex colors. */
function grassTuftGeo(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const baseCol = new THREE.Color("#2e5f20");
  const midCol = new THREE.Color("#5fa832");
  const tipCol = new THREE.Color("#a8d948");

  const blades = [
    {yaw: 0, lean: 0.08, h: 0.24, w: 0.032, ox: 0, oz: 0},
    {yaw: 2.1, lean: 0.11, h: 0.20, w: 0.028, ox: 0.015, oz: -0.01},
    {yaw: 4.2, lean: 0.09, h: 0.22, w: 0.030, ox: -0.014, oz: 0.012},
  ];

  let vOffset = 0;
  for (const b of blades) {
    const c = Math.cos(b.yaw);
    const s = Math.sin(b.yaw);
    const pushV = (lx: number, ly: number, lz: number, col: THREE.Color) => {
      const wx = b.ox + lx * c - lz * s;
      const wz = b.oz + lx * s + lz * c;
      positions.push(wx, ly, wz);
      normals.push(0, 0.85, 0.5);
      colors.push(col.r, col.g, col.b);
    };
    pushV(-b.w * 0.5, 0, 0, baseCol);
    pushV(b.w * 0.5, 0, 0, baseCol);
    pushV(-b.w * 0.34, b.h * 0.52, b.lean * 0.38, midCol);
    pushV(b.w * 0.34, b.h * 0.52, b.lean * 0.38, midCol);
    pushV(0, b.h, b.lean, tipCol);

    indices.push(
      vOffset + 0, vOffset + 1, vOffset + 2,
      vOffset + 1, vOffset + 3, vOffset + 2,
      vOffset + 2, vOffset + 3, vOffset + 4,
    );
    vOffset += 5;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Scatter thousands of sunlit 3D grass tufts in ONE InstancedMesh draw call. */
export function addInstancedGrass(
  parent: THREE.Object3D,
  opts: {
    count: number;
    xRange: [number, number];
    zRange: [number, number];
    yAt?: (x: number, z: number) => number;
    exclude?: (x: number, z: number) => boolean;
    scaleRange?: [number, number];
    seed?: number;
  },
): THREE.InstancedMesh {
  const rand = mulberry(opts.seed ?? 42);
  const geo = grassTuftGeo();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.0,
    side: THREE.DoubleSide,
    envMapIntensity: 0.55,
  });

  const placements: Array<{x: number; y: number; z: number; sx: number; sy: number; ry: number; tint: THREE.Color}> = [];
  const [sMin, sMax] = opts.scaleRange ?? [0.75, 1.55];
  let tries = 0;
  while (placements.length < opts.count && tries < opts.count * 6) {
    tries++;
    const x = opts.xRange[0] + rand() * (opts.xRange[1] - opts.xRange[0]);
    const z = opts.zRange[0] + rand() * (opts.zRange[1] - opts.zRange[0]);
    if (opts.exclude?.(x, z)) continue;
    const y = opts.yAt ? opts.yAt(x, z) : 0;
    const s = sMin + rand() * (sMax - sMin);
    const tint = new THREE.Color().setHSL(0.24 + (rand() - 0.5) * 0.04, 0.52 + rand() * 0.16, 0.52 + rand() * 0.14);
    placements.push({x, y, z, sx: s * (0.85 + rand() * 0.35), sy: s, ry: rand() * Math.PI * 2, tint});
  }

  const mesh = new THREE.InstancedMesh(geo, mat, placements.length);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  placements.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.ry, 0);
    dummy.scale.set(p.sx, p.sy, p.sx);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, p.tint);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  parent.add(mesh);
  return mesh;
}

/** Scatter 3D gravel ballast stones along a track corridor in ONE draw call. */
export function addInstancedBallastStones(
  parent: THREE.Object3D,
  opts: {
    count: number;
    xRange: [number, number];
    zHalfWidth: number;
    yBase: number;
    seed?: number;
  },
): THREE.InstancedMesh {
  const rand = mulberry(opts.seed ?? 99);
  const geo = new THREE.DodecahedronGeometry(0.036, 0);
  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.92,
    metalness: 0.04,
    envMapIntensity: 0.5,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, opts.count);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const palette = ["#9d968c", "#7e7871", "#b5aca0", "#6c6864", "#aba49a"];
  const col = new THREE.Color();

  for (let i = 0; i < opts.count; i++) {
    const x = opts.xRange[0] + rand() * (opts.xRange[1] - opts.xRange[0]);
    const z = (rand() * 2 - 1) * opts.zHalfWidth;
    const edgeDrop = Math.max(0, Math.abs(z) - opts.zHalfWidth * 0.65) * 0.28;
    dummy.position.set(x, opts.yBase - edgeDrop + rand() * 0.016, z);
    dummy.rotation.set(rand() * 3.14, rand() * 3.14, rand() * 3.14);
    dummy.scale.set(0.75 + rand() * 1.15, 0.48 + rand() * 0.55, 0.75 + rand() * 1.15);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    col.set(palette[Math.floor(rand() * palette.length)]);
    mesh.setColorAt(i, col);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  parent.add(mesh);
  return mesh;
}
