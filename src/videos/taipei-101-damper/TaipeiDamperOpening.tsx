import {useLayoutEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {BloomEffect, BrightnessContrastEffect, HueSaturationEffect, ToneMappingEffect, ToneMappingMode} from "postprocessing";
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {Fog, Vector3, type PerspectiveCamera} from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {applyCamera, type CameraKey} from "../../lib/camera";
import {buildCaptionChunks, KineticCaptions} from "../../lib/captions";
import {buildEnvMap, createStylizedSky, usePbrAssets, type PbrBundle} from "../../lib/pbr3d";
import {useRemotionThreeSync} from "../../lib/smooth3d";
import {StickActor} from "../../lib/stick2d";
import {ComicParticles} from "../../lib/vfx";
import {buildAtrium} from "./atrium";
import {CITY_MODELS} from "./cityVista";
import {hoistPressAt, liftAt, OPENING_FPS, OPENING_SHOTS, poseOpeningCast} from "./openingDirection";
import {pictureLayers} from "./pictureLayers";
import {DAY_GRADE, DAY_SKY} from "./setPieces";
import {trackCamera} from "./trackingCamera";
import words from "./voice/words.json";

export const HDRI = "assets/pbr/hdri/citrus_orchard_puresky_1k.hdr";
export const OPENING_ASSETS = {
  hdris: [HDRI],
  models: ["potted_plant_01", ...CITY_MODELS],
  textures: [
    {id: "grass_ground", key: "hillside", repeat: [15, 5], roughness: 0.95, normalScale: 0.21},
    {id: "brushed_concrete", key: "deck", repeat: [4, 2], tint: "#a9b9be", roughness: 0.83, normalScale: 0.20},
    {id: "clay_plaster", key: "wall", repeat: [3, 2], tint: "#dec0a3", roughness: 0.85, normalScale: 0.35},
    {id: "oak_wood_planks", key: "oak", repeat: [6, 1.2], tint: "#d6a062", roughness: 0.64, normalScale: 0.30},
  ],
} satisfies Parameters<typeof usePbrAssets>[0];
const captions = buildCaptionChunks(words);

export function OpeningAtriumScene({assets, frame, keys}: {assets: PbrBundle; frame: number; keys: readonly CameraKey[]}) {
  const {gl, scene, camera} = useThree();
  const cam = camera as PerspectiveCamera;
  const env = useMemo(() => buildEnvMap(gl, assets.hdris[HDRI]), [gl, assets]);
  const world = useMemo(() => {
    const atrium = buildAtrium(assets);
    const sky = createStylizedSky({radius: 142});
    const engineer = new StickActor({
      seed: 31,
      outfit: {style: "jumpsuit", primary: "#1b748e", secondary: "#e1b13d"},
      headgear: {hat: "hardhat", hatColor: "#edb33d", accessories: ["round_glasses"], hair: "parted"},
    }, {scale: 1.02});
    const boss = new StickActor({
      seed: 16,
      build: "stout",
      outfit: {style: "office", primary: "#50334e", secondary: "#e89957"},
      headgear: {hair: "parted", hairColor: "#30212a"},
      mustache: "bushy",
    }, {scale: 1.04});
    const operator = new StickActor({
      seed: 42,
      outfit: {style: "overalls", primary: "#587062", secondary: "#edb158"},
      headgear: {hat: "hardhat", hatColor: "#ede1b7", hair: "tuft"},
    }, {scale: 0.91});
    atrium.root.add(sky.mesh, engineer.root, boss.root, operator.root);
    const earSmoke = [-1, 1].flatMap((side, index) => {
      const origin = new Vector3(side * 0.225, 1.31, 0.04);
      const start = 8.48 + index * 0.09;
      return [
        {particles: new ComicParticles(atrium.root, "steam", 4, 0.27, 17 + index * 9), origin, start},
        {particles: new ComicParticles(atrium.root, "steam", 3, 0.14, 21 + index * 9), origin, start: start + 0.21},
      ];
    });
    return {atrium, sky, engineer, boss, operator, earSmoke};
  }, [assets]);

  const effects = useMemo(() => ({
    lens: new LensBlur({maxCoC: 6.5, nearScale: 0.78}),
    bloom: new BloomEffect({luminanceThreshold: 1.08, intensity: 0.24, mipmapBlur: true}),
    tone: new ToneMappingEffect({mode: ToneMappingMode.ACES_FILMIC}),
    sat: new HueSaturationEffect({hue: 0, saturation: DAY_GRADE.saturation}),
    contrast: new BrightnessContrastEffect(DAY_GRADE),
  }), []);

  useLayoutEffect(() => {
    scene.environment = env;
    scene.fog = new Fog(world.sky.horizon, 29, 116);
    return () => {
      scene.environment = null;
      scene.fog = null;
      env.dispose();
    };
  }, [scene, env, world]);

  useRemotionThreeSync(frame, "Draw the damper opening");
  const time = frame / OPENING_FPS;
  const view = trackCamera(frame, keys, {
    fps: OPENING_FPS,
    kicks: [{f: 256, dur: 7, amp: 0.048, rollDeg: 0.82}],
    punches: [{f: 254, fovDelta: -2.4, inFrames: 5, holdFrames: 5, outFrames: 16}],
  });
  applyCamera(cam, view);
  cam.layers.enable(NOINK);
  scene.environmentIntensity = 0.81;
  const horizon = world.sky.update(cam, time, DAY_SKY);
  if (scene.fog instanceof Fog) scene.fog.color.copy(horizon);
  world.atrium.setLift(liftAt(time));
  world.atrium.button.position.y = 1.01 - 0.016 * hoistPressAt(time);
  poseOpeningCast(cam, time, world.engineer, world.boss, world.operator);
  for (const {particles, origin, start} of world.earSmoke) {
    const {x, y, z} = world.boss.card.localToWorld(origin.clone());
    particles.update(cam, [x, y, z], time - start, {loop: false, life: 0.96, spread: 0.34, rise: 0.72});
  }

  effects.lens.focus = view.focusDist;
  effects.lens.cInf = view.cInf;
  return <>
    <primitive object={world.atrium.root} dispose={null} />
    <EffectComposer multisampling={4}>
      <primitive object={effects.lens.pre} />
      <primitive object={effects.lens.main} />
      <primitive object={effects.bloom} />
      <primitive object={effects.tone} />
      <primitive object={effects.sat} />
      <primitive object={effects.contrast} />
    </EffectComposer>
  </>;
}

export function TaipeiDamperOpening() {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const assets = usePbrAssets(OPENING_ASSETS);
  return <AbsoluteFill style={{background: "#263c4f"}}>
    {assets && pictureLayers(frame, OPENING_SHOTS).map(({shot, opacity}) => (
      <AbsoluteFill key={shot.start} style={{opacity}}>
        <ThreeCanvas
          width={width} height={height}
          camera={{fov: 45, near: 0.05, far: 160}}
          shadows="percentage"
          gl={{antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance"}}
        >
          <OpeningAtriumScene assets={assets} frame={frame} keys={shot.camera} />
        </ThreeCanvas>
      </AbsoluteFill>
    ))}
    <KineticCaptions chunks={captions} topPct={70.3} fontSize={80} />
    <Audio src={staticFile("taipei-101-damper/opening-voice.wav")} />
  </AbsoluteFill>;
}
