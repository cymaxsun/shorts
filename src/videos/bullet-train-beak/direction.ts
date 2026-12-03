import {type CameraKey, type CameraKick, type PunchZoom, type V3} from "../../lib/camera";
import {CUE, FPS, FRAMES, frameAt} from "./story";

type Stage = "valley" | "kitchen" | "workshop" | "section" | "syringe" | "pond";
type Shot = {
  id: string;
  stage: Stage;
  at: number;
  pos: V3;
  look: V3;
  fov: number;
  roll?: number;
  glide?: number;
  cInf?: number;
};

const closeSkeptic = {pos: [-1.14, 1.55, 1.58], look: [-.94, 1.27, -.50], fov: 47, cInf: 5} satisfies Partial<Shot>;

export const SHOTS: readonly Shot[] = [
  {id: "sketch-hook", stage: "workshop", at: 0,
    pos: [.94, 1.57, 2.04], look: [.869, 1.118, -.37], fov: 47, roll: -1.2, cInf: 4.5},
  {id: "firing-glare", stage: "workshop", at: CUE.fired - 1.03, ...closeSkeptic, roll: -1.7, glide: 30},
  {id: "legacy-chase", stage: "valley", at: CUE.legacy - .065,
    pos: [2.94, 2.11, 3.74], look: [-.69, .96, 0], fov: 44, roll: -2.2, cInf: 1.7},
  {id: "valley-reveal", stage: "valley", at: CUE.legacy + 1.83,
    pos: [5.2, 4.09, 6.05], look: [-.98, 1.10, -.43], fov: 49, roll: -1.1, glide: 35, cInf: 1.4},
  {id: "entrance", stage: "valley", at: CUE.approach - .10,
    pos: [-26.92, 1.38, 2.88], look: [-23.68, 1.13, -.04], fov: 50, roll: 1.8, cInf: 2.2},
  {id: "portal-blast", stage: "valley", at: CUE.boom - .30,
    pos: [5.16, 2.22, 4.28], look: [.54, 1.54, -.03], fov: 47, roll: -1.2, cInf: 2.1},
  {id: "blast-hits-house", stage: "valley", at: CUE.boom + .24,
    pos: [8.43, 2.38, 2.93], look: [6.66, 1.36, -4.17], fov: 44, roll: 1.2, cInf: 2.5, glide: 34},
  {id: "window-rattle", stage: "kitchen", at: CUE.windows - .15,
    pos: [-.43, 1.61, 1.62], look: [-.53, 1.37, -.85], fov: 50, roll: -1.0, cInf: 3.2},
  {id: "bowls-fall", stage: "kitchen", at: CUE.dishes - .78,
    pos: [.34, 1.55, 1.21], look: [.43, 1.16, -.66], fov: 50, roll: 1.6, glide: 28, cInf: 4.7},
  {id: "stare-down", stage: "kitchen", at: CUE.neighbors - .18,
    pos: [-.20, 1.47, 1.08], look: [-.23, 1.224, -.46], fov: 53, roll: -1.3, glide: 31, cInf: 4.5},
  {id: "engineering-model", stage: "workshop", at: CUE.hoods - .61,
    pos: [1.35, 1.43, 1.39], look: [.40, .93, .20], fov: 46, roll: -2.5, cInf: 3.8},
  {id: "hoods-still-boom", stage: "valley", at: CUE.secondBoom - .32,
    pos: [-27.70, 2.36, 4.91], look: [-24.70, 1.50, -.14], fov: 51, roll: 1.9, cInf: 2.8},
  {id: "brake", stage: "valley", at: CUE.brake - .49,
    pos: [-26.06, 1.19, 2.09], look: [-27.54, .95, 0], fov: 51, roll: -1.4, cInf: 2.5, glide: 28},
  {id: "boss-snaps", stage: "workshop", at: CUE.snap - .22, ...closeSkeptic, roll: 1.8},
  {id: "nakatsu-enters", stage: "workshop", at: CUE.lead - .23,
    pos: [1.39, 1.65, 1.90], look: [.67, 1.28, -.49], fov: 55, roll: .0, glide: 34, cInf: 4.0},
  {id: "kingfisher-sketch", stage: "workshop", at: CUE.sketch - .34,
    pos: [.99, 1.56, 2.05], look: [.88, 1.11, -.37], fov: 47, roll: .7, glide: 31, cInf: 4.8},
  {id: "room-laughs", stage: "workshop", at: CUE.laugh - .19,
    pos: [.37, 1.56, 3.95], look: [.18, 1.14, -.46], fov: 62, roll: -.5, glide: 31, cInf: 3.1},
  {id: "why-a-bird", stage: "pond", at: CUE.pivot - .06,
    pos: [-.34, 1.62, 1.92], look: [-.85, 1.43, -.29], fov: 46, roll: -1.6, cInf: 5.2},
  {id: "syringe", stage: "syringe", at: CUE.plunger - .10,
    pos: [2.91, 2.88, 5.06], look: [-.26, .46, .02], fov: 49, roll: -12, cInf: 3.5},
  {id: "train-as-piston", stage: "section", at: CUE.section - .07,
    pos: [-3.99, 3.37, 7.36], look: [-6.65, 1.54, -.32], fov: 51, roll: 3, cInf: 1.5},
  {id: "wave-races", stage: "section", at: CUE.wave - .20,
    pos: [2.17, 2.43, 5.20], look: [.18, 1.38, -.17], fov: 46, roll: -1.5, cInf: 1.5},
  {id: "air-outlet", stage: "section", at: CUE.release - .52,
    pos: [7.49, 2.21, 4.84], look: [4.65, 1.41, -.11], fov: 50, roll: -1.8, cInf: 1.2},
  {id: "pond-perch", stage: "pond", at: CUE.perch - .09,
    pos: [.52, 2.53, 3.07], look: [-.79, 1.05, -.35], fov: 48, roll: 1.2, cInf: 3.2},
  {id: "dive-follow", stage: "pond", at: CUE.dive + .14,
    pos: [1.30, 1.58, 2.53], look: [-.37, 1.11, .03], fov: 49, roll: -.8, glide: 33, cInf: 3},
  {id: "waterline", stage: "pond", at: CUE.splash - .77,
    pos: [1.53, .69, 2.31], look: [.08, .60, .18], fov: 47, roll: -2.7, cInf: 3.3},
  {id: "beak-slices", stage: "pond", at: CUE.beak - .25,
    pos: [1.51, .143, 1.75], look: [.33, .205, .18], fov: 49, roll: 1.0, cInf: 3.4},
  {id: "stretched-nose", stage: "workshop", at: CUE.redesign - .075,
    pos: [1.32, 1.43, 1.56], look: [.51, 1.03, .16], fov: 48, roll: -3.1, cInf: 4.4},
  {id: "cover-ears", stage: "valley", at: CUE.test - .075,
    pos: [5.37, 1.81, 4.66], look: [5.24, 1.39, 2.07], fov: 57, roll: -1.0, cInf: 3.8},
  {id: "quiet-exit", stage: "valley", at: CUE.rockets - .23,
    pos: [4.72, 1.65, 3.51], look: [.61, 1.17, .03], fov: 49, roll: -1.8, cInf: 2.5},
  {id: "quiet-realization", stage: "valley", at: CUE.quiet -.17,
    pos: [6.37, 1.62, 4.49], look: [5.40, 1.39, 2.13], fov: 55, roll: .25, cInf: 4.6},
  {id: "teacups-stay", stage: "kitchen", at: CUE.teacup - .19,
    pos: [.107, 1.59, 1.78], look: [.085, 1.26, -.70], fov: 52, roll: .4, cInf: 3.3},
  {id: "500-series", stage: "valley", at: CUE.results -.10,
    pos: [5.79, 4.04, 5.86], look: [-1.26, 1.13, -.10], fov: 45, roll: -1.8, cInf: 1.75},
  {id: "beak-finale", stage: "valley", at: CUE.results + 1.12,
    pos: [4.45, 3.08, 4.29], look: [-1.42, 1.03, -.18], fov: 47, roll: -1.0, cInf: 1.6, glide: 36},
];

