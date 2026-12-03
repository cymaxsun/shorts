import {previewShotAt, type LabView} from "./previewShots";
import timing from "./timing.json";

export const FPS = timing.fps;
export const FRAMES = timing.frames;
export const CUES = timing.cues;

type Point = LabView["position"];
type Camera = Pick<LabView, "position" | "target" | "fov" | "roll">;
type Key = readonly [frame: number, stage: number];
type Shot = {
  name: string;
  start: number;
  id: LabView["id"];
  cameras?: readonly [Camera, Camera];
  stage: readonly Key[];
  blur: number;
  variant?: number;
  glide?: number;
};

const cam = (position: Point, target: Point, fov: number, roll = 0): Camera => ({position, target, fov, roll});
const stage = (start: number, end: number, first = 0, last = 89): readonly Key[] => [[start, first], [end, last]];
const wide = cam([.08, 2.52, 7.14], [-.05, 1.96, -2.21], 51);
const wideCloser = cam([.07, 2.48, 6.97], [-.10, 2.11, -2.30], 50);
const door = cam([.94, 1.56, 2.15], [1.77, 1.38, -3.55], 40, -.025);
const crowd = cam([.74, 1.65, 5.59], [-.04, 1.42, -.94], 45, -.025);

export const shots: readonly Shot[] = [
  {name: "First rung", start: 0, id: "hook", blur: 10,
    stage: [[0, 0], [CUES.hookRung - 1, 9], [CUES.hookTurn - 1, 22], [CUES.hookGuards - 1, 66], [CUES.setup, 98]]},
  {name: "Five volunteers", start: CUES.setup, id: "setup", blur: 2, variant: 1,
    cameras: [wide, wideCloser], stage: stage(CUES.setup, CUES.cash)},
  {name: "The prize", start: CUES.cash, id: "setup", blur: 9, variant: 1, glide: 32,
    cameras: [wideCloser, cam([-.71, 3.38, .70], [-.93, 3.57, -3.40], 34, -.025)], stage: stage(CUES.cash, CUES.step)},
  {name: "The buzzer", start: CUES.step, id: "hook", blur: 8, variant: 1,
    cameras: [cam([-2.28, .55, .9], [-1.08, .52, -1.67], 36, -.04), cam([-1.77, .80, 1.33], [-1.03, .76, -1.78], 38, -.055)],
    stage: [[CUES.step, 0], [CUES.stepRung - 1, 8], [CUES.buzzer - 1, 12], [CUES.escort, 33]]},
  {name: "Led out", start: CUES.escort, id: "escort", blur: 6, glide: 39,
    cameras: [cam([1.12, 1.55, 3.78], [.87, 1.28, -2.43], 43, -.035), door],
    stage: stage(CUES.escort, CUES.arrival, 0, 78)},
  {name: "The replacement", start: CUES.arrival, id: "replacement", blur: 8, variant: 1,
    cameras: [door, cam([.75, 1.52, 1.84], [1.53, 1.36, -3.03], 39)], stage: stage(CUES.arrival, CUES.seat, 24, 83)},
  {name: "She sees the money", start: CUES.seat, id: "notice", blur: 7, variant: 1,
    cameras: [cam([1.00, 1.36, 4.18], [1.25, 1.11, -.11], 34), cam([.80, 1.62, 3.90], [1.26, 1.39, -.12], 35)],
    stage: [[CUES.seat, 0], [CUES.spots - 1, 27], [CUES.blockade, 64]]},
  {name: "The chairs slide", start: CUES.blockade, id: "blockade", blur: 4,
    cameras: [cam([.14, 2.07, 6.25], [-.19, 1.75, -1.35], 50), cam([-.14, 1.99, 6.02], [-.17, 1.69, -1.20], 49, .016)],
    stage: [[CUES.blockade, 0], [CUES.slide - 2, 9], [Math.min(CUES.slide + 22, CUES.warningFirst), 45], [CUES.relay, 89]]},
  {name: "The next morning", start: CUES.relay, id: "relay", blur: 5,
    cameras: [cam([.35, 1.82, 5.13], [.14, 1.46, -1.14], 43), cam([1.02, 1.76, 4.83], [.33, 1.43, -.96], 41)],
    stage: [[CUES.relay, 0], [CUES.asks, 42], [CUES.transfer, 45]]},
  {name: "She passes it on", start: CUES.transfer, id: "relay", blur: 9,
    cameras: [cam([.34, 1.52, 3.65], [.64, 1.37, -.31], 42, -.015), cam([.49, 1.50, 3.33], [.62, 1.39, -.37], 42)],
    stage: stage(CUES.transfer, CUES.friday, 45, 96)},
  {name: "Everybody is new", start: CUES.friday, id: "friday", blur: 4, variant: 1,
    cameras: [cam([.34, 1.94, 6.15], [-.15, 1.70, -1.19], 47), crowd],
    stage: [[CUES.friday, 0], [CUES.move - 1, 10], [CUES.fourHands, 23]]},
  {name: "Four hands", start: CUES.fourHands, id: "grab", blur: 6, variant: 1,
    cameras: [cam([.70, 1.15, 2.20], [.38, .88, -.06], 40, -.045), cam([.62, 1.12, 2.09], [.44, .91, -.02], 39, .018)],
    stage: [[CUES.fourHands, 18], [CUES.grab - 1, 29], [CUES.warning, 37]]},
  {name: "They'll take you away", start: CUES.warning, id: "friday", blur: 8, variant: 1,
    cameras: [cam([.70, 1.61, 4.44], [.61, 1.39, -.30], 36), cam([.72, 1.61, 4.19], [.64, 1.41, -.29], 36)],
    stage: stage(CUES.warning, CUES.empty, 37, 54)},
  {name: "Empty guard station", start: CUES.empty, id: "empty", blur: 8, glide: 57,
    cameras: [cam([.62, 1.74, 1.41], [2.03, 1.35, -4.45], 37), cam([.73, 1.68, .73], [2.13, 1.25, -4.55], 36)],
    stage: stage(CUES.empty, CUES.yesterday)},
  {name: "He only got here yesterday", start: CUES.yesterday, id: "friday", blur: 7, variant: 1,
    cameras: [cam([.66, 1.53, 3.38], [.62, 1.34, -.29], 38.5), cam([.72, 1.58, 3.23], [.70, 1.35, -.28], 38.5)],
    stage: stage(CUES.yesterday, CUES.returnChair, 54, 63)},
  {name: "The chair goes back", start: CUES.returnChair, id: "friday", blur: 5, variant: 1,
    cameras: [cam([.84, 1.61, 4.66], [.48, 1.19, -.29], 40), cam([.78, 1.50, 4.53], [.48, 1.10, -.35], 39)],
    stage: stage(CUES.returnChair, CUES.write, 63, 86)},
  {name: "Making the sign", start: CUES.write, id: "write", blur: 8,
    cameras: [cam([.58, 1.24, 2.75], [.71, 1.02, .1], 43, -.028), cam([.59, 1.18, 2.64], [.75, .97, .15], 42, .023)],
    stage: [[CUES.write, 0], [CUES.keepOff - 1, 48], [CUES.sign, 85]]},
  {name: "Keep off", start: CUES.sign, id: "sign", blur: 5,
    cameras: [cam([-.54, .57, 1.85], [-.94, .25, -1.72], 39, .023), cam([-.40, 1.35, 4.17], [-.95, 1.85, -2.41], 42, .025)],
    stage: [[CUES.sign, 0], [CUES.payoff, 23], [FRAMES, 93]]},
];

