import {useLayoutEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode} from "postprocessing";
import {
  AbsoluteFill, Audio, getInputProps, staticFile, useCurrentFrame, useDelayRender,
  useRemotionEnvironment, useVideoConfig,
} from "remotion";
import {PerspectiveCamera, Vector3} from "three";
import {GradeEffect, GRADES, gradeFor} from "../../../templates/bridge/grade";
import {InkPass} from "../../../templates/bridge/ink";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {EV, words} from "./story";
import {BeaverWorld} from "./world";

const options = () => getInputProps() as {previewBuffer?: number};

function Scene({frame, fps}: {frame: number; fps: number}) {
  const {camera, scene, gl, advance} = useThree();
  const {isRendering} = useRemotionEnvironment();
  const {delayRender, continueRender} = useDelayRender();
  useLayoutEffect(() => {
    if (!isRendering) return;
    const hold = delayRender("Beaver scene frame");
    let ready = false;
    const id = requestAnimationFrame(() => {
      advance(performance.now());
      gl.getContext().finish();
      ready = true;
      continueRender(hold);
    });
    return () => {
      cancelAnimationFrame(id);
      if (!ready) continueRender(hold);
    };
  }, [advance, continueRender, delayRender, frame, gl, isRendering]);

  const cam = camera as PerspectiveCamera;
  const world = useMemo(() => new BeaverWorld(), []);
  const effects = useMemo(() => ({
    ink: new InkPass(scene, cam, {
      color: "#211d2a", strength: .90, widthNear: 4.1, widthFar: 2.85,
      distNear: 2.5, distFar: 34, concaveGain: .34, depthLo: .012, depthHi: .031,
    }),
    lens: new LensBlur({maxCoC: 24, nearScale: 1.15}),
    bloom: new BloomEffect({
      blendFunction: BlendFunction.ADD, luminanceThreshold: 1, luminanceSmoothing: .2,
      intensity: .35, mipmapBlur: true, levels: 5, radius: .6,
    }),
    tone: new ToneMappingEffect({mode: ToneMappingMode.NEUTRAL}),
    grade: new GradeEffect(GRADES.day, .26),
    direction: new Vector3(),
  }), [scene, cam]);
  const {focus, blur, light} = world.update(frame / fps, cam, scene);
  cam.getWorldDirection(effects.direction);
  effects.lens.focus = Math.max(.2, focus.clone().sub(cam.position).dot(effects.direction));
  effects.lens.cInf = blur;
  gradeFor(effects.grade, light);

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

const captions = words.map(({word, s, e}, i) => ({
  text: word === "seventy-six" ? "76" : word === "Seventy-five" ? "75" : word,
  startMs: s * 1000,
  endMs: Math.min(e + .10, words[i + 1]?.s ?? e + .10) * 1000,
}));

function Caption({time}: {time: number}) {
  const word = captions.find(({startMs, endMs}) => time >= startMs && time < endMs);
  if (!word) return null;
  return (
    <AbsoluteFill style={{
      top: 1350, height: 0, bottom: "auto", alignItems: "center", justifyContent: "center",
      pointerEvents: "none",
    }}>
      <span style={{
        color: "#fffdfa", fontFamily: "Arial Black, Arial, sans-serif", fontSize: 80, fontWeight: 900,
        letterSpacing: -1.6, WebkitTextStroke: "9px #261c26", paintOrder: "stroke fill",
        lineHeight: 1, whiteSpace: "nowrap",
      }}>{word.text}</span>
    </AbsoluteFill>
  );
}

export function ParachutingBeavers() {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const {previewBuffer} = options();
  const flash = [.96, .68, .33, .12][frame - EV.flash] ?? 0;
  return (
    <AbsoluteFill style={{background: "#cbd9dc"}}>
      <ThreeCanvas width={width} height={height} {...(previewBuffer ? {dpr: previewBuffer} : {})}
        camera={{fov: 40, near: .10, far: 230}}
        gl={{antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance"}}>
        <Scene frame={frame} fps={fps}/>
      </ThreeCanvas>
      {flash > 0 && <AbsoluteFill style={{background: "#fff4dd", opacity: flash, pointerEvents: "none"}}/>}
      <Caption time={frame * 1000 / fps}/>
      <Audio src={staticFile("parachuting-beavers/mix.wav")}/>
    </AbsoluteFill>
  );
}