export const CAMERA: CameraKey[] = SHOTS.map(({at, pos, look, fov, roll, cInf, glide}, i) => {
  const f = frameAt(at);
  const end = SHOTS[i + 1] ? frameAt(SHOTS[i + 1].at) : FRAMES;
  const sec = Math.max(1, (end - f - (glide ?? 0)) / FPS);
  const dist = Math.hypot(pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]);
  return {f, pos, look, fov, roll, cInf, cut: !glide, dur: glide, ease: "smooth", creep: dist * .051 / sec};
});

export const KICKS: CameraKick[] = [
  {f: frameAt(CUE.boom), amp: .095, rollDeg: 2.1},
  {f: frameAt(CUE.windows), amp: .022, rollDeg: .62},
  {f: frameAt(CUE.dishes), amp: .034, rollDeg: 1.18},
  {f: frameAt(CUE.secondBoom), amp: .060, rollDeg: 1.65},
];

export const PUNCHES: PunchZoom[] = [
  {f: frameAt(CUE.fired - .03), fovDelta: -3.3, inFrames: 4, holdFrames: 9, outFrames: 13},
  {f: frameAt(CUE.snap + .04), fovDelta: -3.7, inFrames: 4, holdFrames: 7, outFrames: 16},
];

export const FLASH_FRAMES = [frameAt(CUE.legacy - .065)];

export function shotAt(frame: number) {
  const next = CAMERA.findIndex((key) => frame < key.f);
  return SHOTS[next < 0 ? SHOTS.length - 1 : Math.max(0, next - 1)];
}
