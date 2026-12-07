import {useCallback, useLayoutEffect, useMemo, useRef, useState} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {BloomEffect, BrightnessContrastEffect, HueSaturationEffect, ToneMappingEffect, ToneMappingMode} from "postprocessing";
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useDelayRender, useVideoConfig} from "remotion";
import type {PerspectiveCamera} from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {applyCamera, evaluateCamera} from "../../lib/camera";
import {buildCaptionChunks, KineticCaptions} from "../../lib/captions";
import {buildEnvMap, usePbrAssets, type PbrBundle} from "../../lib/pbr3d";
import {useRemotionThreeSync} from "../../lib/smooth3d";
import {CAMERA, CAMERA_KICKS, CAMERA_PUNCHES, FPS} from "./direction";
import {buildOrchard} from "./world";
import words from "./voice/words.json";

const HDRI = "assets/pbr/hdri/citrus_orchard_puresky_1k.hdr";
const ASSETS = {
  hdris: [HDRI],
  models: [
    "boulder_01", "shrub_01", "fern_02", "pine_tree_01",
    "tea_set_01", "potted_plant_01", "wall_clock", "book_encyclopedia_set_01",
    {id: "peach", path: "frozen-orchard/models/peach.glb"},
  ],
  textures: [
    {id: "grass_ground", key: "grass", tint: "#68b849", repeat: [17, 14], roughness: .81, normalScale: 1.15},
    {id: "bicolour_gravel", key: "path", tint: "#c9a67d", repeat: [1, 12], roughness: .86},
    {id: "bark_brown_02", key: "bark", tint: "#8d5a3b", repeat: [1, 1.8], roughness: .95, normalScale: 1.08},
    {id: "oak_wood_planks", key: "fence", tint: "#c9884e", repeat: [1, 1], roughness: .84},
    {id: "clay_plaster", key: "wall", tint: "#d94334", repeat: [2, 2], roughness: .86},
    {id: "clay_roof_tiles_02", key: "roof", tint: "#6e3832", repeat: [3, 2], roughness: .76},
    {id: "brushed_concrete", key: "stone", tint: "#9c9489", repeat: [1, 1], roughness: .88},
  ],
} satisfies Parameters<typeof usePbrAssets>[0];

export const FRAMES = Math.ceil((words[words.length - 1].end + .24) * FPS);

const captions = buildCaptionChunks(words);

function OrchardScene({assets, frame, onFirstDraw}: {assets: PbrBundle; frame: number; onFirstDraw: () => void}) {
  const {gl, scene, camera, advance} = useThree();
  const {fps} = useVideoConfig();
  const cam = camera as PerspectiveCamera;
  const world = useMemo(() => buildOrchard(assets), [assets]);
  const env = useMemo(() => buildEnvMap(gl, assets.hdris[HDRI]), [gl, assets]);
  const fx = useMemo(() => ({
    lens: new LensBlur({maxCoC: 9, nearScale: .78}),
    bloom: new BloomEffect({luminanceThreshold: 1.08, luminanceSmoothing: .22,
      intensity: .24, mipmapBlur: true, levels: 4}),
    tone: new ToneMappingEffect({mode: ToneMappingMode.ACES_FILMIC}),
    sat: new HueSaturationEffect({hue: 0, saturation: .18}),
    bc: new BrightnessContrastEffect({brightness: .015, contrast: .06}),
  }), []);
  useRemotionThreeSync(frame, "Draw Frozen Orchard");
  useLayoutEffect(() => {
    scene.environment = env;
    return () => { scene.environment = null; env.dispose(); };
  }, [scene, env]);
  useLayoutEffect(() => {
    let remaining = 3;
    let raf: number;
    const renderOpening = () => {
      advance(performance.now());
      gl.getContext().finish();
      remaining -= 1;
      if (remaining === 0) onFirstDraw();
      else raf = requestAnimationFrame(renderOpening);
    };
    raf = requestAnimationFrame(renderOpening);
    return () => cancelAnimationFrame(raf);
  }, [advance, gl, onFirstDraw]);
  const time = frame / fps;
  const pose = evaluateCamera(frame, CAMERA, {fps: FPS, kicks: CAMERA_KICKS, punches: CAMERA_PUNCHES});
  applyCamera(cam, pose);
  cam.layers.enable(NOINK);
  world.update(cam, scene, time);
  fx.lens.focus = pose.focusDist;
  fx.lens.cInf = pose.cInf;
  return <>
    <primitive object={world.root} dispose={null} />
    <EffectComposer multisampling={4}>
      <primitive object={fx.lens.pre} />
      <primitive object={fx.lens.main} />
      <primitive object={fx.bloom} />
      <primitive object={fx.tone} />
      <primitive object={fx.sat} />
      <primitive object={fx.bc} />
    </EffectComposer>
  </>;
}

export function FrozenOrchard() {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const {delayRender, continueRender} = useDelayRender();
  const [openingDraw] = useState(() => delayRender("Wait for the first orchard draw"));
  const ready = useRef(false);
  const releaseOpening = useCallback(() => {
    if (ready.current) return;
    ready.current = true;
    continueRender(openingDraw);
  }, [continueRender, openingDraw]);
  const assets = usePbrAssets(ASSETS);
  return <AbsoluteFill style={{background: "#1c2e48"}}>
    <ThreeCanvas width={width} height={height} camera={{fov: 43, near: .03, far: 90}}
      shadows="percentage" gl={{antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance"}}>
      {assets ? <OrchardScene assets={assets} frame={frame} onFirstDraw={releaseOpening} /> : null}
    </ThreeCanvas>
    <KineticCaptions chunks={captions} topPct={70.3} fontSize={80} />
    <Audio src={staticFile("frozen-orchard/mix.wav")} />
  </AbsoluteFill>;
}
