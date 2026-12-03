import {AbsoluteFill} from "remotion";
import words from "./voice/words.json";

// Each line is a spoken beat. The word track supplies its exact start and end.
const phrases = `
In Japan,
you can drive
under a cargo ship
to get lunch.
Take the Tokyo Bay
Aqua-Line out of
Kawasaki.
The road drops.
The daylight disappears.
Right above you,
container ships
are headed for port.
Planes come in low
toward Haneda Airport.
The ships and the planes
are why the road
goes under.
To get through
the soft ground
beneath the bay,
engineers had to keep it
from collapsing
as they dug.
They sent in a
fourteen-meter
boring machine.
Its steel face spins
and cuts the soil.
Pressurized muddy water
holds the ground in place.
The machine pumps
the cut soil up
to the surface.
Every meter and a half,
a mechanical arm
builds another ring
of concrete
behind the cutter.
Dig. Set a ring.
Dig again.
Nine and a half
kilometers later,
you come back
into daylight
at Umihotaru,
an island Japan built
right in the bay.
From there, the road
continues across
the shallower water
on a four point four
kilometer bridge.
The whole crossing
opened in
nineteen ninety-seven.
You pull off
at the island.
Three floors of
parking below you.
Tokyo Bay out the window.
And one bowl of ramen.
`.trim().split("\n");

let wordIndex = 0;
const cues = phrases.map((text) => {
  const count = text.split(" ").length;
  const phrase = words.slice(wordIndex, wordIndex + count);
  if (phrase.map((word) => word.word).join(" ") !== text) {
    throw new Error(`Caption phrase does not match the narration at word ${wordIndex + 1}: ${text}`);
  }
  wordIndex += count;
  const start = phrase[0].s;
  const spokenEnd = phrase[phrase.length - 1].e;
  const next = words[wordIndex]?.s ?? Infinity;
  const end = next - spokenEnd <= .50
    ? next
    : Math.min(next, Math.max(start + .55, spokenEnd + .30));
  return {text, start, end};
});
if (wordIndex !== words.length) throw new Error("The caption track stops before the narration ends.");

export function Captions({time}:{time:number}) {
  const cue = cues.find(({start, end}) => start <= time && time < end);
  if (!cue) return null;
  return (
    <AbsoluteFill style={{justifyContent:"center",alignItems:"center",top:1350,bottom:"auto",height:0,pointerEvents:"none"}}>
      <div style={{
        color:"white",fontFamily:"Arial Black, Arial, sans-serif",fontWeight:900,fontSize:62,
        lineHeight:1,letterSpacing:-1,whiteSpace:"nowrap",WebkitTextStroke:"9px #120e17",
        paintOrder:"stroke fill",textAlign:"center",
      }}>
        {cue.text}
      </div>
    </AbsoluteFill>
  );
}
