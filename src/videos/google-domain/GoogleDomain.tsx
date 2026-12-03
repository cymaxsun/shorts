import {useLayoutEffect,useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {BlendFunction,BloomEffect,ToneMappingEffect,ToneMappingMode} from "postprocessing";
import {AbsoluteFill,Audio,staticFile,useCurrentFrame,useDelayRender,useRemotionEnvironment,useVideoConfig} from "remotion";
import {PerspectiveCamera} from "three";
import {GradeEffect,GRADES,GRADE_STRENGTH} from "../../../templates/bridge/grade";
import {InkPass} from "../../../templates/bridge/ink";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {World} from "./World";
import {FLASH_AT,FPS,shotAt,words,XFADE} from "./story";

function Picture({frame}: {frame:number}) {
  const {camera,scene,gl,advance}=useThree();
  const {isRendering}=useRemotionEnvironment();
  const {delayRender,continueRender}=useDelayRender();

  const cam=camera as PerspectiveCamera;
  const world=useMemo(()=>new World(),[]);
  const effects=useMemo(()=>({
    ink:new InkPass(scene,cam,{widthNear:3.8,widthFar:3.0,creaseScale:.65,depthLo:.018}),
    lens:new LensBlur({maxCoC:15,nearScale:1.13}),
    bloom:new BloomEffect({blendFunction:BlendFunction.ADD,intensity:.22,mipmapBlur:true,levels:4,radius:.52,luminanceThreshold:1.08}),
    tone:new ToneMappingEffect({mode:ToneMappingMode.NEUTRAL}),
    grade:new GradeEffect(GRADES.day,GRADE_STRENGTH.day*.46),
  }),[scene,cam]);

  const view=shotAt(frame);
  effects.lens.focus=world.update(view,cam,scene);
  effects.lens.cInf=view.blur;
  const post=useMemo(()=>(
    <EffectComposer multisampling={4}>
      <primitive object={effects.ink}/>
      <primitive object={effects.lens.pre}/>
      <primitive object={effects.lens.main}/>
      <primitive object={effects.bloom}/>
      <primitive object={effects.tone}/>
      <primitive object={effects.grade}/>
    </EffectComposer>
  ),[effects]);

  useLayoutEffect(()=>{
    if(!isRendering) return;
    const handle=delayRender("Google.com animation framebuffer");
    const request=requestAnimationFrame(()=>{
      advance(performance.now());
      gl.getContext().finish();
      continueRender(handle);
    });
    return ()=>{cancelAnimationFrame(request);continueRender(handle);};
  },[advance,continueRender,delayRender,frame,gl,isRendering]);

  return <><primitive object={world.root} dispose={null}/>{post}</>;
}

type Caption={text:string;startMs:number;endMs:number;timestampMs:number|null;confidence:number|null};

const yearIndex=words.findIndex(({word},i)=>word==="twenty"&&words[i+1]?.word==="fifteen.");
const displayWords=words.flatMap((cue,i)=>{
  if(i===yearIndex) return [{...cue,word:"2015.",e:words[i+1].e}];
  if(yearIndex>=0&&i===yearIndex+1) return [];
  return [cue];
});

const captions:Caption[]=displayWords.map(({word,s,e},i)=>{
  const next=displayWords[i+1]?.s ?? e;
  return {text:word,startMs:s*1000,endMs:(next-e<=.23?next:e+.04)*1000,timestampMs:s*1000,confidence:null};
});

function Captions({frame}:{frame:number}) {
  const ms=frame*1000/FPS;
  const active=captions.find(c=>c.startMs<=ms && ms<c.endMs);
  if(!active) return null;
  return <AbsoluteFill style={{top:1350,bottom:"auto",height:0,alignItems:"center",justifyContent:"center",pointerEvents:"none"}}>
    <span style={{color:"#fff",fontFamily:"Arial Black,Arial,sans-serif",fontSize:80,fontWeight:900,
      lineHeight:1,letterSpacing:-1.3,WebkitTextStroke:"11px #18131d",paintOrder:"stroke fill",whiteSpace:"nowrap"}}>
      {active.text}
    </span>
  </AbsoluteFill>;
}

export function GoogleDomain() {
  const frame=useCurrentFrame();
  const {width,height}=useVideoConfig();
  const flash=frame-FLASH_AT;
  const passing=XFADE.reduce((opacity,cut)=>Math.max(opacity,1-Math.abs(frame-cut)/5),0);
  return <AbsoluteFill style={{background:"#637b9e"}}>
    <ThreeCanvas width={width} height={height} shadows="percentage" camera={{near:.06,far:45,fov:40}}
      gl={{antialias:false,stencil:false,preserveDrawingBuffer:true,powerPreference:"high-performance"}}>
      <Picture frame={frame}/>
    </ThreeCanvas>
    {flash>=-1&&flash<=3&&<AbsoluteFill style={{background:"#fff5df",opacity:[.38,.96,.65,.33,.12][flash+1]}}/>}
    {passing>0&&<AbsoluteFill style={{background:"#e2cbc0",opacity:passing*.84}}/>}
    <Captions frame={frame}/>
    <Audio src={staticFile("google-domain/mix.wav")}/>
  </AbsoluteFill>;
}
