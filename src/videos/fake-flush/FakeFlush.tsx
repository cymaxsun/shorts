import {useLayoutEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode} from "postprocessing";
import {PerspectiveCamera, Vector3} from "three";
import {
  AbsoluteFill, Audio, staticFile, useCurrentFrame, useDelayRender, useRemotionEnvironment, useVideoConfig,
} from "remotion";
import {GradeEffect, GRADES, gradeFor} from "../../../templates/bridge/grade";
import {InkPass} from "../../../templates/bridge/ink";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {FlushCaptions} from "./captions";
import {FLASH_AT} from "./story";
import {FlushWorld} from "./world";

function Scene({frame, fps}: {frame: number; fps: number}) {
  const {camera, scene, gl, advance} = useThree();
  const {isRendering} = useRemotionEnvironment();
  const {delayRender, continueRender} = useDelayRender();
  useLayoutEffect(() => {
    if (!isRendering) return;
    const handle = delayRender("Draw the restroom");
    let continued = false;
    const id = requestAnimationFrame(() => {
      advance(performance.now());
      gl.getContext().finish();
      continued = true;
      continueRender(handle);
    });
    return () => {
      cancelAnimationFrame(id);
      if (!continued) continueRender(handle);
    };
  }, [advance, continueRender, delayRender, frame, gl, isRendering]);

  const cam = camera as PerspectiveCamera;
  const world = useMemo(() => new FlushWorld(), []);
  const effects = useMemo(() => ({
    ink: new InkPass(scene, cam, {
      color: "#302535", strength: .70, widthNear: 3.05, widthFar: 2.38,
      distNear: .65, distFar: 5.5, concaveGain: .26, depthLo: .016, depthHi: .043,
    }),
    lens: new LensBlur({maxCoC: 17, nearScale: 1.02}),
    bloom: new BloomEffect({
      blendFunction: BlendFunction.ADD, luminanceThreshold: 1, luminanceSmoothing: .24,
      intensity: .32, mipmapBlur: true, levels: 4, radius: .52,
    }),
    tone: new ToneMappingEffect({mode: ToneMappingMode.NEUTRAL}),
    grade: new GradeEffect(GRADES.day, .19),
    direction: new Vector3(),
  }), [cam, scene]);

  const time = frame / fps;
  const {focus, blur, warm} = world.update(time, cam, scene);
  cam.getWorldDirection(effects.direction);
  effects.lens.focus = Math.max(.12, focus.clone().sub(cam.position).dot(effects.direction));
  effects.lens.cInf = blur;
  gradeFor(effects.grade, warm ? "golden" : "day");

  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={effects.ink}/>
      <primitive object={effects.lens.pre}/>
      <primitive object={effects.lens.main}/>
      <primitive object={effects.bloom}/>
      <primitive object={effects.tone}/>
      <primitive object={effects.grade}/>
    </EffectComposer>
  ), [effects]);

  return <><primitive object={world.root} dispose={null}/>{post}</>;
}

export function FakeFlush({showCaptions = true}: {showCaptions?: boolean}) {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const flash = [.94, .60, .28, .083][frame - FLASH_AT] ?? 0;
  return (
    <AbsoluteFill style={{background: "#648988", isolation: "isolate"}}>
      <ThreeCanvas width={width} height={height} shadows="percentage"
        camera={{fov: 43, near: .035, far: 22}}
        gl={{antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance"}}>
        <Scene frame={frame} fps={fps}/>
      </ThreeCanvas>
      {flash > 0 && <AbsoluteFill style={{background: "#ffebc4", opacity: flash, pointerEvents: "none"}}/>}
      {showCaptions && <FlushCaptions frame={frame}/>}
      <Audio src={staticFile("fake-flush/mix.wav")}/>
    </AbsoluteFill>
  );
}
