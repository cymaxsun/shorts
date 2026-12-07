import {useEffect, useLayoutEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import * as THREE from "three";
import {applyCamera, evaluateCamera, type V3} from "../../lib/camera";
import {buildCaptionChunks, KineticCaptions} from "../../lib/captions";
import {
  buildEnvMap, createHybridInkPass, markNoInk, NOINK, placePbrModel,
  stylizedWallpaperMat, stylizedWoodPlankMat, stylizeModel, usePbrAssets, type PbrBundle,
} from "../../lib/pbr3d";
import {rbox, useRemotionThreeSync} from "../../lib/smooth3d";
import {StickActor} from "../../lib/stick2d";
import {draftKey, printedProp} from "./draft-props";
import timing from "./draft-timing.json";

const folder = "motel-room-he-never-entered";
const hdr = "assets/pbr/hdri/citrus_orchard_puresky_1k.hdr";
export const MOTEL_DRAFT_FPS = 30;
export const MOTEL_DRAFT_FRAMES = Math.ceil(timing.motel.seconds * MOTEL_DRAFT_FPS);
export const MOTEL_POV_FRAMES = Math.ceil(timing.pov.seconds * MOTEL_DRAFT_FPS);

const assets = {
  hdris: [hdr],
  textures: [
    {id: "brushed_concrete", key: "concrete", repeat: [2, 2] as [number, number], tint: "#aeb1bb", normalScale: 0.36},
    {id: "metal_plate", key: "metal", repeat: [1, 1] as [number, number], tint: "#d9be8d", normalScale: 0.19},
  ],
  models: ["WoodenTable_03", "desk_lamp_arm_01", "CashRegister_01", "potted_plant_01", "wooden_crate_01",
    {id: "sedan", path: "taipei-101-damper/street/silver-sedan.glb"}],
};

type Shot = "door" | "ticket" | "drive" | "gas" | "lobby" | "counter" | "site" | "cash" | "key";
type Variant = keyof typeof timing;
type View = {pos: V3; end: V3; look: V3; fov: number};

const views: Record<Shot, View> = {
  door: {pos: [0.28, 1.55, 2.55], end: [0.18, 1.52, 2.20], look: [0, 1.23, -0.5], fov: 43},
  ticket: {pos: [-0.24, 2.18, 0.9], end: [0.20, 1.89, 0.68], look: [0, 0.98, 0], fov: 45},
  drive: {pos: [3.55, 1.61, 4.4], end: [2.90, 1.45, 4.02], look: [0, 0.80, -0.2], fov: 52},
  gas: {pos: [0.77, 1.90, 2.72], end: [0.52, 1.67, 2.20], look: [0, 1.02, 0], fov: 41},
  lobby: {pos: [1.48, 1.86, 4.5], end: [1.18, 1.66, 4.04], look: [0.05, 1.15, -0.95], fov: 49},
  counter: {pos: [0.70, 2.14, 2.78], end: [0.52, 1.93, 2.40], look: [0.1, 1.10, -0.10], fov: 40},
  site: {pos: [-1.65, 1.26, 4.8], end: [-1.32, 1.16, 4.46], look: [0, 1.1, -0.50], fov: 48},
  cash: {pos: [-0.65, 1.88, 1.42], end: [-0.28, 1.57, 1.15], look: [0.01, 0.05, -0.22], fov: 40},
  key: {pos: [0.12, 0.80, 0.79], end: [0.04, 0.66, 0.65], look: [0.26, 0, 0.17], fov: 36},
};

const interiors = new Set<Shot>(["door", "ticket", "lobby", "counter"]);
const closeEvidence = new Set<Shot>(["gas", "cash", "key"]);

function makeStage(shot: Shot, bundle: PbrBundle) {
  const root = new THREE.Group();
  const interior = interiors.has(shot);
  const concrete = bundle.materials.concrete;
  const metal = bundle.materials.metal.clone();
  metal.metalness = 0.68;
  metal.roughness = 0.35;
  const wood = stylizedWoodPlankMat({key: "motel-draft-door", repeat: [1, 1], palette: ["#946449", "#a07552", "#90664e"]});
  const wallpaper = stylizedWallpaperMat({key: "motel-draft", wallColor: "#8f9e95", stripeColor: "#758579", wainscotColor: "#68513f"});
  const floors = stylizedWoodPlankMat({key: "motel-draft-floor", repeat: [3, 3]});
  const floor = rbox(root, [22, 0.14, 22], [0, -0.08, 0], interior ? floors : concrete, 0);
  markNoInk(floor);

  const model = (id: string, at: V3, height: number, rotY = 0) =>
    stylizeModel(placePbrModel(root, bundle.models, id, {at, height, rotY}));

  const visitor = new StickActor({seed: 47, outfit: {style: "casual", primary: "#a94f35", secondary: "#edb469"},
    headgear: {hair: "parted", hairColor: "#3b231d"}});
  const clerk = new StickActor({seed: 28, outfit: {style: "office", primary: "#367a78", secondary: "#ebb86a"},
    headgear: {hair: "bob", hairColor: "#312727"}}, {scale: 0.94});
  root.add(visitor.root, clerk.root);
  visitor.root.visible = shot === "door" || shot === "lobby";
  clerk.root.visible = shot === "lobby" || shot === "counter";
  clerk.root.position.set(0.34, 0, -0.77);
  let door: THREE.Group | undefined;

  if (shot === "door" || shot === "site") {
    const portalZ = shot === "door" ? 0 : -0.9;
    const trim = shot === "door" ? wood : concrete;
    const wall = shot === "door" ? wallpaper : concrete;
    rbox(root, [3.3, 3.4, 0.32], [-2.36, 1.7, portalZ], wall);
    rbox(root, [3.3, 3.4, 0.32], [2.36, 1.7, portalZ], wall);
    rbox(root, [1.42, 1.02, 0.32], [0, 2.89, portalZ], wall);
    for (const x of [-0.73, 0.73]) rbox(root, [0.14, 2.45, 0.22], [x, 1.23, portalZ + 0.12], trim);
    rbox(root, [1.59, 0.14, 0.22], [0, 2.44, portalZ + 0.12], trim);

    if (shot === "door") {
      door = new THREE.Group();
      door.position.set(-0.65, 0, portalZ + 0.14);
      root.add(door);
      rbox(door, [1.30, 2.35, 0.12], [0.65, 1.18, 0], wood);
      for (const y of [0.58, 1.62]) rbox(door, [0.94, 0.77, 0.05], [0.65, y, 0.070], wood, 0.022);
      rbox(door, [0.09, 0.12, 0.088], [1.15, 1.02, 0.10], metal, 0.027);
      visitor.root.position.set(0.10, 0, -0.70);
      rbox(root, [12, 5.5, 0.24], [0, 2.6, -3.50], concrete);
    } else {
      model("wooden_crate_01", [-0.9, 0, -0.32], 0.64, 0.12);
      for (const x of [-1.3, 0.7]) rbox(root, [0.15, 1.15, 0.15], [x, 0.58, 0.10], wood);
      const board = printedProp("CLOSED", "CONSTRUCTION", "#d89949", "#35271a");
      board.position.set(-0.28, 0.84, 0.20);
      board.scale.setScalar(0.46);
      root.add(board);
      rbox(root, [8, 3.5, 0.25], [0, 1.72, -3.45], concrete);
    }
  }

  if (shot === "lobby" || shot === "counter" || shot === "ticket") {
    rbox(root, [8, 4.1, 0.19], [0, 2.06, -2.65], wallpaper);
    rbox(root, [0.19, 4.1, 7], [3.0, 2.05, -0.05], wallpaper);
    model("WoodenTable_03", [0.05, 0, -0.06], 0.96);
    model("desk_lamp_arm_01", [-0.48, 0.96, -0.21], 0.47, 0.2);
    if (shot === "ticket") {
      const ticket = printedProp("GERMANY", "FLIGHT TICKET", "#cdd4c2", "#27455c");
      ticket.position.set(0.10, 0.963, 0.12);
      ticket.scale.setScalar(0.42);
      ticket.rotation.set(-Math.PI / 2, 0, 0.12);
      root.add(ticket);
    } else {
      model("CashRegister_01", [0.54, 0.961, -0.25], 0.25, -0.18);
      model("potted_plant_01", [-1.22, 0, -1.72], 0.83);
      const sign = printedProp("MOTEL", "FRONT DESK", "#304844", "#f3d693");
      sign.position.set(0.31, 2.25, -2.54);
      sign.scale.setScalar(0.6);
      root.add(sign);
      draftKey(root, [0.02, 0.988, 0.34], metal, true).rotation.x = -Math.PI / 2;
      const change = printedProp("USD", "CHANGE", "#a3ae8f", "#344333");
      change.position.set(0.28, 0.973, 0.24);
      change.scale.setScalar(0.17);
      change.rotation.set(-Math.PI / 2, 0, 0.16);
      root.add(change);
    }
  }

  let car: THREE.Group | undefined;
  if (shot === "drive" || shot === "gas") {
    car = model("sedan", [0.10, 0, shot === "drive" ? -0.35 : -2.0], 1.38, -0.83);
    rbox(root, [9, 2.9, 0.25], [0, 1.4, -4.1], concrete);
    if (shot === "gas") {
      model("wooden_crate_01", [0, 0, 0.36], 0.73);
      draftKey(root, [0, 0.76, 0.42], metal).rotation.x = -Math.PI / 2;
    }
  }

  if (shot === "cash" || shot === "key") {
    for (const [value, color, x, z, angle] of [
      ["USD", "#99b792", -0.34, 0.02, 0.27], ["CAD", "#8fa9cf", 0.05, -0.18, -0.21], ["DEM", "#d2a79f", 0.36, -0.34, 0.12],
    ] as const) {
      const bill = printedProp(value, "BANKNOTE", color, "#31343b");
      bill.scale.setScalar(0.21);
      bill.position.set(x, 0.012, z);
      bill.rotation.set(-Math.PI / 2, 0, angle);
      root.add(bill);
    }
    rbox(root, [0.24, 0.05, 0.11], [-0.16, 0.026, -0.39], metal, 0.012);
    rbox(root, [0.20, 0.04, 0.10], [-0.31, 0.022, -0.43], metal, 0.010).rotation.y = 0.2;
    if (shot === "key") draftKey(root, [0.28, 0.036, 0.19], metal).rotation.set(-Math.PI / 2, 0, 0.24);
  }

  return {root, visitor, clerk, door, car, interior};
}

function World({bundle, shot, frame, length}: {bundle: PbrBundle; shot: Shot; frame: number; length: number}) {
  const {gl, scene, camera} = useThree();
  const {fps} = useVideoConfig();
  const cam = camera as THREE.PerspectiveCamera;
  const stage = useMemo(() => makeStage(shot, bundle), [shot, bundle]);
  const env = useMemo(() => buildEnvMap(gl, bundle.hdris[hdr]), [gl, bundle]);
  const ink = useMemo(() => createHybridInkPass(scene, cam, {strength: 0.7, widthNear: 2.9}), [scene, cam]);
  useLayoutEffect(() => {
    scene.environment = env;
    scene.environmentIntensity = 0.34;
    return () => {scene.environment = null;};
  }, [scene, env]);
  useEffect(() => () => {env.dispose();}, [env]);
  useEffect(() => () => {ink.dispose();}, [ink]);
  useEffect(() => () => {stage.visitor.dispose(); stage.clerk.dispose();}, [stage]);

  const view = views[shot];
  applyCamera(cam, evaluateCamera(frame, [
    {f: 0, pos: view.pos, look: view.look, fov: view.fov},
    {f: Math.max(1, length), pos: view.end, look: view.look, fov: view.fov},
  ], {fps, path: "spline"}));
  cam.layers.enable(NOINK);

  const t = frame / fps;
  const progress = Math.min(1, frame / Math.max(1, length));
  if (stage.door) stage.door.rotation.y = interpolate(t, [0, 1.04], [0.06, -1.48], {extrapolateRight: "clamp"});
  if (stage.car && shot === "drive") stage.car.position.x = -0.75 + progress * 1.34;
  if (stage.visitor.root.visible) {
    const pass = t / 1.65;
    const walking = shot === "lobby" && t > 0.7;
    const walkX = (t % 1.65) / 1.65;
    stage.visitor.pose(cam, {t, expr: "nervous", mode: walking ? "walk" : "stand", phase: t * 1.8,
      at: shot === "door" ? [0.10, 0, -0.70] : [-0.9 + (Math.floor(pass) % 2 === 0 ? walkX : 1 - walkX) * 1.05, 0, 0.58],
      facing: walking && Math.floor(pass) % 2 === 1 ? -1 : 1});
  }
  if (stage.clerk.root.visible) stage.clerk.pose(cam, {t, expr: "skeptical", facing: -1});
  useRemotionThreeSync(frame, "Motel draft scene");

  return <>
    <color attach="background" args={[stage.interior ? "#293546" : "#3b485c"]} />
    <hemisphereLight args={["#d6e4ff", "#65534d", 1.13]} />
    <directionalLight position={[1.7, 4.8, 3.4]} intensity={stage.interior ? 2.4 : 2.0} color={stage.interior ? "#ffcf95" : "#d2dcff"} />
    <pointLight position={[-2, 2.1, 0.8]} intensity={closeEvidence.has(shot) ? 12 : 22} color="#efae72" distance={7} />
    <primitive object={stage.root} />
    <EffectComposer multisampling={0}><primitive object={ink} /></EffectComposer>
  </>;
}

const captions = {motel: buildCaptionChunks(timing.motel.words), pov: buildCaptionChunks(timing.pov.words)};

export function MotelDraft({variant}: {variant: Variant}) {
  const frame = useCurrentFrame();
  const {fps, width, height, durationInFrames} = useVideoConfig();
  const bundle = usePbrAssets(assets);
  const cuts = timing[variant].cuts;
  const nextIndex = cuts.findIndex(cut => Math.round(cut.start * fps) > frame);
  const index = nextIndex === -1 ? cuts.length - 1 : Math.max(0, nextIndex - 1);
  const current = cuts[index];
  const start = Math.round(current.start * fps);
  const next = cuts[index + 1];
  const end = next ? Math.round(next.start * fps) : durationInFrames;

  return <AbsoluteFill style={{backgroundColor: "#293546"}}>
    <Audio src={staticFile(`${folder}/draft-${variant}.mp3`)} />
    {bundle && <ThreeCanvas width={width} height={height} camera={{fov: 45, near: 0.025, far: 65}} gl={{antialias: false, preserveDrawingBuffer: true}}>
      <World bundle={bundle} shot={current.shot as Shot} frame={frame - start} length={end - start} />
    </ThreeCanvas>}
    <KineticCaptions chunks={captions[variant]} topPct={70.3} fontSize={80} />
  </AbsoluteFill>;
}
