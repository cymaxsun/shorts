// End-to-End 8-Second Animated Visual + Audio Showcase of the Upgraded Stick-3D Stack:
//   - V2 2D Hand-Drawn Stick Figures (src/lib/stick2d/)
//   - Smooth Curved 3D Sets & Props (src/lib/smooth3d/)
//   - Director Camera Rig (src/lib/camera/: whip-pans, punch zooms, 7f impact kicks, auto hold-creep, 4f flashes)
//   - Comic VFX & Particles (src/lib/vfx/: comic pops, splash/steam/bills particles, impact rings, speed lines, callouts)
//   - Kinetic Burned-In Captions (src/lib/captions/)
//   - Broadcast Mastered Audio (-14 LUFS commercial music + beat-synced Mixkit SFX via scripts/audio_master.py)
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass } from "../../../templates/bridge/ink";
import { LensBlur } from "../../../templates/bridge/lensblur";
import { GradeEffect, GRADES } from "../../../templates/bridge/grade";
import { StickActor } from "../../lib/stick2d";
import {
  addLightShaft,
  addPuffyCloud,
  asphaltRoadMat,
  buildSmoothBush,
  buildSmoothCar,
  buildSmoothChair,
  buildSmoothKitchenRow,
  buildSmoothPottedPlant,
  buildSmoothSinkAndMirror,
  buildSmoothStorefront,
  buildSmoothStreetLamp,
  buildSmoothTable,
  buildSmoothTableProps,
  buildSmoothToilet,
  buildSmoothToiletPaper,
  buildSmoothTree,
  buildSmoothWindow,
  checkerFloorMat,
  matteToon,
  rbox,
  StylizedRig,
  tileSurface,
  useRemotionThreeSync,
  woodPlankMat,
  type XYZ,
} from "../../lib/smooth3d";
import { applyCamera, CameraKey, CameraKick, evaluateCamera, flashOpacityAt, PunchZoom } from "../../lib/camera";
import {
  ComicCallout,
  ComicParticles,
  ComicPop,
  FlashOverlay,
  ImpactRing,
  RageVignette,
  SpeedLines,
} from "../../lib/vfx";
import { CaptionChunk, KineticCaptions } from "../../lib/captions";

export const SHOWCASE_FPS = 30;
export const SHOWCASE_FRAMES = 240; // 8.0 seconds across 4 kinetic beats

// Director Camera choreography (zero dead-still holds, snappy whip transitions, punch zooms, impact kicks!)
const CAM_KEYS: CameraKey[] = [
  // Beat 0 (f0-59): Cast lineup whip-in -> hold creep
  { f: 0,   pos: [0.0, 1.56, 7.10], look: [0.0, 1.06, 0.15], fov: 44, cut: true, creep: 0.16, cInf: 6 },
  { f: 2,   pos: [0.0, 1.44, 6.05], look: [0.0, 1.08, 0.15], fov: 42, dur: 14, ease: "whip", creep: 0.18, cInf: 7 },
  // Beat 1 (f60-119): Bathroom smooth dolly-in onto character + toilet flush action
  { f: 60,  pos: [-0.22, 1.48, 3.85], look: [0.0, 0.98, -0.55], fov: 44, cut: true, creep: 0.15, cInf: 6 },
  { f: 64,  pos: [-0.04, 1.38, 3.38], look: [0.04, 0.94, -0.55], fov: 43, dur: 26, ease: "smooth", creep: 0.14, cInf: 7 },
  // Beat 2 (f120-179): Kitchen table warm glide -> comedic shock twist
  { f: 120, pos: [0.0, 1.48, 3.86], look: [0.0, 1.02, -0.22], fov: 44, cut: true, creep: 0.14, cInf: 7 },
  { f: 124, pos: [0.0, 1.40, 3.45], look: [0.0, 1.00, -0.22], fov: 43, dur: 22, ease: "smooth", creep: 0.14, cInf: 8 },
  // Beat 3 (f180-239): Sunlit town avenue lively tracking dolly with slight dutch tilt
  { f: 180, pos: [0.28, 1.62, 7.65], look: [-0.06, 1.24, -6.0], fov: 44, roll: -2.2, cut: true, creep: 0.22, cInf: 6 },
  { f: 184, pos: [0.10, 1.50, 6.45], look: [-0.04, 1.20, -6.5], fov: 42, roll: 0.0, dur: 46, ease: "smooth", creep: 0.20, cInf: 7 },
];

