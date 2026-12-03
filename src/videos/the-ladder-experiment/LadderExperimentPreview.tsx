import {useLayoutEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode} from "postprocessing";
import {AbsoluteFill, useCurrentFrame, useDelayRender, useRemotionEnvironment, useVideoConfig} from "remotion";
import {Color, PerspectiveCamera} from "three";
import {GradeEffect, GRADES} from "../../../templates/bridge/grade";
import {InkPass} from "../../../templates/bridge/ink";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {LabWorld} from "./labWorld";
import {previewShotAt, type LabView} from "./previewShots";

function LabScene({frame, shot}: {frame: number; shot: LabView}) {
  const {camera, scene, gl, advance} = useThree();
  const {isRendering} = useRemotionEnvironment();
  const {delayRender, continueRender} = useDelayRender();
  const world = useMemo(() => new LabWorld(), []);
  const cam = camera as PerspectiveCamera;
  const effects = useMemo(() => ({
    ink: new InkPass(scene, cam, {
      color: "#221e30", distNear: 2.0, distFar: 16, widthNear: 3.8, widthFar: 2.85,
      depthLo: .018, depthHi: .043, creaseScale: .68, concaveGain: .23,
    }),
    lens: new LensBlur({maxCoC: 15, nearScale: 1.13}),
    bloom: new BloomEffect({blendFunction: BlendFunction.ADD, luminanceThreshold: 1.04,
      intensity: .35, mipmapBlur: true, levels: 4, radius: .55}),
    tone: new ToneMappingEffect({mode: ToneMappingMode.NEUTRAL}),
    grade: new GradeEffect(GRADES.day, .24),
    background: new Color("#5b6781"),
  }), [scene, cam]);
  scene.background = effects.background;
  effects.lens.focus = world.update(shot, cam);
  effects.lens.cInf = shot.blur;

  useLayoutEffect(() => {
    if (!isRendering) return;
    const hold = delayRender("Ladder experiment WebGL frame");
    let painted = false;
    let compositeRequest = 0;
    const request = requestAnimationFrame(() => {
      advance(performance.now());
      gl.getContext().finish();
      // Let the browser composite the screen-space captions with the WebGL canvas.
      compositeRequest = requestAnimationFrame(() => {
        painted = true;
        continueRender(hold);
      });
    });
    return () => {
      cancelAnimationFrame(request);
      cancelAnimationFrame(compositeRequest);
      if (!painted) continueRender(hold);
    };
  }, [advance, continueRender, delayRender, frame, gl, isRendering]);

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

export function LadderPicture({frame, shot, flashAt}: {frame: number; shot: LabView; flashAt: number}) {
  const {width, height} = useVideoConfig();
  const flash = ([.10, .34, .72, .93, .61, .31, .10] as const)[frame - flashAt + 3] ?? 0;
  return (
    <AbsoluteFill style={{background: "#5b6781"}}>
      <ThreeCanvas width={width} height={height} shadows="percentage" camera={{near: .065, far: 28, fov: 42}}
        gl={{antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance"}}>
        <LabScene frame={frame} shot={shot}/>
      </ThreeCanvas>
      {flash > 0 && <AbsoluteFill style={{background: "#fff0dc", opacity: flash, pointerEvents: "none"}}/>}
    </AbsoluteFill>
  );
}

export function LadderExperimentPreview() {
  const frame = useCurrentFrame();
  return <LadderPicture frame={frame} shot={previewShotAt(frame)} flashAt={100}/>;
}
