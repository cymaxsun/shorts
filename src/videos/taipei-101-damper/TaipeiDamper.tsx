import {useLayoutEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {BloomEffect, BrightnessContrastEffect, HueSaturationEffect, ToneMappingEffect, ToneMappingMode} from "postprocessing";
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {Color, Fog, MathUtils, type PerspectiveCamera} from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {applyCamera} from "../../lib/camera";
import {buildCaptionChunks, KineticCaptions} from "../../lib/captions";
import {buildEnvMap, createStylizedSky, usePbrAssets, type PbrBundle} from "../../lib/pbr3d";
import {useRemotionThreeSync} from "../../lib/smooth3d";
import {HDRI, OPENING_ASSETS, OpeningAtriumScene} from "./TaipeiDamperOpening";
import {buildFinale} from "./finale";
import {OPENING_FRAMES, OPENING_SHOTS} from "./openingDirection";
import {pictureLayers} from "./pictureLayers";
import {DAY_GRADE, DAY_SKY} from "./setPieces";
import {buildStormAtrium} from "./stormAtrium";
import {
  ATRIUM_ARRIVAL_CAMERA, ATRIUM_CAMERA, ATRIUM_FRAME, BUCKLE_TIME, FINALE_CAMERA, FINALE_FRAME, FPS, GROUND_IMPACT_TIME, PACKED_CAMERA, PACKED_FRAME,
  PIT_CAMERA, PIT_FRAME, RIVAL_CAMERA, STREET_CAMERA, STREET_FRAME, SWING_APPROACH_FRAME, SWAY_CAMERA, SWAY_FRAME,
  TYPHOON_CAMERA, TYPHOON_FRAME,
  stormAt, toFrame,
} from "./storyDirection";
import {trackCamera} from "./trackingCamera";
import {buildRivalDeck, buildTicketStreet} from "./visitorSets";
import words from "./voice/words.json";

const ASSETS = {
  ...OPENING_ASSETS,
  models: [...OPENING_ASSETS.models, "tree_small_02", "shrub_01",
    {id: "ticketOffice", path: "taipei-101-damper/street/ticket-office.glb"},
    {id: "streetSedan", path: "taipei-101-damper/street/silver-sedan.glb"}],
  textures: [...OPENING_ASSETS.textures,
    {id: "asphalt_04", key: "road", repeat: [8, 15], tint: "#86878b", roughness: 0.92, normalScale: 0.22}],
} satisfies Parameters<typeof usePbrAssets>[0];
const captions = buildCaptionChunks(words);
const SKY_STORM = {
  top: "#172a52", mid: "#294b70", horizon: "#547594", glow: "#9bc8f0", glowAmount: 0.09,
  clouds: 0.93, cloudLit: "#a8bdd8", cloudShade: "#34496e", exposure: 0.70,
};
const stormLight = {f: toFrame(32.34), dur: 7, amp: 0.068, rollDeg: 0.85};
const swingGust = {f: toFrame(36.24), dur: 7, amp: 0.082, rollDeg: 0.89};
const buckleKick = {f: toFrame(BUCKLE_TIME + 0.08), dur: 7, amp: 0.23, rollDeg: 1.45};
const groundKick = {f: toFrame(GROUND_IMPACT_TIME), dur: 7, amp: 0.14, rollDeg: 0.75};
const packedDeck = (assets: PbrBundle) => buildRivalDeck(assets, true);

const STAGES = [
  {start: FINALE_FRAME, build: buildFinale, camera: FINALE_CAMERA, fog: [46, 108]},
  {start: PIT_FRAME, build: buildStormAtrium, camera: PIT_CAMERA, fog: [22, 81]},
  {start: SWAY_FRAME, build: buildStormAtrium, camera: SWAY_CAMERA, fog: [23, 89]},
  {start: PACKED_FRAME, build: packedDeck, camera: PACKED_CAMERA, fog: [18, 70]},
  {start: SWING_APPROACH_FRAME, build: buildStormAtrium, camera: ATRIUM_CAMERA, fog: [26, 117]},
  {start: TYPHOON_FRAME, build: buildStormAtrium, camera: TYPHOON_CAMERA, fog: [26, 117]},
  {start: ATRIUM_FRAME, build: buildStormAtrium, camera: ATRIUM_ARRIVAL_CAMERA, fog: [26, 117]},
  {start: STREET_FRAME, build: buildTicketStreet, camera: STREET_CAMERA, fog: [26, 91]},
  {start: OPENING_FRAMES, build: buildRivalDeck, camera: RIVAL_CAMERA, fog: [26, 116]},
] as const;

type Stage = typeof STAGES[number];
const SHOTS = [...STAGES, ...OPENING_SHOTS];

function StoryScene({assets, frame, stage}: {assets: PbrBundle; frame: number; stage: Stage}) {
  const {gl, scene, camera} = useThree();
  const cam = camera as PerspectiveCamera;
  const env = useMemo(() => buildEnvMap(gl, assets.hdris[HDRI]), [gl, assets]);
  const world = useMemo(() => stage.build(assets), [assets, stage]);
  const sky = useMemo(() => createStylizedSky({radius: 142}), []);
  const effects = useMemo(() => ({
    lens: new LensBlur({maxCoC: 6.5, nearScale: 0.78}),
    bloom: new BloomEffect({luminanceThreshold: 1.08, intensity: 0.24, mipmapBlur: true}),
    tone: new ToneMappingEffect({mode: ToneMappingMode.ACES_FILMIC}),
    sat: new HueSaturationEffect({hue: 0, saturation: DAY_GRADE.saturation}),
    contrast: new BrightnessContrastEffect(DAY_GRADE),
  }), []);

  useLayoutEffect(() => {
    scene.environment = env;
    scene.fog = new Fog(new Color(), ...stage.fog);
    return () => {
      scene.environment = null;
      scene.fog = null;
      env.dispose();
    };
  }, [scene, env, stage]);

  useRemotionThreeSync(frame, "Draw the Taipei damper short");
  const time = frame / FPS;
  const storm = stormAt(time);
  const outside = stage.start === FINALE_FRAME;
  const view = trackCamera(frame, stage.camera, {
    fps: FPS,
    kicks: outside ? [buckleKick, groundKick] : [stormLight, swingGust],
    punches: [
      {f: toFrame(36.19), fovDelta: -2.7, inFrames: 9, holdFrames: 5, outFrames: 21},
    ],
  });
  applyCamera(cam, view);
  cam.layers.enable(NOINK);
  const horizon = sky.update(cam, time, DAY_SKY, SKY_STORM, storm);
  if (scene.fog instanceof Fog) {
    scene.fog.color.copy(horizon);
    scene.fog.near = stage.fog[0];
    scene.fog.far = outside ? stage.fog[1] : MathUtils.lerp(stage.fog[1], 69, storm);
  }
  scene.environmentIntensity = outside ? 0.65 : MathUtils.lerp(0.84, 0.49, storm);
  world.pose(cam, time);
  effects.lens.focus = view.focusDist;
  effects.lens.cInf = view.cInf;
  effects.sat.saturation = MathUtils.lerp(DAY_GRADE.saturation, 0.23, storm);
  effects.contrast.brightness = MathUtils.lerp(DAY_GRADE.brightness, -0.015, storm);

  return <>
    <primitive object={sky.mesh} dispose={null} />
    <primitive object={world.root} dispose={null} />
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

export function TaipeiDamper() {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const assets = usePbrAssets(ASSETS);
  return <AbsoluteFill style={{background: "#263c4f"}}>
    {assets && pictureLayers(frame, SHOTS).map(({shot, opacity}) => (
      <AbsoluteFill key={shot.start} style={{opacity}}>
        <ThreeCanvas
          width={width} height={height}
          camera={{fov: 45, near: 0.05, far: 160}}
          shadows="percentage"
          gl={{antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance"}}
        >
          {"opening" in shot
            ? <OpeningAtriumScene assets={assets} frame={frame} keys={shot.camera} />
            : <StoryScene assets={assets} frame={frame} stage={shot} />}
        </ThreeCanvas>
      </AbsoluteFill>
    ))}
    <KineticCaptions chunks={captions} topPct={70.3} fontSize={80} />
    <Audio src={staticFile("taipei-101-damper/mix.wav")} />
  </AbsoluteFill>;
}
