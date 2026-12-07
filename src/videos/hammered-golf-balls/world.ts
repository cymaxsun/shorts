// ONE SINGLE UNIFIED 3D SCOTTISH COASTAL WORLD for "He Took a Hammer to a Brand-New Golf Ball":
// The open-entrance wooden Golf Equipment Shed sits physically RIGHT ON the coastal cliff bluff across the
// cobblestone terrace from the stone clubhouse — enabling a seamless 29.5-second 3D one-take from inside the
// workbench -> out past Hole 18 over the sea cliff -> swooping to Rival -> tracking Rival straight to the
// OPEN SHED ENTRANCE (seeing the exact same workbench from a fresh outside-in angle!) -> walking out past
// Caddy to the cliffside tee!
import * as THREE from "three";
import {
  addStylizedPine,
  markNoInk,
  noInkFallback,
  placePbrModel,
  stylizeModel,
  stylizedCobblestoneMat,
  stylizedGrassMat,
  stylizedWoodPlankMat,
  type PbrBundle,
  type PbrTextureSpec,
} from "../../lib/pbr3d";
import {addLightShaft, rbox} from "../../lib/smooth3d";
import {StickActor, type StickCharacterSpec} from "../../lib/stick2d";
import {
  hammeredMidairPos,
  smoothMidairPos,
  T_AIR_HAMMERED,
  T_AIR_SMOOTH,
  T_CHALL_LAUNCH,
  T_CROWD_ROAR,
  T_GREEN_LAND,
  T_GREEN_SHOT,
  T_HAMMER_1,
  T_HAMMER_2,
  T_HAMMER_3,
  T_HAMMER_4,
  T_HAMMER_5,
  T_RIVAL_LAUNCH,
  T_SPLASH_HIT,
  T_SPLASH_SHOT,
  type Location,
} from "./direction";
import {createAirflowVisualizer, createFlightTrail, createOceanSplash, createWobbleWindTrail} from "./props/airflow";
import {createHammeredGolfBall, createSmoothGolfBall} from "./props/golfBall";
import {
  createCoastalCloud,
  createGolfTee,
  createGreenFlagstick,
  createHickoryClub,
  createLeatherGolfBag,
  createLinksScoreboard,
  createSmoothBallTray,
} from "./props/golfGear";

export const HDRI = "assets/pbr/hdri/citrus_orchard_puresky_1k.hdr";

export const ASSETS = {
  hdris: [HDRI] as string[],
  textures: [
    {id: "rock_boulder_cracked", key: "cliff_rock", repeat: [5, 3], tint: "#7a8692", roughness: 0.92, normalScale: 0.18},
    {id: "medieval_blocks_05", key: "stone_wall", repeat: [4, 2], tint: "#939aa2", roughness: 0.9, normalScale: 0.2},
    {id: "bicolour_gravel", key: "bunker_sand", repeat: [3, 3], tint: "#ebd5a7", roughness: 0.92, normalScale: 0.14},
    {id: "clay_roof_tiles_02", key: "shed_roof", repeat: [4, 3], tint: "#8c4a38", roughness: 0.85, normalScale: 0.18},
  ] as PbrTextureSpec[],
  models: [
    "cross_pein_hammer",
    "WoodenTable_03",
    "bench_vice_01",
    "Lantern_01",
    "wooden_stool_01",
    "wooden_bookshelf_worn",
    "wooden_crate_01",
    "Barrel_02",
    "painted_wooden_bench",
    "binoculars",
    "wall_clock",
    {id: "clubhouse", path: "hammered-golf-balls/models/hall.glb"},
    {id: "cottage", path: "hammered-golf-balls/models/house.glb"},
  ],
};

// Cast Specs
const CHALLENGER_SPEC: StickCharacterSpec = {
  seed: 101,
  build: "adult",
  outfit: {style: "sweater", primary: "#3d6b59", secondary: "#e7dec8", accent: "#c5984b"},
  headgear: {hair: "parted", hairColor: "#3c281c", hat: "none"},
};

const RIVAL_SPEC: StickCharacterSpec = {
  seed: 202,
  build: "stout",
  outfit: {style: "tweed_suit", primary: "#7e2d3b", secondary: "#f5ebd6", accent: "#e0b548"},
  headgear: {hat: "bowler", hatColor: "#26202c", hatBand: "#c9963a", accessories: ["bowtie"], bowtieColor: "#c43844"},
  mustache: "handlebar",
  mustacheColor: "#3a251c",
};

const CADDY_SPEC: StickCharacterSpec = {
  seed: 303,
  build: "kid",
  outfit: {style: "overalls", primary: "#c99b56", secondary: "#4d647d", accent: "#e8d8b0"},
  headgear: {hat: "baseball_cap", hatColor: "#5c4c3e", hair: "tuft", hairColor: "#634129"},
};

const CROWD_SPECS: StickCharacterSpec[] = [
  {
    seed: 401,
    outfit: {style: "tweed_suit", primary: "#5a6b4e", secondary: "#efe6d1", accent: "#b88a42"},
    headgear: {hat: "fedora", hatColor: "#534438"},
    mustache: "bushy",
    mustacheColor: "#5c4c40",
  },
  {
    seed: 402,
    outfit: {style: "dress", primary: "#3a658c", secondary: "#f0e7d6", accent: "#d9a94c"},
    headgear: {hat: "boater", hatColor: "#e6cf98", hatBand: "#3a658c", hair: "bob", hairColor: "#5c3b28"},
  },
  {
    seed: 403,
    outfit: {style: "sweater", primary: "#b5693c", secondary: "#f0e5cf"},
    headgear: {hair: "curly", hairColor: "#463122", accessories: ["round_glasses"]},
  },
  {
    seed: 404,
    outfit: {style: "tweed_suit", primary: "#49566e", secondary: "#e8dec8", accent: "#c5984b"},
    headgear: {hat: "tophat", hatColor: "#24212b", hatBand: "#8a323e"},
    mustache: "handlebar",
    mustacheColor: "#8a8580",
  },
  {
    seed: 405,
    outfit: {style: "dress", primary: "#9c4d5b", secondary: "#f2e7d8"},
    headgear: {hair: "bun", hairColor: "#38261c"},
  },
  {
    seed: 406,
    outfit: {style: "sweater", primary: "#3b7670", secondary: "#f2e8d2"},
    headgear: {hat: "fedora", hatColor: "#3d332a"},
  },
  {
    seed: 407,
    outfit: {style: "tweed_suit", primary: "#7c5c3e", secondary: "#f0e6d2", accent: "#d1a34b"},
    headgear: {hair: "parted", hairColor: "#4a3321"},
    mustache: "stubble",
  },
];

function createStylizedOceanMat(): THREE.MeshStandardMaterial {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#1a6890";
  ctx.fillRect(0, 0, 512, 512);
  let s = 7711;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 80; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 36 + rand() * 96;
    ctx.strokeStyle = i % 3 === 0 ? "rgba(195, 238, 252, 0.34)" : "rgba(12, 56, 86, 0.28)";
    ctx.lineWidth = 3 + rand() * 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w * 0.5, y - 6 + rand() * 12, x + w, y);
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(26, 22);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    map,
    roughness: 0.22,
    metalness: 0.14,
    envMapIntensity: 0.88,
  });
}

function addSmoothCoastalRock(
  parent: THREE.Object3D,
  opts: {at: [number, number, number]; scale: [number, number, number]; color?: string; seed?: number; mat?: THREE.Material},
) {
  const {at, scale, color = "#6d7a88", seed = 1, mat} = opts;
  const geo = new THREE.IcosahedronGeometry(1, 3);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n =
      0.86 +
      0.16 * Math.sin(x * 2.3 + seed * 1.7) * Math.cos(z * 2.1 - seed) +
      0.08 * Math.sin(y * 3.4 + x * 2.2);
    const flatY = y < -0.45 ? -0.45 : y;
    pos.setXYZ(i, x * n, flatY * n, z * n);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(
    geo,
    mat ?? new THREE.MeshStandardMaterial({color, roughness: 0.9, metalness: 0.02, envMapIntensity: 0.28}),
  );
  m.position.set(...at);
  m.scale.set(...scale);
  m.castShadow = true;
  m.receiveShadow = true;
  markNoInk(m);
  parent.add(m);
  return m;
}

