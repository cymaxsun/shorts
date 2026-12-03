import type {CameraKey, CameraKick, V3} from "../../lib/camera";
import {EV, FPS} from "../fake-flush/story";

export const CUES = {
  hookSensor: EV.fake - .42,
  replaySensor: EV.wave,
  glanceDown: EV.lookDown - .32,
  neighborDoor: EV.latch - .08,
  outsideStall: EV.cover - .045,
  workshopSensor: EV.playback - .35,
  lastSensor: EV.privacy + .39,
};

const frameAt = (seconds: number) => Math.round(seconds * FPS);

type SetName = "modern" | "past" | "office" | "reservoir" | "workshop" | "cutaway";
type Lens = {pos: V3; look: V3; fov: number; roll?: number; cInf?: number};
type Shot = {
  id: string;
  set: SetName;
  at: number;
  lens: Lens;
  creep?: number;
  moves?: readonly {at: number; duration: number; lens: Lens}[];
  captionTop?: number;
};

const stillBowl: Lens = {pos: [-.075, 1.48, 1.52], look: [-.19, .456, .63], fov: 40, cInf: 5};
const listening: Lens = {pos: [.34, 1.53, 2.09], look: [.50, 1.14, .27], fov: 46, cInf: 5};
const handleInset: Lens = {pos: [-.51, .98, 1.35], look: [-.29, .71, .43], fov: 33, roll: -1.6, cInf: 6};
const hookPanPosition: V3 = [.15, 1.59, 1.73];
const proofPanPosition: V3 = [.30, 1.50, 1.94];
const hookPanAt = CUES.hookSensor + 1 / FPS;
const hookPanDuration = 34 / FPS;
const hookBowl: Lens = {...stillBowl, pos: hookPanPosition, fov: 43};
const stallReturnAt = 95 / FPS;
const replayLens: Lens = {pos: [.30, 1.49, 1.65], look: [.365, 1.29, .29], fov: 45, roll: -1, cInf: 6};
const listenAt = 226 / FPS;
const turnToVisitorAt = 197 / FPS;
const proofPanAt = EV.lookDown + 1 / FPS;
const proofPanDuration = 36 / FPS;
const proofBowl: Lens = {...stillBowl, pos: proofPanPosition, fov: 39, roll: 1};
const reactionPanAt = 379 / FPS;
const reactionPanDuration = 34 / FPS;
const reaction: Lens = {pos: [.51, 1.42, 1.74], look: [.58, 1.11, .34], fov: 44, roll: -3, cInf: 8};
const openingEnd = EV.past - .055;

function pushIn(lens: Lens, distance: number): Lens {
  const [x, y, z] = lens.pos;
  const [dx, dy, dz] = [lens.look[0] - x, lens.look[1] - y, lens.look[2] - z];
  const step = distance / Math.hypot(dx, dy, dz);
  return {...lens, pos: [x + dx * step, y + dy * step, z + dz * step]};
}

