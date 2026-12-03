import wordTiming from "./voice/words.json";

export const FPS = 30;
export const words = wordTiming as {word: string; s: number; e: number}[];
export const FRAMES = Math.ceil((words[words.length - 1].e + .16) * FPS);

const normalized = (word: string) => word.toLowerCase().replace(/[^a-z0-9']/g, "");

export function cue(phrase: string, occurrence = 0, offset = 0) {
  const tokens = phrase.split(" ").map(normalized);
  const start = words.findIndex((_, i) => {
    if (!tokens.every((token, j) => token === normalized(words[i + j]?.word ?? ""))) return false;
    return occurrence-- === 0;
  });
  if (start < 0 || !words[start + offset]) throw new Error(`Missing voice cue: ${phrase}`);
  return words[start + offset].s;
}

// Pictures anticipate their spoken cue by one or two frames.
const early = (t: number, frames = 2) => t - frames / FPS;
export const EV = {
  hookDrop: early(cue("out of a plane"), 1),
  flash: Math.round((words[7].e + .06) * FPS),
  flood: early(cue("flooding people's property")),
  elmo: early(cue("Elmo Heter")),
  mountain: early(cue("there's good beaver country")),
  truck: early(cue("getting there takes a truck")),
  horse: early(cue("a packhorse")),
  horseReact: early(cue("so does the horse")),
  airfield: early(cue("Elmo gets a plane")),
  dummy: early(cue("he drops a dummy load"), 1),
  load: early(cue("then his crew puts")),
  liveDrop: early(cue("the box drops", 0, 2), 1),
  inflates: early(cue("the chute snaps", 0, 2), 1),
  follows: early(cue("then the box hits the grass")),
  lands: early(cue("the box hits the grass", 0, 4), 2),
  slack: early(cue("the ropes go slack", 0, 3), 1),
  lid: early(cue("the sides swing apart", 0, 2), 1),
  walk: early(cue("out walks Geronimo")),
  unlucky: early(cue("unluckily Geronimo")),
  repeatA: early(cue("they drop him again", 0, 3)),
  repeatB: early(cue("and again", 0, 1)),
  retrieve: early(cue("at first somebody")),
  pickup: early(cue("pick him up", 0, 2)),
  collect: early(cue("after a while")),
  climbs: early(cue("Geronimo climbs back", 0, 1)),
  fleet: early(cue("that fall the crew")),
  fleetDrop: early(cue("drops seventy-six")),
  release: early(cue("out here nobody's waiting")),
  dam: early(cue("the beavers get to work")),
  branch: early(cue("delivery complete")),
  finish: early(cue("some assembly required", 0, 2), 1),
};

export const SHOTS = [
  {id: "hook", start: 0},
  {id: "mccall", start: EV.flash / FPS},
  {id: "elmo", start: EV.elmo},
  {id: "mountains", start: EV.mountain},
  {id: "truck", start: EV.truck},
  {id: "horse", start: EV.horse},
  {id: "airfield", start: EV.airfield},
  {id: "dummy", start: EV.dummy},
  {id: "load", start: EV.load},
  {id: "firstDrop", start: EV.liveDrop},
  {id: "test", start: EV.unlucky},
  {id: "again", start: EV.repeatA - .28},
  {id: "again2", start: EV.repeatB - .28},
  {id: "retrieve", start: EV.retrieve},
  {id: "collect", start: EV.collect},
  {id: "fleet", start: EV.fleet},
  {id: "release", start: EV.release},
  {id: "dam", start: EV.dam},
  {id: "branch", start: EV.branch},
] as const;

export type Shot = typeof SHOTS[number]["id"];
export const shotAt = (t: number) => {
  const i = SHOTS.findIndex((shot) => shot.start > t);
  const index = i < 0 ? SHOTS.length - 1 : Math.max(0, i - 1);
  const {id, start} = SHOTS[index];
  const end = SHOTS[index + 1]?.start ?? FRAMES / FPS;
  return {id, u: phase(t, start, end), age: t - start};
};

export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const phase = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const smooth = (x: number) => x * x * (3 - 2 * x);
export const ease = (t: number, a: number, b: number) => smooth(phase(t, a, b));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function kick(t: number, at: number, strength = 1) {
  const frame = Math.round((t - at) * FPS);
  return frame < 0 || frame > 6 ? 0 : (1 - frame / 7) ** 2 * (-1) ** frame * strength;
}
