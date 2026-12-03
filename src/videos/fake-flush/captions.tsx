import type {Caption} from "@remotion/captions";
import {AbsoluteFill} from "remotion";
import {FPS, words} from "./story";

const frameAt = (ms: number) => Math.ceil(ms * FPS / 1000 - 1e-7);
const minimumHold = 5;
const minimumBlank = 7;
const holdAfterSpeech = 4;

function captionPhrases() {
  const captions: Caption[] = [];
  for (let i = 0; i < words.length;) {
    const first = words[i];
    const second = words[i + 1];
    const third = words[i + 2];
    const year = first.word === "nineteen" && second?.word === "eighty-eight,";
    const atTheTime = first.word === "At" && second?.word === "the" && third?.word === "time,";
    const pair = year || (i < 7 ? [0, 2, 5].includes(i) : (
      second && !/[.,?!]$/.test(first.word) && second.word !== "nineteen"
      && second.s - first.e < .17 && first.word.length + second.word.length <= 20
    ));
    const count = atTheTime ? 3 : pair ? 2 : 1;
    const last = words[i + count - 1];
    const text = year ? "1988," : words.slice(i, i + count).map(({word}) => word).join(" ");
    i += count;

    const previous = captions[captions.length - 1];
    const untilNext = frameAt((words[i]?.s ?? Infinity) * 1000) - frameAt(first.s * 1000);
    if (previous && untilNext < minimumHold) {
      previous.text += ` ${text}`;
      previous.endMs = last.e * 1000;
    } else {
      captions.push({text, startMs: first.s * 1000, endMs: last.e * 1000, timestampMs: null, confidence: null});
    }
  }
  return captions;
}

export const captionFrames = captionPhrases().map(({text, startMs, endMs}, index, phrases) => {
  const start = frameAt(startMs);
  const holdThrough = Math.max(start + minimumHold, frameAt(endMs) + holdAfterSpeech);
  const next = phrases[index + 1];
  const nextStart = next ? frameAt(next.startMs) : Infinity;
  const pause = nextStart - holdThrough;
  const canClear = !next || (/[.?!]$/.test(text) && pause >= minimumBlank);
  const end = canClear ? holdThrough : nextStart;
  return {text, start, end};
});

export function FlushCaptions({frame}: {frame: number}) {
  const text = captionFrames.find(({start, end}) => start <= frame && frame < end)?.text;
  return (
    <AbsoluteFill style={{
      top: 1294, height: 112, bottom: "auto", alignItems: "center", justifyContent: "center",
      pointerEvents: "none", zIndex: 2, transform: "translateZ(0)",
    }}>
      <span style={{
        color: "white", fontFamily: "Arial Black, Arial, sans-serif", fontWeight: 900, fontSize: 78,
        WebkitTextStroke: "8px #151323", paintOrder: "stroke fill", lineHeight: "96px", letterSpacing: -1.8,
        whiteSpace: "nowrap",
      }}>{text}</span>
    </AbsoluteFill>
  );
}
