import {useEffect, useLayoutEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {BloomEffect, BrightnessContrastEffect, HueSaturationEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect} from "postprocessing";
import {CubeCamera, Fog, HalfFloatType, LinearMipmapLinearFilter, MathUtils, PerspectiveCamera, Scene, WebGLCubeRenderTarget} from "three";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {applyCamera, evaluateCamera} from "../../lib/camera";
import {buildCaptionChunks, KineticCaptions} from "../../lib/captions";
import {buildEnvMap, createHybridInkPass, createStylizedSky, markNoInk, NOINK, usePbrAssets, type PbrBundle} from "../../lib/pbr3d";
import {useRemotionThreeSync} from "../../lib/smooth3d";
import {FPS, PATCH_REVEAL, SUN_BREAK, VOICE_START, picturesAt} from "./direction";
import {makeValleySun, winterProgress} from "./town-weather";
import {ASSETS, HDRI, buildWorld} from "./world";
import {HYBRID_SKIES, buildStylizedReflectionLandscape} from "./styleTransform";
import rawWords from "./voice/words.json";

const offset = VOICE_START / FPS;
const captions = buildCaptionChunks(rawWords.map(word => ({...word, start: word.start + offset, end: word.end + offset})));

type Picture = ReturnType<typeof picturesAt>[number]["shot"];

function WorldView({assets, frame, shot}: {assets: PbrBundle; frame: number; shot: Picture}) {
  const {camera, gl, scene} = useThree();
  const cam = camera as PerspectiveCamera;
  const town = shot.location === "town";
  const ridge = shot.location === "ridge";
  const inside = shot.location === "plans" || shot.location === "petition";

  const env = useMemo(() => buildEnvMap(gl, assets.hdris[HDRI]), [assets, gl]);
  const reflection = useMemo(
    () =>
      ridge
        ? new WebGLCubeRenderTarget(1024, {
            type: HalfFloatType,
            generateMipmaps: true,
            minFilter: LinearMipmapLinearFilter,
          })
        : null,
    [ridge],
  );
  const winterReflection = useMemo(
    () =>
      ridge
        ? new WebGLCubeRenderTarget(1024, {
            type: HalfFloatType,
            generateMipmaps: true,
            minFilter: LinearMipmapLinearFilter,
          })
        : null,
    [ridge],
  );
  const world = useMemo(
    () => buildWorld(assets, shot.location, reflection?.texture, winterReflection?.texture),
    [assets, shot.location, reflection, winterReflection],
  );
  const valleySun = useMemo(() => (town ? makeValleySun() : null), [town]);
  const sky = useMemo(() => {
    const s = createStylizedSky({radius: 510, glowDir: [-0.62, 0.18, -0.79], moonDir: [0.03, 0.64, -0.77]});
    markNoInk(s.mesh);
    return s;
  }, []);
  const effects = useMemo(
    () => ({
      ink: createHybridInkPass(scene, cam, {
        color: "#1c1826",
        strength: inside ? 0.84 : 0.88,
        widthNear: inside ? 2.7 : 3.2,
        widthFar: 1.5,
        distNear: inside ? 2.2 : 5.0,
        distFar: inside ? 18 : 65,
        creaseScale: 0.64,
        concaveGain: 0.48,
        farOpacity: 0.58,
        fadeNear: 48,
        fadeFar: 145,
      }),
      lens: new LensBlur({maxCoC: 5.8, nearScale: 0.62}),
      bloom: new BloomEffect({luminanceThreshold: 1.04, intensity: 0.28, mipmapBlur: true}),
      tone: new ToneMappingEffect({mode: ToneMappingMode.ACES_FILMIC}),
      saturation: new HueSaturationEffect({hue: 0, saturation: town ? 0.18 : 0.20}),
      contrast: new BrightnessContrastEffect({brightness: town ? 0.015 : 0.012, contrast: town ? 0.085 : 0.08}),
      vignette: new VignetteEffect({offset: 0.32, darkness: town ? 0.17 : 0.22}),
    }),
    [cam, inside, scene, town],
  );

  useEffect(() => () => effects.ink.dispose(), [effects]);

  useLayoutEffect(() => {
    scene.environment = env;
    scene.fog = new Fog(sky.horizon, 42, 340);
    return () => {
      scene.environment = null;
      scene.fog = null;
      env.dispose();
    };
  }, [env, scene, sky]);

  useLayoutEffect(() => {
    if (!reflection || !winterReflection) return;
    const renderProbe = (target: WebGLCubeRenderTarget, winter: boolean) => {
      const landscape = new Scene();
      landscape.environment = env;
      landscape.environmentIntensity = 0.65;
      landscape.add(buildStylizedReflectionLandscape(winter));
      const probe = new CubeCamera(0.1, 550, target);
      probe.position.set(0.25, 3.81, 1.12);
      probe.update(gl, landscape);
    };
    renderProbe(reflection, false);
    renderProbe(winterReflection, true);
    return () => {
      reflection.dispose();
      winterReflection.dispose();
    };
  }, [env, gl, reflection, winterReflection]);

  useRemotionThreeSync(frame, "Rjukan scene update");
  const time = frame / FPS;
  const view = evaluateCamera(frame, shot.keys, {fps: FPS, path: "spline"});
  applyCamera(cam, view);
  cam.layers.enable(NOINK);

  const premiere = time > 30;
  const clarity = premiere ? MathUtils.smoothstep(time, SUN_BREAK - 0.18, SUN_BREAK + 0.46) : 1;
  const winter = town ? winterProgress(time) : 0;
  scene.environmentIntensity = ridge ? 0.56 + 0.1 * clarity : town ? 0.34 : 0.26;

  const skyPreset = ridge
    ? premiere
      ? HYBRID_SKIES.ridgeWinter
      : HYBRID_SKIES.ridgeDay
    : premiere
      ? HYBRID_SKIES.sunBreak
      : HYBRID_SKIES.valleyDay;
  const horizon = sky.update(
    cam,
    time + 80 * winter,
    HYBRID_SKIES.valleyWinter,
    skyPreset,
    town && !premiere ? 1 - winter : clarity,
  );
  if (scene.fog instanceof Fog) {
    scene.fog.color.copy(horizon);
    scene.fog.near = ridge ? 65 : 44;
    scene.fog.far = ridge ? 420 : 320;
  }
  valleySun?.update(cam, time);
  world.tick(cam, time);
  effects.lens.focus = view.focusDist;
  effects.lens.cInf = time >= PATCH_REVEAL ? 2.2 : town ? 4.4 : view.cInf;

  return (
    <>
      <primitive object={world.root} dispose={null} />
      <primitive object={sky.mesh} dispose={null} />
      {valleySun && <primitive object={valleySun.disk} />}
      <EffectComposer multisampling={town ? 2 : 4}>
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

export function RjukanSunMirrors() {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const assets = usePbrAssets(ASSETS);
  if (!assets) return null;
  return (
    <AbsoluteFill style={{backgroundColor: "#4f6ca6"}}>
      {picturesAt(frame).map(({shot, opacity}) => (
        <AbsoluteFill key={shot.location} style={{opacity}}>
          <ThreeCanvas
            width={width}
            height={height}
            camera={{near: 0.05, far: 660, fov: 42, position: [2, 2, 6]}}
            gl={{antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance"}}
            shadows="percentage"
          >
            <WorldView assets={assets} frame={frame} shot={shot} />
          </ThreeCanvas>
        </AbsoluteFill>
      ))}
      <Audio src={staticFile("rjukan-sun-mirrors/mix.wav")} />
      <KineticCaptions chunks={captions} topPct={70.3} fontSize={80} />
    </AbsoluteFill>
  );
}
