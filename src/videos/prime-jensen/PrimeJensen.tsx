import { useLayoutEffect, useMemo } from "react";
import { useLoader, useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import {
  AbsoluteFill, Audio, staticFile, useCurrentFrame, useDelayRender,
  useRemotionEnvironment, useVideoConfig,
} from "remotion";
import { AnimationMixer, Mesh, MeshStandardMaterial, PerspectiveCamera, Shape, ShapeGeometry, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { Audience, Block, GroundShadow, Hall, Stage, Suitcase } from "./sets";
import { Spy } from "./Spy";
import timing from "./timing.json";

export const JENSEN_FRAMES = timing.frames;
export const JENSEN_FPS = 30;
const beat = timing.beats;
const { press, reveal, cheer } = timing.spoken;
const wordTime = (word: string, after: number, fallback: number) =>
  (timing.captions.find(({ text, startMs }) => text === word && startMs >= Math.round(after * 1000))?.startMs
    ?? 1000 * fallback) / 1000;
const rankReveal = wordTime("world's", beat.intro, beat.intro + 1.4);
const gpuReveal = wordTime("NVIDIA,", beat.intro, beat.intro + 0.7);
const fortune = wordTime("worth", beat.intro, beat.intro + 3.7);
const flirtClose = wordTime("thing", beat.flirt, beat.flirt + 2.4);
const transfer = wordTime("clicker.", beat.handoff, beat.handoff + 0.7);
const stageAsset = staticFile("jensen/prime-jensen.glb");
const lime = "#d2f957";
const yellow = "#ffdc4d";

type Vec = [number, number, number];
type Shot = "hook" | "profile" | "fortune" | "walk-on" | "flirt" | "flirt-close" | "handoff" | "charmed"
  | "click" | "press-detail" | "reaction" | "crowd" | "doubt" | "zero" | "escape" | "defeat";

const cutList: { start: number; id: Shot }[] = [
  { start: 0, id: "hook" },
  { start: beat.intro, id: "profile" },
  { start: fortune, id: "fortune" },
  { start: beat.pledge, id: "walk-on" },
  { start: beat.flirt, id: "flirt" },
  { start: flirtClose, id: "flirt-close" },
  { start: beat.handoff, id: "handoff" },
  { start: Math.min(transfer + 0.70, (transfer + beat.send) / 2), id: "charmed" },
  { start: beat.send, id: "click" },
  { start: press, id: "press-detail" },
  { start: Math.min(press + 0.87, (press + cheer) / 2), id: "reaction" },
  { start: cheer, id: "crowd" },
  { start: beat.check, id: "doubt" },
  { start: beat.zero, id: "zero" },
  { start: beat.escape, id: "escape" },
  { start: beat.result, id: "defeat" },
];

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

function Lens({ at, aim, fov, time }: { at: Vec; aim: Vec; fov: number; time: number }) {
  const { camera, gl, advance } = useThree();
  const { isRendering } = useRemotionEnvironment();
  const { delayRender, continueRender } = useDelayRender();
  useLayoutEffect(() => {
    const perspective = camera as PerspectiveCamera;
    perspective.position.fromArray(at);
    perspective.lookAt(new Vector3(...aim));
    perspective.fov = fov;
    perspective.updateProjectionMatrix();
    if (!isRendering) return;
    const handle = delayRender("Prime Jensen WebGL frame");
    const id = requestAnimationFrame(() => {
      advance(performance.now());
      gl.getContext().finish();
      continueRender(handle);
    });
    return () => {
      cancelAnimationFrame(id);
      continueRender(handle);
    };
  }, [advance, aim, at, camera, continueRender, delayRender, fov, gl, isRendering, time]);
  return null;
}

function Jensen({ at, yaw, clip, actionTime, reaction = 0, defeat = 0,
  lean = 0, hasClicker = true }: {
  at: Vec; yaw: number; clip: string; actionTime: number;
  reaction?: number; defeat?: number; lean?: number; hasClicker?: boolean;
}) {
  const source = useLoader(GLTFLoader, stageAsset);
  const { rig, mixer, smile, frown } = useMemo(() => {
    const rig = clone(source.scene);
    const smile: Mesh[] = [];
    rig.traverse((part) => {
      part.frustumCulled = false;
      if (part instanceof Mesh && !Array.isArray(part.material) &&
        ["Lip", "Smile"].includes(part.material.name)) smile.push(part);
    });
    const shape = new Shape();
    shape.moveTo(-0.056, -0.011);
    shape.lineTo(-0.030, 0.003);
    shape.lineTo(0.014, 0.008);
    shape.lineTo(0.051, -0.005);
    shape.lineTo(0.048, -0.011);
    shape.lineTo(0.014, 0.001);
    shape.lineTo(-0.030, -0.003);
    shape.closePath();
    const frown = new Mesh(new ShapeGeometry(shape), new MeshStandardMaterial({ color: "#683631" }));
    frown.position.set(0, 0.114, 0.209);
    rig.getObjectByName("Head")?.add(frown);
    return { rig, mixer: new AnimationMixer(rig), smile, frown };
  }, [source]);
  const animation = source.animations.find(({ name }) => name === clip);
  if (!animation) throw new Error(`Missing Jensen animation: ${clip}`);
  mixer.stopAllAction();
  mixer.clipAction(animation).play();
  mixer.setTime(Math.max(0, actionTime));
  frown.visible = defeat > 0;
  smile.forEach((part) => { part.visible = !frown.visible; });
  if (reaction > 0 || defeat > 0) rig.getObjectByName("Head")?.rotateX(0.24 * reaction + 0.43 * defeat);
  if (defeat > 0) {
    rig.getObjectByName("Chest")?.rotateX(0.13 * defeat);
    rig.getObjectByName("RightUpperArm")?.rotateX(0.14 * defeat);
    rig.getObjectByName("RightForearm")?.rotateX(0.79 * defeat);
  }
  if (lean > 0) {
    rig.getObjectByName("Head")?.rotateZ(-0.15 * lean);
    rig.getObjectByName("Chest")?.rotateZ(-0.10 * lean);
  }
  const clicker = rig.getObjectByName("Presentation_clicker");
  if (clicker) clicker.visible = hasClicker;
  return <group position={at} rotation={[0,yaw,0]}><primitive object={rig}/></group>;
}

function KeynoteGpu({ time }: { time: number }) {
  const progress = smooth((time - gpuReveal) / 0.65);
  return <group position={[0.59, -0.62 + 1.47 * progress, -0.95]}
    rotation={[0, -0.38 + 0.27 * progress, -0.09]}>
    <Block at={[0,0,0]} size={[0.82,0.44,0.165]} color="#343c59"/>
    <Block at={[0,0.229,0]} size={[0.78,0.039,0.18]} color="#7bfa62" glow/>
    <Block at={[0,-0.235,-0.018]} size={[0.65,0.027,0.12]} color="#d0a043"/>
    {[-0.24,0,0.24].map((x, i) => <group key={x} position={[x,0,0.083]}>
      <mesh rotation={[Math.PI / 2,0,0]}>
        <cylinderGeometry args={[0.106,0.106,0.017,12]}/>
        <meshStandardMaterial color="#121828"/>
      </mesh>
      <group rotation={[0,0,time * (8 + i)]}>
        {[0,1,2,3,4].map((blade) => <group key={blade} rotation={[0,0,blade * Math.PI * 0.4]}>
          <Block at={[0.044,0,0.015]} size={[0.077,0.025,0.014]} color="#65788f"/>
        </group>)}
      </group>
    </group>)}
  </group>;
}

function FortuneStack({ elapsed }: { elapsed: number }) {
  return <group position={[0.58,0.17,-0.92]} rotation={[0,-0.21,0]}>
    {[0,1,2,3,4,5,6,7].map((level) => {
      const fall = 1 - smooth((elapsed - level * 0.11) / 0.38);
      return <group key={level} position={[0.045 * Math.sin(level * 4),0.075 + 0.092 * level + fall * 2.8,0]}
        rotation={[0,Math.sin(level * 3) * 0.09,fall * 0.33]}>
        <Block at={[0,0,0]} size={[0.54,0.086,0.37]} color={level % 2 === 0 ? "#4ba077" : "#67b48a"}/>
        <Block at={[0,0.004,0]} size={[0.13,0.09,0.38]} color="#e5cf96"/>
      </group>;
    })}
  </group>;
}

function Keynote({ time, elapsed, shot }: { time: number; elapsed: number; shot: Shot }) {
  const strides = shot === "hook" || shot === "walk-on";
  const walkDuration = shot === "hook" ? 1.82 : 2.65;
  const moving = strides && elapsed < walkDuration;
  const walk = strides ? smooth(elapsed / walkDuration) : 1;
  const defeat = shot === "defeat" ? 0.24 + 0.76 * smooth(elapsed / 0.86) : 0;
  const judge = shot === "doubt" || shot === "zero";
  const spyOnstage = shot === "click" || shot === "press-detail" || shot === "reaction";
  const click = Math.exp(-95 * (time - press) ** 2);
  const x = strides ? (shot === "hook" ? -0.82 : -1.26) * (1 - walk) : shot === "profile" || shot === "fortune"
    ? -0.34 : spyOnstage ? -0.42 : 0;
  const z = strides ? -0.86 + 1.05 * walk : 0;
  const yaw = moving ? 0.80 * (1 - smooth((elapsed - 0.7) / 0.75))
    : judge ? -0.24 - 0.18 * smooth(elapsed / 0.7) : shot === "profile" ? 0.23 : -0.08;
  const gesture = shot === "profile" && time >= gpuReveal && time < gpuReveal + 1.38;
  const clip = moving ? "Walk In Place" : gesture ? "Press Clicker" : "Keynote Idle";
  const actionTime = moving ? elapsed * 1.38 : gesture ? time - gpuReveal : time;
  let camera: { at: Vec; aim: Vec; fov: number };
  switch (shot) {
    case "hook":
      camera = { at: [-0.60 + 0.79 * walk, 0.83 + 0.28 * walk, 3.59 - elapsed * 0.13],
        aim: [x * 0.84, 1.39, z], fov: 42 };
      break;
    case "profile":
      camera = { at: [0.57 - elapsed * 0.17, 1.39, 4.16 - elapsed * 0.07],
        aim: [0.05, 1.40, -0.15], fov: 39 };
      break;
    case "fortune":
      camera = { at: [-0.54 + elapsed * 0.11, 1.08, 4.18 - elapsed * 0.09],
        aim: [-0.01, 1.41, 0], fov: 39 };
      break;
    case "walk-on":
      camera = { at: [1.24 - elapsed * 0.16, 1.47, 4.96 - elapsed * 0.15],
        aim: [x * 0.81, 1.14, 0], fov: 39 };
      break;
    case "click":
      camera = { at: [0.68 - elapsed * 0.15, 1.46, 3.05 - elapsed * 0.085],
        aim: [0.08, 1.34, 0], fov: 42 };
      break;
    case "press-detail":
      camera = { at: [0.03,1.38,1.91 - elapsed * 0.08], aim: [-0.13,1.19,0.34], fov: 33 };
      break;
    case "reaction":
      camera = { at: [-0.46 + elapsed * 0.11,1.39,3.16 - elapsed * 0.08],
        aim: [0.02,1.35,0], fov: 42 };
      break;
    case "crowd":
      camera = { at: [0.13, 1.63 + elapsed * 0.13, 5.23 - elapsed * 0.14], aim: [0, 1.1, 0], fov: 39 };
      break;
    case "defeat":
      camera = { at: [0.16 + elapsed * 0.06, 1.38, 3.57 - elapsed * 0.12],
        aim: [0, 1.48, 0], fov: 40 };
      break;
    default:
      camera = { at: [-0.63 - elapsed * 0.1, 1.53, (judge ? 3.05 : 3.6) - elapsed * 0.15],
        aim: [0.07, 1.56, 0], fov: 38 };
  }
  return <>
    <Stage time={time} sent={time >= press && shot !== "defeat"} defeat={defeat}/>
    <GroundShadow x={x} z={z} y={0.148} width={0.49}/>
    <Jensen at={[x, 0.146, z]} yaw={yaw} clip={clip} actionTime={actionTime}
      reaction={judge ? smooth((time - beat.check) / 0.61) : 0} defeat={defeat}
      lean={spyOnstage ? 0.6 : 0} hasClicker={time < transfer}/>
    {shot === "profile" && <KeynoteGpu time={time}/>}
    {shot === "fortune" && <FortuneStack elapsed={elapsed}/>}
    {spyOnstage && <Spy at={[0.38,0.146,0.06]} yaw={-0.27} gait={0} walking={0}
      glance={0.15} reach={0.81 + 0.14 * Math.exp(-3 * (time - press) ** 2)} clicker press={click}/>}
    {((shot === "walk-on" && elapsed < 3.5) || shot === "crowd") &&
      <Audience time={time} cheering={shot === "crowd"}/>}
    <Lens {...camera} time={time}/>
  </>;
}

function ClickerHandoff({ time }: { time: number }) {
  const approach = smooth((time - beat.handoff) / 0.46);
  const retreat = smooth((time - transfer) / 0.70);
  const giver = -0.23 + 0.18 * approach - 0.24 * retreat;
  const receiver = 0.30 - 0.14 * approach + 0.16 * retreat;
  const clicker = time < transfer ? giver + 0.10 : receiver - 0.10;
  return <>
    <Hall warm/>
    <group position={[giver,1.19,0.53]} rotation={[0,0,0.20]}>
      <Block at={[-0.34,-0.018,-0.04]} size={[0.64,0.17,0.18]} color="#282a34"/>
      <Block at={[-0.061,0,0.001]} size={[0.095,0.145,0.165]} color="#3a3b43"/>
      <Block at={[0.035,0,0.016]} size={[0.131,0.108,0.109]} color="#d1946d"/>
    </group>
    <group position={[receiver,1.22,0.57]} rotation={[0,0,-0.15]}>
      <Block at={[0.34,0.012,-0.035]} size={[0.63,0.145,0.17]} color="#823950"/>
      <Block at={[0.055,0,0.005]} size={[0.070,0.137,0.149]} color="#ae5467"/>
      <Block at={[-0.034,0,0.027]} size={[0.116,0.096,0.102]} color="#d99e7e"/>
    </group>
    <group position={[clicker,1.22 - 0.02 * retreat,0.649]}
      rotation={[0.10,-0.16*retreat,-0.88 + 0.44 * retreat]}>
      <Block at={[0,0,0]} size={[0.080,0.178,0.047]} color="#222a3b"/>
      <Block at={[0.006,0.050,0.027]} size={[0.036,0.032,0.013]} color="#9df45b" glow/>
    </group>
    <Lens at={[0.01,1.48,1.78]} aim={[0.01,1.20,0.52]} fov={38} time={time}/>
  </>;
}

function Backstage({ time, elapsed, shot }: { time: number; elapsed: number; shot: Shot }) {
  const escaping = shot === "escape";
  const charmed = shot === "charmed";
  const approach = smooth((time - beat.flirt) / 1.18);
  const spyX = escaping ? -0.37 : 0.59 - 0.17 * approach;
  const spyZ = escaping ? -2.40 + 2.86 * clamp(elapsed / (beat.result - beat.escape)) : 0.10;
  const winkTime = flirtClose + 0.57;
  const wink = Math.max(0, 1 - Math.abs(time - winkTime) / 0.12);
  const tilt = escaping ? 0.02 : 0.13 * approach;
  const reach = escaping ? 0 : 0.71 * approach;
  let camera: { at: Vec; aim: Vec; fov: number };
  switch (shot) {
    case "escape":
      camera = { at: [-0.35, 1.13 + elapsed * 0.07, spyZ + 2.85],
        aim: [spyX - 0.03, 0.95, spyZ], fov: 43 };
      break;
    case "flirt-close":
      camera = { at: [-0.04 + elapsed * 0.035,1.53,2.16 - elapsed * 0.09],
        aim: [0.19,1.49,0.03], fov: 43 };
      break;
    case "charmed":
      camera = { at: [0.37 - elapsed * 0.05,1.53,2.37 - elapsed * 0.08],
        aim: [0.02,1.42,0.04], fov: 43 };
      break;
    default:
      camera = { at: [0.15 - elapsed * 0.06,1.29,3.42 - elapsed * 0.15],
        aim: [0.04,1.31,0.04], fov: 44 };
  }
  return <>
    <Hall warm={!escaping}/>
    {!escaping && <>
      <GroundShadow x={-0.42} z={0.09} width={0.45}/>
      <Jensen at={[-0.42,0,0.09]} yaw={0.56}
        clip="Keynote Idle" actionTime={time} lean={approach} hasClicker={!charmed}/>
    </>}
    <Spy at={[spyX,0,spyZ]} yaw={escaping ? 0 : -0.32} gait={time * 11.5}
      walking={escaping ? 0.41 : 0.19 * (1 - approach)}
      glance={escaping ? 0.10 : -0.24} wink={wink} tilt={tilt} reach={reach} clicker={charmed}/>
    {escaping && <Suitcase at={[spyX-0.39,0,spyZ-0.25]} yaw={0.06} settled={false}/>}
    <Lens {...camera} time={time}/>
  </>;
}

const face = "Arial Black, Arial, sans-serif";
const mono = "Menlo, Consolas, monospace";
const whiteInk = { color: "#fff9ef", WebkitTextStroke: "10px #101321", paintOrder: "stroke fill" };
const formatDollars = (value: number) => `$${value.toLocaleString("en-US")}`;
const captions = [
  "Could prime Jensen Huang", "end world poverty?",
  "At his peak,", "he ran NVIDIA,", "the world's most valuable", "company, and was worth",
  "a hundred and ninety-five", "billion dollars.",
  "So he zips up", "the leather jacket", "and heads onstage", "to give it all away.",
  "Backstage, a woman", "tells him she's always", "had a thing for guys", "who make their own", "graphics cards.",
  "Jensen hands her", "the clicker.", "Apparently, this man", "has two buttons.",
  "She hits send,", "his balance drops to zero,", "and for a second", "he's thinking,", "holy shit,", "we did it.",
  "Then he checks", "how many people", "he helped.", "Zero.",
  "Turns out she's", "a Chinese spy,", "and the only address", "on the transfer was hers.",
  "Spy one,", "Jensen zero.",
];
let cursor = 0;
const phrases = captions.map((text) => {
  const count = text.split(" ").length;
  const words = timing.captions.slice(cursor, cursor + count);
  cursor += count;
  if (words.map(({text: word}) => word).join(" ") !== text) throw new Error(`Caption mismatch: ${text}`);
  return { text, start: words[0].startMs, end: words.at(-1)!.endMs };
});
if (cursor !== timing.captions.length) throw new Error("Prime Jensen caption track is incomplete.");

function Captions({ time, shot }: { time: number; shot: Shot }) {
  if (shot === "hook" || shot === "defeat") return null;
  const line = phrases.find(({ start, end }) => time * 1000 >= start && time * 1000 < end + 22);
  if (!line) return null;
  return <div style={{ position: "absolute", left: 50, right: 66, top: 1325, textAlign: "center",
    font: `900 69px/1.06 ${face}`, letterSpacing: -2, color: yellow,
    WebkitTextStroke: "10px #10131f", paintOrder: "stroke fill",
    textShadow: "0 5px 0 #191522", pointerEvents: "none" }}>{line.text}</div>;
}

function Score({ time }: { time: number }) {
  const progress = smooth((time - press) / 0.87);
  const balance = Math.round(195_000_000_000 * (1 - progress));
  const helped = time >= reveal;
  return (
    <div style={{ position: "absolute", top: 132, left: 72, right: 94,
      display: "grid", gridTemplateColumns: "1.44fr 1fr", border: "3px solid #466177",
      boxShadow: "0 12px 28px #080d217d", background: "#111c31", color: "white" }}>
      <div style={{ padding: "23px 27px", borderRight: "3px solid #466177" }}>
        <div style={{ font: `800 30px ${face}`, color: "#abbed2", letterSpacing: 1.2 }}>JENSEN'S FORTUNE</div>
        <div style={{ marginTop: 4, font: `800 49px ${mono}`, letterSpacing: -3.5, color: progress > 0 ? lime : "white" }}>
          {formatDollars(balance)}
        </div>
      </div>
      <div style={{ padding: "23px 25px", background: helped ? "#672d40" : "#1b3047" }}>
        <div style={{ font: `800 30px ${face}`, color: helped ? "#ffafb3" : "#abbed2", letterSpacing: 1.2 }}>PEOPLE HELPED</div>
        <div style={{ marginTop: 4, font: `800 49px ${mono}`, color: helped ? "white" : "#bac9d8" }}>
          {helped ? "0" : "—"}
        </div>
      </div>
    </div>
  );
}

function LowerThird({ children }: { children: string }) {
  return <div style={{ position: "absolute", left: 72, top: 162, color: "#142233", background: lime,
    padding: "12px 23px 11px", borderLeft: "9px solid #f5ffe4", font: `900 34px ${face}`, letterSpacing: 0.3 }}>
    {children}
  </div>;
}

function Graphics({ time, shot }: { time: number; shot: Shot }) {
  const score = time >= beat.send && time < beat.escape;
  return <AbsoluteFill style={{ pointerEvents: "none" }}>
    {shot === "hook" && <>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, #0b152ce6 0%, #111c3655 34%, transparent 55%)" }}/>
      <div style={{ position: "absolute", top: 112, left: 68, font: `800 28px ${mono}`, letterSpacing: 3,
        color: "#dbeddb", borderLeft: `8px solid ${lime}`, paddingLeft: 15 }}>FICTIONAL SATIRE</div>
      <div style={{ position: "absolute", top: 187, left: 62, right: 70,
        textAlign: "center", font: `900 88px/0.97 ${face}`, letterSpacing: -3, ...whiteInk }}>
        <div style={{fontSize: 62, letterSpacing: -1}}>COULD PRIME</div>
        <div style={{color: lime}}>JENSEN HUANG</div>
        <div style={{fontSize: 77}}>END WORLD POVERTY?</div>
      </div>
    </>}
    {(shot === "profile" || shot === "fortune") &&
      <div style={{ position: "absolute", top: 132, left: 72, right: 94, padding: "19px 27px",
        background: "#112038", borderLeft: `8px solid ${lime}`, boxShadow: "0 9px 24px #0a111f90" }}>
        <div style={{ color: "#b7c7d5", font: `800 28px ${face}`, letterSpacing: 2 }}>
          {shot === "profile" ? "NVIDIA CEO" : "ESTIMATED PERSONAL FORTUNE"}
        </div>
        <div style={{ color: lime, font: `900 59px ${face}`, letterSpacing: -1 }}>
          {shot === "profile" ? "PRIME JENSEN HUANG" : "$195 BILLION"}
        </div>
        {shot === "profile" &&
          <div style={{ color: "#eaf3fd", font: `800 28px ${face}`, letterSpacing: 0.7,
            opacity: time >= rankReveal ? 1 : 0 }}>
            #1 BY PUBLIC MARKET CAP · MAY 2026
          </div>}
      </div>}
    {shot === "walk-on" && time < beat.pledge + 2.5 && <LowerThird>NVIDIA KEYNOTE</LowerThird>}
    {shot === "flirt" && <LowerThird>BACKSTAGE</LowerThird>}
    {shot === "flirt-close" && time > flirtClose + 0.38 && time < flirtClose + 1.31 &&
      <div style={{ position: "absolute", top: 497 - 78 * (time - flirtClose),
        left: 185, color: "#ff8cab", fontSize: 86, textShadow: "0 4px 0 #642e45",
        opacity: 1 - smooth((time - flirtClose - 0.81) / 0.50) }}>♥</div>}
    {shot === "escape" && time >= beat.escape + 0.75 &&
      <div style={{ position: "absolute", left: 72, top: 162, border: "3px solid #b9ae6c",
        padding: "16px 24px", background: "#182239", boxShadow: "0 8px 20px #0b102880" }}>
        <div style={{ font: `800 28px ${face}`, color: "#e3d894" }}>SPY'S PAYDAY</div>
        <div style={{ font: `800 40px ${mono}`, color: lime, marginTop: 3 }}>+$195,000,000,000</div>
      </div>}
    {score && <Score time={time}/>}
    {time >= press + 0.88 && time < beat.check && <div style={{ position: "absolute", left: 197, right: 218, top: 320,
      textAlign: "center", color: "#172d2b", background: lime, font: `900 40px ${face}`, padding: "13px 0" }}>
      TRANSFER COMPLETE
    </div>}
    {shot === "zero" && time >= reveal && <div style={{ position: "absolute", top: 310, left: 80, right: 95,
      textAlign: "center", font: `900 163px/1 ${face}`, WebkitTextStroke: "15px #191527", paintOrder: "stroke fill",
      color: "#ff6b68", transform: `scale(${1 + 0.16 * Math.exp(-12 * (time - reveal))})` }}>0</div>}
    {shot === "defeat" && <>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, #11172ee0 0%, #13182c38 36%, transparent 66%)" }}/>
      <div style={{ position: "absolute", top: 142, left: 76, right: 92, color: "white", background: "#122339",
        border: "3px solid #566980", boxShadow: "0 14px 40px #10151e7d" }}>
        <div style={{ font: `900 34px ${face}`, background: "#28435d", padding: "13px 26px" }}>FINAL SCORE</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", font: `900 55px ${face}` }}>
          <span style={{ display: "flex", justifyContent: "space-between", color: lime,
            borderRight: "3px solid #566980", padding: "20px 25px" }}>SPY <span>1</span></span>
          <span style={{ display: "flex", justifyContent: "space-between",
            padding: "20px 25px" }}>JENSEN <span style={{ color: "#ff8983" }}>0</span></span>
        </div>
      </div>
    </>}
    <Captions time={time} shot={shot}/>
  </AbsoluteFill>;
}

export function PrimeJensenShort() {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const time = frame / fps;
  const shot = cutList.find((_, index) => time < (cutList[index + 1]?.start ?? Infinity)) ?? cutList[0];
  const backstage = shot.id === "flirt" || shot.id === "flirt-close" || shot.id === "charmed" || shot.id === "escape";
  return <AbsoluteFill style={{ background: "#11192a" }}>
    <ThreeCanvas width={width} height={height} camera={{ fov: 40, near: 0.08, far: 30 }}
      gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" }}>
      {shot.id === "handoff"
        ? <ClickerHandoff time={time}/>
        : backstage
        ? <Backstage time={time} elapsed={time - shot.start} shot={shot.id}/>
        : <Keynote time={time} elapsed={time - shot.start} shot={shot.id}/>}
    </ThreeCanvas>
    <Graphics time={time} shot={shot.id}/>
    <Audio src={staticFile("jensen/prime-jensen-narrator-cut.wav")}/>
  </AbsoluteFill>;
}