const CAM_KICKS: CameraKick[] = [
  { f: 32,  amp: 0.085, rollDeg: 3.0, dur: 7 }, // Inmate rage eruption!
  { f: 86,  amp: 0.045, rollDeg: 1.6, dur: 6 }, // Toilet handle pull + splash!
  { f: 147, amp: 0.095, rollDeg: 3.6, dur: 7 }, // Record-scratch shock twist!
  { f: 204, amp: 0.050, rollDeg: 1.8, dur: 6 }, // Cash/sparkle burst finale!
];

const CAM_PUNCHES: PunchZoom[] = [
  { f: 32,  fovDelta: -5.5, inFrames: 4, holdFrames: 12, outFrames: 10 },
  { f: 86,  fovDelta: -3.5, inFrames: 4, holdFrames: 14, outFrames: 10 },
  { f: 147, fovDelta: -6.5, inFrames: 3, holdFrames: 18, outFrames: 8 },
  { f: 204, fovDelta: -4.0, inFrames: 4, holdFrames: 14, outFrames: 12 },
];

const FLASH_FRAMES = [60, 180];

const DEMO_CAPTIONS: CaptionChunk[] = [
  { text: "Upgraded",       startMs: 80,   endMs: 650 },
  { text: "2D Stick",       startMs: 650,  endMs: 1200 },
  { text: "Characters!",    startMs: 1200, endMs: 1920 },
  { text: "Smooth 3D",      startMs: 2060, endMs: 2680 },
  { text: "Curved Sets",    startMs: 2680, endMs: 3280 },
  { text: "Real Action",    startMs: 3280, endMs: 3920 },
  { text: "Snappy",         startMs: 4060, endMs: 4520 },
  { text: "Camera &",       startMs: 4520, endMs: 4920 },
  { text: "Comic VFX!",     startMs: 4920, endMs: 5920 },
  { text: "Mastered",       startMs: 6060, endMs: 6620 },
  { text: "Audio &",        startMs: 6620, endMs: 7160 },
  { text: "Ready to Roll!", startMs: 7160, endMs: 7920 },
];

type BuiltScenes = {
  root: THREE.Group;
  rig: StylizedRig;
  sets: THREE.Group[];
  cast0: StickActor[];
  bathChar: StickActor;
  toiletHandlePos: XYZ;
  kitchenChars: [StickActor, StickActor];
  streetChars: [StickActor, StickActor];
  // 3D-space comic VFX handles
  popAnger: ComicPop;
  popBang: ComicPop;
  popSparkle: ComicPop;
  ringRage: ImpactRing;
  ringShock: ImpactRing;
  ptSplash: ComicParticles;
  ptSteam: ComicParticles;
  ptBills: ComicParticles;
};

