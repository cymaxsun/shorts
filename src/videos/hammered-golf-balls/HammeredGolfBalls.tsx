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
import {
  CAM_KICKS,
  FPS,
  FRAMES,
  VOICE_START,
  hammeredMidairPos,
  picturesAt,
  smoothMidairPos,
  type Shot,
} from "./direction";
import {ASSETS, HDRI, buildWorld} from "./world";
import rawWords from "./voice/words.json";

const offset = VOICE_START / FPS;
// Normalize spoken numbers ("two-hundred-yard" -> "200-yard") & extend final word cleanly to video end (zero blank-caption tail!)
const normalizedWords = rawWords.map((w, i) => {
  const isLast = i === rawWords.length - 1;
  return {
    word: w.word.replace(/two-hundred-yard/i, "200-yard"),
    start: w.start + offset,
    end: isLast ? FRAMES / FPS + 0.05 : w.end + offset,
  };
});
const captions = buildCaptionChunks(normalizedWords);

function WorldView({assets, frame, shot}: {assets: PbrBundle; frame: number; shot: Shot}) {
  const {camera, gl, scene} = useThree();
  const cam = camera as PerspectiveCamera;
  const inside = false; // Unified world: keep EffectComposer & InkPass stable with zero mid-take rebuild!
  const macroSmooth = shot.id === "sky_smooth";
  const macroHammered = shot.id === "sky_hammered";
  const macroAir = macroSmooth || macroHammered;

  const env = useMemo(() => buildEnvMap(gl, assets.hdris[HDRI]), [assets, gl]);
  const world = useMemo(() => buildWorld(assets, shot.location), [assets, shot.location]);
  const sky = useMemo(() => {
    const s = createStylizedSky({radius: 500, glowDir: [-0.55, 0.35, 0.76]});
    markNoInk(s.mesh);
    return s;
  }, []);

  const effects = useMemo(
    () => ({
      ink: createHybridInkPass(scene, cam, {
        color: "#1b1724",
        strength: inside ? 0.84 : 0.88,
        widthNear: inside ? 2.7 : 3.0,
        widthFar: 1.5,
        distNear: inside ? 2.0 : 5.0,
        distFar: inside ? 16 : 68,
        creaseScale: 0.64,
        concaveGain: 0.48,
        farOpacity: 0.58,
        fadeNear: 48,
        fadeFar: 155,
      }),
      lens: new LensBlur({maxCoC: macroAir ? 3.4 : 5.0, nearScale: 0.55}),
      bloom: new BloomEffect({luminanceThreshold: 1.06, intensity: 0.25, mipmapBlur: true}),
      tone: new ToneMappingEffect({mode: ToneMappingMode.ACES_FILMIC}),
      saturation: new HueSaturationEffect({hue: 0, saturation: inside ? 0.16 : 0.19}),
      contrast: new BrightnessContrastEffect({brightness: inside ? 0.01 : 0.015, contrast: 0.075}),
      vignette: new VignetteEffect({offset: 0.34, darkness: inside ? 0.24 : 0.16}),
    }),
    [cam, inside, macroAir, scene],
  );

  useEffect(() => () => effects.ink.dispose(), [effects]);

  useLayoutEffect(() => {
    scene.environment = env;
    scene.fog = new Fog(sky.horizon, inside ? 18 : 55, inside ? 72 : 240);
    return () => {
      scene.environment = null;
      scene.fog = null;
      env.dispose();
    };
  }, [env, inside, scene, sky]);

  useRemotionThreeSync(frame, "HammeredGolfBalls scene update");
  const time = frame / FPS;

  // Lock camera 1:1 to exact hero ball position during midair aerodynamics shots (pitched downward over sparkling ocean!)
  let focusDist: number;
  if (macroAir) {
    const [bx, by, bz] = macroSmooth ? smoothMidairPos(time) : hammeredMidairPos(time);
    // Keep hero ball cleanly inside right third with comfortable breathing room while wake + parachute fill the left!
    const lookX = bx - 0.30;
    const lookY = by - 0.14;
    const lookZ = bz;
    const camX = bx - 0.28;
    const camY = by + 0.56;
    const camZ = bz + 2.88;
    cam.position.set(camX, camY, camZ);
    cam.lookAt(lookX, lookY, lookZ);
    cam.fov = 40;
    cam.updateProjectionMatrix();
    focusDist = Math.hypot(camX - bx, camY - by, camZ - bz);
  } else {
    const view = evaluateCamera(frame, shot.keys, {fps: FPS, path: "spline", kicks: CAM_KICKS});
    applyCamera(cam, view);
    focusDist = view.focusDist;
  }
  cam.layers.enable(NOINK);

  scene.environmentIntensity = inside ? 0.34 : 0.52;
  const horizon = sky.update(cam, time * 0.45, SKY_PRESETS.day, SKY_PRESETS.day, 1);
  if (scene.fog instanceof Fog) {
    scene.fog.color.copy(horizon);
    scene.fog.near = inside ? 18 : 55;
    scene.fog.far = inside ? 72 : 240;
  }

  world.tick(cam, time);
  effects.lens.focus = focusDist;
  effects.lens.cInf = macroAir ? 1.8 : inside ? 3.2 : 1.5;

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

export function HammeredGolfBalls() {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const assets = usePbrAssets(ASSETS);
  if (!assets) return null;

  return (
    <AbsoluteFill style={{backgroundColor: "#4f86c6"}}>
      {picturesAt(frame).map(({shot, opacity}) => (
        <AbsoluteFill key={shot.id} style={{opacity}}>
          <ThreeCanvas
            width={width}
            height={height}
            camera={{near: 0.05, far: 640, fov: 44, position: [0, 1.5, 2]}}
            gl={{antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance"}}
            shadows="percentage"
          >
            <WorldView assets={assets} frame={frame} shot={shot} />
          </ThreeCanvas>
        </AbsoluteFill>
      ))}
      <Audio src={staticFile("hammered-golf-balls/mix.wav")} />
      <KineticCaptions chunks={captions} topPct={70.3} fontSize={80} />
    </AbsoluteFill>
  );
}
