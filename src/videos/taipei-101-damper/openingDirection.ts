import {evalEase, type CameraKey} from "../../lib/camera";
import type {StickActor, TalkViseme} from "../../lib/stick2d";
import type {PerspectiveCamera} from "three";
import {HOIST_STATION} from "./atrium";
import words from "./voice/words.json";

export const OPENING_FPS = 30;
const rivalIntroduction = words.findIndex(({word}, i) => word === "Across" && words[i + 3]?.word === "a");
export const OPENING_FRAMES = Math.floor(words[rivalIntroduction].start * OPENING_FPS);

const HOIST_REVEAL_FRAME = 54;

const HOIST_CAMERA: readonly CameraKey[] = [
  {f: 0, pos: [-3.09, 1.79, 4.81], look: [-1.60, 1.19, 2.13], fov: 54, cInf: 1.8, roll: -2.2},
  {f: 26, pos: [-2.82, 1.71, 4.56], look: [-1.60, 1.20, 2.09], fov: 52, cInf: 1.8, roll: -1.5},
  {f: HOIST_REVEAL_FRAME, pos: [-2.60, 1.81, 4.44], look: [-1.69, 1.35, 1.97], fov: 53, cInf: 1.5},
];

const OPENING_CAMERA: readonly CameraKey[] = [
  {f: HOIST_REVEAL_FRAME, pos: [-5.31, 2.91, 7.02], look: [-1.88, 1.43, -0.13], fov: 61, cInf: 1.05, roll: -2.4},
  {f: 76, pos: [-3.11, 3.34, 7.48], look: [-1.40, 1.58, -0.48], fov: 57, cInf: 1.0, roll: 0.3},
  {f: 103, pos: [-0.74, 4.04, 8.03], look: [-1.16, 1.65, -0.53], fov: 57, cInf: 0.9},
  {f: 156, pos: [0.68, 2.91, 7.13], look: [0.23, 1.36, 1.06], fov: 49, cInf: 1.6},
  {f: 236, pos: [1.46, 2.28, 6.52], look: [0.49, 1.43, 0.85], fov: 48, cInf: 1.3},
  {f: 284, pos: [1.53, 2.21, 6.29], look: [0.82, 1.37, 0.91], fov: 47, cInf: 1.5},
  {f: OPENING_FRAMES, pos: [0.19, 2.66, 7.80], look: [-0.64, 1.25, 0.45], fov: 52, cInf: 1.3},
];

export const OPENING_SHOTS = [
  {start: HOIST_REVEAL_FRAME, camera: OPENING_CAMERA, opening: true},
  {start: 0, camera: HOIST_CAMERA, opening: true},
] as const;
export const hoistPressAt = (time: number) => evalEase((time - 0.02) / 0.42) * (1 - evalEase((time - 1.22) / 0.45));
export const liftAt = (time: number) => evalEase((time - 0.48) / 2.80);

const BOSS_WORDS = words.filter(({start, end}) => start >= 5.23 && end <= 9.40);

function bossMouth(time: number): TalkViseme | undefined {
  const word = BOSS_WORDS.find(({start, end}) => time >= start && time <= end);
  if (!word) return undefined;
  if ((time - word.start) * 25 % 1 > 0.76) return "mid";
  if (/[ow]/i.test(word.word)) return "o";
  return /[afi]/i.test(word.word) ? "wide" : "teeth";
}

export function poseOpeningCast(
  camera: PerspectiveCamera,
  time: number,
  engineer: StickActor,
  boss: StickActor,
  operator: StickActor,
) {
  const approach = evalEase((time - 3.18) / 1.12);
  const pull = evalEase((time - 4.37) / 0.92);
  const turnBack = evalEase((time - 9.38) / 0.72);
  const stepFromHoist = evalEase((time - 2.47) / 1.18);
  const engineerX = -1.84 + 1.86 * stepFromHoist + 0.37 * pull - 0.16 * turnBack;
  const clearConsole = evalEase((time - 2.41) / 0.49);
  const engineerZ = 2.47 - 0.51 * clearConsole + 0.10 * stepFromHoist + 0.30 * pull - 0.16 * turnBack;
  const bossX = 3.18 - 2.00 * approach + 0.16 * pull;
  const bossZ = 2.64 - 0.24 * approach + 0.08 * pull;
  const hoist = hoistPressAt(time);
  const finalSignal = time >= 9.91;
  const signalReach = evalEase((time - 9.91) / 0.35);
  const pointingAtBall = time >= 6.60 && time < 8.49;
  const shout = time >= 5.24 && time < 9.40;
  const pulling = time >= 4.02 && time < 5.07;
  const angerFlush = evalEase((time - 5.12) / 1.88) * (1 - evalEase((time - 9.6) / 1.0));

  engineer.pose(camera, {
    t: time,
    at: [engineerX, .006, engineerZ],
    mode: (stepFromHoist > 0.004 && stepFromHoist < 0.996) || (time > 4.40 && time < 5.27) ? "walk" : "stand",
    phase: stepFromHoist * 12.7 + pull * Math.PI * 2,
    facing: finalSignal ? -1 : 1,
    expr: time < 3.25 || finalSignal ? "determined" : "deadpan",
    look: finalSignal ? -0.75 : time < 1.5 ? 0.68 : time < 4.12 ? -0.38 : 0.81,
    lookDown: 0.66 * (1 - evalEase((time - 0.79) / 0.49)),
    headTilt: time < 1.4 ? 7 : finalSignal ? -6 : -2,
    tilt: pulling ? 3 : 0,
    leftArm: "rest",
    rightArm: time > 5.20 && time < 8.48 ? "hip" : "rest",
    reachWorld: hoist > 0.001 ? {
      side: 1,
      target: [HOIST_STATION.x + 0.10, 1.035 - 0.016 * hoist, HOIST_STATION.z + 0.065],
      amount: hoist,
      lockTip: true,
    } : signalReach > 0 ? {
      side: -1,
      target: [engineerX - 0.49, 1.72, engineerZ + 0.04],
      amount: signalReach,
    } : undefined,
  });

  boss.pose(camera, {
    t: time,
    at: [bossX, .006, bossZ],
    mode: (time > 3.20 && time < 4.3) || (time > 4.4 && time < 5.25) ? "walk" : "stand",
    phase: (approach * 1.5 + pull) * Math.PI * 2,
    facing: -1,
    look: pointingAtBall ? -0.93 : -0.65,
    expr: shout ? "angry" : time < 4 ? "skeptical" : "stern",
    faceFlush: angerFlush,
    tilt: shout ? -7 : pulling ? 4 : 0,
    headTilt: shout ? -6 : -2,
    talk: bossMouth(time),
    leftArm: pointingAtBall ? "point" : shout ? "hip" : "rest",
    rightArm: time > 8.48 && time < 9.41 ? "raise" : shout ? "hip" : "rest",
    reachWorld: pulling ? {
      side: -1,
      target: [engineerX + 0.24, 1.13, engineerZ + 0.10],
      amount: evalEase((time - 4.02) / 0.16) * (1 - evalEase((time - 4.87) / 0.20)),
    } : undefined,
  });

  operator.pose(camera, {
    t: time, at: [-4.78, .006, 2.26], facing: 1,
    expr: time < 1.35 ? "determined" : "deadpan",
    look: time < 0.7 || finalSignal ? 0.7 : -0.25,
    headTilt: time < 1.2 ? 8 : -4,
    rightArm: time > 10.1 ? "raise" : "rest",
  });
}
