import {useEffect, useLayoutEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {
  BloomEffect,
  BrightnessContrastEffect,
  HueSaturationEffect,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from "postprocessing";
import {Fog, PerspectiveCamera} from "three";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {applyCamera, evaluateCamera} from "../../lib/camera";
import {buildCaptionChunks, KineticCaptions} from "../../lib/captions";
import {
  buildEnvMap,
  createHybridInkPass,
  createStylizedSky,
  markNoInk,
  NOINK,
  SKY_PRESETS,
  usePbrAssets,
  type PbrBundle,
} from "../../lib/pbr3d";
import {useRemotionThreeSync} from "../../lib/smooth3d";
import {CAM_KICKS, FPS, FRAMES, VOICE_START, picturesAt, type Shot} from "./direction";
import {ASSETS, HDRI, buildWorld} from "./world";
import rawWords from "./voice/words.json";

const offset = VOICE_START / FPS;
// Extend final caption cleanly to exact end of video (zero blank-caption tail!)
const normalizedWords = rawWords.map((w, i) => ({
  word: w.word,
  start: w.start + offset,
  end: i === rawWords.length - 1 ? FRAMES / FPS + 0.05 : w.end + offset,
}));
const captions = buildCaptionChunks(normalizedWords);

function WorldView({assets, frame, shot}: {assets: PbrBundle; frame: number; shot: Shot}) {
  const {camera, gl, scene} = useThree();
  const cam = camera as PerspectiveCamera;
  const inside = shot.zone !== "catskills";

  const env = useMemo(() => buildEnvMap(gl, assets.hdris[HDRI]), [assets, gl]);
  const world = useMemo(() => buildWorld(assets, env), [assets, env]);
  const sky = useMemo(() => {
    const s = createStylizedSky({radius: 420, glowDir: [-0.52, 0.36, 0.77]});
    markNoInk(s.mesh);
    return s;
  }, []);

  const effects = useMemo(
    () => ({
      ink: createHybridInkPass(scene, cam, {
        color: "#1b1724",
        strength: inside ? 0.84 : 0.88,
        widthNear: inside ? 2.75 : 3.0,
        widthFar: 1.5,
        distNear: inside ? 1.8 : 4.8,
        distFar: inside ? 14 : 66,
        creaseScale: 0.64,
        concaveGain: 0.48,
        farOpacity: 0.58,
        fadeNear: 48,
        fadeFar: 155,
      }),
      lens: new LensBlur({maxCoC: inside ? 3.8 : 4.6, nearScale: 0.52}),
      bloom: new BloomEffect({luminanceThreshold: 1.06, intensity: 0.24, mipmapBlur: true}),
      tone: new ToneMappingEffect({mode: ToneMappingMode.ACES_FILMIC}),
      saturation: new HueSaturationEffect({hue: 0, saturation: inside ? 0.16 : 0.18}),
      contrast: new BrightnessContrastEffect({brightness: inside ? 0.012 : 0.016, contrast: 0.072}),
      vignette: new VignetteEffect({offset: 0.34, darkness: inside ? 0.24 : 0.15}),
    }),
    [cam, inside, scene],
  );

  useEffect(() => () => effects.ink.dispose(), [effects]);

  useLayoutEffect(() => {
    scene.environment = env;
    scene.fog = new Fog(sky.horizon, inside ? 24 : 46, inside ? 85 : 190);
    return () => {
      scene.environment = null;
      scene.fog = null;
      env.dispose();
    };
  }, [env, inside, scene, sky]);

  useRemotionThreeSync(frame, "AgloePaperTown scene update");
  const time = frame / FPS;

  const view = evaluateCamera(frame, shot.keys, {fps: FPS, path: "spline", kicks: CAM_KICKS});
  applyCamera(cam, view);
  cam.layers.enable(NOINK);

  scene.environmentIntensity = inside ? 0.32 : 0.52;
  const horizon = sky.update(cam, time * 0.42, SKY_PRESETS.day, SKY_PRESETS.day, 1);
  if (scene.fog instanceof Fog) {
    scene.fog.color.copy(horizon);
    scene.fog.near = inside ? 24 : 46;
    scene.fog.far = inside ? 85 : 190;
  }

  world.tick(cam, time, shot.zone);
  effects.lens.focus = view.focusDist;
  effects.lens.cInf = inside ? 2.6 : 1.5;

  return (
    <>
      <primitive object={world.root} dispose={null} />
      <primitive object={sky.mesh} dispose={null} />
      <EffectComposer multisampling={4}>
        <primitive object={effects.ink} />
        <primitive object={effects.lens.pre} />
        <primitive object={effects.lens.main} />
        <primitive object={effects.bloom} />
        <primitive object={effects.tone} />
        <primitive object={effects.saturation} />
        <primitive object={effects.contrast} />
        <primitive object={effects.vignette} />
      </EffectComposer>
    </>
  );
}

export function AgloePaperTown() {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const assets = usePbrAssets(ASSETS);
  if (!assets) return null;

  return (
    <AbsoluteFill style={{backgroundColor: "#4a82c2"}}>
      {picturesAt(frame).map(({shot, opacity}) => (
        <AbsoluteFill key={shot.id} style={{opacity}}>
          <ThreeCanvas
            width={width}
            height={height}
            camera={{near: 0.05, far: 540, fov: 44, position: [0, 1.5, 2]}}
            gl={{antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance"}}
            shadows="percentage"
          >
            <WorldView assets={assets} frame={frame} shot={shot} />
          </ThreeCanvas>
        </AbsoluteFill>
      ))}
      <Audio src={staticFile("agloe-paper-town/mix.wav")} />
      <KineticCaptions chunks={captions} topPct={70.3} fontSize={80} />
    </AbsoluteFill>
  );
}