function buildShowcase(): BuiltScenes {
  const root = new THREE.Group();
  const rig = new StylizedRig(root, 4096);
  const sets: THREE.Group[] = [];

  // =========================================================================
  // SET 0: 5-CHARACTER 2D HAND-DRAWN STICK-FIGURE LINEUP
  // =========================================================================
  const s0 = new THREE.Group();
  sets.push(s0);
  root.add(s0);

  const floor0 = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    checkerFloorMat("#f0f4fa", "#d4e0f0", 4, 10, 10),
  );
  floor0.rotation.x = -Math.PI / 2;
  floor0.receiveShadow = true;
  s0.add(floor0);

  rbox(s0, [2.35, 0.34, 0.72], [0, 0.17, -0.46], matteToon("#e9eef6"), 0.04, 3);
  buildSmoothTree(s0, [-3.8, 0, -7.2], 5.4, 1);
  buildSmoothTree(s0, [4.0, 0, -7.6], 5.8, 2);
  buildSmoothBush(s0, [-2.5, 0, -4.6], 1.15, 0);
  buildSmoothBush(s0, [2.6, 0, -4.8], 1.10, 1);
  buildSmoothStorefront(s0, {
    at: [-7.4, 0, -13.2], rotY: 0.32,
    wallPalette: ["#d68d6c", "#cc8262", "#de9776"], trimColor: "#ede4d3", awningColor: "#c94b45", signText: "BAKERY", height: 6.8,
  });
  buildSmoothStorefront(s0, {
    at: [7.4, 0, -13.6], rotY: -0.32,
    wallPalette: ["#8ca8b8", "#7e9bad", "#96b1c0"], trimColor: "#f0e8d8", awningColor: "#3f7a68", signText: "CAFE", height: 7.0,
  });
  addPuffyCloud(s0, [-3.8, 7.6, -24], 1.1);
  addPuffyCloud(s0, [3.2, 8.8, -28], 1.25);
  addPuffyCloud(s0, [0.2, 6.2, -32], 0.95);

  const cNewGuy = new StickActor({
    seed: 11,
    outfit: { style: "jumpsuit", primary: "#f2c938", secondary: "#2a344d", accent: "#d9433b", label: "NEW GUY", flagPatch: true },
    headgear: { hair: "tuft", hairColor: "#a66c36" },
  }, { at: [-0.62, 0.34, -0.46] });

  const cScientist = new StickActor({
    seed: 19,
    build: "tall",
    outfit: { style: "office", primary: "#f7f8fa", secondary: "#b84534", accent: "#f0c850" },
    headgear: { hair: "parted", hairColor: "#4a3228", accessories: ["round_glasses"] },
  }, { at: [0.60, 0.34, -0.46] });

  const cGambler = new StickActor({
    seed: 23,
    outfit: { style: "tweed_suit", primary: "#b89056", secondary: "#faf8f4", accent: "#6d3978" },
    headgear: { hat: "bowler", hatColor: "#54382c", hatBand: "#c99b44", accessories: ["bowtie_dots", "cigar"], bowtieColor: "#d93b48" },
  }, { at: [-0.82, 0, 0.56] });

  const cGuard = new StickActor({
    seed: 31,
    build: "stout",
    outfit: { style: "guard", primary: "#32476b", secondary: "#eef2f8", accent: "#f2c64b" },
    headgear: { hat: "police_cap", hatColor: "#243452", hatBand: "#f2c64b", accessories: ["aviators"] },
    mustache: "bushy",
    mustacheColor: "#3c2b24",
  }, { at: [0.0, 0, 0.86] });

  const cInmate = new StickActor({
    seed: 43,
    outfit: { style: "prisoner", primary: "#ef7e32", label: "4417" },
    headgear: { hair: "curly", hairColor: "#9c4622" },
  }, { at: [0.82, 0, 0.56] });

  const cast0 = [cNewGuy, cGambler, cGuard, cInmate, cScientist];
  cast0.forEach((c) => s0.add(c.root));

  const popAnger = new ComicPop(s0, "anger", 0.36);
  const ringRage = new ImpactRing(s0, "#ff4d4d");

  // =========================================================================
  // SET 1: SMOOTH CURVED BATHROOM INTERIOR
  // =========================================================================
  const s1 = new THREE.Group();
  sets.push(s1);
  root.add(s1);

  const bathFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 5.5),
    checkerFloorMat("#fafbfd", "#1f2432", 6, 3, 3),
  );
  bathFloor.rotation.x = -Math.PI / 2;
  bathFloor.receiveShadow = true;
  s1.add(bathFloor);

  const wallMat1 = tileSurface("bath_subway", ["#cce8df", "#bee0d6", "#d5eee6"], "#7da89e", 3, 2, true);
  rbox(s1, [5.5, 3.6, 0.16], [0, 1.8, -1.35], wallMat1, 0, 1, false, true);
  rbox(s1, [0.16, 3.6, 5.5], [-1.95, 1.8, 0.8], wallMat1, 0, 1, false, true);
  rbox(s1, [0.16, 3.6, 5.5], [1.95, 1.8, 0.8], wallMat1, 0, 1, false, true);

  rbox(s1, [3.9, 0.085, 0.24], [0, 1.38, -1.17], matteToon("#b5763e"), 0.022);

  const { handleWorldPos: toiletHandlePos } = buildSmoothToilet(s1, [0.54, 0, -0.68], -0.34);
  buildSmoothSinkAndMirror(s1, [-0.74, 0, -0.82], -1.27, 0.12);
  buildSmoothToiletPaper(s1, [0.96, 0.72, -1.24]);
  buildSmoothPottedPlant(s1, [0.56, 1.42, -1.16], 1.05);

  buildSmoothWindow(s1, { at: [0.46, 2.24, -1.26], w: 0.94, h: 0.80, frameColor: "#f2ece2", vistaKey: "bath", warm: false });
  addLightShaft(s1, { from: [0.46, 2.24, -1.12], to: [0.04, 0.08, 0.0], rTop: 0.36, rBot: 1.35, color: "#eef8ff", opacity: 0.14 });

  const bathChar = new StickActor({
    seed: 55,
    outfit: { style: "sweater", primary: "#d95b3c", secondary: "#f5e3c6", accent: "#2c3d59" },
    headgear: { hair: "bob", hairColor: "#4d2f24", hairClip: "#f5c84c" },
  }, { at: [-0.18, 0, -0.44], scale: 0.86 });
  s1.add(bathChar.root);

  const ptSplash = new ComicParticles(s1, "splash", 12, 0.14, 17);
  const popSparkle = new ComicPop(s1, "sparkle", 0.34);

  // =========================================================================
  // SET 2: COZY SUNLIT KITCHEN TABLE
  // =========================================================================
  const s2 = new THREE.Group();
  sets.push(s2);
  root.add(s2);

  const kFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(7.5, 7.5),
    woodPlankMat("kitchen", ["#d89b5c", "#ce8f50", "#dfa568", "#c78649"], 4, 4),
  );
  kFloor.rotation.x = -Math.PI / 2;
  kFloor.receiveShadow = true;
  s2.add(kFloor);

  const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.014, 48), matteToon("#b85146"));
  rug.position.set(0, 0.007, 0.12);
  rug.receiveShadow = true;
  s2.add(rug);
  const rugTrim = new THREE.Mesh(new THREE.RingGeometry(1.22, 1.32, 48), matteToon("#e8ba62"));
  rugTrim.rotation.x = -Math.PI / 2;
  rugTrim.position.set(0, 0.016, 0.12);
  rugTrim.receiveShadow = true;
  s2.add(rugTrim);

  const kWall = matteToon("#487378");
  const kWainscot = matteToon("#3a5d62");
  rbox(s2, [7.5, 3.8, 0.16], [0, 1.9, -2.1], kWall, 0, 1, false, true);
  rbox(s2, [7.5, 0.96, 0.18], [0, 0.48, -2.06], kWainscot, 0.01, 1, false, true);
  rbox(s2, [0.16, 3.8, 7.5], [-2.5, 1.9, 1.0], kWall, 0, 1, false, true);

  buildSmoothWindow(s2, { at: [0.06, 2.08, -2.01], w: 1.46, h: 1.24, frameColor: "#eee4d2", vistaKey: "kitchen", warm: true, curtains: "#c9654b" });
  addLightShaft(s2, { from: [0.06, 2.12, -1.86], to: [0.06, 0.20, 0.65], rTop: 0.48, rBot: 1.55, color: "#ffe7b3", opacity: 0.16 });

  buildSmoothKitchenRow(s2, -2.02);
  buildSmoothTable(s2, [0, 0, 0.28], 1.62, 0.88, 0.76);
  buildSmoothChair(s2, [-0.46, 0, -0.34], 0.12, "#c9594b");
  buildSmoothChair(s2, [0.46, 0, -0.34], -0.12, "#46758c");
  buildSmoothTableProps(s2, 0.76, 0.26);
  buildSmoothPottedPlant(s2, [-1.24, 0, -0.82], 1.55);

  const kLamp = new THREE.PointLight("#ffcf87", 2.2, 9, 1.5);
  kLamp.position.set(0, 2.35, 0.25);
  s2.add(kLamp);

  const kLeftChar = new StickActor({
    seed: 61,
    outfit: { style: "hoodie", primary: "#ebb038", secondary: "#f7f3e8" },
    headgear: { hair: "spiky", hairColor: "#753820" },
  }, { at: [-0.46, 0.05, -0.26], scale: 0.88 });

  const kRightChar = new StickActor({
    seed: 73,
    outfit: { style: "sweater", primary: "#43608a", secondary: "#eef2f7", accent: "#d95645" },
    headgear: { hair: "parted", hairColor: "#242030" },
  }, { at: [0.46, 0.05, -0.26], scale: 0.88 });

  s2.add(kLeftChar.root, kRightChar.root);

  const popBang = new ComicPop(s2, "bang", 0.36);
  const ringShock = new ImpactRing(s2, "#ffe14d");
  const ptSteam = new ComicParticles(s2, "steam", 6, 0.14, 29);

  // =========================================================================
  // SET 3: SUNLIT STORYBOOK TOWN AVENUE
  // =========================================================================
  const s3 = new THREE.Group();
  sets.push(s3);
  root.add(s3);

  const grass3 = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), matteToon("#66b546"));
  grass3.rotation.x = -Math.PI / 2;
  grass3.receiveShadow = true;
  s3.add(grass3);

  const road3 = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 120), asphaltRoadMat(1, 16));
  road3.rotation.x = -Math.PI / 2;
  road3.position.set(0, 0.015, -20);
  road3.receiveShadow = true;
  s3.add(road3);

  const stripeMat = matteToon("#f7f5ee");
  for (let i = -3; i <= 3; i++) {
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 1.65), stripeMat);
    st.rotation.x = -Math.PI / 2;
    st.position.set(i * 0.92, 0.025, 2.20);
    st.receiveShadow = true;
    s3.add(st);
  }

  const swMat = matteToon("#e6dbc8");
  for (const sx of [-4.7, 4.7]) {
    rbox(s3, [2.6, 0.16, 120], [sx, 0.07, -20], swMat, 0.04, 2, false, true);
  }

  const leftShops = [
    { wallPalette: ["#d67f60", "#cc7354", "#df8a6b"], trimColor: "#f2eadb", awningColor: "#c93e3e", signText: "BAKERY", height: 7.0 },
    { wallPalette: ["#e3bf76", "#d8b46b", "#ebd088"], trimColor: "#4a3f38", awningColor: "#2f6e5e", signText: "BETS OPEN", height: 6.4 },
    { wallPalette: ["#8aa5ba", "#7c97ad", "#96b0c4"], trimColor: "#f5efe2", awningColor: "#355d94", signText: "BANK", height: 7.8 },
  ];
  const rightShops = [
    { wallPalette: ["#c9966e", "#bf8c64", "#d4a27b"], trimColor: "#f2eadb", awningColor: "#3d7a58", signText: "CAFE", height: 6.6 },
    { wallPalette: ["#b57c85", "#a97079", "#c08992"], trimColor: "#f5eee2", awningColor: "#d98b34", signText: "DINER", height: 7.2 },
    { wallPalette: ["#90a888", "#829c7a", "#9cb394"], trimColor: "#f0e8d6", awningColor: "#b84646", signText: "BOOKS", height: 6.8 },
  ];
  for (let i = 0; i < 3; i++) {
    const z = -3.4 - i * 8.4;
    buildSmoothStorefront(s3, { ...leftShops[i], at: [-6.8, 0.05, z], rotY: Math.PI / 2 });
    buildSmoothStorefront(s3, { ...rightShops[i], at: [6.8, 0.05, z - 1.6], rotY: -Math.PI / 2 });
    if (i >= 1) {
      buildSmoothStreetLamp(s3, [-3.65, 0.14, z + 3.4], Math.PI / 2);
      buildSmoothStreetLamp(s3, [3.65, 0.14, z + 0.6], -Math.PI / 2);
    }
  }

  buildSmoothCar(s3, "police", [-0.30, 0.02, -5.6], 0.14);
  buildSmoothCar(s3, "taxi", [1.65, 0.02, -10.8], Math.PI - 0.08);
  buildSmoothCar(s3, "sedan", [-1.55, 0.02, -17.2], 0.04, "#d94b45");

  const treeSpots: [number, number, number][] = [
    [-4.8, -0.8, 4.8], [4.9, -1.8, 5.2],
    [-5.0, -14.2, 5.4], [5.0, -16.8, 5.0],
    [-2.4, -32.0, 7.2], [3.2, -34.0, 7.6],
    [-8.5, -30.0, 6.8], [8.5, -31.0, 7.0],
  ];
  treeSpots.forEach(([tx, tz, h], i) => buildSmoothTree(s3, [tx, 0.05, tz], h, i));
  buildSmoothBush(s3, [-4.5, 0.14, 1.2], 1.0, 1);
  buildSmoothBush(s3, [4.6, 0.14, 0.2], 1.05, 2);
  addPuffyCloud(s3, [-5.5, 11.5, -42], 1.6);
  addPuffyCloud(s3, [4.8, 13.0, -48], 1.8);
  addPuffyCloud(s3, [0.4, 9.8, -54], 1.35);

  const sOfficer = new StickActor({
    seed: 81,
    build: "stout",
    outfit: { style: "guard", primary: "#2e446b", secondary: "#f0f4fa", accent: "#f2c64b" },
    headgear: { hat: "police_cap", hatColor: "#21314f", hatBand: "#f2c64b", accessories: ["aviators"] },
    mustache: "handlebar",
    mustacheColor: "#3a2a24",
  }, { at: [-0.56, 0.02, 2.08], scale: 0.90 });

  const sMech = new StickActor({
    seed: 93,
    outfit: { style: "overalls", primary: "#f2cf46", secondary: "#3962a8", accent: "#f0b438" },
    headgear: { hat: "baseball_cap", hatColor: "#d93b3b", hatBand: "#a82424" },
  }, { at: [0.58, 0.02, 2.38], scale: 0.90 });

  s3.add(sOfficer.root, sMech.root);

  const ptBills = new ComicParticles(s3, "bills", 10, 0.24, 41);

  return {
    root, rig, sets, cast0, bathChar, toiletHandlePos,
    kitchenChars: [kLeftChar, kRightChar], streetChars: [sOfficer, sMech],
    popAnger, popBang, popSparkle, ringRage, ringShock, ptSplash, ptSteam, ptBills,
  };
}

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  useRemotionThreeSync(f, "Render UpgradeShowcase V2 frame");

  const built = useMemo(() => buildShowcase(), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera, { widthNear: 3.4, widthFar: 2.0, creaseScale: 0.62 }),
    lens: new LensBlur({ maxCoC: 20, nearScale: 1.12 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.42, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, 0.55),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);

  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} />
      <primitive object={fx.lens.pre} dispose={null} />
      <primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  ), [fx]);

  const shot = Math.min(3, Math.floor(f / 60));
  const localT = (f % 60) / SHOWCASE_FPS;
  const cam = camera as THREE.PerspectiveCamera;

  // Evaluate Director Camera (whip-pans, punch zooms, 7f kicks, hold creep!)
  const camEval = evaluateCamera(f, CAM_KEYS, { kicks: CAM_KICKS, punches: CAM_PUNCHES, fps: SHOWCASE_FPS });
  const focus = applyCamera(cam, camEval);
  fx.lens.focus = shot === 3 ? 5.1 : camEval.focusDist;
  fx.lens.cInf = camEval.cInf;

  built.sets.forEach((g, idx) => { g.visible = idx === shot; });

  if (shot === 0) {
    built.rig.apply("day", cam, focus, scene, { shadowExtent: 11, sunAz: 52, sunEl: 46 });
    const [cNewGuy, cGambler, cGuard, cInmate, cScientist] = built.cast0;
    const rageOn = f >= 32;
    cNewGuy.pose(cam, { expr: "happy", facing: 1, leftArm: "wave", rightArm: "hip", t: localT });
    cGambler.pose(cam, { expr: "smirk", facing: 1, leftArm: "hip", rightArm: "hold_prop", rightProp: "mirror", t: localT });
    cGuard.pose(cam, { expr: "stern", facing: 0, leftArm: "cross", rightArm: "cross", t: localT });
    cInmate.pose(cam, {
      mode: rageOn ? "drama_rage" : "stand",
      expr: rageOn ? "unhinged" : "angry",
      facing: -1,
      leftArm: rageOn ? "raise" : "hip",
      rightArm: rageOn ? "raise" : "hip",
      t: localT,
    });
    cScientist.pose(cam, { expr: rageOn ? "shock" : "skeptical", facing: -1, leftArm: "rest", rightArm: "hold_prop", rightProp: "stopwatch", t: localT });

    // Comic anger vein pop + shockwave ring right as Inmate erupts at f32!
    const rageAge = (f - 32) / SHOWCASE_FPS;
    built.popAnger.update(cam, [1.08, 1.82, 0.72], rageAge, 0.9);
    built.ringRage.update(cam, [0.82, 1.38, 0.62], rageAge, 0.30, 0.72);
  } else if (shot === 1) {
    built.rig.apply("interior_cool", cam, focus, scene, { shadowExtent: 6, showSky: false, sunAz: 44, sunEl: 58 });
    const reachAmt = Math.min(1, Math.max(0, (f - 70) / 14));
    const flushed = f >= 86;
    built.bathChar.pose(cam, {
      expr: flushed ? "grin" : "happy",
      facing: 1,
      leftArm: "hip",
      reachWorld: { side: 1, target: built.toiletHandlePos, amount: reachAmt },
      t: localT,
    });

    const flushAge = (f - 86) / SHOWCASE_FPS;
    built.ptSplash.update(cam, [0.54, 0.56, -0.58], flushAge, { loop: false, life: 0.75, spread: 0.65, rise: 1.25 });
    built.popSparkle.update(cam, [0.76, 1.18, -0.55], (f - 94) / SHOWCASE_FPS, 0.85);
  } else if (shot === 2) {
    built.rig.apply("interior_warm", cam, focus, scene, { shadowExtent: 7, showSky: false, sunAz: 48, sunEl: 52 });
    const [kL, kR] = built.kitchenChars;
    const shocked = f >= 147;
    kL.pose(cam, {
      mode: "sit",
      expr: shocked ? "shock" : "skeptical",
      facing: 1,
      leftArm: shocked ? "raise" : "table",
      rightArm: shocked ? "shrug" : "table",
      sweat: shocked,
      t: localT,
    });
    kR.pose(cam, {
      mode: "sit",
      expr: "smirk",
      facing: -1,
      leftArm: "hold_prop",
      leftProp: "mug",
      rightArm: "table",
      t: localT,
    });

    const shockAge = (f - 147) / SHOWCASE_FPS;
    built.popBang.update(cam, [-0.46, 1.72, -0.18], shockAge, 1.0);
    built.ringShock.update(cam, [-0.46, 1.32, -0.18], shockAge, 0.28, 0.65);
    built.ptSteam.update(cam, [0.18, 1.16, -0.05], localT, { loop: true, life: 1.35, spread: 0.14, rise: 0.42 });
  } else {
    built.rig.apply("day", cam, focus, scene, { shadowExtent: 26, sunAz: 58, sunEl: 48 });
    const [sOff, sMech] = built.streetChars;
    sOff.pose(cam, { expr: "smirk", facing: 1, leftArm: "hip", rightArm: "point", t: localT });
    sMech.pose(cam, { mode: "walk", expr: "grin", facing: -1, rightArm: "hold_prop", rightProp: "wrench", phase: localT * 1.35, t: localT });

    built.ptBills.update(cam, [0.0, 1.15, 2.20], (f - 204) / SHOWCASE_FPS, { loop: false, life: 1.25, spread: 0.95, rise: 1.35 });
  }

  fx.grade.set(GRADES.day);
  fx.grade.amount = shot === 1 || shot === 2 ? 0.35 : 0.62;

  return (
    <>
      <primitive object={built.root} dispose={null} />
      {post}
    </>
  );
};

