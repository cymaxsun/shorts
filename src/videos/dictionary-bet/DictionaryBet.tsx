import {useLayoutEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode} from "postprocessing";
import {
  AbsoluteFill, Audio, getInputProps, staticFile, useCurrentFrame, useDelayRender, useRemotionEnvironment, useVideoConfig,
} from "remotion";
import {PerspectiveCamera, Vector3} from "three";
import {GradeEffect, GRADES, gradeFor} from "../../../templates/bridge/grade";
import {InkPass} from "../../../templates/bridge/ink";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {captions, flashFrames} from "./story";
import {DictionaryWorld} from "./world";

function Scene({frame, fps}: {frame: number; fps: number}) {
  const {camera, scene, gl, advance} = useThree();
  const {isRendering} = useRemotionEnvironment();
  const {delayRender, continueRender} = useDelayRender();
  const world = useMemo(() => new DictionaryWorld(), []);
  const cam = camera as PerspectiveCamera;
  const fx = useMemo(() => ({
    ink: new InkPass(scene, cam, {
      color: "#261e2a", strength:.87, widthNear:3.8, widthFar:2.7,
      distNear:2.1, distFar:28, concaveGain:.28, depthLo:.018, depthHi:.039,
    }),
    lens: new LensBlur({maxCoC:21, nearScale:1.12}),
    bloom: new BloomEffect({
      blendFunction:BlendFunction.ADD, luminanceThreshold:1.0, luminanceSmoothing:.22,
      intensity:.25, mipmapBlur:true, levels:5, radius:.57,
    }),
    tone: new ToneMappingEffect({mode:ToneMappingMode.NEUTRAL}),
    grade:new GradeEffect(GRADES.day, .19),
    direction:new Vector3(),
  }), [scene, cam]);

  const {focus, blur, light} = world.update(frame / fps, cam, scene);
  cam.getWorldDirection(fx.direction);
  fx.lens.focus = Math.max(.25, focus.clone().sub(cam.position).dot(fx.direction));
  fx.lens.cInf = blur;
  gradeFor(fx.grade, light);

  useLayoutEffect(() => {
    if (!isRendering) return;
    const hold = delayRender("Dictionary Bet WebGL frame");
    let painted = false;
    const id = requestAnimationFrame(() => {
      advance(performance.now());
      gl.getContext().finish();
      painted = true;
      continueRender(hold);
    });
    return () => {
      cancelAnimationFrame(id);
      if (!painted) continueRender(hold);
    };
  }, [advance, continueRender, delayRender, frame, gl, isRendering]);

  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink}/>
      <primitive object={fx.lens.pre}/>
      <primitive object={fx.lens.main}/>
      <primitive object={fx.bloom}/>
      <primitive object={fx.tone}/>
      <primitive object={fx.grade}/>
    </EffectComposer>
  ), [fx]);
  return <><primitive object={world.root} dispose={null}/>{post}</>;
}

function SingleWord({frame}: {frame: number}) {
  const word = captions.find(({startFrame, endFrame}) => frame >= startFrame && frame < endFrame);
  return (
    <AbsoluteFill style={{top: 1350, height: 0, bottom: "auto", alignItems: "center", justifyContent: "center", pointerEvents: "none"}}>
      <span style={{
        color:"#fffdfa", fontFamily:"Arial Black, Arial, sans-serif", fontSize:80, fontWeight:900,
        letterSpacing:-1.75, WebkitTextStroke:"9px #251b27", paintOrder:"stroke fill",
        whiteSpace:"nowrap", lineHeight:1,
      }}>{word?.text ?? ""}</span>
    </AbsoluteFill>
  );
}

export function DictionaryBet() {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const {withoutCaptions} = getInputProps() as {withoutCaptions?: boolean};
  const flashAt = flashFrames.find(value => Math.abs(value - frame) < 4);
  const strength = flashAt === undefined ? 0 : ([.11, .28, .62, .86, .45, .19, .07][frame - flashAt + 3] ?? 0);
  return (
    <AbsoluteFill style={{backgroundColor:"#4b4250"}}>
      <ThreeCanvas width={width} height={height} camera={{fov:40, near:.065, far:145}}
        gl={{antialias:false, stencil:false, preserveDrawingBuffer:true, powerPreference:"high-performance"}}>
        <Scene frame={frame} fps={fps}/>
      </ThreeCanvas>
      {strength > 0 && <AbsoluteFill style={{background:"#fff1da", opacity:strength, pointerEvents:"none"}}/>}
      {!withoutCaptions && <SingleWord frame={frame}/> }
      <Audio src={staticFile("dictionary-bet/mix.wav")}/>
    </AbsoluteFill>
  );
}
