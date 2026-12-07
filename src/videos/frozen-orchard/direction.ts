import {type CameraKey, type V3} from "../../lib/camera";

export const FPS = 30;
const frame = (seconds: number) => Math.round(seconds * FPS);

export const FULL_PRESSURE = 13.88;
export const DAWN = 19.28;
export const REFUSAL = 31.22;
export const THAW = 32.32;
export const EXPLANATION = 37.94;
export const DRY_DETAIL = 43.76;
export const WET_DETAIL = 46.26;
export const HARVEST = 50.50;
export const DRY_BLOOM: V3 = [3.88, 1.36, .09];
export const CAMERA_KICKS = [{f: frame(FULL_PRESSURE), amp: .048, rollDeg: .74, dur: 7}];
export const CAMERA_PUNCHES = [{f: frame(REFUSAL), fovDelta: -2, inFrames: 11, holdFrames: 10, outFrames: 17}];

function shot(
  at: number, pos: V3, look: V3, fov: number,
  {cut, dur = 33, creep = .045, blur = 8}: {cut?: true; dur?: number; creep?: number; blur?: number} = {},
): CameraKey {
  return {f: frame(at), pos, look, fov, cut, dur: cut ? undefined : dur, creep, cInf: blur};
}

export const CAMERA = [
  shot(0, [.65, 1.26, 3.95], [.05, 1.02, 1.33], 43, {cut: true}),
  shot(2.41, [.27, 2.40, 5.75], [-.97, 1.53, -.53], 46, {dur: 39}),
  shot(4.88, [3.39, 2.10, 5.22], [2.70, 1.16, .82], 43, {dur: 37}),
  shot(10.83, [.71, 1.51, 3.93], [.01, 1.03, 1.39], 43, {dur: 39}),
  shot(13.12, [.26, 2.38, 4.81], [-.73, 1.76, -.28], 45, {dur: 37}),
  shot(14.64, [-.44, 2.01, 1.94], [-.62, 1.79, .75], 35, {dur: 35, blur: 11}),
  shot(16.17, [3.32, 1.78, 4.15], [2.75, 1.36, .84], 40, {dur: 37}),

  shot(DAWN, [2.94, 4.94, 8.62], [-1.47, 1.20, -1.42], 47, {cut: true, blur: 4}),
  shot(20.80, [.42, 1.46, 4.11], [-1.01, .69, .92], 44, {dur: 45}),
  shot(23.55, [-.34, 1.25, 4.47], [-.79, .76, .53], 44, {dur: 40}),
  shot(25.89, [3.45, 2.58, 6.09], [3.23, 1.49, -.57], 45, {dur: 37}),
  shot(28.26, [1.87, 1.72, 4.38], [2.24, 1.19, .71], 44, {dur: 32}),
  shot(30.49, [1.17, 1.62, 3.64], [1.61, 1.32, .82], 42, {dur: 31, blur: 10}),
  // Stage 3 (32.32s - 37.94s): Cozy sunlit farmhouse kitchen window watching the morning sun hit the ice.
  shot(THAW, [.24, 1.58, 45.28], [-.06, 1.44, 41.20], 45, {cut: true, blur: 6}),
  shot(34.95, [-.12, 1.54, 44.32], [-.08, 1.48, 41.20], 41, {dur: 42, blur: 7}),

  // Back in the real vibrant sunlit orchard (no cutaway): continuous glides between her iced bloom and his dry bloom.
  shot(EXPLANATION, [-.42, 1.49, 2.70], [-.61, 1.04, .70], 38, {cut: true, blur: 10}),
  shot(39.36, [-.70, 1.25, 1.94], [-.70, .96, .75], 35, {dur: 38, blur: 11}),
  shot(42.61, [1.77, 2.04, 3.06], [2.49, 1.23, .29], 43, {dur: 27}),
  shot(DRY_DETAIL, [3.78, 1.57, 1.40], [3.88, 1.30, .09], 35, {dur: 31, blur: 11}),
  shot(WET_DETAIL, [2.01, 2.03, 2.98], [.61, 1.21, .69], 43, {dur: 24}),
  shot(47.11, [-.52, 1.52, 1.97], [-.56, 1.15, .75], 34, {dur: 30, blur: 11}),
  shot(48.85, [-.37, 1.55, 2.47], [-.54, 1.21, .74], 38, {dur: 35, blur: 9}),

  // Stage 5 (50.50s - 58.85s): Technicolor July harvest return -> falling peaches -> pause & pan to his bare trees.
  shot(HARVEST, [-.34, 1.25, 4.47], [-.79, .76, .53], 44, {cut: true}),
  shot(51.55, [.05, 1.64, 4.18], [-.88, .96, .86], 43, {dur: 43}),
  shot(54.35, [3.42, 1.98, 5.15], [3.38, 1.12, .72], 44, {dur: 34}),
  shot(56.45, [3.20, 2.65, 8.10], [4.68, 2.08, -2.50], 50, {dur: 34}),
];
