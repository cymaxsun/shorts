import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {Bedroom} from "./Bedroom";
import {Booking} from "./Booking";
import {Park} from "./Park";
import {CUT, EV} from "./story";
import words from "./voice/words.json";

const timestamps = words as {word: string; s: number; e: number}[];
const captions = timestamps.flatMap((word, i) => {
  if (word.word.toLowerCase() === "fifty-five" && timestamps[i + 1]?.word === "hundred" && timestamps[i + 2]?.word === "yen") {
    return [{text: "¥5,500", startMs: word.s * 1000, endMs: timestamps[i + 2].e * 1000, timestampMs: null, confidence: null}];
  }
  if (timestamps.slice(Math.max(0, i - 2), i).some((word) => word.word.toLowerCase() === "fifty-five")) return [];
  return [{text: word.word, startMs: word.s * 1000, endMs: Math.min(word.e + .085, timestamps[i + 1]?.s ?? word.e + .085) * 1000,
    timestampMs: null, confidence: null}];
});

function Captions({time}: {time: number}) {
  const caption = captions.find(({startMs, endMs}) => time * 1000 >= startMs && time * 1000 < endMs);
  if (!caption) return null;
  return <AbsoluteFill style={{
    top: 1340, height: 0, bottom: "auto", justifyContent: "center", alignItems: "center", pointerEvents: "none",
  }}>
    <span style={{
      color: "#fffdfa", fontFamily: "Arial Black, Arial, sans-serif", fontWeight: 900, fontSize: 82,
      lineHeight: 1, letterSpacing: -2, WebkitTextStroke: "9px #251b2d", paintOrder: "stroke fill",
    }}>{caption.text}</span>
  </AbsoluteFill>;
}

export function HoldingHands() {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const time = frame / fps;
  const cut = (second: number) => Math.round(second * fps);
  const flashFrom = (at: number) => [0.46, 0.26, 0.095][frame - cut(at)] ?? 0;
  const flash = Math.max(flashFrom(EV.booking), flashFrom(EV.movie), flashFrom(EV.returnPark), flashFrom(EV.payment));
  return <AbsoluteFill style={{background: "#d7adc0", overflow: "hidden"}}>
    <Sequence name="Cherry blossom walk" from={0} durationInFrames={cut(EV.booking)}>
      <Park time={time}/>
    </Sequence>
    <Sequence name="Night before in bed" from={cut(EV.booking)} durationInFrames={cut(CUT.screen) - cut(EV.booking)}>
      <Bedroom time={time}/>
    </Sequence>
    <Sequence name="The price of a date" from={cut(CUT.screen)} durationInFrames={cut(CUT.scroll) - cut(CUT.screen)}>
      <Booking time={time} payment={false}/>
    </Sequence>
    <Sequence name="Scrolling to the extras" from={cut(CUT.scroll)} durationInFrames={cut(CUT.price) - cut(CUT.scroll)}>
      <Bedroom time={time} reaction/>
    </Sequence>
    <Sequence name="The hand-holding option" from={cut(CUT.price)} durationInFrames={cut(CUT.linkArms) - cut(CUT.price)}>
      <Booking time={time} payment={false}/>
    </Sequence>
    <Sequence name="Arm-in-arm daydream" from={cut(CUT.linkArms)} durationInFrames={cut(EV.condition) - cut(CUT.linkArms)}>
      <Park time={time} mode="link"/>
    </Sequence>
    <Sequence name="Walking only" from={cut(EV.condition)} durationInFrames={cut(EV.movie) - cut(EV.condition)}>
      <Booking time={time} payment={false}/>
    </Sequence>
    <Sequence name="Theater daydream" from={cut(EV.movie)} durationInFrames={cut(EV.consent) - cut(EV.movie)}>
      <Park time={time} mode="movie"/>
    </Sequence>
    <Sequence name="Companion consent" from={cut(EV.consent)} durationInFrames={cut(EV.returnPark) - cut(EV.consent)}>
      <Booking time={time} payment={false}/>
    </Sequence>
    <Sequence name="Back at the park" from={cut(EV.returnPark)} durationInFrames={cut(EV.payment) - cut(EV.returnPark)}>
      <Park time={time}/>
    </Sequence>
    <Sequence name="First move" from={cut(EV.payment)}>
      <Booking time={time} payment/>
    </Sequence>
    {flash > 0 && <AbsoluteFill style={{background: "#fff2e6", opacity: flash, pointerEvents: "none"}}/>}
    <Captions time={time}/>
    <Audio src={staticFile("holding-hands-add-on/mix.wav")}/>
  </AbsoluteFill>;
}
