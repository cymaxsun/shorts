import {evalEase, type CameraKey, type V3} from "../../lib/camera";
import {OPENING_FPS, OPENING_FRAMES} from "./openingDirection";

export const FPS = OPENING_FPS;
export const FRAMES = 1920;
export const toFrame = (time: number) => Math.round(time * FPS);
export const STREET_FRAME = toFrame(18.83);
export const ATRIUM_FRAME = toFrame(29.30);
export const TYPHOON_FRAME = toFrame(31.49);
export const SWING_APPROACH_FRAME = toFrame(34.38);
export const PACKED_FRAME = toFrame(43.94);
export const SWAY_FRAME = toFrame(46.46);
export const PIT_FRAME = toFrame(51.21);
export const FINALE_FRAME = toFrame(57.37);
export const STOP_TIME = 40.57;
export const BUCKLE_TIME = 60.13;
export const GROUND_IMPACT_TIME = 61.83;
export const FIRE_IGNITION_TIME = (toFrame(GROUND_IMPACT_TIME) + 5) / FPS;
export const ramp = (time: number, start: number, end: number) => evalEase((time - start) / (end - start));
export const stormAt = (time: number) => ramp(time, 30.98, 32.80);

function view(time: number, pos: V3, look: V3, fov: number, cInf = 1.4, roll = 0): CameraKey {
  return {f: toFrame(time), pos, look, fov, cInf, roll};
}

export const RIVAL_CAMERA = [
  view(OPENING_FRAMES / FPS, [1.46, 2.68, 6.88], [1.03, 1.89, 0.54], 56, 1.3),
  view(13.12, [1.07, 2.43, 5.76], [0.96, 1.84, 0.25], 55),
  view(14.24, [0.93, 2.27, 5.53], [0.92, 1.86, 0.60], 57, 1.5, -1.4),
  view(14.71, [0.99, 2.10, 4.40], [1.05, 1.46, -0.62], 57, 1.4, -2.0),
  view(15.62, [1.14, 1.79, 2.08], [1.27, 1.43, -4.22], 57, 1.3, -2.6),
  view(17.13, [1.42, 2.07, -0.56], [1.06, 1.30, -6.62], 51, 1.0, -0.9),
  view(18.83, [1.06, 2.45, -2.07], [0.03, 1.66, -10.2], 53, 0.8),
];

export const STREET_CAMERA = [
  view(18.83, [-3.83, 2.16, 6.11], [-3.76, 1.59, 0.69], 62, 0.9),
  view(19.72, [-3.46, 2.07, 5.67], [-3.38, 1.49, 1.35], 61, 1.2, 1.3),
  view(20.77, [-2.30, 1.96, 4.22], [-2.01, 1.02, 2.56], 46, 1.5, 2.9),
  view(21.58, [-2.02, 1.87, 4.45], [-1.99, 1.08, 2.53], 48, 1.7, 2.2),
  view(22.93, [-2.16, 1.82, 5.24], [-2.53, 1.38, 2.11], 52, 1.4, -1.1),
  view(24.57, [-2.83, 2.59, 6.77], [-3.33, 1.47, 0.92], 56, 1.0, -1.5),
  view(25.90, [-2.45, 3.10, 7.79], [-2.73, 1.24, 2.56], 57, 0.9, -0.9),
  view(27.05, [-1.59, 3.61, 8.56], [-2.11, 1.17, 2.30], 64, 0.85, -2.8),
  view(27.69, [0.61, 3.31, 8.59], [0.83, 1.13, 2.28], 62, 0.9, -1.25),
  view(28.37, [3.65, 2.59, 7.39], [4.38, 1.38, 1.75], 58, 1.05, 1.4),
  view(29.30, [4.46, 2.12, 6.68], [5.04, 1.59, 0.63], 57, 1.12),
];

export const ATRIUM_ARRIVAL_CAMERA = [
  view(29.30, [0.90, 2.56, 7.95], [-1.10, 1.44, 0.39], 48),
  view(31.49, [1.39, 2.35, 7.17], [-1.38, 1.37, 0.91], 49),
];

