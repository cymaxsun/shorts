import {useEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode} from "postprocessing";
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from "remotion";
import * as THREE from "three";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {NOINK} from "../../../templates/bridge/ink";
import {
  addInstancedBallastStones,
  addInstancedGrass,
  buildEnvMap,
  placePbrModel,
  usePbrAssets,
  type PbrBundle,
} from "../../lib/pbr3d";
import {addLightShaft, rbox, type XYZ} from "../../lib/smooth3d";
import {StickActor} from "../../lib/stick2d";
import {useRemotionThreeSync} from "../../lib/smooth3d";
import {oval, paint, rod} from "./geometry";

const PBR_CONFIG = {
  hdris: ["assets/pbr/hdri/citrus_orchard_puresky_1k.hdr"],
  textures: [
    {id: "oak_wood_planks", key: "oak_table", repeat: [2.2, 1.4] as [number, number], tint: "#d8a46e", roughness: 0.72, normalScale: 0.85, envMapIntensity: 0.8},
    {id: "oak_wood_planks", key: "oak_floor", repeat: [4, 4] as [number, number], tint: "#b88a5c", roughness: 0.62, normalScale: 0.7, envMapIntensity: 0.7},
    {id: "oak_wood_planks", key: "rail_tie", repeat: [1, 1] as [number, number], tint: "#7a6454", roughness: 0.92, normalScale: 1.1, envMapIntensity: 0.45},
    {id: "brushed_concrete", key: "concrete", repeat: [2.5, 2.5] as [number, number], tint: "#d8d8d4", roughness: 0.88, normalScale: 1.0, envMapIntensity: 0.55},
    {id: "bicolour_gravel", key: "ballast", repeat: [10, 1.4] as [number, number], tint: "#b4afa8", roughness: 0.95, normalScale: 1.35, envMapIntensity: 0.45},
    {id: "clay_roof_tiles_02", key: "roof_tile", repeat: [3.2, 2.2] as [number, number], tint: "#5a687c", roughness: 0.65, normalScale: 1.2, envMapIntensity: 0.85},
    {id: "clay_plaster", key: "plaster_house", repeat: [2, 1.5] as [number, number], tint: "#efe3ce", roughness: 0.88, normalScale: 0.75, envMapIntensity: 0.55},
    {id: "clay_plaster", key: "wall_office", repeat: [3, 2] as [number, number], tint: "#a9c4bc", roughness: 0.85, normalScale: 0.45, envMapIntensity: 0.55},
    {id: "grass_ground", key: "meadow", repeat: [14, 14] as [number, number], tint: "#89b852", roughness: 0.94, normalScale: 0.9, envMapIntensity: 0.4},
    {id: "bark_brown_02", key: "bark", repeat: [1.5, 3] as [number, number], tint: "#9c7b62", roughness: 0.95, normalScale: 1.3, envMapIntensity: 0.4},
  ],
  models: [
    "tree_small_02",
    "shrub_01",
    "fern_02",
    "boulder_01",
    "desk_lamp_arm_01",
    "binder_notebook",
    "book_encyclopedia_set_01",
    "potted_plant_01",
    "tea_set_01",
    "wall_clock",
    {id: "shinkansen500", path: "bullet-train-beak/models/shinkansen-500.glb"},
    {id: "kingfisher", path: "bullet-train-beak/models/kingfisher.glb"},
  ],
} as const;

