import React, {useMemo} from "react";
import {BlenderShort} from "../../lib/blender";
import {buildCaptionChunks, type WordTiming} from "../../lib/captions";

const DEMO_WORDS: readonly WordTiming[] = [
  {word: "She", start: 0.18, end: 0.48},
  {word: "turned", start: 0.48, end: 1.05},
  {word: "around,", start: 1.05, end: 1.52},
  {word: "reached", start: 1.68, end: 2.04},
  {word: "for", start: 2.04, end: 2.20},
  {word: "the", start: 2.20, end: 2.28},
  {word: "switch,", start: 2.28, end: 2.74},
  {word: "and", start: 2.90, end: 3.16},
  {word: "lit", start: 3.16, end: 3.60},
  {word: "the", start: 3.60, end: 3.70},
  {word: "room.", start: 3.70, end: 4.55},
];

export const BlenderEeveeWorkbench: React.FC = () => {
  const captions = useMemo(() => buildCaptionChunks(DEMO_WORDS), []);

  return (
    <BlenderShort
      videoSrc="blender-workbench/eevee-render.mp4"
      audioSrc="blender-workbench/foley.wav"
      captions={captions}
    />
  );
};
