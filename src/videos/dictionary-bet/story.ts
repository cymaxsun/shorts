import wordData from "./voice/words.json";
import type {Point} from "./props";

export const FPS = 30;
export const words = wordData;
export const frames = Math.ceil((words[words.length - 1].e + .18) * FPS);

const clean = (text: string) => text.toLowerCase().replace(/[^a-z']/g, "");
const tokens = words.map(({word}) => clean(word));
function sound(phrase: string) {
  const search = phrase.split(" ").map(clean);
  const i = tokens.findIndex((_, start) =>
    search.every((word, offset) => word === tokens[start + offset]));
  if (i < 0) throw new Error("Dictionary Bet narration cue missing: " + phrase);
  return Math.round(words[i].s * FPS) / FPS - 1 / FPS;
}

export const cue = {
  page: sound("flipping two"),
  detail: sound("one page from the left"),
  right: sound("one from the right"),
  wager: sound("by dinner"),
  gold: sound("pool a bunch"),
  laughs: sound("they laugh"),
  insult: sound("calls him crazy"),
  dare: sound("if i can't do it"),
  pull: sound("dave grabs"),
  yank: sound("and yanks"),
  drag: sound("drag the kitchen table"),
  shin: sound("shin"),
  dragView: sound("all he does"),
  help: sound("now he wants"),
  both: sound("they pull"),
  tip: sound("table tips"),
  tableImpact: sound("tips over") + .41,
  floor: sound("hit the floor"),
  call: sound("dave looks out"),
  trucks: sound("ten minutes later"),
  smoke: sound("start smoking"),
  stops: sound("dave stops laughing"),
  tow: sound("then a tow truck"),
  lift: sound("leave the pavement"),
  reveal: sound("how is a stack"),
  youSee: sound("you see"),
  fan: sound("pages fan out"),
  press: sound("pull on the spines"),
  harder: sound("the harder you pull"),
  slide: sound("slide past each other"),
  hundreds: sound("hundreds of pages"),
  lower: sound("they lower the car"),
  collect: sound("scoops up the gold"),
  offer: sound("slides the dictionaries"),
  fork: sound("you want a fork"),
};

export const coinPours = Array.from({length:26}, (_, i) => {
  const side = i % 2;
  const release = cue.gold - .025 + Math.floor(i / 2) * .026 + .105 * side;
  const land = release + .34 + .03 * (i % 3);
  return {side, release, land};
});

type View = {pos: Point; look: Point; fov: number; roll: number};
type Shot = {
  id: string; name: string; t: number; set: "inside" | "porch" | "outside" | "diagram"; blur: number;
  start: View; end: View;
};
const view = (pos: Point, look: Point, fov = 37, roll = 0): View => ({pos, look, fov, roll});
export const shots: Shot[] = [
  {id:"hook", name:"A whole Saturday", t:0, set:"inside", blur:10,
    start:view([1.23, 2.72, 4.42], [0, 1.68, -.15], 44, -.037),
    end:view([.46, 2.82, 4.21], [0, 1.65, -.06], 45, .012)},
  {id:"detail", name:"Left page, then right page", t:cue.detail, set:"inside", blur:3,
    start:view([.46, 2.82, 4.21], [0, 1.65, -.06], 45, .012),
    end:view([-.58, 3.51, 3.15], [.24, 1.64, .047], 46, -.034)},
  {id:"gold", name:"The friends pool their gold on the porch", t:cue.wager, set:"porch", blur:4,
    start:view([-1.9, 3.02, 7.17], [0, 1.51, -.25], 51, -.012),
    end:view([.85, 2.69, 6.59], [0, 1.56, -.39], 51, .019)},
  {id:"laugh", name:"Dave takes the bet", t:cue.laughs, set:"porch", blur:6,
    start:view([.85, 2.69, 6.59], [0, 1.56, -.39], 51, .019),
    end:view([1.58, 2.44, 6.19], [.13, 1.63, -.40], 50, .005)},
  {id:"pull", name:"Dave grabs both spines", t:cue.pull, set:"inside", blur:5,
    start:view([.48, 3.01, 3.68], [-.02, 1.54, -.14], 46, -.017),
    end:view([.76, 2.91, 3.52], [.02, 1.51, -.18], 45, .025)},
  {id:"shin", name:"The table hits Dave's shin", t:cue.dragView, set:"inside", blur:6,
    start:view([3.38, .68, .61], [.92, .41, -.56], 37, -.032),
    end:view([3.25, .64, .52], [1.00, .43, -.75], 37, -.055)},
  {id:"tip", name:"The friends pull from opposite ends", t:cue.help, set:"inside", blur:3,
    start:view([-.06, 2.52, 6.70], [.02, 1.32, -.23], 56, -.020),
    end:view([.74, 2.12, 6.22], [.48, .96, .09], 54, -.046)},
  {id:"landing", name:"The table crashes and the books land", t:cue.tableImpact - .47, set:"inside", blur:3,
    start:view([2.30, 1.29, 4.50], [1.25, .88, .06], 52, -.052),
    end:view([2.06, 1.08, 4.19], [1.41, .71, .22], 51, -.022)},
  {id:"call", name:"Get the trucks", t:cue.call, set:"inside", blur:12,
    start:view([1.85, 1.86, 1.43], [.75, 1.63, -.46], 37, .04),
    end:view([1.61, 1.95, 1.31], [.69, 1.72, -.51], 34, .07)},
  {id:"trucks", name:"Pickups pull in opposite directions", t:cue.trucks, set:"outside", blur:1,
    start:view([10.8, 7.5, 5.2], [0, .48, .06], 51, .058),
    end:view([9.6, 5.4, 5.7], [.12, .50, .04], 50, .028)},
  {id:"tires", name:"The tires smoke", t:cue.smoke - .12, set:"outside", blur:6,
    start:view([4.91, 1.11, 3.48], [2.55, .57, .58], 45, -.062),
    end:view([4.79, 1.35, 3.85], [2.31, .72, .59], 46, .036)},
  {id:"reaction", name:"Dave stops laughing", t:cue.stops, set:"outside", blur:10,
    start:view([2.18, 1.94, 4.81], [1.10, 1.67, 1.34], 33, -.034),
    end:view([2.01, 1.91, 4.48], [1.10, 1.76, 1.51], 32, -.049)},
  {id:"tow", name:"The car leaves the ground", t:cue.tow, set:"outside", blur:1,
    start:view([8.55, 4.55, 11.6], [1.14, 2.10, 0], 42, -.028),
    end:view([6.10, 3.78, 9.4], [.78, 2.36, .06], 41, .015)},
  {id:"suspended", name:"Hanging from two books", t:cue.reveal, set:"outside", blur:5,
    start:view([3.50, 2.94, 6.13], [0, 2.60, .12], 43, -.050),
    end:view([2.42, 3.49, 5.41], [.08, 2.90, .10], 41, -.025)},
  {id:"fan", name:"You see, the pages fan out", t:cue.youSee, set:"diagram", blur:0,
    start:view([.94, .94, 5.30], [0, .26, .04], 44, -.045),
    end:view([.19, .64, 5.25], [0, .25, .02], 44)},
  {id:"squeeze", name:"Pulling squeezes the pages", t:cue.press, set:"diagram", blur:0,
    start:view([.20, .64, 5.24], [0, .25, .02], 44),
    end:view([-.13, .59, 5.16], [0, .26, .02], 44, .018)},
  {id:"many", name:"Hundreds of pages", t:cue.hundreds - .12, set:"diagram", blur:0,
    start:view([-.13, .59, 5.16], [0, .26, .02], 44, .018),
    end:view([.67, .87, 5.30], [0, .23, .02], 44)},
  {id:"lower", name:"The car comes down", t:cue.lower, set:"outside", blur:4,
    start:view([-3.13, 2.25, 6.55], [.13, 1.41, .06], 42, .05),
    end:view([-2.77, 1.68, 5.35], [.18, 1.06, .06], 43, .029)},
  {id:"payoff", name:"You want a fork?", t:cue.collect - .14, set:"inside", blur:8,
    start:view([-.40, 2.39, 5.61], [.02, 1.48, -.19], 46, -.018),
    end:view([.32, 2.21, 5.39], [.06, 1.47, -.27], 46, .017)},
];

const openingStart = cue.page - .29;
const quickTurn = (cue.detail - .12 - openingStart) / 4;
export const flips: [number, number][] = [
  ...Array.from({length:4}, (_, i): [number, number] =>
    [openingStart + quickTurn * i, openingStart + quickTurn * (i + 1)]),
  [cue.detail - .025, cue.right - .06],
  [cue.right - .025, cue.wager - .12],
];
export function pageTurns(t: number) {
  return flips.reduce((count, [start,end]) => count + phase(t,start,end), 0);
}

export const flashFrames = [cue.wager, cue.trucks, cue.youSee, cue.lower, cue.collect - .14].map(t => Math.round(t * FPS));
export const phase = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
export const smooth = (p: number) => p * p * (3 - 2 * p);
export const ease = (t: number, a: number, b: number) => smooth(phase(t, a, b));
export const mix = (a: number, b: number, p: number) => a + (b - a) * p;

export function shotAt(t: number) {
  const next = shots.findIndex(shot => t < shot.t);
  const index = next < 0 ? shots.length - 1 : Math.max(0, next - 1);
  const shot = shots[index];
  const end = shots[index + 1]?.t ?? frames / FPS;
  const age = t - shot.t;
  const u = phase(t, shot.t, end);
  const drift = shot.id === "tip"
    ? .13 * u + .87 * ease(t, cue.tip - .14, cue.tableImpact - .45)
    : .23 * u + .77 * smooth(u);
  const camera = {
    pos: shot.start.pos.map((n, j) => mix(n, shot.end.pos[j], drift)) as Point,
    look: shot.start.look.map((n, j) => mix(n, shot.end.look[j], drift)) as Point,
    fov: mix(shot.start.fov, shot.end.fov, drift),
    roll: mix(shot.start.roll, shot.end.roll, drift),
  };
  if (shot.id === "gold") {
    const followGold = ease(t, cue.gold - .59, cue.gold + .35) *
      (1 - ease(t, cue.gold + .8, cue.gold + 2.05));
    camera.look[1] -= .25 * followGold;
    camera.pos[2] -= .42 * followGold;
    camera.pos[1] += .16 * followGold;
  }
  if (shot.id === "detail") {
    const leadLeft = ease(t, cue.detail, cue.detail + .36) *
      (1 - ease(t, cue.right - .43, cue.right + .23));
    camera.look[0] -= leadLeft * .40;
    camera.look[1] -= leadLeft * .083;
    camera.pos[1] += leadLeft * .22;
  }
  return {shot, end, age, u, camera};
}

export function impact(t: number, when: number) {
  const frame = Math.round((t - when) * FPS);
  return frame >= 0 && frame < 7 ? (frame % 2 ? -1 : 1) * (1 - frame / 7) ** 2 : 0;
}

const CAPTION_PAUSE = .48;
const frameAtTime = (time: number) => Math.ceil(time * FPS - 1e-7);

const captionStarts: number[] = [];
words.forEach(({s}, i) => {
  captionStarts.push(Math.max(frameAtTime(s), (captionStarts[i - 1] ?? -1) + 1));
});

export const captions = words.map(({word, e}, i) => {
  const next = words[i + 1];
  const startFrame = captionStarts[i];
  const nextFrame = captionStarts[i + 1] ?? frames;
  // Hold through short pauses, and quantize each transition once for both words.
  const endFrame = next && next.s - e < CAPTION_PAUSE
    ? nextFrame
    : Math.min(nextFrame, frameAtTime(e + .19));
  return {text: word, startFrame, endFrame: Math.max(startFrame + 1, endFrame)};
});