/** Scene 0: Sunlit PBR Valley + Shinkansen + Real Metallic Rails + Poly Haven Trees + 3D Grass */
function buildValleyPbr(root: THREE.Group, pbr: PbrBundle) {
  const g = new THREE.Group();
  root.add(g);

  // Rolling sunlit ground with real PBR meadow texture
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), pbr.materials.meadow);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -4);
  ground.receiveShadow = true;
  g.add(ground);

  // Distant layered mountains (warm atmospheric haze)
  const mtMat1 = new THREE.MeshStandardMaterial({color: "#4d7e52", roughness: 0.92, envMapIntensity: 0.4});
  const mtMat2 = new THREE.MeshStandardMaterial({color: "#699382", roughness: 0.95, envMapIntensity: 0.35});
  oval(g, [-14, -2.5, -24], [18, 13, 12], mtMat1, false);
  oval(g, [9, -3.0, -28], [22, 15, 13], mtMat2, false);
  oval(g, [22, -2.0, -20], [15, 11, 10], mtMat1, false);

  // Elevated gravel ballast embankment (real Poly Haven bicolour_gravel PBR!)
  rbox(g, [34, 0.20, 2.35], [-2, 0.06, 0], pbr.materials.ballast, 0.08, 3, false, true);
  // Real 3D instanced gravel pebbles along track bed!
  addInstancedBallastStones(g, {count: 1000, xRange: [-12, 8], zHalfWidth: 1.15, yBase: 0.165, seed: 101});

  // Real weathered oak railroad ties + steel rail clips + SKY-REFLECTING METALLIC STEEL RAILS!
  const clipMat = new THREE.MeshStandardMaterial({color: "#3e4652", roughness: 0.45, metalness: 0.85, envMapIntensity: 1.1});
  const steelRail = new THREE.MeshStandardMaterial({color: "#cfd9e4", roughness: 0.16, metalness: 0.94, envMapIntensity: 1.5});
  for (let x = -11; x <= 7.5; x += 0.42) {
    rbox(g, [0.18, 0.075, 1.72], [x, 0.175, 0], pbr.materials.rail_tie, 0.015, 2, true, true);
    for (const rz of [-0.54, 0.54]) {
      rbox(g, [0.09, 0.032, 0.14], [x, 0.215, rz], clipMat, 0.008, 1, false, true);
    }
  }
  for (const rz of [-0.54, 0.54]) {
    rbox(g, [34, 0.042, 0.11], [-2, 0.228, rz], clipMat, 0.01, 1, true, true);
    rbox(g, [34, 0.065, 0.064], [-2, 0.268, rz], steelRail, 0.014, 2, true, true);
  }

  // Overhead steel catenary gantries & wires (clear of hero camera sightline!)
  const steelPole = new THREE.MeshStandardMaterial({color: "#6b7785", roughness: 0.38, metalness: 0.8, envMapIntensity: 1.0});
  for (const gx of [-4.2, 5.4]) {
    for (const gz of [-1.85, 1.85]) {
      rbox(g, [0.15, 4.1, 0.15], [gx, 2.05, gz], steelPole, 0.02);
    }
    rbox(g, [0.13, 0.13, 3.85], [gx, 3.85, 0], steelPole, 0.02);
  }
  const wireMat = new THREE.MeshStandardMaterial({color: "#1e242c", roughness: 0.5, metalness: 0.7});
  for (const y of [3.22, 3.68]) {
    rod(g, [-14, y, 0], [10, y, 0], 0.012, wireMat);
  }

  // PBR Japanese countryside house with real clay roof tiles & plaster walls!
  const house = new THREE.Group();
  house.position.set(1.1, 0, -5.2);
  g.add(house);
  const darkWood = new THREE.MeshStandardMaterial({color: "#4a3628", roughness: 0.82, envMapIntensity: 0.5});
  const warmGlass = new THREE.MeshPhysicalMaterial({color: "#29465c", roughness: 0.08, metalness: 0.2, clearcoat: 1, envMapIntensity: 1.4});
  rbox(house, [3.6, 2.15, 2.8], [0, 1.15, 0], pbr.materials.plaster_house, 0.03);
  rbox(house, [3.7, 0.42, 2.9], [0, 0.21, 0], pbr.materials.concrete, 0.02);
  // Pitched Japanese tiled roof
  for (const s of [-1, 1]) {
    const slope = rbox(house, [4.2, 0.14, 1.95], [0, 2.62, s * 0.78], pbr.materials.roof_tile, 0.03);
    slope.rotation.x = s * 0.48;
  }
  rbox(house, [4.26, 0.16, 0.22], [0, 3.06, 0], pbr.materials.roof_tile, 0.04);
  // Shoji window & wooden beams
  rbox(house, [1.25, 0.92, 0.08], [-0.75, 1.28, 1.41], darkWood, 0.02);
  rbox(house, [1.10, 0.78, 0.09], [-0.75, 1.28, 1.42], warmGlass, 0.01);
  rbox(house, [0.92, 1.48, 0.08], [0.85, 1.0, 1.41], darkWood, 0.02);

  // REAL Blender-grade Poly Haven trees & bushes (ZERO balloon spheres!!)
  placePbrModel(g, pbr.models, "tree_small_02", {at: [-3.4, 0, -4.6], height: 4.9, rotY: 0.6, envMapIntensity: 0.85});
  placePbrModel(g, pbr.models, "tree_small_02", {at: [-0.8, 0, -6.2], height: 5.5, rotY: 2.3, envMapIntensity: 0.85});
  placePbrModel(g, pbr.models, "tree_small_02", {at: [4.2, 0, -5.0], height: 4.4, rotY: 4.1, envMapIntensity: 0.85});
  placePbrModel(g, pbr.models, "shrub_01", {at: [-1.8, 0, -2.5], height: 1.05, rotY: 0.4});
  placePbrModel(g, pbr.models, "shrub_01", {at: [2.8, 0, -2.6], height: 0.95, rotY: 2.1});
  placePbrModel(g, pbr.models, "boulder_01", {at: [-2.7, 0, -2.1], height: 0.52, rotY: 1.2});

  // THOUSANDS of sunlit 3D grass tufts along both sides of the track embankment!
  addInstancedGrass(g, {
    count: 2600,
    xRange: [-9.5, 7.5],
    zRange: [-6.5, 4.8],
    exclude: (_x, z) => Math.abs(z) < 1.18,
    scaleRange: [0.85, 1.65],
    seed: 77,
  });

  const train = placePbrModel(g, pbr.models, "shinkansen500", {
    at: [0, 0.30, 0],
    scale: 0.74,
    envMapIntensity: 1.15,
  });
  const trainBounds = new THREE.Box3().setFromObject(train);
  train.position.x = 2.1 - trainBounds.max.x;

  // 2D inked StickActor engineer beside the track to verify the Rick's Clips 2D-on-PBR contrast!
  const engineer = new StickActor(
    {
      seed: 12,
      outfit: {style: "office", primary: "#1f729f", secondary: "#f0c94c"},
      headgear: {hair: "parted", hairColor: "#1d1a26", accessories: ["round_glasses"]},
    },
    {scale: 0.92, at: [1.55, 0.0, 2.15]},
  );
  g.add(engineer.root);
  return {g, engineer};
}

