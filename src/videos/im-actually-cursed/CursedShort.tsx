import {useLayoutEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode} from "postprocessing";
import {
  AbsoluteFill, Audio, getInputProps, staticFile, useCurrentFrame, useDelayRender,
  useRemotionEnvironment, useVideoConfig,
} from "remotion";
import {PerspectiveCamera} from "three";
import {GradeEffect, GRADES} from "../../../templates/bridge/grade";
import {InkPass} from "../../../templates/bridge/ink";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {KitchenWorld} from "./World";
import {at, FLASH_TIME, pulse, words} from "./story";

const options = () => getInputProps() as {mute?:boolean; previewBuffer?:number};

function Kitchen({frame,fps}:{frame:number;fps:number}) {
  const {camera,scene,gl,advance}=useThree();
  const {isRendering}=useRemotionEnvironment();
  const {delayRender,continueRender}=useDelayRender();
  useLayoutEffect(() => {
    if (!isRendering) return;
    const hold = delayRender("Kitchen WebGL frame");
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
  },[advance,continueRender,delayRender,frame,gl,isRendering]);

  const camera3d=camera as PerspectiveCamera;
  const world=useMemo(() => new KitchenWorld(),[]);
  const fx=useMemo(() => ({
    ink: new InkPass(scene,camera3d,{
      color:"#241924", strength:.91, widthNear:3.9, widthFar:2.55,
      distNear:1.35, distFar:7, concaveGain:.31, depthLo:.012, depthHi:.030,
    }),
    lens: new LensBlur({maxCoC:19,nearScale:1.13}),
    bloom: new BloomEffect({
      blendFunction:BlendFunction.ADD,luminanceThreshold:1.1,luminanceSmoothing:.21,
      intensity:.21,mipmapBlur:true,levels:4,radius:.51,
    }),
    tone: new ToneMappingEffect({mode:ToneMappingMode.NEUTRAL}),
    grade: new GradeEffect(GRADES.golden,.22),
  }),[scene,camera3d]);
  const {blur,focus}=world.update(frame/fps,camera3d);
  fx.lens.focus=camera3d.position.distanceTo(focus);
  fx.lens.cInf=blur;

  const post=useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} />
      <primitive object={fx.lens.pre} />
      <primitive object={fx.lens.main} />
      <primitive object={fx.bloom} />
      <primitive object={fx.tone} />
      <primitive object={fx.grade} />
    </EffectComposer>
  ),[fx]);
  return <><primitive object={world.root} dispose={null}/>{post}</>;
}

function Caption({time}:{time:number}) {
  const upcoming = words.findIndex(({s}) => s > time);
  const i = upcoming < 0 ? words.length - 1 : upcoming - 1;
  const word = words[i];
  if (!word) return null;
  const next = words[i+1]?.s ?? word.e+.09;
  if (time >= Math.min(next, word.e+.15)) return null;
  return (
    <AbsoluteFill style={{
      alignItems:"center",justifyContent:"center",height:0,top:1350,bottom:"auto",pointerEvents:"none",
    }}>
      <span style={{
        color:"#fffdf9",fontFamily:"Arial Black, Arial, sans-serif",fontSize:81,
        fontWeight:900,letterSpacing:-2,whiteSpace:"nowrap",lineHeight:1,
        WebkitTextStroke:"9px #201621",paintOrder:"stroke fill",textAlign:"center",
      }}>{word.word}</span>
    </AbsoluteFill>
  );
}

function PossibleRanks({time}:{time:number}) {
  return (
    <AbsoluteFill style={{pointerEvents:"none"}}>
      {[{rank:"4",x:243,when:at.four},{rank:"9",x:837,when:at.nine}].map(({rank,x,when}) => {
        const opacity = pulse(time, when-.045, when+.10, at.peel+.1);
        return <div key={rank} style={{
          position:"absolute",left:x-52,top:545,width:104,height:108,borderRadius:18,opacity,
          border:"5px solid #f7dba7",color:"#493040",background:"#f1d1a5dd",textAlign:"center",
          font:"800 83px Georgia",boxShadow:"0 5px 0 #35222eaa",
        }}>{rank}</div>;
      })}
    </AbsoluteFill>
  );
}

export function CursedShort() {
  const frame=useCurrentFrame();
  const {fps,width,height}=useVideoConfig();
  const {mute,previewBuffer}=options();
  const flash = [.58,.27,.09][frame - Math.round(FLASH_TIME*fps)] ?? 0;
  return (
    <AbsoluteFill style={{backgroundColor:"#483b51"}}>
      <ThreeCanvas width={width} height={height} {...(previewBuffer ? {dpr:previewBuffer} : {})}
        camera={{fov:43,near:.10,far:14}}
        gl={{antialias:false,stencil:false,preserveDrawingBuffer:true,powerPreference:"high-performance"}}>
        <Kitchen frame={frame} fps={fps}/>
      </ThreeCanvas>
      {flash > 0 && <AbsoluteFill style={{background:"#fff1d8",opacity:flash,pointerEvents:"none"}}/>}
      <PossibleRanks time={frame/fps}/>
      <Caption time={frame/fps}/>
      {!mute && <Audio src={staticFile("im-actually-cursed/mix.wav")}/>}
    </AbsoluteFill>
  );
}