function createCoastalHeadland(
  width: number,
  depth: number,
  height: number,
  cliffSide: "east" | "west",
  rockMat: THREE.Material,
  grassMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const rockGeo = new THREE.BoxGeometry(width, height, depth, 18, 10, 18);
  const pos = rockGeo.attributes.position as THREE.BufferAttribute;
  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const depthFrac = (height * 0.5 - y) / height;
    const isSeaFace = cliffSide === "east" ? x > halfW - 1.5 : x < -halfW + 1.5;
    const isSideFace = Math.abs(z) > halfD - 1.5;
    const ledge = Math.sin(depthFrac * Math.PI * 3.5) * 0.65;
    const crag = Math.sin(z * 0.24 + y * 0.28) * 1.45 + Math.cos(z * 0.52 - y * 0.19) * 0.72;
    if (isSeaFace) {
      const sign = cliffSide === "east" ? 1 : -1;
      x += sign * (depthFrac * 4.8 + ledge + crag * (0.25 + depthFrac * 0.85));
    }
    if (isSideFace) {
      z += Math.sign(z) * (depthFrac * 3.6 + Math.sin(x * 0.22 + y * 0.3) * 1.1);
    }
    pos.setXYZ(i, x, y, z);
  }
  rockGeo.computeVertexNormals();
  const rock = new THREE.Mesh(rockGeo, rockMat);
  rock.position.y = height * 0.5 - 0.2;
  rock.receiveShadow = true;
  rock.castShadow = true;
  markNoInk(rock);
  g.add(rock);

  const turfGeo = new THREE.BoxGeometry(width + 1.2, 0.75, depth + 1.2, 16, 2, 16);
  const tPos = turfGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i), y = tPos.getY(i), z = tPos.getZ(i);
    const edgeDist = Math.min(Math.abs(Math.abs(x) - (halfW + 0.6)), Math.abs(Math.abs(z) - (halfD + 0.6)));
    const lipDrop = edgeDist < 1.8 ? (1.8 - edgeDist) * 0.32 : 0;
    const edgeWiggle = Math.sin(z * 0.28 + x * 0.24) * 0.45;
    tPos.setXYZ(i, x + (Math.abs(x) > halfW - 0.2 ? edgeWiggle : 0), y - lipDrop, z);
  }
  turfGeo.computeVertexNormals();
  const turf = new THREE.Mesh(turfGeo, grassMat);
  turf.position.y = height - 0.38;
  turf.receiveShadow = true;
  markNoInk(turf);
  g.add(turf);

  const foamGeo = new THREE.PlaneGeometry(4.2, depth + 8, 4, 18);
  foamGeo.rotateX(-Math.PI / 2);
  const foam = new THREE.Mesh(
    foamGeo,
    new THREE.MeshBasicMaterial({color: "#e6f8ff", transparent: true, opacity: 0.48, depthWrite: false}),
  );
  foam.position.set(cliffSide === "east" ? halfW + 4.4 : -halfW - 4.4, 0.06, 0);
  markNoInk(foam);
  g.add(foam);

  return g;
}

function createDistantRidge(radius: number): THREE.Mesh {
  const segs = 96;
  const geo = new THREE.CylinderGeometry(radius, radius * 1.06, 24, segs, 4, true);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (y > -6) {
      const a = Math.atan2(z, x);
      const openOceanMask = 0.28 + 0.72 * Math.pow(Math.sin(a * 0.5), 2);
      const ridgeH = (5.5 + 4.2 * Math.sin(a * 5 + 0.8) + 2.6 * Math.cos(a * 9 - 0.4)) * openOceanMask;
      const frac = (y + 12) / 24;
      pos.setY(i, -2 + frac * (ridgeH + 4));
    }
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    color: "#6d938c",
    roughness: 0.95,
    metalness: 0.0,
    side: THREE.BackSide,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(30, 0, 0);
  markNoInk(m);
  return m;
}

function createImpactBurst(color = "#fff5d8", count = 10): {
  group: THREE.Group;
  tick: (age: number) => void;
} {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({color, transparent: true, opacity: 0.9, depthWrite: false});
  const geo = new THREE.SphereGeometry(0.016, 6, 5);
  const dirs: THREE.Vector3[] = [];
  const meshes: THREE.Mesh[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.3;
    const elev = 0.25 + (i % 3) * 0.28;
    dirs.push(new THREE.Vector3(Math.cos(a), elev, Math.sin(a)).normalize());
    const m = new THREE.Mesh(geo, mat);
    group.add(m);
    meshes.push(m);
  }
  markNoInk(group);
  const tick = (age: number) => {
    const visible = age >= 0 && age < 0.38;
    group.visible = visible;
    if (!visible) return;
    const u = age / 0.38;
    mat.opacity = (1 - u) * 0.92;
    meshes.forEach((m, i) => {
      const dist = 0.04 + u * (0.28 + (i % 3) * 0.1);
      m.position.copy(dirs[i]).multiplyScalar(dist);
      m.position.y -= 0.16 * u * u;
      m.scale.setScalar(Math.max(0.01, (1 - u) * 1.2));
    });
  };
  return {group, tick};
}