export const UpgradeShowcase: React.FC = () => {
  const f = useCurrentFrame();
  const flashOp = flashOpacityAt(f, FLASH_FRAMES);
  // Radial speed lines on the rage eruption (f32-46) and record-scratch twist (f147-166)!
  const speedOp =
    (f >= 32 && f < 46) ? 0.24 * (1 - (f - 32) / 14) :
    (f >= 147 && f < 166) ? 0.30 * (1 - (f - 147) / 19) : 0;
  const rageVig = f >= 32 && f < 56 ? 0.38 * (1 - (f - 32) / 24) : 0;

  return (
    <AbsoluteFill style={{ background: "#8cc6f5" }}>
      <ThreeCanvas
        width={1080}
        height={1920}
        shadows="percentage"
        gl={{ antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
        camera={{ fov: 40, near: 0.15, far: 1200 }}
      >
        <Inner />
      </ThreeCanvas>
      <SpeedLines frame={f} opacity={speedOp} color="#ffffff" />
      <RageVignette intensity={rageVig} />
      <ComicCallout text="2D + 3D" subtext="VFX & KINETIC MIX" ageFrames={f - 147} durationFrames={30} top={195} />
      <FlashOverlay opacity={flashOp} />
      <KineticCaptions chunks={DEMO_CAPTIONS} />
      <Audio src={staticFile("upgrade-showcase/mix.wav")} />
    </AbsoluteFill>
  );
};
