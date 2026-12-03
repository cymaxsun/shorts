import {useLayoutEffect, useMemo} from "react";
import {AbsoluteFill, Audio, getInputProps, staticFile, useCurrentFrame, useDelayRender, useRemotionEnvironment, useVideoConfig} from "remotion";
import {ThreeCanvas} from "@remotion/three";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode} from "postprocessing";
import {PerspectiveCamera} from "three";
import {InkPass} from "../../../templates/bridge/ink";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {GradeEffect, GRADES, GRADE_STRENGTH, gradeFor} from "../../../templates/bridge/grade";
import {FPS, layersAt, shotAt} from "./story";
import {World} from "./world";
import {Captions} from "./Captions";

const renderProps = () => getInputProps() as { previewBuffer?:number; mute?:boolean };
type Layer = {shot:ReturnType<typeof shotAt>; frame:number; alpha:number};

function Picture({shot, frame}:Omit<Layer,"alpha">) {
  const {camera,scene,gl,advance}=useThree();
  const {isRendering}=useRemotionEnvironment();
  const {delayRender,continueRender}=useDelayRender();
  useLayoutEffect(()=>{
    if (!isRendering) return;
    const handle=delayRender("Aqua-Line WebGL framebuffer");
    const id=requestAnimationFrame(()=>{
      advance(performance.now());
      gl.getContext().finish();
      continueRender(handle);
    });
    return ()=>{cancelAnimationFrame(id);continueRender(handle);};
  },[advance,continueRender,delayRender,frame,gl,isRendering]);
  const cam=camera as PerspectiveCamera;
  const world=useMemo(()=>new World(),[]);
  const fx=useMemo(()=>({
    ink:new InkPass(scene,cam),
    lens:new LensBlur({maxCoC:22,nearScale:1.18}),
    bloom:new BloomEffect({blendFunction:BlendFunction.ADD,intensity:.37,luminanceThreshold:1,luminanceSmoothing:.19,mipmapBlur:true,levels:5,radius:.56}),
    tone:new ToneMappingEffect({mode:ToneMappingMode.NEUTRAL}),
    grade:new GradeEffect(GRADES.day,GRADE_STRENGTH.day),
  }),[scene,cam]);
  const focus=world.update(shot,frame,cam,scene,gl.domElement.height/1920);
  fx.lens.focus=cam.position.distanceTo(focus);
  fx.lens.cInf=shot.blur ?? 0;
  gradeFor(fx.grade,shot.light);
  const post=useMemo(()=>(
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink}/>
      <primitive object={fx.lens.pre}/>
      <primitive object={fx.lens.main}/>
      <primitive object={fx.bloom}/>
      <primitive object={fx.tone}/>
      <primitive object={fx.grade}/>
    </EffectComposer>
  ),[fx]);
  return <><primitive object={world.root} dispose={null}/>{post}</>;
}

function View({shot,frame,alpha}:Layer) {
  const {width,height}=useVideoConfig();
  const {previewBuffer}=renderProps();
  return (
    <AbsoluteFill style={{opacity:alpha}}>
      <ThreeCanvas width={width} height={height} {...(previewBuffer ? {dpr:previewBuffer} : {})}
        camera={{fov:45,near:.12,far:850}}
        gl={{antialias:false,stencil:false,preserveDrawingBuffer:true,powerPreference:"high-performance",toneMappingExposure:1}}>
        <Picture shot={shot} frame={frame}/>
      </ThreeCanvas>
    </AbsoluteFill>
  );
}

export function AquaLineShort() {
  const frame=useCurrentFrame();
  return (
    <AbsoluteFill style={{background:"#bfd9e9"}}>
      {layersAt(frame).map((layer,i)=><View key={i} {...layer}/>)}
      <Captions time={frame/FPS}/>
      {!renderProps().mute && <Audio src={staticFile("aqua-line/mix.wav")}/>}
    </AbsoluteFill>
  );
}