/** Scene 1: Sunlit PBR Engineering Meeting Room + Real Oak Table + Poly Haven Props + StickActors */
function buildWorkshopPbr(root: THREE.Group, pbr: PbrBundle) {
  const g = new THREE.Group();
  root.add(g);

  // PBR wood floor & plaster walls
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), pbr.materials.oak_floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);

  const backWall = rbox(g, [9, 4.2, 0.16], [0, 2.1, -1.65], pbr.materials.wall_office, 0, 1, false, true);
  backWall.receiveShadow = true;
  rbox(g, [0.16, 4.2, 8], [-3.2, 2.1, 1.0], pbr.materials.wall_office, 0, 1, false, true);
  // Baseboard & dado wood trim
  const trimWood = new THREE.MeshStandardMaterial({color: "#5b412e", roughness: 0.7, envMapIntensity: 0.6});
  rbox(g, [9, 0.10, 0.05], [0, 1.15, -1.56], trimWood, 0.01);

  // Real Poly Haven wall clock!
  placePbrModel(g, pbr.models, "wall_clock", {at: [1.65, 2.28, -1.54], height: 0.42, ground: false});

  // Framed engineering blueprint on back wall
  const bpTex = paint("pbr_bp", 1024, 620, (ctx) => {
    ctx.fillStyle = "#eef3ee";
    ctx.fillRect(0, 0, 1024, 620);
    ctx.strokeStyle = "#cde0d8";
    ctx.lineWidth = 2;
    for (let x = 0; x <= 1024; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 620); ctx.stroke(); }
    for (let y = 0; y <= 620; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke(); }
    ctx.fillStyle = "#29463e";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText("車両前頭部 — SHINKANSEN 500", 54, 82);
    ctx.strokeStyle = "#24574e";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(90, 390);
    ctx.lineTo(860, 390);
    ctx.quadraticCurveTo(930, 390, 910, 355);
    ctx.quadraticCurveTo(780, 225, 590, 225);
    ctx.lineTo(90, 225);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = "#cc4433";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(90, 445);
    ctx.lineTo(920, 445);
    ctx.stroke();
  });
  const bpMat = new THREE.MeshStandardMaterial({map: bpTex.map, roughness: 0.78, envMapIntensity: 0.35});
  rbox(g, [1.56, 0.96, 0.05], [0.12, 2.02, -1.55], trimWood, 0.015);
  const bpPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.85), bpMat);
  bpPlane.position.set(0.12, 2.02, -1.52);
  g.add(bpPlane);

  // Real PBR Oak Conference Table
  rbox(g, [3.6, 0.085, 1.42], [0.1, 0.76, 0.15], pbr.materials.oak_table, 0.025, 3, true, true);
  for (const lx of [-1.45, 1.65]) {
    for (const lz of [-0.42, 0.72]) {
      rbox(g, [0.09, 0.74, 0.09], [lx, 0.37, lz], trimWood, 0.015);
    }
  }

  // Real Blender-grade Poly Haven desk clutter!
  placePbrModel(g, pbr.models, "potted_plant_01", {at: [-1.48, 0, -1.18], height: 1.55, rotY: 0.7});
  placePbrModel(g, pbr.models, "desk_lamp_arm_01", {at: [-1.22, 0.802, -0.15], height: 0.56, rotY: 0.55});
  placePbrModel(g, pbr.models, "tea_set_01", {at: [-0.45, 0.802, 0.34], height: 0.22, rotY: 0.9});
  placePbrModel(g, pbr.models, "binder_notebook", {at: [0.92, 0.802, 0.56], width: 0.34, rotY: -0.32});
  placePbrModel(g, pbr.models, "book_encyclopedia_set_01", {at: [-1.18, 0.802, 0.42], height: 0.26, rotY: 0.25});

  // Real wooden tabletop easel holding the kingfisher sketch cleanly (NO floating paper!)
  const easel = new THREE.Group();
  easel.position.set(0.76, 0.802, 0.16);
  easel.rotation.y = -0.22;
  g.add(easel);
  rbox(easel, [0.76, 0.035, 0.07], [0, 0.02, 0.02], trimWood, 0.008);
  const backLeg = rbox(easel, [0.04, 0.44, 0.04], [0, 0.20, -0.14], trimWood, 0.008);
  backLeg.rotation.x = 0.46;

  const sketchTex = paint("pbr_kf_sketch", 768, 540, (ctx) => {
    ctx.fillStyle = "#f4ebd0";
    ctx.fillRect(0, 0, 768, 540);
    ctx.strokeStyle = "#d9cca8";
    ctx.lineWidth = 2;
    for (let y = 50; y < 510; y += 30) { ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(744, y); ctx.stroke(); }
    // Crisp hand-drawn kingfisher illustration
    ctx.fillStyle = "#cf732c";
    ctx.beginPath();
    ctx.ellipse(395, 305, 118, 96, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1980a4";
    ctx.beginPath();
    ctx.ellipse(340, 290, 128, 72, -0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(430, 198, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1d2a3a";
    ctx.beginPath();
    ctx.moveTo(490, 180);
    ctx.lineTo(660, 200);
    ctx.lineTo(488, 218);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(452, 188, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#11161f";
    ctx.beginPath();
    ctx.arc(454, 188, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1f2430";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(430, 198, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#5c4d3a";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText("カワセミ (Kingfisher)", 42, 488);
  });
  const cardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.50, 0.012),
    new THREE.MeshStandardMaterial({map: sketchTex.map, roughness: 0.85, envMapIntensity: 0.35}),
  );
  cardMesh.position.set(0, 0.27, -0.02);
  cardMesh.rotation.x = -0.18;
  cardMesh.castShadow = true;
  easel.add(cardMesh);

  // Subtle sunlit window beam across the room
  addLightShaft(g, {from: [-1.8, 2.5, -1.4], to: [-0.4, 0.4, 0.9], rTop: 0.36, rBot: 0.92, opacity: 0.11});

  // 2D Inked StickActors (Nakatsu & Boss)
  const nakatsu = new StickActor(
    {
      seed: 14,
      outfit: {style: "office", primary: "#1f729f", secondary: "#f0c94c"},
      headgear: {hair: "parted", hairColor: "#1d1a26", accessories: ["round_glasses"]},
    },
    {scale: 0.98, at: [0.05, 0.02, -0.68]},
  );
  g.add(nakatsu.root);

  const boss = new StickActor(
    {
      seed: 22,
      outfit: {style: "office", primary: "#5e3148", secondary: "#f0a92d"},
      headgear: {hair: "parted", hairColor: "#261d24"},
      mustache: "bushy",
    },
    {scale: 1.04, at: [-0.88, 0.02, -0.66]},
  );
  g.add(boss.root);

  return {g, nakatsu, boss};
}

/** Scene 2: PBR Sunlit Kingfisher Pond + Real HDRI Reflective Water + Mossy Boulders + Ferns + Trees */
function buildPondPbr(root: THREE.Group, pbr: PbrBundle) {
  const g = new THREE.Group();
  root.add(g);

  // Pond bed + bank
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), pbr.materials.ballast);
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(0, -0.55, 0);
  bed.receiveShadow = true;
  g.add(bed);

  const bank = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), pbr.materials.meadow);
  bank.rotation.x = -Math.PI / 2;
  bank.position.set(0, 0.14, -4.6);
  bank.receiveShadow = true;
  g.add(bank);

  // Mirror-reflective PBR pond water surface catching the real HDRI sky!
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: "#2b7e86",
    roughness: 0.05,
    metalness: 0.15,
    transmission: 0.45,
    thickness: 0.6,
    transparent: true,
    opacity: 0.82,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.65,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.18, 1.0);
  water.receiveShadow = true;
  g.add(water);

  // Real Poly Haven sculpted mossy boulders, ferns, bushes, and overhanging trees!
  placePbrModel(g, pbr.models, "boulder_01", {at: [-1.15, 0.02, -0.95], height: 0.68, rotY: 0.5});
  placePbrModel(g, pbr.models, "boulder_01", {at: [0.25, -0.04, -1.25], height: 0.55, rotY: 2.4});
  placePbrModel(g, pbr.models, "boulder_01", {at: [1.35, 0.0, -1.05], height: 0.72, rotY: 4.1});
  placePbrModel(g, pbr.models, "fern_02", {at: [-1.55, 0.12, -1.25], height: 0.72, rotY: 0.8});
  placePbrModel(g, pbr.models, "fern_02", {at: [1.15, 0.10, -1.45], height: 0.65, rotY: 2.9});
  placePbrModel(g, pbr.models, "shrub_01", {at: [-0.4, 0.12, -1.85], height: 1.1, rotY: 1.4});
  placePbrModel(g, pbr.models, "tree_small_02", {at: [-2.1, 0.12, -3.2], height: 5.2, rotY: 1.1});
  placePbrModel(g, pbr.models, "tree_small_02", {at: [2.2, 0.12, -3.6], height: 4.8, rotY: 3.4});

  // 1,600 sunlit 3D bank grass blades
  addInstancedGrass(g, {
    count: 1600,
    xRange: [-5.5, 5.5],
    zRange: [-4.5, -0.8],
    yAt: () => 0.12,
    scaleRange: [0.9, 1.8],
    seed: 303,
  });

  // Gnarled PBR bark branch jutting over water
  const branch = rod(g, [-2.2, 1.48, -0.55], [-0.45, 1.18, -0.15], 0.055, pbr.materials.bark);
  void branch;

  const divePose = new THREE.Group();
  divePose.position.set(0.12, 0.56, 0.56);
  divePose.rotation.z = -0.68;
  g.add(divePose);
  const kingfisher = placePbrModel(divePose, pbr.models, "kingfisher", {
    scale: 3.3,
    rotY: Math.PI / 2 + 0.24,
    ground: false,
    envMapIntensity: 0.85,
  });
  const glide = THREE.AnimationClip.findByName(pbr.models.kingfisher.animations, "Glide");
  if (glide) {
    const mixer = new THREE.AnimationMixer(kingfisher);
    mixer.clipAction(glide).play();
    mixer.setTime(0.2);
  }

  // Koi swimming beneath the reflective surface
  const koiMat = new THREE.MeshStandardMaterial({color: "#f26a2e", roughness: 0.35, envMapIntensity: 0.8});
  const koi = oval(g, [-0.25, -0.05, 0.55], [0.24, 0.065, 0.075], koiMat, false);
  koi.rotation.y = 0.42;

  return {g};
}

