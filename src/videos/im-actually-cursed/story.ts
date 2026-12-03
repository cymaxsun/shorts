import words from "./voice/words.json";

export const FPS = 30;
export const TABLE_Y = 1.02;
export type Point = readonly [number, number, number];

const normalize = (word: string) => word.toLowerCase().replace(/[^a-z0-9']/g, "");
const tokens = words.map(({word}) => normalize(word));

function cue(phrase: string, offset = 0) {
  const query = phrase.split(" ").map(normalize);
  const index = tokens.findIndex((_, i) => query.every((token, j) => tokens[i + j] === token));
  if (index === -1) throw new Error(`Missing voice cue: ${phrase}`);
  return words[index + offset].s;
}

export const END = Math.ceil((words[words.length - 1].e + .74) * FPS);
export const at = {
  openerSlide: cue("forty ways"),
  dice: cue("it's game night"),
  roll: cue("you roll three dice"),
  sixes: [0, 1, 2].map((i) => cue("six six six", i)),
  react: cue("six six six", 2) + .09,
  slide: cue("you slide the whole"),
  deck: cue("you ask him to deal"),
  shuffle: cue("shuffle twice"),
  deal: [
    cue("a five a six", 1),
    cue("a six a seven", 1),
    cue("a seven and an eight", 1),
    cue("and an eight", 2),
  ],
  four: cue("a four or a nine", 1),
  nine: cue("a four or a nine", 4),
  peel: cue("you lift the last"),
  queen: cue("a queen of course", 1),
  why: cue("how do you get"),
  replace: cue("put the queen back"),
  fan: cue("spread out the cards"),
  eight: cue("that's eight cards", 1),
  forty: cue("other forty", 1),
  five: cue("five times out of six"),
  diceOdds: cue("and those dice"),
  turn: cue("turn them to"),
  alternative: [0, 1, 2].map((i) => cue("two four one", i)),
  exact: cue("that exact roll"),
  fraction: cue("one in two hundred"),
  remember: cue("if you'd rolled"),
  callback: cue("your friend drops"),
  drop: cue("your friend drops", 2),
  land: cue("queen onto the pile", 1),
  fish: cue("you fish it back out", 1),
  mad: cue("still mad at that", 1),
  sip: cue("takes a sip", 2),
  tag: cue("that's just cope"),
  cope: cue("that's just cope", 2),
};

export const FLASH_TIME = Math.round((at.dice - .19) * FPS) / FPS;

export const clamp = (x: number) => Math.max(0, Math.min(1, x));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const smooth = (t: number, start: number, end: number) => {
  const u = clamp((t - start) / (end - start));
  return u * u * (3 - 2 * u);
};
export const pulse = (t: number, start: number, peak: number, end: number) =>
  smooth(t, start, peak) * (1 - smooth(t, peak, end));
export const mixPoint = (a: Point, b: Point, u: number): Point =>
  [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

type Pose = {pos: Point; look: Point; fov: number; roll: number; blur: number};
type Key = Pose & {time: number};
const key = (time: number, pos: Point, look: Point, fov: number, roll = 0, blur = 7): Key =>
  ({time, pos, look, fov, roll, blur});

const cameras = [
  key(0, [.17, 3.14, 2.81], [0, 1.01, .26], 46, -.035, 5),
  key(at.dice - .43, [.03, 2.99, 2.67], [0, 1.01, .25], 46, -.025, 4),
  key(at.dice + .30, [-.57, 2.21, 2.52], [-.24, 1.26, -.10], 44, -.047, 11),
  key(at.sixes[0] - .14, [-.52, 2.17, 2.35], [-.24, 1.26, -.10], 43, -.038, 11),
  key(at.react + .035, [-.50, 2.13, 2.30], [-.24, 1.25, -.10], 43, -.04, 11),
  key(at.react + .58, [.18, 1.79, 3.42], [0, 1.43, -.66], 49, .045, 7),
  key(at.slide + .57, [.43, 1.87, 3.25], [.10, 1.40, -.55], 49, .03, 7),
  key(at.deck - .16, [.46, 1.85, 3.18], [.13, 1.39, -.54], 49, .025, 7),
  key(at.shuffle + .16, [1.05, 2.39, 2.64], [.36, 1.14, -.06], 39, .035, 8),
  key(at.deal[0] + .18, [.11, 3.28, 2.72], [.02, 1.02, .21], 46, -.025, 4),
  key(at.nine + .18, [.025, 3.12, 2.65], [.00, 1.02, .21], 46, -.022, 4),
  key(at.peel + .38, [-.23, 1.65, 2.48], [-.35, 1.32, -.27], 43, -.045, 10),
  key(at.queen - .14, [-.19, 1.60, 2.32], [-.36, 1.30, -.27], 42, -.049, 10),
  key(at.queen + .16, [.07, 3.21, 2.75], [.035, 1.02, .23], 45, -.015, 3),
  key(at.why + .43, [.03, 3.23, 2.64], [.01, 1.02, .09], 44, -.015, 3),
  key(at.eight + .15, [-.025, 3.40, 2.13], [.01, 1.02, -.04], 43, -.012, 1),
  key(at.forty + .43, [.07, 2.32, 2.28], [.02, 1.21, .015], 45, -.030, 8),
  key(at.five + .72, [.09, 2.19, 2.20], [.02, 1.22, .011], 45, -.028, 8),
  key(at.diceOdds - .14, [.11, 2.13, 2.16], [.03, 1.22, .008], 44, -.030, 8),
  key(at.diceOdds + .46, [.83, 2.42, 2.00], [.86, 1.04, -.35], 44, .035, 7),
  key(at.exact + .19, [.73, 3.39, .37], [.73, 1.02, .015], 45, 0, 2),
  key(at.remember + .24, [.74, 3.27, .353], [.73, 1.02, .02], 45, 0, 2),
  key(at.callback - .35, [.72, 3.24, .34], [.72, 1.02, .023], 45, .012, 2),
  key(at.callback + .34, [.31, 2.39, 2.38], [.16, 1.25, -.01], 44, -.04, 6),
  key(at.land + .23, [.19, 2.25, 2.24], [.10, 1.29, .035], 43, -.03, 7),
  key(at.fish - .21, [.14, 2.22, 2.21], [.035, 1.31, .065], 43, -.025, 8),
  key(at.fish + .82, [-.11, 1.95, 2.60], [-.12, 1.39, -.38], 45, -.02, 9),
  key(at.mad + .25, [-.075, 1.86, 2.70], [-.095, 1.41, -.48], 47, -.017, 9),
  key(at.sip - .32, [.18, 1.76, 3.48], [.05, 1.43, -.64], 48, -.017, 10),
  key(at.cope + .21, [.12, 1.70, 3.38], [.03, 1.44, -.65], 48, -.016, 10),
  key(END / FPS, [.122, 1.70, 3.324], [.035, 1.445, -.65], 48, -.016, 10),
].sort((a,b) => a.time - b.time);

export function cameraAt(t: number): Pose {
  const next = cameras.findIndex((keyframe) => t < keyframe.time);
  if (next < 1) return cameras[next === 0 ? 0 : cameras.length - 1];
  const a = cameras[next - 1];
  const b = cameras[next];
  const linear = clamp((t - a.time) / (b.time - a.time));
  const u = .84 * smooth(t, a.time, b.time) + .16 * linear;
  return {
    pos: mixPoint(a.pos, b.pos, u), look: mixPoint(a.look, b.look, u),
    fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u), blur: lerp(a.blur, b.blur, u),
  };
}

export {words};
