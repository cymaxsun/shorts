import {useLayoutEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode} from "postprocessing";
import {AbsoluteFill, useDelayRender, useRemotionEnvironment, useVideoConfig} from "remotion";
import {Color, MathUtils, PerspectiveCamera, Vector3} from "three";
import {GradeEffect, GRADES} from "../../../templates/bridge/grade";
import {InkPass} from "../../../templates/bridge/ink";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {BedroomSet} from "./BedroomSet";
import {CUT, ease, EV} from "./story";

function NightScene({time, reaction}: {time: number; reaction: boolean}) {
  const {camera, scene, gl, advance} = useThree();
  const cam = camera as PerspectiveCamera;
  const room = useMemo(() => new BedroomSet(), []);
  const effects = useMemo(() => ({
    background: new Color("#353651"),
    ink: new InkPass(scene, cam, {
      color: "#291e34", strength: .76, widthNear: 3.7, widthFar: 2.6, distNear: 1.3, distFar: 18,
    }),
    lens: new LensBlur({maxCoC: 17, nearScale: 1.06}),
    bloom: new BloomEffect({blendFunction: BlendFunction.ADD, intensity: .19, luminanceThreshold: 1.02, levels: 4}),
    tone: new ToneMappingEffect({mode: ToneMappingMode.NEUTRAL}),
    grade: new GradeEffect(GRADES.golden, .15),
    view: new Vector3(),
    aim: new Vector3(),
  }), [cam, scene]);
  const {isRendering} = useRemotionEnvironment();
  const {delayRender, continueRender} = useDelayRender();
  useLayoutEffect(() => {
    if (!isRendering) return;
    const handle = delayRender("Drawing the bedroom");
    const request = requestAnimationFrame(() => {
      advance(performance.now());
      gl.getContext().finish();
      continueRender(handle);
    });
    return () => {
      cancelAnimationFrame(request);
      continueRender(handle);
    };
  }, [time, advance, gl, isRendering, delayRender, continueRender]);

  room.pose(time, reaction);
  const across = ease(EV.booking + 1.42, CUT.screen - .16, time);
  const dolly = ease(EV.booking + .14, CUT.screen - .08, time);
  if (reaction) {
    const beat = ease(CUT.scroll, CUT.price, time);
    cam.position.set(1.45 - .22 * beat, 1.89 + .11 * beat, 1.67 - .20 * beat);
    effects.aim.set(-.10, 1.43, -.22);
    cam.fov = 42;
  } else {
    const angle = MathUtils.lerp(.704, 2.58, across);
    const radius = MathUtils.lerp(4.43, .49, dolly);
    const {x, z} = room.phone.position;
    cam.position.set(x + Math.sin(angle) * radius, MathUtils.lerp(2.68, 1.652, across), z + Math.cos(angle) * radius);
    effects.aim.set(-.31, 1.33, -.41);
    effects.aim.lerp(room.phone.position, across);
    cam.fov = MathUtils.lerp(43, 39, across);
  }
  cam.lookAt(effects.aim);
  cam.updateProjectionMatrix();
  cam.getWorldDirection(effects.view);
  effects.lens.focus = effects.aim.sub(cam.position).dot(effects.view);
  effects.lens.cInf = reaction ? 9 : 5 + 6 * across;
  scene.background = effects.background;

  return <>
    <primitive object={room.root}/>
    <EffectComposer multisampling={4}>
      <primitive object={effects.ink}/>
      <primitive object={effects.lens.pre}/>
      <primitive object={effects.lens.main}/>
      <primitive object={effects.bloom}/>
      <primitive object={effects.tone}/>
      <primitive object={effects.grade}/>
    </EffectComposer>
  </>;
}

export function Bedroom({time, reaction = false}: {time: number; reaction?: boolean}) {
  const {width, height} = useVideoConfig();
  return <AbsoluteFill style={{background: "#25233e"}}>
    <ThreeCanvas width={width} height={height} camera={{near: .06, far: 25, fov: 43}}
      gl={{antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance"}}>
      <NightScene time={time} reaction={reaction}/>
    </ThreeCanvas>
    <AbsoluteFill style={{background: "radial-gradient(ellipse at 50% 37%,transparent 45%,#1c163242 93%)", pointerEvents: "none"}}/>
  </AbsoluteFill>;
}