function PbrScene({pbr}: {pbr: PbrBundle}) {
  const frame = useCurrentFrame();
  const {scene, camera, gl} = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  useRemotionThreeSync(frame, "PBR Test Still");

  const envTex = useMemo(
    () => buildEnvMap(gl, pbr.hdris["assets/pbr/hdri/citrus_orchard_puresky_1k.hdr"]),
    [gl, pbr],
  );
  useEffect(() => () => envTex.dispose(), [envTex]);

  const world = useMemo(() => {
    const root = new THREE.Group();
    const valley = buildValleyPbr(root, pbr);
    const workshop = buildWorkshopPbr(root, pbr);
    const pond = buildPondPbr(root, pbr);

    const sun = new THREE.DirectionalLight("#fff4dd", 2.9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 45;
    const d = 10;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    root.add(sun);

    const hemi = new THREE.HemisphereLight("#9bd0ff", "#5c6d42", 0.72);
    root.add(hemi);

    return {root, valley, workshop, pond, sun, hemi};
  }, [pbr]);

  const fx = useMemo(() => ({
    lens: new LensBlur({maxCoC: 9, nearScale: 0.85}),
    bloom: new BloomEffect({
      blendFunction: BlendFunction.ADD,
      luminanceThreshold: 1.05,
      luminanceSmoothing: 0.25,
      intensity: 0.28,
      mipmapBlur: true,
      levels: 4,
      radius: 0.55,
    }),
    tone: new ToneMappingEffect({mode: ToneMappingMode.ACES_FILMIC}),
  }), []);

  const idx = frame % 3;
  world.valley.g.visible = idx === 0;
  world.workshop.g.visible = idx === 1;
  world.pond.g.visible = idx === 2;

  const hdri = pbr.hdris["assets/pbr/hdri/citrus_orchard_puresky_1k.hdr"];
  scene.environment = envTex;
  cam.layers.enable(NOINK);

  if (idx === 0) {
    // Valley Shinkansen Hero Still
    scene.background = hdri;
    scene.backgroundBlurriness = 0.04;
    scene.backgroundIntensity = 1.05;
    scene.fog = new THREE.Fog("#a8cee0", 18, 66);
    world.sun.position.set(11, 14, 9);
    world.sun.intensity = 2.95;
    world.sun.color.set("#fff2d6");
    world.hemi.intensity = 0.75;
    cam.fov = 47;
    cam.position.set(5.6, 3.05, 8.85);
    cam.lookAt(-0.58, 1.42, 0.15);
    cam.updateProjectionMatrix();
    fx.lens.focus = cam.position.distanceTo(new THREE.Vector3(0.7, 1.42, 0.48));
    fx.lens.cInf = 2.2;
    world.valley.engineer.pose(cam, {
      t: 1.2,
      mode: "stand",
      facing: -1,
      expr: "smile",
      leftArm: "point",
      rightArm: "hip",
      look: -0.55,
      headTilt: -4,
    });
  } else if (idx === 1) {
    // Meeting Room Hero Still (pulled back so both StickActors + easel + tea set + lamp + clock read cleanly!)
    scene.background = new THREE.Color("#2b3634");
    scene.fog = null;
    world.sun.position.set(-5.5, 6.2, 5.2);
    world.sun.intensity = 2.65;
    world.sun.color.set("#ffecd0");
    world.hemi.intensity = 1.05;
    cam.fov = 50;
    cam.position.set(-0.02, 1.56, 3.25);
    cam.lookAt(0.02, 1.18, -0.42);
    cam.updateProjectionMatrix();
    fx.lens.focus = cam.position.distanceTo(new THREE.Vector3(0.0, 1.15, -0.35));
    fx.lens.cInf = 4.6;
    world.workshop.nakatsu.pose(cam, {
      t: 0.8,
      mode: "sit",
      showContact: false,
      at: [0.05, 0.14, -0.62],
      facing: 1,
      expr: "smile",
      leftArm: "table",
      rightArm: "point",
      look: 0.45,
      headTilt: 3,
      reachWorld: {side: 1, target: [0.46, 1.02, 0.14], amount: 0.85},
    });
    world.workshop.boss.pose(cam, {
      t: 0.8,
      mode: "sit",
      showContact: false,
      at: [-0.88, 0.14, -0.60],
      facing: 1,
      expr: "angry",
      leftArm: "cross",
      rightArm: "point",
      look: 0.72,
      headTilt: -7,
      tilt: -6,
    });
  } else {
    // Kingfisher Pond Hero Still
    scene.background = hdri;
    scene.backgroundBlurriness = 0.08;
    scene.backgroundIntensity = 1.0;
    scene.fog = new THREE.Fog("#9ec8d4", 12, 42);
    world.sun.position.set(8, 12, 7);
    world.sun.intensity = 2.85;
    world.sun.color.set("#fff4dc");
    world.hemi.intensity = 0.78;
    cam.fov = 44;
    cam.position.set(1.25, 1.54, 2.51);
    cam.lookAt(0.21, 0.59, 0.52);
    cam.updateProjectionMatrix();
    fx.lens.focus = cam.position.distanceTo(new THREE.Vector3(0.12, 0.67, 0.56));
    fx.lens.cInf = 2.8;
  }

  return (
    <>
      <primitive object={world.root} dispose={null} />
      <EffectComposer multisampling={4}>
        <primitive object={fx.lens.pre} />
        <primitive object={fx.lens.main} />
        <primitive object={fx.bloom} />
        <primitive object={fx.tone} />
      </EffectComposer>
    </>
  );
}

export function BulletTrainPbrTest() {
  const {width, height} = useVideoConfig();
  const pbr = usePbrAssets(PBR_CONFIG);
  return (
    <AbsoluteFill style={{background: "#1b242c"}}>
      {pbr ? (
        <ThreeCanvas
          width={width}
          height={height}
          shadows="percentage"
          camera={{fov: 44, near: 0.05, far: 160}}
          gl={{
            antialias: false,
            stencil: false,
            preserveDrawingBuffer: true,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.0,
          }}
        >
          <PbrScene pbr={pbr} />
        </ThreeCanvas>
      ) : null}
    </AbsoluteFill>
  );
}
