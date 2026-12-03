import words from "./voice/words.json";

export {words};
export const FPS = 30;

const spoken = words.map(({word}) => word.toLowerCase().replace(/[^a-z0-9'-]/g, ""));
function cue(phrase: string) {
  const parts = phrase.split(" ");
  const index = spoken.findIndex((_, i) => parts.every((word, j) => spoken[i + j] === word));
  if (index < 0) throw new Error(`Missing narration cue: ${phrase}`);
  return words[index].s;
}

const early = cue("flush to hide");
export const EV = {
  fake: cue("fake their flushes"),
  wave: cue("wave at"),
  rush: cue("sound of rushing"),
  lookDown: cue("look down"),
  still: cue("hasn't moved"),
  question: cue("why would"),
  past: cue("picture the same"),
  oldStall: cue("before the box"),
  latch: early - .52,
  early,
  cover: cue("the rushing water"),
  again: cue("flushed again"),
  shortage: cue("at the time"),
  multiply: cue("multiply that"),
  stalls: cue("office full"),
  measure: cue("toto saw"),
  drain: cue("going down the drain"),
  release: cue("in nineteen"),
  device: cue("the otohime"),
  playback: cue("sound of running"),
  privacy: cue("a few seconds of privacy"),
  real: cue("actual flush"),
  end: words[words.length - 1].e,
};

export const FRAMES = Math.ceil((EV.end + .26) * FPS);
export const FAKE_RUSH_LENGTH = 4.15;
export const HOOK_RUSH_LENGTH = 2.05;

/** Camera glide cue windows (seconds) shared by world.ts and mix.py so whooshes peak right at mid-glide. */
export const GLIDES = {
  hookToBowl: {start: EV.fake - .26, end: EV.fake + .64}, // 27f (0.90s), peaks right on "fake"
  hookBackUp: {start: 3.42, end: 4.35}, // 28f (0.93s), calm single glide back up to stall
  hookLookDown: {start: EV.lookDown - .16, end: EV.lookDown + .71}, // 26f (0.87s)
  earlyFlush: {start: EV.early - .18, end: EV.early + .69}, // 26f (0.87s)
  coverPan: {start: EV.cover + .52, end: EV.cover + 1.58}, // 32f (1.06s)
  againFlush: {start: EV.again - .16, end: EV.again + .68}, // 25f (0.84s)
  benchToBox: {start: EV.release - .18, end: EV.release + .75}, // 28f (0.93s)
  boxClose: {start: EV.playback - .24, end: EV.playback + .63}, // 26f (0.87s)
  realFlush: {start: EV.real - .20, end: EV.real + .67}, // 26f (0.87s), matched to hookToBowl
} as const;

export const SHOTS = [
  {id: "hook", start: 0, label: "Sensor to still water"},
  {id: "question", start: EV.question, label: "The visitor reacts"},
  {id: "approach", start: EV.past, label: "Through the older office"},
  {id: "flashback", start: EV.oldStall, label: "The older restroom"},
  {id: "latch", start: EV.latch - .37, label: "The next stall closes"},
  {id: "early", start: EV.early - .42, label: "The early flush"},
  {id: "cover", start: EV.cover, label: "Across the stalls to the listener"},
  {id: "again", start: EV.again - .30, label: "The second pull of the lever"},
  {id: "shortage", start: EV.shortage, label: "Down to the reservoir's water line"},
  {id: "office", start: EV.multiply, label: "Past the office desks"},
  {id: "stalls", start: EV.stalls, label: "Down the row of stalls"},
  {id: "measure", start: EV.measure, label: "Two measures on the bench"},
  {id: "release", start: EV.release, label: "The Otohime arrives"},
  {id: "playback", start: EV.playback, label: "In close on the speaker"},
  {id: "privacy", start: EV.privacy, label: "Privacy at the press of a sensor"},
  {id: "real", start: EV.real - .61, label: "The real flush"},
] as const;

export function shotAt(time: number) {
  const next = SHOTS.findIndex((shot) => time < shot.start);
  const i = next === -1 ? SHOTS.length - 1 : Math.max(0, next - 1);
  const shot = SHOTS[i];
  const end = SHOTS[i + 1]?.start ?? FRAMES / FPS;
  return {...shot, age: time - shot.start, u: clamp((time - shot.start) / (end - shot.start))};
}

export function clamp(value: number) {
  return Math.max(0, Math.min(1, value));
}

export function ease(time: number, from: number, to: number) {
  const p = clamp((time - from) / (to - from));
  return p * p * p * (p * (p * 6 - 15) + 10);
}

/** Rick's Clips measured camera curve: cubic Bezier (0.42, 0, 0.58, 1) ease-in-out.
 *  Matches Blender Auto-Clamped Bezier / measured 24-30f glides (lowest RMSE across 14 reference shorts). */
export function rickEase(time: number, from: number, to: number) {
  const u = clamp((time - from) / (to - from));
  if (u <= 0 || u >= 1) return u;
  let t = u;
  for (let i = 0; i < 8; i++) {
    const mt = 1 - t;
    const x = 3 * mt * mt * t * 0.42 + 3 * mt * t * t * 0.58 + t * t * t;
    const dx = 3 * mt * mt * 0.42 + 6 * mt * t * 0.16 + 3 * t * t * 0.42;
    t = Math.max(0, Math.min(1, t - (x - u) / Math.max(dx, 1e-6)));
  }
  const mt = 1 - t;
  return 3 * mt * t * t + t * t * t;
}

export function lerp(a: number, b: number, p: number) {
  return a + (b - a) * p;
}

export const FLASH_AT = Math.round(EV.past * FPS);