export const TYPHOON_CAMERA = [
  view(31.49, [-5.78, 2.42, 8.28], [-1.65, 1.49, 0.81], 62, 1.04, -0.65),
  view(32.45, [-5.57, 2.36, 7.81], [-1.68, 1.46, 0.81], 62, 0.98, 1.2),
  view(34.38, [-5.12, 2.18, 7.41], [-1.72, 1.41, 0.71], 62, 1.15, -0.75),
];

export const ATRIUM_CAMERA = [
  view(34.38, [0.90, 2.19, 7.02], [-1.37, 1.35, 0.81], 50, 1.2),
  view(36.38, [1.29, 2.12, 6.65], [-1.32, 1.34, 1.12], 49, 1.3, -1.7),
  view(37.74, [1.48, 2.22, 5.92], [-1.36, 1.30, 1.18], 47, 1.3, -2.3),
  view(38.87, [2.12, 2.47, 6.03], [-1.46, 1.27, 1.33], 49),
  view(39.54, [4.36, 2.69, 3.39], [-1.72, 1.48, 0.88], 54, 0.98, -0.8),
  view(40.43, [7.01, 2.58, 1.13], [-1.95, 1.61, -0.20], 68, 0.74),
  view(41.77, [7.09, 2.61, 1.09], [-1.97, 1.59, -0.21], 68, 0.75),
  view(43.94, [7.11, 2.66, 0.98], [-2.03, 1.57, -0.58], 68, 0.79),
];

export const PACKED_CAMERA = [
  view(43.94, [3.58, 2.76, 0.09], [0.39, 1.40, -4.27], 51, 1.4, -2.7),
  view(44.77, [2.82, 2.45, -0.44], [0.12, 1.22, -4.59], 50, 1.3, -1.4),
  view(46.46, [1.33, 2.13, -0.99], [-0.18, 1.25, -4.83], 49, 1.4, 0.9),
];

export const SWAY_CAMERA = [
  view(46.46, [2.17, 3.01, 5.36], [-1.66, 1.63, -0.48], 53),
  view(48.68, [1.48, 3.39, 3.67], [-1.50, 1.67, -1.31], 53),
  view(51.21, [1.02, 3.49, 2.58], [-1.64, 1.26, -1.10], 58),
];

export const PIT_CAMERA = [
  view(51.21, [0.30, -0.56, 1.66], [-1.61, -1.53, -1.19], 61),
  view(53.11, [-0.36, -0.90, 0.92], [-0.84, -1.66, -0.89], 54),
  view(55.18, [-0.76, -1.21, 0.30], [-0.36, -1.74, -0.78], 51),
  view(57.37, [-0.80, -1.23, 0.25], [-0.38, -1.75, -0.80], 51),
];

export const FINALE_CAMERA = [
  view(57.37, [8.7, 23.3, 53], [0.50, 17.6, 0], 50, 0.7, -1.0),
  view(60.0, [4.65, 22.9, 49.9], [1.53, 18.35, 0], 48, 0.7, -0.4),
  view(60.79, [4.23, 21.13, 50.3], [2.34, 16.04, 0], 51, 0.78),
  view(61.82, [4.61, 17.28, 49.6], [3.72, 11.25, 0], 53, 0.82, 0.58),
  view(62.31, [5.21, 16.9, 50.3], [4.65, 12.47, 0], 55, 0.86, 0.98),
  view(FRAMES / FPS, [6.41, 16.77, 51.9], [5.66, 11.7, 0], 56, 0.9),
];

const START_SWING = 32.78;
const PERIOD = 5.65;

export function damperMotion(time: number) {
  const age = time - START_SWING;
  const fromNearMiss = time - STOP_TIME;
  // Let the reversal read while keeping the approach and retreat on one curve.
  const swingTime = fromNearMiss - 0.40 * Math.tanh(fromNearMiss / 0.44);
  const phase = swingTime * Math.PI * 2 / PERIOD;
  const earlyMotion = ramp(time, START_SWING, 34.03);
  const gust = ramp(time, 35.45, 37.90);
  const lateral = earlyMotion * (0.09 + 0.49 * gust) * Math.sin(phase);
  const towardRail = earlyMotion * (0.13 + 0.46 * gust) * Math.cos(phase);
  const storm = stormAt(time);
  return {
    side: lateral,
    forward: towardRail,
    swayX: -0.39 * lateral + 0.038 * storm * Math.sin(age * 2.1),
    swayZ: -0.27 * towardRail,
    storm,
  };
}
