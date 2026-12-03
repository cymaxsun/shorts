import {useEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode} from "postprocessing";
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import type {PerspectiveCamera} from "three";
import {GradeEffect, GRADES} from "../../../templates/bridge/grade";
import {InkPass} from "../../../templates/bridge/ink";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {flashOpacityAt} from "../../lib/camera";
import {buildCaptionChunks, KineticCaptions} from "../../lib/captions";
import {useRemotionThreeSync} from "../../lib/smooth3d";
import {FlashOverlay} from "../../lib/vfx";
import {words} from "../fake-flush/story";
import {FLASH_FRAMES} from "./direction";
import {FakeFlushWorld} from "./world";

const normalizedWords = words.reduce<{word: string; start: number; end: number}[]>((acc, w, i, arr) => {
  if (w.word === "nineteen" && arr[i + 1]?.word === "eighty-eight,") {
    acc.push({word: "1988,", start: w.s, end: arr[i + 1].e});
  } else if (i > 0 && arr[i - 1].word === "nineteen" && w.word === "eighty-eight,") {
    // merged with previous token into "1988,"
  } else {
    acc.push({word: w.word, start: w.s, end: w.e});
  }
  return acc;
}, []);

const captions = buildCaptionChunks(normalizedWords, {
  maxWords: 2,
  maxChars: 14,
  soloWords: ["fake", "moved", "again", "shortages", "Otohime"],
});

function Scene() {
  const frame = useCurrentFrame();
  const {camera, scene} = useThree();
  const cam = camera as PerspectiveCamera;
  useRemotionThreeSync(frame, "Draw Fake Flush V2 frame");
  const world = useMemo(() => new FakeFlushWorld(), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, cam, {
      color: "#35283a", strength: .60, widthNear: 2.9, widthFar: 2.0,
      distNear: .65, distFar: 6, creaseScale: .58, concaveGain: .22,
    }),
    lens: new LensBlur({maxCoC: 15, nearScale: 1.04}),
    bloom: new BloomEffect({
      blendFunction: BlendFunction.ADD, luminanceThreshold: 1.0, luminanceSmoothing: .22,
      intensity: .24, mipmapBlur: true, levels: 4, radius: .48,
    }),
    tone: new ToneMappingEffect({mode: ToneMappingMode.NEUTRAL}),
    grade: new GradeEffect(GRADES.day, .22),
  }), [cam, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);

  const {cameraState, warm} = world.update(frame, cam, scene);
  fx.lens.focus = cameraState.focusDist;
  fx.lens.cInf = cameraState.cInf;
  fx.grade.set(warm ? GRADES.golden : GRADES.day);

  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} />
      <primitive object={fx.lens.pre} />
      <primitive object={fx.lens.main} />
      <primitive object={fx.bloom} />
      <primitive object={fx.tone} />
      <primitive object={fx.grade} />
    </EffectComposer>
  ), [fx]);
  return <><primitive object={world.root} dispose={null} />{post}</>;
}

export function FakeFlushV2({showCaptions = true}: {showCaptions?: boolean}) {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const flash = flashOpacityAt(frame, FLASH_FRAMES) * .63;
  return (
    <AbsoluteFill style={{background: "#668e8b", isolation: "isolate"}}>
      <ThreeCanvas width={width} height={height} shadows="percentage" camera={{fov: 48, near: .035, far: 84}}
        gl={{antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance"}}>
        <Scene />
      </ThreeCanvas>
      <FlashOverlay opacity={flash} color="#ffe7c5" />
      {showCaptions && <KineticCaptions chunks={captions} topPct={70.3} fontSize={80} />}
      <Audio src={staticFile("fake-flush-v2/mix.wav")} />
    </AbsoluteFill>
  );
}
