import type {Caption} from "@remotion/captions";
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {LadderPicture} from "./LadderExperimentPreview";
import {flashAt, shotAt} from "./story";
import captionData from "./voice/captions.json";

const captions: readonly Caption[] = captionData;

export function BurnedInCaptions({frame}: {frame: number}) {
  const {fps} = useVideoConfig();
  const ms = frame * 1000 / fps;
  const active = captions.find(caption => caption.startMs <= ms && caption.endMs > ms);
  return (
    <AbsoluteFill style={{top: 1350, bottom: "auto", height: 0, alignItems: "center",
      justifyContent: "center", pointerEvents: "none"}}>
      <span style={{color: "#fffdfa", fontFamily: "Arial Black, Arial, sans-serif", fontSize: 80,
        fontWeight: 900, lineHeight: 1, letterSpacing: -1.4, WebkitTextStroke: "10px #241b29",
        paintOrder: "stroke fill", whiteSpace: "nowrap"}}>{active?.text ?? ""}</span>
    </AbsoluteFill>
  );
}

export function LadderExperiment() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <LadderPicture frame={frame} shot={shotAt(frame)} flashAt={flashAt}/>
      <BurnedInCaptions frame={frame}/>
      <Audio src={staticFile("the-ladder-experiment/mix.wav")}/>
    </AbsoluteFill>
  );
}