function stagedFrame(frame: number, keys: readonly Key[]) {
  const next = keys.findIndex(([time]) => time > frame);
  if (next < 0) return keys[keys.length - 1][1];
  if (next === 0) return keys[0][1];
  const [a, from] = keys[next - 1];
  const [b, to] = keys[next];
  return from + (to - from) * (frame - a) / (b - a);
}

const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const blend = (a: Point, b: Point, u: number): Point => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];
const smooth = (u: number) => u * u * (3 - 2 * u);

export function shotAt(frame: number): LabView {
  const next = shots.findIndex(shot => shot.start > frame);
  const index = next < 0 ? shots.length - 1 : Math.max(0, next - 1);
  const shot = shots[index];
  const end = shots[index + 1]?.start ?? FRAMES;
  const local = stagedFrame(frame, shot.stage);
  const common = {id: shot.id, local, clock: frame, blur: shot.blur, variant: shot.variant};
  if (!shot.cameras) return {...previewShotAt(local), ...common};

  const elapsed = frame - shot.start;
  const length = end - shot.start;
  const glide = Math.min(length, shot.glide ?? length);
  const full = Math.min(1, elapsed / length);
  const move = .94 * smooth(Math.min(1, elapsed / glide)) + .06 * full;
  const [a, b] = shot.cameras;
  return {...common, position: blend(a.position, b.position, move), target: blend(a.target, b.target, move),
    fov: mix(a.fov, b.fov, move), roll: mix(a.roll, b.roll, move)};
}

export const flashAt = CUES.setup;