export const SHOTS: readonly Shot[] = [
  {id: "opening", set: "modern", at: 0,
    lens: {pos: [.82, 1.67, 2.23], look: [.49, 1.16, .31], fov: 45, roll: -3, cInf: 5},
    moves: [
      {at: .067, duration: CUES.hookSensor - .10,
        lens: {pos: hookPanPosition, look: [.365, 1.29, .29], fov: 45, roll: -1.2, cInf: 6}},
      {at: hookPanAt, duration: hookPanDuration, lens: hookBowl},
      {at: hookPanAt + hookPanDuration, duration: stallReturnAt - hookPanAt - hookPanDuration,
        lens: pushIn(hookBowl, .025)},
      {at: stallReturnAt, duration: 4.20 - stallReturnAt,
        lens: {pos: [.14, 1.79, 2.48], look: [.29, 1.07, .37], fov: 53, roll: .8, cInf: 4}},
      {at: 4.20, duration: CUES.replaySensor - 4.20, lens: replayLens},
      {at: CUES.replaySensor, duration: turnToVisitorAt - CUES.replaySensor,
        lens: pushIn(replayLens, .052)},
      {at: turnToVisitorAt, duration: listenAt - turnToVisitorAt, lens: listening},
      {at: listenAt, duration: proofPanAt - listenAt,
        lens: {...listening, pos: proofPanPosition, fov: 45}},
      {at: proofPanAt, duration: proofPanDuration, lens: proofBowl},
      {at: proofPanAt + proofPanDuration, duration: reactionPanAt - proofPanAt - proofPanDuration,
        lens: pushIn(proofBowl, .048)},
      {at: reactionPanAt, duration: reactionPanDuration, lens: reaction},
      {at: reactionPanAt + reactionPanDuration, duration: openingEnd - reactionPanAt - reactionPanDuration,
        lens: pushIn(reaction, .062)},
    ], creep: 0, captionTop: 78},
  {id: "hall", set: "office", at: openingEnd,
    lens: {pos: [2.08, 1.42, 4.49], look: [1.40, 1.28, 1.34], fov: 47, roll: 1.5, cInf: 4},
    moves: [{at: EV.past, duration: 1.21,
      lens: {pos: [2.06, 1.48, 2.12], look: [1.56, 1.30, -.91], fov: 44, cInf: 5}}]},
  {id: "vintage", set: "past", at: EV.oldStall + .06,
    lens: {pos: [.23, 1.49, 1.61], look: [.25, 1.02, .54], fov: 63, cInf: 4}, creep: .041},
  {id: "latch", set: "past", at: EV.latch - .34,
    lens: {pos: [2.79, 1.36, 2.87], look: [2.38, 1.16, 1.74], fov: 34, cInf: 7}, creep: .055},
  {id: "first-handle", set: "past", at: EV.early - .36,
    lens: handleInset, captionTop: 79},
  {id: "first-flush", set: "past", at: EV.early + .08,
    lens: {...stillBowl, pos: [.12, 1.55, 1.59], roll: 2}, creep: .046, captionTop: 79},
  {id: "coworker", set: "past", at: CUES.outsideStall,
    lens: {pos: [2.63, 1.52, 2.82], look: [3.24, 1.05, 1.11], fov: 51, roll: 1.3, cInf: 5}, creep: .018,
    moves: [{at: CUES.outsideStall + .62, duration: 2.85,
      lens: {pos: [2.76, 1.47, 2.63], look: [3.30, 1.04, 1.13], fov: 48, cInf: 6}}], captionTop: 79},
  {id: "second-flush", set: "past", at: EV.again - .28,
    lens: {...handleInset, look: [-.29, .735, .43], fov: 30}, captionTop: 79},
  {id: "stall-exit", set: "past", at: EV.again + .26,
    lens: {pos: [.78, 1.52, 4.05], look: [.29, 1.09, 1.75], fov: 49, roll: 1.2, cInf: 5},
    creep: .073, captionTop: 78},
  {id: "reservoir", set: "reservoir", at: EV.shortage - .05,
    lens: {pos: [4.25, 3.62, 8.11], look: [-.81, 1.72, -4.90], fov: 49, roll: 1.2, cInf: 0},
    moves: [{at: EV.shortage + .02, duration: 1.52,
      lens: {pos: [2.55, 3.11, 6.02], look: [-.24, 1.03, -4.52], fov: 49, cInf: 0}}], captionTop: 79},
  {id: "waterline", set: "reservoir", at: 29.71,
    lens: {pos: [1.31, .87, -.27], look: [.62, -.27, -3.51], fov: 33, roll: 1, cInf: 1}, creep: .088, captionTop: 79},
  {id: "office", set: "office", at: EV.multiply - .04,
    lens: {pos: [.86, 1.96, 4.60], look: [-1.24, 1.10, .65], fov: 53, cInf: 4},
    moves: [{at: EV.multiply, duration: 1.76,
      lens: {pos: [.51, 1.63, 3.71], look: [-1.35, 1.07, .46], fov: 54, cInf: 4}}]},
  {id: "stalls", set: "past", at: EV.stalls - .06,
    lens: {pos: [-.16, 5.77, 1.75], look: [-.16, .40, .79], fov: 59, roll: -63, cInf: 1},
    moves: [{at: EV.stalls + .08, duration: 1.27,
      lens: {pos: [-.085, 5.43, 1.61], look: [-.085, .43, .80], fov: 58, roll: -59, cInf: 2}}], captionTop: 86},
  {id: "measure", set: "workshop", at: EV.measure - .045,
    lens: {pos: [-1.34, 1.74, 2.80], look: [-.83, 1.43, .35], fov: 45, cInf: 5}, captionTop: 77},
  {id: "drain", set: "workshop", at: EV.drain - .04,
    lens: {pos: [-.30, 1.61, 2.17], look: [-.64, 1.15, .46], fov: 46, roll: 1.5, cInf: 5},
    moves: [{at: EV.drain + .56, duration: 1.18,
      lens: {pos: [-.28, 1.29, 1.91], look: [-.51, .83, .65], fov: 45, cInf: 5}}], captionTop: 81},
  {id: "release", set: "workshop", at: EV.release - .04,
    lens: {pos: [.73, 1.68, 3.13], look: [.74, 1.40, .19], fov: 49, cInf: 5}, creep: .095},
  {id: "prototype", set: "workshop", at: EV.device - .10,
    lens: {pos: [1.22, 1.50, 2.00], look: [1.08, 1.27, .24], fov: 47, roll: -1.6, cInf: 7}, creep: .082, captionTop: 77},
  {id: "playback", set: "cutaway", at: 42.91,
    lens: {pos: [1.09, 1.66, 2.35], look: [.03, 1.15, .27], fov: 46, roll: 1.4, cInf: 3},
    moves: [{at: 43.13, duration: 1.04,
      lens: {pos: [.83, 1.44, 2.60], look: [.06, 1.085, .33], fov: 48, roll: -1, cInf: 3}}], captionTop: 84},
  {id: "privacy", set: "modern", at: EV.privacy - .035,
    lens: {...listening, pos: [.30, 1.53, 2.12], look: [.48, 1.13, .28], fov: 47}, creep: .065},
  {id: "last-handle", set: "modern", at: EV.real - .58,
    lens: handleInset, captionTop: 79},
  {id: "last-flush", set: "modern", at: EV.real + .085, lens: stillBowl, creep: .037, captionTop: 79},
];

export function shotAtFrame(frame: number) {
  const next = SHOTS.findIndex((shot) => frame < frameAt(shot.at));
  return SHOTS[next === -1 ? SHOTS.length - 1 : Math.max(0, next - 1)];
}

export const CAMERA_KEYS: CameraKey[] = SHOTS.flatMap(({at, lens, creep, moves = []}) => {
  const key: CameraKey = {f: frameAt(at), ...lens, creep, cut: true};
  return [key, ...moves.map<CameraKey>((move) => ({
    ...move.lens, f: Math.max(key.f + 1, frameAt(move.at)), dur: frameAt(move.duration), ease: "smooth", creep,
  }))];
});

export const CAMERA_KICKS: CameraKick[] = [
  {f: frameAt(EV.early + .10), amp: .025, rollDeg: 1.1},
  {f: frameAt(EV.again + .02), amp: .023, rollDeg: 1},
  {f: frameAt(EV.real + .10), amp: .033, rollDeg: 1.2},
];

export const FLASH_FRAMES = [frameAt(openingEnd)];