// ===========================================================================
// UNIFIED WORLD: SCOTTISH COASTAL LINKS + WALK-IN GOLF SHED ON THE BLUFF
// ===========================================================================
export function buildWorld(assets: PbrBundle, _location: Location) {
  const root = new THREE.Group();
  root.name = "world_unified";

  // Crisp coastal sunlight + warm-vs-cool contrast
  const hemi = new THREE.HemisphereLight("#c2e0ff", "#2e463a", 0.48);
  root.add(hemi);

  const sun = new THREE.DirectionalLight("#fff2d4", 2.55);
  sun.position.set(-22, 36, 28);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 140;
  sun.shadow.camera.left = -35;
  sun.shadow.camera.right = 85;
  sun.shadow.camera.top = 35;
  sun.shadow.camera.bottom = -25;
  sun.shadow.bias = -0.0006;
  root.add(sun);

  const rim = new THREE.DirectionalLight("#6ba8e6", 0.65);
  rim.position.set(42, 16, -34);
  root.add(rim);

  // Materials
  const linksGrass = stylizedGrassMat({
    key: "links_fairway",
    baseColor: "#65964a",
    lightStroke: "#86b85e",
    darkStroke: "#467035",
    repeat: [8, 8],
  });
  const greenMat = stylizedGrassMat({
    key: "putting_green",
    baseColor: "#469c50",
    lightStroke: "#63ba67",
    darkStroke: "#32783c",
    repeat: [4, 4],
  });
  const cobbleMat = stylizedCobblestoneMat({
    key: "clubhouse_terrace",
    palette: ["#b8b2a6", "#a8a296", "#c4beb2", "#9e988c"],
    grout: "#66625c",
    snowDusting: 0,
    repeat: [7, 7],
  });
  const shedFloorMat = stylizedWoodPlankMat({
    key: "shed_floor",
    palette: ["#825636", "#754c2f", "#8a5d3b", "#6e462b"],
    seamColor: "#331c10",
    repeat: [3, 3],
    roughness: 0.78,
  });
  const shedWallMat = stylizedWoodPlankMat({
    key: "shed_wall",
    palette: ["#996b45", "#8f623e", "#a2734b", "#845836"],
    seamColor: "#3d2213",
    repeat: [3, 2],
    roughness: 0.84,
  });
  const shedBeamMat = stylizedWoodPlankMat({
    key: "shed_beam",
    palette: ["#543520", "#492d1b"],
    seamColor: "#24140a",
    repeat: [2, 1],
    roughness: 0.82,
  });
  const cliffRockMat = assets.materials.cliff_rock;
  const sandMat = assets.materials.bunker_sand;
  const roofMat = assets.materials.shed_roof;
  const oceanMat = createStylizedOceanMat();

  // ---- 1. OCEAN, DISTANT HORIZON RIDGE, NEAR & FAR SCULPTED HEADLANDS ----
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(580, 480), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(45, 0, -10);
  ocean.receiveShadow = true;
  markNoInk(ocean);
  root.add(ocean);
  root.add(createDistantRidge(185));

  const nearHeadland = createCoastalHeadland(34, 34, 14.0, "east", cliffRockMat, linksGrass);
  nearHeadland.position.set(-14.5, 0, 0);
  root.add(nearHeadland);

  const farHeadland = createCoastalHeadland(42, 38, 14.0, "west", cliffRockMat, linksGrass);
  farHeadland.position.set(80.0, 0, 0);
  root.add(farHeadland);

  // Expansive cobblestone terrace linking Clubhouse (North-West) directly to the Open Golf Shed Entrance (South-West)!
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.14, 13.5), cobbleMat);
  terrace.position.set(-8.6, 13.99, -0.4);
  terrace.receiveShadow = true;
  markNoInk(terrace);
  root.add(terrace);

  // Tee-box turf & subtle carved oak markers placed wide at z = ±2.35
  const teeBox = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 4.8), greenMat);
  teeBox.position.set(1.0, 14.0, 0.1);
  teeBox.receiveShadow = true;
  markNoInk(teeBox);
  root.add(teeBox);

  const teeBlockMat = stylizedWoodPlankMat({key: "tee_marker", palette: ["#6d4528", "#5b371e"], repeat: [1, 1]});
  for (const mz of [-2.35, 2.55]) {
    rbox(root, [0.22, 0.12, 0.22], [1.55, 14.11, mz], teeBlockMat, 0.02);
  }

  // Far cliff putting green, bunker & crimson "18" flagstick
  const green = new THREE.Mesh(new THREE.CylinderGeometry(7.0, 7.5, 0.18, 32), greenMat);
  green.position.set(66.5, 14.01, -0.35);
  green.receiveShadow = true;
  markNoInk(green);
  root.add(green);

  const bunkerGeo = new THREE.CylinderGeometry(2.6, 2.2, 0.14, 20);
  bunkerGeo.scale(1.4, 1, 0.85);
  const bunker = new THREE.Mesh(bunkerGeo, sandMat);
  bunker.position.set(62.2, 13.99, 4.6);
  bunker.receiveShadow = true;
  markNoInk(bunker);
  root.add(bunker);

  const flagstick = createGreenFlagstick();
  flagstick.group.position.set(67.2, 14.09, -0.35);
  root.add(flagstick.group);

  // Smooth coastal rocks, stylized pines & off-center clouds
  const seaRocks: [number, number, number, [number, number, number], number][] = [
    [5.8, 0.6, -7.2, [3.2, 2.2, 2.6], 1],
    [6.6, 0.5, 7.6, [3.6, 2.4, 2.8], 2],
    [4.4, 13.8, -8.2, [1.8, 1.1, 1.5], 3],
    [4.2, 13.8, 7.8, [1.7, 1.0, 1.6], 4],
    [55.6, 0.8, -8.4, [3.8, 2.8, 3.0], 5],
    [56.2, 0.6, 7.5, [3.4, 2.3, 2.8], 6],
    [58.8, 13.7, -8.5, [2.0, 1.2, 1.6], 7],
    [59.0, 13.7, 8.2, [2.1, 1.2, 1.7], 8],
    [24.0, 1.2, -32.0, [5.8, 4.8, 4.2], 9],
    [46.0, 1.4, -38.0, [7.2, 5.8, 4.8], 10],
  ];
  seaRocks.forEach(([x, y, z, scale, seed]) => {
    addSmoothCoastalRock(root, {at: [x, y, z], scale, mat: cliffRockMat, seed});
  });

  const pines: [number, number, number, number, number][] = [
    [-19.5, 14.0, -11.0, 6.8, 0.4],
    [-16.2, 14.0, -13.5, 5.4, 1.2],
    [-8.5, 14.0, -11.2, 6.2, 2.3],
    [-2.5, 14.0, -10.5, 5.0, 0.9],
    [-16.5, 14.0, 11.2, 6.4, 1.7],
    [-4.2, 14.0, 10.6, 5.6, 2.8],
    [-12.8, 14.0, 8.4, 5.8, 1.1],
    [73.5, 14.0, -9.8, 6.8, 0.6],
    [76.2, 14.0, -5.5, 5.9, 1.9],
    [75.5, 14.0, 7.4, 6.5, 2.5],
    [69.8, 14.0, 10.2, 5.3, 0.2],
    [82.0, 14.0, 1.5, 7.4, 1.4],
  ];
  pines.forEach(([x, y, z, h, rotY]) => {
    addStylizedPine(root, {at: [x, y, z], height: h, color: "#32694d", rotY});
  });

  const clouds: [number, number, number, number, number][] = [
    [12, 52, -55, 3.8, 1],
    [62, 56, -64, 4.6, 2],
    [98, 48, -32, 3.8, 3],
    [-22, 52, -42, 3.5, 4],
    [40, 48, 56, 3.6, 5],
  ];
  clouds.forEach(([x, y, z, s, seed]) => {
    const cl = createCoastalCloud(s, seed);
    cl.position.set(x, y, z);
    root.add(cl);
  });

  // ---- 2. CLUBHOUSE, COTTAGE, SCOREBOARD & REAL WALK-IN OPEN-ENTRANCE GOLF SHED! ----
  const clubhouse = placePbrModel(root, assets.models, "clubhouse", {
    at: [-14.2, 14.0, -5.8],
    height: 10.2,
    rotY: Math.PI * 0.44,
  });
  stylizeModel(clubhouse, {normalFactor: 0.16, blurAlbedo: 1.2, saturate: 1.08});

  // Charming yellow Scottish cottage framing the cheering crowd gallery on the north terrace!
  const cottage = placePbrModel(root, assets.models, "cottage", {
    at: [-8.4, 14.0, -10.4],
    height: 5.8,
    rotY: 0.18,
  });
  stylizeModel(cottage, {normalFactor: 0.16, blurAlbedo: 1.2, saturate: 1.08});

  const bench1 = placePbrModel(root, assets.models, "painted_wooden_bench", {at: [-4.6, 14.0, -7.8], height: 0.88, rotY: 0.22});
  stylizeModel(bench1, {normalFactor: 0.15});

  const scoreboard = createLinksScoreboard();
  scoreboard.position.set(-2.3, 14.0, -4.4);
  scoreboard.rotation.y = 0.25;
  root.add(scoreboard);

  // ---- REAL 3D WALK-IN GOLF EQUIPMENT SHED AT (-8.2, 14.0, 5.8) WITH WIDE NORTH ENTRANCE FACING THE TERRACE! ----
  const shedGroup = new THREE.Group();
  shedGroup.position.set(-8.2, 14.0, 5.8);
  root.add(shedGroup);

  // Floor (5.4 x 4.4 m, NOINK)
  const sFloor = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.16, 4.5), shedFloorMat);
  sFloor.position.set(0, 0.04, 0);
  sFloor.receiveShadow = true;
  markNoInk(sFloor);
  shedGroup.add(sFloor);

  // Back wall (South, z = +2.15), West wall (x = -2.65), East wall (x = +2.65)
  const sBack = new THREE.Mesh(new THREE.BoxGeometry(5.4, 3.25, 0.18), shedWallMat);
  sBack.position.set(0, 1.62, 2.15);
  sBack.castShadow = true;
  sBack.receiveShadow = true;
  shedGroup.add(sBack);

  const sWest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.25, 4.4), shedWallMat);
  sWest.position.set(-2.65, 1.62, 0);
  sWest.castShadow = true;
  sWest.receiveShadow = true;
  shedGroup.add(sWest);

  const sEast = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.25, 4.4), shedWallMat);
  sEast.position.set(2.65, 1.62, 0);
  sEast.castShadow = true;
  sEast.receiveShadow = true;
  shedGroup.add(sEast);

  // Front wall (North, z = -2.15) with WIDE OPEN SUNLIT ENTRANCE spanning x ∈ [-1.65, +1.65], y ∈ [0, 2.55]!
  const sFrontL = new THREE.Mesh(new THREE.BoxGeometry(1.05, 3.25, 0.18), shedWallMat);
  sFrontL.position.set(-2.16, 1.62, -2.15);
  sFrontL.castShadow = true;
  sFrontL.receiveShadow = true;
  shedGroup.add(sFrontL);

  const sFrontR = new THREE.Mesh(new THREE.BoxGeometry(1.05, 3.25, 0.18), shedWallMat);
  sFrontR.position.set(2.16, 1.62, -2.15);
  sFrontR.castShadow = true;
  sFrontR.receiveShadow = true;
  shedGroup.add(sFrontR);

  const sTransom = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.72, 0.18), shedWallMat);
  sTransom.position.set(0, 2.89, -2.15);
  sTransom.castShadow = true;
  shedGroup.add(sTransom);

  // Rustic timber doorposts, lintel & ceiling rafters
  for (const dx of [-1.66, 1.66]) {
    rbox(shedGroup, [0.16, 2.58, 0.24], [dx, 1.29, -2.15], shedBeamMat, 0.015);
  }
  rbox(shedGroup, [3.48, 0.16, 0.26], [0, 2.58, -2.15], shedBeamMat, 0.015);
  for (const rx of [-1.8, -0.6, 0.6, 1.8]) {
    rbox(shedGroup, [0.14, 0.16, 4.3], [rx, 3.16, 0], shedBeamMat, 0.015);
  }

  // Pitched clay-tile shed roof (looks great from outside on the terrace & from the cliff crane!)
  const roofSlopeL = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.16, 2.85), roofMat);
  roofSlopeL.position.set(0, 3.68, -1.18);
  roofSlopeL.rotation.x = -0.36;
  roofSlopeL.castShadow = true;
  shedGroup.add(roofSlopeL);

  const roofSlopeR = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.16, 2.85), roofMat);
  roofSlopeR.position.set(0, 3.68, 1.18);
  roofSlopeR.rotation.x = 0.36;
  roofSlopeR.castShadow = true;
  shedGroup.add(roofSlopeR);

  // Warm lantern point light + subtle sunlit doorway shaft pouring into the shed!
  const lanternLight = new THREE.PointLight("#ffa238", 4.4, 6.2, 1.5);
  lanternLight.position.set(0.66, 1.24, -0.18);
  shedGroup.add(lanternLight);

  const shedShaft = addLightShaft(shedGroup, {
    from: [-0.25, 2.45, -2.3],
    to: [0.15, 0.45, 0.15],
    color: "#ffdf9b",
    opacity: 0.17,
    rTop: 0.72,
    rBot: 1.48,
  });
  markNoInk(shedShaft);

  // Real Poly Haven CC0 interior workbench & props (world coords: shed origin = (-8.2, 14.0, 5.8))
  const bench = placePbrModel(shedGroup, assets.models, "WoodenTable_03", {at: [0.0, 0.10, -0.22], height: 0.88});
  stylizeModel(bench, {normalFactor: 0.16, blurAlbedo: 1.2});

  const vice = placePbrModel(shedGroup, assets.models, "bench_vice_01", {at: [-0.62, 0.98, -0.45], height: 0.24, rotY: 0.42});
  stylizeModel(vice, {normalFactor: 0.18});

  const lantern = placePbrModel(shedGroup, assets.models, "Lantern_01", {at: [0.64, 0.98, -0.18], height: 0.34, rotY: -0.5});
  stylizeModel(lantern, {normalFactor: 0.16});

  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.048, 12, 10),
    new THREE.MeshBasicMaterial({color: "#ffe494"}),
  );
  flame.position.set(0.64, 1.11, -0.18);
  markNoInk(flame);
  shedGroup.add(flame);

  const shelf = placePbrModel(shedGroup, assets.models, "wooden_bookshelf_worn", {at: [-1.75, 0.10, 1.72], height: 1.95, rotY: Math.PI});
  stylizeModel(shelf, {normalFactor: 0.15});

  const clock = placePbrModel(shedGroup, assets.models, "wall_clock", {at: [-0.2, 2.25, 2.02], height: 0.44, rotY: Math.PI});
  stylizeModel(clock, {normalFactor: 0.12});

  const stool = placePbrModel(shedGroup, assets.models, "wooden_stool_01", {at: [-1.42, 0.10, -0.68], height: 0.56, rotY: 0.4});
  stylizeModel(stool, {normalFactor: 0.16});

  // Exterior shed entrance dressing (crate & barrel flanking the open doorway!)
  const extCrate = placePbrModel(shedGroup, assets.models, "wooden_crate_01", {at: [-2.18, 0.0, -2.62], height: 0.56, rotY: 0.24});
  stylizeModel(extCrate, {normalFactor: 0.16});

  const extBarrel = placePbrModel(shedGroup, assets.models, "Barrel_02", {at: [2.15, 0.0, -2.58], height: 0.86, rotY: -0.3});
  stylizeModel(extBarrel, {normalFactor: 0.16});

  const shedBag = createLeatherGolfBag();
  shedBag.position.set(1.12, 0.10, 1.15);
  shedBag.rotation.set(0.1, 0.45, -0.08);
  shedGroup.add(shedBag);

  const tray = createSmoothBallTray();
  tray.position.set(-0.34, 0.98, -0.22);
  tray.rotation.y = 0.14;
  shedGroup.add(tray);

  // Dark oak anvil block directly IN FRONT OF Challenger's right hand (shed local [0.14, 1.00, -0.36] -> world [-8.06, 15.00, 5.44])!
  rbox(
    shedGroup,
    [0.18, 0.045, 0.18],
    [0.14, 1.002, -0.36],
    stylizedWoodPlankMat({key: "anvil_pad", palette: ["#472d1c", "#3e2617"], repeat: [1, 1]}),
    0.008,
  );

  // Hero ball on the shed workbench (world pos [-8.06, 15.072, 5.44]) — visibly transforms from gleaming smooth to deeply dented!
  const shedHeroBall = createHammeredGolfBall(0.048, 0.12);
  shedHeroBall.mesh.position.set(0.14, 1.072, -0.36);
  shedGroup.add(shedHeroBall.mesh);

  // REAL FORWARD-FACING PERPENDICULAR CROSS-PEIN HAMMER:
  // Challenger stands on SOUTH side of bench (local [0.0, 0.10, +0.34]) facing NORTH (-Z) toward the ball and open doorway!
  // Handle points straight FORWARD (-Z, perpendicular to his shoulders!), steel face points straight DOWN (-Y)!
  const hammerPivot = new THREE.Group();
  hammerPivot.position.set(0.14, 1.12, -0.10);
  const hammerModel = placePbrModel(hammerPivot, assets.models, "cross_pein_hammer", {
    height: 0.38,
    ground: false,
    centerXZ: true,
    rotY: Math.PI / 2,
    rotZ: -Math.PI / 2,
  });
  stylizeModel(hammerModel, {normalFactor: 0.16, metalRoughness: [0.2, 0.38]});
  // Centered cleanly so steel striking face lands DEAD-CENTER on top of shedHeroBall at z = -0.36!
  hammerModel.position.set(0, 0, -0.11);
  shedGroup.add(hammerPivot);

  const strikeBurst = createImpactBurst("#fff6d4", 12);
  strikeBurst.group.position.set(0.14, 1.115, -0.36);
  shedGroup.add(strikeBurst.group);

  // ---- 3. TEE-BOX GEAR, HERO BALLS, COMET TRAILS, MIDAIR AIRFLOW & SPLASH ----
  const teeChall = createGolfTee(0.075);
  teeChall.position.set(1.55, 14.05, -0.75);
  root.add(teeChall);

  const teeRival = createGolfTee(0.075);
  teeRival.position.set(1.55, 14.05, 0.95);
  root.add(teeRival);

  const challClub = createHickoryClub({headColor: "#4c2b1a", length: 0.86});
  root.add(challClub);
  const rivalClub = createHickoryClub({headColor: "#6e2632", length: 0.86});
  root.add(rivalClub);
  const caddyBag = createLeatherGolfBag();
  root.add(caddyBag);

  const hammeredBall = createHammeredGolfBall(0.055, 0.12);
  root.add(hammeredBall.mesh);

  const smoothBall = createSmoothGolfBall(0.055);
  root.add(smoothBall);

  const caddyOfferBall = createSmoothGolfBall(0.048);
  root.add(caddyOfferBall);

  // Moving comet-tail flight trails (zero frozen stripes behind the tee!)
  const challTrailPts: THREE.Vector3[] = [];
  const rivalTrailPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 32; i++) {
    const u = i / 32;
    challTrailPts.push(new THREE.Vector3(THREE.MathUtils.lerp(1.55, 28.0, u), 14.18 + 14.2 * u - 2.4 * u * u, -0.68));
    const uFast = 1 - Math.pow(1 - u, 1.38);
    rivalTrailPts.push(new THREE.Vector3(THREE.MathUtils.lerp(1.55, 31.5, uFast), 14.18 + 11.2 * u - 2.6 * u * u, 0.92));
  }
  const challTrail = createFlightTrail(challTrailPts, "#ffe688", 0.085, 0.45);
  root.add(challTrail.mesh);
  const rivalTrail = createFlightTrail(rivalTrailPts, "#ffffff", 0.095, 0.48);
  root.add(rivalTrail.mesh);

  const smoothAir = createAirflowVisualizer("smooth", 0.22);
  root.add(smoothAir.group);

  const hammeredAir = createAirflowVisualizer("hammered", 0.22);
  root.add(hammeredAir.group);

  const challBurst = createImpactBurst("#e8f5d6", 12);
  challBurst.group.position.set(1.55, 14.12, -0.75);
  root.add(challBurst.group);

  const rivalBurst = createImpactBurst("#ffffff", 14);
  rivalBurst.group.position.set(1.55, 14.12, 0.95);
  root.add(rivalBurst.group);

  const greenBounceBurst = createImpactBurst("#d8f0c0", 10);
  greenBounceBurst.group.position.set(64.6, 14.14, -0.42);
  root.add(greenBounceBurst.group);

  const oceanSplash = createOceanSplash();
  oceanSplash.group.position.set(35.8, 0.02, 0.95);
  root.add(oceanSplash.group);

  const wobbleWind = createWobbleWindTrail();
  root.add(wobbleWind.group);

  // Smooth physical walk path AROUND the east end of the workbench and straight out through the open doorway (zero desk clipping!)
  const challExitCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-8.22, 14.10, 6.14),
    new THREE.Vector3(-6.86, 14.10, 6.08),
    new THREE.Vector3(-6.74, 14.10, 4.95),
    new THREE.Vector3(-6.62, 14.00, 3.20),
    new THREE.Vector3(-5.85, 14.00, 0.35),
  ]);
  const exitPosTmp = new THREE.Vector3();

  function sampleSmoothSplashPos(st: number, includeWobble = true): THREE.Vector3 {
    const fallDur = T_SPLASH_HIT - T_SPLASH_SHOT;
    const u = (st - T_SPLASH_SHOT) / fallDur;
    const uc = THREE.MathUtils.clamp(u, -0.2, 1.0);
    const prog = 1 - Math.pow(1 - uc, 2.3);
    const x = THREE.MathUtils.lerp(31.8, 35.8, prog);
    const wobbleEnv = includeWobble ? Math.sin(Math.min(1, Math.max(0, uc) * 1.45) * Math.PI) : 0;
    const wobbleZ = Math.sin(st * 15.5) * 1.65 * wobbleEnv;
    const wobbleX = Math.cos(st * 12.0) * 0.65 * wobbleEnv;
    const wobbleY = Math.sin(st * 19.0) * 0.55 * wobbleEnv;
    const yBase = uc < 0 ? 17.8 - uc * 3.0 : THREE.MathUtils.lerp(17.8, 0.0, Math.pow(uc, 2.25));
    return new THREE.Vector3(x + wobbleX, Math.max(-0.5, yBase + wobbleY), 0.95 + wobbleZ);
  }

  // ---- 4. UNIFIED STICK CAST ----
  const challenger = new StickActor(CHALLENGER_SPEC, {at: [-8.22, 14.10, 6.14]});
  root.add(challenger.root);

  const rival = new StickActor(RIVAL_SPEC, {at: [-9.2, 14.0, -1.8]});
  root.add(rival.root);

  const caddy = new StickActor(CADDY_SPEC, {at: [-5.1, 14.0, 1.25]});
  root.add(caddy.root);

  // 7 cheering spectators cleanly grouped on the north terrace in front of the cottage & pines!
  const crowdPositions: [number, number, number][] = [
    [-5.8, 14.0, -6.4],
    [-4.9, 14.0, -7.2],
    [-4.1, 14.0, -6.3],
    [-3.3, 14.0, -7.0],
    [-2.5, 14.0, -6.5],
    [-6.4, 14.0, -7.4],
    [-3.8, 14.0, -7.8],
  ];
  const crowd = CROWD_SPECS.map((spec, i) => {
    const a = new StickActor(spec, {at: crowdPositions[i]});
    root.add(a.root);
    return a;
  });

  noInkFallback(root);

  // Realistic 2-handed double-pendulum golf swing kinematics
  function evalGolfSwing(
    time: number,
    tStart: number,
    tHit: number,
    ballX: number,
    ballZ: number,
    power: number,
  ) {
    const shX = ballX - 0.02;
    const shY = 15.26;
    const shZ = ballZ - 0.16;
    const armLen = 0.36;
    const maxBackArm = -1.65 * power;
    const maxBackWrist = -0.82 * power;
    const maxFollowArm = 1.95 * power;
    const maxFollowWrist = 0.65 * power;

    let armAng = -0.06;
    let wristCock = 0.04;
    let torsoTilt = 3;

    const tTop = tHit - 0.16;
    if (time < tStart) {
      armAng = -0.06 + Math.sin(time * 3.0) * 0.015;
      wristCock = 0.04;
      torsoTilt = 3;
    } else if (time < tTop) {
      const u = THREE.MathUtils.clamp((time - tStart) / (tTop - tStart), 0, 1);
      const e = u * u * (3 - 2 * u);
      armAng = THREE.MathUtils.lerp(-0.06, maxBackArm, e);
      wristCock = THREE.MathUtils.lerp(0.04, maxBackWrist, Math.pow(e, 0.85));
      torsoTilt = THREE.MathUtils.lerp(3, -11 * power, e);
    } else if (time < tHit) {
      const u = THREE.MathUtils.clamp((time - tTop) / (tHit - tTop), 0, 1);
      const armEase = u * u;
      const lagRelease = Math.pow(u, 2.6);
      armAng = THREE.MathUtils.lerp(maxBackArm, 0.04, armEase);
      wristCock = THREE.MathUtils.lerp(maxBackWrist, 0.0, lagRelease);
      torsoTilt = THREE.MathUtils.lerp(-11 * power, 5, armEase);
    } else {
      const u = THREE.MathUtils.clamp((time - tHit) / 0.42, 0, 1);
      const decel = 1 - Math.pow(1 - u, 2.3);
      armAng = THREE.MathUtils.lerp(0.04, maxFollowArm, decel);
      wristCock = THREE.MathUtils.lerp(0.0, maxFollowWrist, Math.pow(decel, 1.15));
      torsoTilt = THREE.MathUtils.lerp(5, 13 * power, decel);
    }

    const clubRotZ = armAng + wristCock;
    const clubRotX = 0.14 * Math.cos(armAng * 0.7);
    const hx = shX + Math.sin(armAng) * armLen;
    const hy = shY - Math.cos(armAng) * armLen;
    const hz = shZ + 0.08 * Math.cos(armAng * 0.8);
    const lx = hx + Math.sin(clubRotZ) * 0.09;
    const ly = hy - Math.cos(clubRotZ) * 0.09;
    const lz = hz + Math.sin(clubRotX) * 0.05;

    return {
      handPos: [hx, hy, hz] as [number, number, number],
      lowerHandPos: [lx, ly, lz] as [number, number, number],
      clubRotZ,
      clubRotX,
      torsoTilt,
    };
  }

  const strikeEvents = [T_HAMMER_1, T_HAMMER_2, T_HAMMER_3, T_HAMMER_4, T_HAMMER_5];

  const tick = (cam: THREE.PerspectiveCamera, time: number) => {
    oceanMat.map!.offset.x = (time * 0.045) % 1;
    oceanMat.map!.offset.y = Math.sin(time * 0.35) * 0.04;
    flagstick.tick(time);
    lanternLight.intensity = 4.3 + Math.sin(time * 9.5) * 0.25;

    // ---- 1. SHED HAMMERING (0:00–22.0 s, inside the unified 3D shed!) ----
    let handY = 1.19 + Math.sin(time * 2.4) * 0.012;
    let handZ = -0.09;
    let pitchUp = 0.24; // positive rotX lifts -Z steel head UP cleanly in front of Challenger!
    let burstAge = -1;
    let shoulderBob = 0;

    for (const th of strikeEvents) {
      const dt = time - th;
      if (dt >= -0.42 && dt <= 0.42) {
        if (dt < -0.10) {
          const u = (dt + 0.42) / 0.32;
          const e = u * u * (3 - 2 * u);
          handY = THREE.MathUtils.lerp(1.19, 1.34, e);
          handZ = THREE.MathUtils.lerp(-0.09, -0.05, e);
          pitchUp = THREE.MathUtils.lerp(0.24, 0.72, e);
          shoulderBob = -e * 3.0;
        } else if (dt < 0) {
          const u = (dt + 0.10) / 0.10;
          const accel = u * u;
          handY = THREE.MathUtils.lerp(1.34, 1.115, accel);
          handZ = THREE.MathUtils.lerp(-0.05, -0.10, accel);
          pitchUp = THREE.MathUtils.lerp(0.72, 0.0, Math.pow(u, 2.3));
          shoulderBob = THREE.MathUtils.lerp(-3.0, 5.5, accel);
        } else {
          const u = dt / 0.42;
          const bounce = Math.sin(Math.min(1, u * 1.3) * Math.PI) * 0.04;
          const settle = 1 - Math.pow(1 - u, 2.2);
          handY = THREE.MathUtils.lerp(1.115, 1.20, settle) + bounce;
          handZ = THREE.MathUtils.lerp(-0.10, -0.09, settle);
          pitchUp = THREE.MathUtils.lerp(0.0, 0.26, settle) + bounce * 1.6;
          shoulderBob = THREE.MathUtils.lerp(5.5, 0.0, settle);
        }
        if (dt >= 0) burstAge = dt;
      }
    }

    const lowered = THREE.MathUtils.smoothstep(time, 16.3, 17.0);
    hammerPivot.position.set(
      0.14,
      THREE.MathUtils.lerp(handY, 1.02, lowered),
      THREE.MathUtils.lerp(handZ, -0.10, lowered),
    );
    hammerPivot.rotation.set(THREE.MathUtils.lerp(pitchUp, -0.03, lowered), 0, 0);

    let dents = 0.0;
    if (time >= T_HAMMER_1) dents = 0.42;
    if (time >= T_HAMMER_2) dents = 0.72;
    if (time >= T_HAMMER_3) dents = 0.92;
    if (time >= T_HAMMER_4) dents = 1.0;
    shedHeroBall.setDentStrength(dents);
    shedHeroBall.mesh.visible = time < 21.85;
    shedHeroBall.mesh.rotation.y = time < 14 ? 0.2 + Math.floor(Math.max(0, time - 0.65)) * 0.9 : 2.2;
    strikeBurst.tick(burstAge);

    // ---- 2. CHALLENGER CONTINUOUS TIMELINE (Shed -> Picks Up Ball -> Walk Out Past Caddy -> Push Away -> Physically Places Ball on Tee -> Swing!) ----
    const inShedPhase = time < 21.85;
    const exitShedU = THREE.MathUtils.smoothstep(time, 21.85, 24.4);
    const walkTeeU = THREE.MathUtils.smoothstep(time, 25.6, 28.05);
    const isPushingOffer = time >= 24.65 && time < 25.75;
    const isTeeingBall = time >= 28.05 && time < 29.40;
    const challPlaceU = THREE.MathUtils.smoothstep(time, 28.10, 28.90);
    const challStandU = THREE.MathUtils.smoothstep(time, 28.95, 29.40);
    const challBendAmt = challPlaceU * (1 - challStandU);
    const inChallSwing = time >= 29.40 && time < 32.35;

    let cx = -8.22;
    let cy = 14.10;
    let cz = 6.14;
    if (!inShedPhase && time < 25.6) {
      // Smooth continuous walk AROUND the east side of the workbench and straight out through the open north doorway (zero desk clipping!)
      challExitCurve.getPoint(exitShedU, exitPosTmp);
      cx = exitPosTmp.x;
      cy = exitPosTmp.y;
      cz = exitPosTmp.z;
    } else if (time >= 25.6) {
      cx = THREE.MathUtils.lerp(-5.85, 1.52, walkTeeU);
      cy = 14.0;
      cz = THREE.MathUtils.lerp(0.35, -1.20, walkTeeU);
    }

    // Challenger's physical hammered ball position while carrying & placing onto the tee (zero teleport!)
    const challHandCarryX = cx - 0.12;
    const challHandCarryY = cy + 0.98 + Math.sin(time * 5.2) * 0.025;
    const challHandCarryZ = cz + 0.24;
    const challTeeHandX = THREE.MathUtils.lerp(challHandCarryX, 1.55, challPlaceU);
    const challTeeHandY = THREE.MathUtils.lerp(14.96, 14.18, challPlaceU);
    const challTeeHandZ = THREE.MathUtils.lerp(challHandCarryZ, -0.75, challPlaceU);

    challClub.visible = time >= 22.2 && time < 32.35;
    let challSwingData: ReturnType<typeof evalGolfSwing> | null = null;
    if (challClub.visible) {
      if (!inChallSwing) {
        challClub.position.set(
          cx + (isTeeingBall ? -0.26 : 0.28),
          cy + 0.96 - challBendAmt * 0.16,
          cz + 0.16,
        );
        challClub.rotation.set(0.1, 0, isTeeingBall ? -0.14 : -0.18);
      } else {
        challSwingData = evalGolfSwing(time, 29.42, T_CHALL_LAUNCH, 1.55, -0.75, 1.0);
        challClub.position.set(...challSwingData.handPos);
        challClub.rotation.set(challSwingData.clubRotX, 0, challSwingData.clubRotZ);
      }
    }

    challenger.root.visible = time < 32.35;
    if (challenger.root.visible) {
      if (inShedPhase) {
        shedGroup.updateMatrixWorld(true);
        hammerPivot.updateMatrixWorld(true);
        const gripWorld = new THREE.Vector3(0, 0, 0.01).applyMatrix4(hammerPivot.matrixWorld);
        const watchingRival = time >= 16.5;
        challenger.pose(cam, {
          t: time,
          at: [cx, cy, cz],
          facing: 1,
          look: watchingRival ? -0.68 : -0.15,
          lookDown: watchingRival ? 0.02 : 0.46,
          expr: watchingRival ? "deadpan" : "determined",
          tilt: watchingRival ? 0 : 4 + shoulderBob,
          leftArm: "table",
          rightArm: "hold_prop",
          reachWorld: {
            side: 1,
            target: [gripWorld.x, gripWorld.y, gripWorld.z],
            amount: 1,
            lockTip: true,
          },
        });
      } else {
        const isWalking = (exitShedU > 0.02 && exitShedU < 0.96) || (walkTeeU > 0.02 && walkTeeU < 0.96);
        const standHandTarget: [number, number, number] = [
          THREE.MathUtils.lerp(challTeeHandX, cx + 0.14, challStandU),
          THREE.MathUtils.lerp(challTeeHandY, 14.92, challStandU),
          THREE.MathUtils.lerp(challTeeHandZ, cz + 0.22, challStandU),
        ];
        challenger.pose(cam, {
          t: time,
          at: [cx, cy, cz],
          mode: isWalking ? "walk" : "stand",
          phase: time * 5.2,
          facing: 1,
          look: isPushingOffer ? 0.65 : isTeeingBall ? 0.12 : time > T_CHALL_LAUNCH ? 0.85 : 0.2,
          lookDown: isTeeingBall ? 0.22 + challBendAmt * 0.68 : inChallSwing && time < T_CHALL_LAUNCH + 0.08 ? 0.55 : 0.06,
          expr: inChallSwing && time < T_CHALL_LAUNCH + 0.1 ? "determined" : time > T_CHALL_LAUNCH ? "smile" : "determined",
          tilt: isTeeingBall ? 4 + challBendAmt * 22 : challSwingData ? challSwingData.torsoTilt : 0,
          leftArm: "hold_prop",
          rightArm: isPushingOffer ? "point" : "hold_prop",
          reachWorld: challSwingData
            ? {side: 1, target: challSwingData.handPos, amount: 1, lockTip: true}
            : isPushingOffer
              ? {side: 1, target: [-4.85, 14.96, 1.05], amount: 1, lockTip: true}
              : isTeeingBall
                ? {side: 1, target: [cx - 0.26, cy + 0.94 - challBendAmt * 0.16, cz + 0.16], amount: 1, lockTip: true}
                : undefined,
          offHandWorld: challSwingData
            ? {side: -1, target: challSwingData.lowerHandPos, amount: 1, lockTip: true}
            : isTeeingBall
              ? {side: -1, target: standHandTarget, amount: 1, lockTip: true}
              : {side: -1, target: [challHandCarryX, challHandCarryY, challHandCarryZ], amount: 1, lockTip: true},
        });
      }
    }

    // ---- 3. CADDY (Already on terrace by cottage from t=0 -> jogs over as Challenger exits shed -> recoils when ball is pushed away!) ----
    const caddyApproach = THREE.MathUtils.smoothstep(time, 19.8, 22.6);
    const caddyRecoil = THREE.MathUtils.smoothstep(time, 24.85, 25.85);
    const cadX = THREE.MathUtils.lerp(-4.35, -4.6, caddyApproach) + caddyRecoil * 0.55;
    const cadZ = THREE.MathUtils.lerp(-2.5, 1.45, caddyApproach) + caddyRecoil * 0.50;
    const caddyWalking = caddyApproach > 0.02 && caddyApproach < 0.96;
    caddy.root.visible = time < 32.35;
    caddyBag.visible = caddy.root.visible;
    caddyBag.position.set(cadX + 0.42, 14.0, cadZ + 0.16);
    caddyBag.rotation.set(0, 0.4, -0.14);

    const offering = time >= 21.8 && time < 26.8;
    caddyOfferBall.visible = offering;
    if (offering) {
      const dropY = THREE.MathUtils.lerp(14.95, 14.68, caddyRecoil);
      caddyOfferBall.position.set(cadX - 0.42, dropY + Math.sin(time * 4.5) * 0.02, cadZ - 0.18);
    }
    if (caddy.root.visible) {
      caddy.pose(cam, {
        t: time,
        at: [cadX, 14.0, cadZ],
        mode: caddyWalking ? "walk" : "stand",
        phase: time * 6.0,
        facing: -1,
        look: time < 26.5 ? -0.75 : 0.7,
        expr: time < 20.0 ? "smile" : time < 24.9 ? "nervous" : time < 26.8 ? "shock" : "awkward",
        sweat: time >= 22.0 && time < 26.8,
        tilt: caddyRecoil * 9,
        leftArm: offering ? "point" : "rest",
        rightArm: "hip",
        reachWorld: offering
          ? {side: -1, target: [cadX - 0.40, THREE.MathUtils.lerp(14.93, 14.66, caddyRecoil), cadZ - 0.16], amount: 1, lockTip: true}
          : undefined,
      });
    }

    // ---- 4. RIVAL CONTINUOUS TIMELINE (Already on Clubhouse Terrace from t=0 -> Struts -> Steps Inside Shed Entrance to Mock Challenger -> Tees Up & Smashes!) ----
    const inTerraceAndEntrance = time < 22.8;
    const inRivalTee = time >= 32.3 && time < T_CROWD_ROAR;
    rival.root.visible = inTerraceAndEntrance || inRivalTee;

    if (inTerraceAndEntrance) {
      // Phase A (10.5 -> 13.8): Struts forward on cobblestone terrace showing off gleaming smooth ball
      // Phase B (13.8 -> 16.0): Walks straight SOUTH into the east threshold of the OPEN SHED ENTRANCE (-7.32, 14.0, 4.95) — screen-LEFT of Challenger (screen-RIGHT), ZERO overlap!
      const strutA = THREE.MathUtils.smoothstep(time, 10.5, 13.6);
      const walkShedB = THREE.MathUtils.smoothstep(time, 13.8, 16.0);
      const leaveC = THREE.MathUtils.smoothstep(time, 21.8, 22.8);
      const rx = THREE.MathUtils.lerp(-9.2, -7.8, strutA) + THREE.MathUtils.lerp(0, 0.48, walkShedB) + leaveC * 2.6;
      const rz = THREE.MathUtils.lerp(-1.8, -0.4, strutA) + THREE.MathUtils.lerp(0, 5.35, walkShedB) - leaveC * 3.2;
      const isWalking = (strutA > 0.02 && strutA < 0.96) || (walkShedB > 0.02 && walkShedB < 0.96) || leaveC > 0.02;

      const laughing = time >= 16.05 && time < 18.95;
      const talking = time >= 19.0 && time <= 21.85;
      const visemes = ["mid", "wide", "o", "teeth", "closed"] as const;
      const talkVis = talking ? visemes[Math.floor(time * 13) % visemes.length] : "none";

      // Rival holds gleaming smooth ball cleanly in the open space between him and Challenger (zero face/hat overlap!)
      const showBall = time < 14.6 || time >= 18.7;
      smoothBall.visible = showBall;
      smoothBall.scale.setScalar(1.0);
      const ballX = time < 14.6 ? rx + 0.56 : rx - 0.28;
      const ballY = (time < 14.6 ? 15.26 : 15.16) + Math.sin(time * 4.0) * 0.02;
      const ballZ = time < 14.6 ? rz - 0.26 : rz - 0.10;
      smoothBall.position.set(ballX, ballY, ballZ);
      rivalClub.visible = false;

      // On terrace (looking west/north-west), facing: 1 points toward screen right;
      // At shed entrance (camera looks south +Z, so screen-RIGHT = -X = Challenger!), facing: 1 faces RIGHT toward Challenger!
      const inEntrance = time >= 14.6;
      rival.pose(cam, {
        t: time,
        at: [rx, 14.0, rz],
        mode: isWalking ? "walk" : "stand",
        phase: time * 5.0,
        facing: 1,
        look: inEntrance ? 0.72 : 0.55,
        expr: laughing ? "laugh" : talking ? "smirk" : "teeth_grin",
        talk: talkVis,
        headTilt: laughing ? -12 + Math.sin(time * 24) * 5 : talking ? 5 : 0,
        tilt: laughing ? 7 + Math.sin(time * 24) * 2.5 : 3,
        leftArm: inEntrance ? "hip" : "hip",
        rightArm: showBall || laughing || talking ? "point" : "rest",
        reachWorld: showBall
          ? {
              side: 1,
              target: [ballX + (inEntrance ? 0.04 : -0.03), ballY - 0.04, ballZ - 0.02],
              amount: 1,
              lockTip: true,
            }
          : laughing
            ? {
                side: 1,
                target: [-7.72, 15.10 + Math.sin(time * 16) * 0.04, 5.18],
                amount: 1,
                lockTip: true,
              }
            : undefined,
      });
    } else if (inRivalTee) {
      // Rival physically holds ball -> bends to place on tee -> 2-handed address -> huge smash!
      const isTeeingPhase = time < 35.15;
      const bendDown = THREE.MathUtils.smoothstep(time, 33.45, 34.35);
      const standUp = THREE.MathUtils.smoothstep(time, 34.45, 35.15);
      const bendAmt = bendDown * (1 - standUp);
      const rivalSwinging = time >= 35.85;
      rivalClub.visible = true;

      const rSwing = evalGolfSwing(time, 35.92, T_RIVAL_LAUNCH, 1.55, 0.95, 1.15);
      if (isTeeingPhase) {
        rivalClub.position.set(1.16, 14.92 - bendAmt * 0.14, 0.62);
        rivalClub.rotation.set(0.08, 0, -0.18);
      } else {
        rivalClub.position.set(...rSwing.handPos);
        rivalClub.rotation.set(rSwing.clubRotX, 0, rSwing.clubRotZ);
      }

      const leftHandTeeX = THREE.MathUtils.lerp(1.88, 1.55, bendDown);
      const leftHandTeeY = THREE.MathUtils.lerp(15.16, 14.20, bendDown);
      const leftHandTeeZ = THREE.MathUtils.lerp(0.68, 0.95, bendDown);

      rival.pose(cam, {
        t: time,
        at: [1.52, 14.0, 0.48],
        facing: 1,
        look: time > T_RIVAL_LAUNCH ? 0.85 : 0.2,
        lookDown: isTeeingPhase ? 0.15 + bendAmt * 0.75 : time < T_RIVAL_LAUNCH + 0.08 ? 0.55 : 0.0,
        expr: rivalSwinging && time < T_RIVAL_LAUNCH + 0.12 ? "determined" : "teeth_grin",
        tilt: isTeeingPhase ? -3 + bendAmt * 22 : rSwing.torsoTilt,
        leftArm: "hold_prop",
        rightArm: "hold_prop",
        reachWorld: isTeeingPhase
          ? {side: 1, target: [1.16, 14.90 - bendAmt * 0.14, 0.62], amount: 1, lockTip: true}
          : {side: 1, target: rSwing.handPos, amount: 1, lockTip: true},
        offHandWorld: isTeeingPhase
          ? {
              side: -1,
              target: [
                THREE.MathUtils.lerp(leftHandTeeX, rSwing.lowerHandPos[0], standUp),
                THREE.MathUtils.lerp(leftHandTeeY, rSwing.lowerHandPos[1], standUp),
                THREE.MathUtils.lerp(leftHandTeeZ, rSwing.lowerHandPos[2], standUp),
              ],
              amount: 1,
              lockTip: true,
            }
          : {side: -1, target: rSwing.lowerHandPos, amount: 1, lockTip: true},
      });
    } else {
      rivalClub.visible = false;
    }

    // ---- 5. 7-PERSON CHEERING SPECTATOR GALLERY (Already present from t=0 — zero pop-in!) ----
    const crowdRoar = time >= 39.6 && time < 42.6;
    crowd.forEach((actor, i) => {
      actor.root.visible = time < 42.6;
      if (!actor.root.visible) return;
      const base = crowdPositions[i];
      const jump = crowdRoar ? Math.abs(Math.sin(time * 11.2 + i * 1.35)) * 0.34 : 0;
      actor.pose(cam, {
        t: time + i * 0.37,
        at: [base[0], base[1] + jump, base[2]],
        facing: 1,
        look: 0.55,
        expr: crowdRoar ? (i % 2 === 0 ? "laugh" : "happy") : "smile",
        leftArm: crowdRoar ? "raise" : i % 2 === 0 ? "hip" : "rest",
        rightArm: crowdRoar ? "wave" : "rest",
        phase: time * 9.5 + i,
      });
    });

    // ---- 6. CONTINUOUS BALL FLIGHTS, COMET TRAILS & LOCKED MIDAIR AIRFLOW ----
    if (time < 21.85) {
      hammeredBall.mesh.visible = false;
      hammeredAir.tick(time, 0);
      challTrail.setProgress(0);
    } else if (time < 28.10) {
      // Challenger physically carries his hammered ball from the shed bench all the way to the cliff tee!
      hammeredBall.mesh.visible = true;
      hammeredBall.mesh.scale.setScalar(0.95);
      hammeredBall.mesh.position.set(challHandCarryX, challHandCarryY, challHandCarryZ);
      hammeredBall.mesh.rotation.set(0.2, 0.6 + time * 0.6, 0);
      hammeredAir.tick(time, 0);
      challTrail.setProgress(0);
    } else if (time < 28.92) {
      // Challenger physically bends down and lowers his hammered ball right onto the wooden tee!
      hammeredBall.mesh.visible = true;
      hammeredBall.mesh.scale.setScalar(THREE.MathUtils.lerp(0.95, 1.0, challPlaceU));
      hammeredBall.mesh.position.set(challTeeHandX, challTeeHandY, challTeeHandZ);
      hammeredBall.mesh.rotation.set(0.2, 0.6, 0);
      hammeredAir.tick(time, 0);
      challTrail.setProgress(0);
    } else if (time < T_CHALL_LAUNCH) {
      hammeredBall.mesh.visible = true;
      hammeredBall.mesh.scale.setScalar(1.0);
      hammeredBall.mesh.position.set(1.55, 14.18, -0.75);
      hammeredBall.mesh.rotation.set(0.2, 0.6, 0);
      hammeredAir.tick(time, 0);
      challTrail.setProgress(0);
    } else if (time < T_CROWD_ROAR) {
      const u = THREE.MathUtils.clamp((time - T_CHALL_LAUNCH) / 2.6, 0, 1);
      const x = THREE.MathUtils.lerp(1.55, 28.0, u);
      const y = 14.18 + 14.2 * u - 2.4 * u * u;
      hammeredBall.mesh.visible = true;
      hammeredBall.mesh.scale.setScalar(
        THREE.MathUtils.lerp(1.0, 2.4, THREE.MathUtils.smoothstep(time, T_CHALL_LAUNCH + 0.08, T_CHALL_LAUNCH + 0.65)),
      );
      hammeredBall.mesh.position.set(x, y, -0.68);
      hammeredBall.mesh.rotation.z = -time * 28;
      challTrail.setProgress(u);
      hammeredAir.tick(time, 0);
    } else if (time < T_AIR_HAMMERED) {
      hammeredBall.mesh.visible = false;
      challTrail.setProgress(0);
      hammeredAir.tick(time, 0);
    } else if (time < T_GREEN_SHOT) {
      challTrail.setProgress(0);
      const [x, y, z] = hammeredMidairPos(time);
      hammeredBall.mesh.visible = true;
      hammeredBall.mesh.scale.setScalar(4.0);
      hammeredBall.mesh.position.set(x, y, z);
      hammeredBall.mesh.rotation.z = -time * 22;
      hammeredAir.group.position.set(x, y, z);
      hammeredAir.group.rotation.z = -0.05;
      hammeredAir.tick(time, THREE.MathUtils.smoothstep(time, T_AIR_HAMMERED, T_AIR_HAMMERED + 0.3));
    } else {
      challTrail.setProgress(0);
      hammeredAir.tick(time, 0);
      hammeredBall.mesh.visible = time < T_SPLASH_SHOT;
      if (time < T_GREEN_LAND) {
        const u = (time - T_GREEN_SHOT) / (T_GREEN_LAND - T_GREEN_SHOT);
        const x = THREE.MathUtils.lerp(56.4, 64.6, u);
        const y = THREE.MathUtils.lerp(19.2, 14.15, u * u * 0.68 + u * 0.32) + Math.sin(u * Math.PI) * 1.9;
        hammeredBall.mesh.scale.setScalar(THREE.MathUtils.lerp(2.2, 1.5, u));
        hammeredBall.mesh.position.set(x, y, -0.44);
        hammeredBall.mesh.rotation.z = -time * 20;
      } else {
        const dt = time - T_GREEN_LAND;
        let by = 0;
        if (dt < 0.55) by = Math.sin((dt / 0.55) * Math.PI) * 0.85;
        else if (dt < 0.95) by = Math.sin(((dt - 0.55) / 0.4) * Math.PI) * 0.28;
        const rollU = THREE.MathUtils.clamp(dt / 2.35, 0, 1);
        const easedRoll = 1 - Math.pow(1 - rollU, 2.4);
        const x = THREE.MathUtils.lerp(64.6, 66.85, easedRoll);
        const z = THREE.MathUtils.lerp(-0.44, -0.36, easedRoll);
        hammeredBall.mesh.scale.setScalar(1.5);
        hammeredBall.mesh.position.set(x, 14.17 + by, z);
        hammeredBall.mesh.rotation.z = -easedRoll * 18;
      }
    }

    if (!inTerraceAndEntrance) {
      if (time < 32.3) {
        smoothBall.visible = false;
        rivalTrail.setProgress(0);
        smoothAir.tick(time, 0);
      } else if (time < 34.4) {
        const placeU = THREE.MathUtils.smoothstep(time, 33.45, 34.35);
        smoothBall.visible = true;
        smoothBall.scale.setScalar(1.0);
        smoothBall.position.set(
          THREE.MathUtils.lerp(1.88, 1.55, placeU),
          THREE.MathUtils.lerp(15.16, 14.18, placeU),
          THREE.MathUtils.lerp(0.68, 0.95, placeU),
        );
        rivalTrail.setProgress(0);
        smoothAir.tick(time, 0);
      } else if (time < T_RIVAL_LAUNCH) {
        smoothBall.visible = true;
        smoothBall.scale.setScalar(1.0);
        smoothBall.position.set(1.55, 14.18, 0.95);
        rivalTrail.setProgress(0);
        smoothAir.tick(time, 0);
      } else if (time < T_CROWD_ROAR) {
        const u = THREE.MathUtils.clamp((time - T_RIVAL_LAUNCH) / 2.2, 0, 1);
        const uFast = 1 - Math.pow(1 - u, 1.38);
        const x = THREE.MathUtils.lerp(1.55, 31.5, uFast);
        const y = 14.18 + 11.2 * u - 2.6 * u * u;
        smoothBall.visible = true;
        smoothBall.scale.setScalar(
          THREE.MathUtils.lerp(1.0, 2.6, THREE.MathUtils.smoothstep(time, T_RIVAL_LAUNCH + 0.08, T_RIVAL_LAUNCH + 0.55)),
        );
        smoothBall.position.set(x, y, 0.92);
        rivalTrail.setProgress(u);
        smoothAir.tick(time, 0);
      } else if (time < T_AIR_SMOOTH) {
        smoothBall.visible = false;
        rivalTrail.setProgress(0);
        smoothAir.tick(time, 0);
      } else if (time < T_AIR_HAMMERED) {
        rivalTrail.setProgress(0);
        const [x, y, z] = smoothMidairPos(time);
        const u = (time - T_AIR_SMOOTH) / (T_AIR_HAMMERED - T_AIR_SMOOTH);
        const shudder = Math.sin(time * 18) * 0.032 * u;
        smoothBall.visible = true;
        smoothBall.scale.setScalar(4.0);
        smoothBall.position.set(x, y + shudder, z);
        smoothAir.group.position.set(x, y + shudder, z);
        smoothAir.group.rotation.z = -0.10;
        smoothAir.tick(time, THREE.MathUtils.smoothstep(time, T_AIR_SMOOTH, T_AIR_SMOOTH + 0.3));
      } else if (time < T_SPLASH_SHOT) {
        smoothBall.visible = false;
        rivalTrail.setProgress(0);
        smoothAir.tick(time, 0);
      } else {
        rivalTrail.setProgress(0);
        smoothAir.tick(time, 0);
        const fallDur = T_SPLASH_HIT - T_SPLASH_SHOT;
        const u = (time - T_SPLASH_SHOT) / fallDur;
        if (u <= 1.01) {
          const pos = sampleSmoothSplashPos(time);
          smoothBall.visible = u < 1.0;
          smoothBall.scale.setScalar(3.2);
          smoothBall.position.copy(pos);
          smoothBall.rotation.set(time * 9.5, time * 13.0, -time * 16.0);
        } else {
          smoothBall.visible = false;
        }
      }
    } else {
      rivalTrail.setProgress(0);
      smoothAir.tick(time, 0);
    }

    wobbleWind.group.visible = time >= T_SPLASH_SHOT && time < T_SPLASH_HIT && smoothBall.visible;
    if (wobbleWind.group.visible) {
      // The marks travel with the ball and point along its underlying course.
      wobbleWind.tick(
        smoothBall.position,
        sampleSmoothSplashPos(time - 0.05, false),
        sampleSmoothSplashPos(time + 0.05, false),
      );
    }

    challBurst.tick(time - T_CHALL_LAUNCH);
    rivalBurst.tick(time - T_RIVAL_LAUNCH);
    greenBounceBurst.tick(time - T_GREEN_LAND);
    oceanSplash.tick(time - T_SPLASH_HIT);
  };

  return {root, tick};
}
