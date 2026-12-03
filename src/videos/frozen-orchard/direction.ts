import * as THREE from "three";
import {evalEase, type CameraEval, type CameraKey, type V3} from "../../lib/camera";

export const FPS = 30;
const frame = (seconds: number) => Math.round(seconds * FPS);

// One continuous flight from her bedside, through the open window, out over the fence to the rival
// at his valve. Position and aim follow arc-length splines under a single ease, so the camera never
// settles at the window frame.
export const FLIGHT_START = 55.85;
export const FLIGHT_END = 58.30;
const FLIGHT_POS: V3[] = [[3.45, 1.84, 9.75], [3.47, 1.98, 7.55], [3.36, 2.06, 5.95], [2.78, 2.22, 4.72]];
const FLIGHT_LOOK: V3[] = [[3.47, 1.92, 6.9], [3.50, 1.55, 3.1], [3.52, 1.38, .75], [3.55, 1.38, .32]];
const FLIGHT_FOV = 44;

export function flightPose(time: number, base: CameraEval, start: CameraEval): CameraEval {
  if (time <= FLIGHT_START || time >= FLIGHT_END) return base;
  const u = evalEase((time - FLIGHT_START) / (FLIGHT_END - FLIGHT_START));
  const toVec = (p: V3) => new THREE.Vector3(...p);
  const posCurve = new THREE.CatmullRomCurve3([toVec(start.pos), ...FLIGHT_POS.map(toVec)], false, "centripetal");
  const lookCurve = new THREE.CatmullRomCurve3([toVec(start.look), ...FLIGHT_LOOK.map(toVec)], false, "centripetal");
  const pos = posCurve.getPointAt(u);
  const look = lookCurve.getPointAt(Math.min(1, u * 1.08));
  return {
    pos: [pos.x, pos.y, pos.z], look: [look.x, look.y, look.z],
    fov: start.fov + (FLIGHT_FOV - start.fov) * u, rollDeg: 0,
    focusDist: Math.max(.35, pos.distanceTo(look)), cInf: start.cInf + (6 - start.cInf) * u,
  };
}

function shot(
  at: number, pos: V3, look: V3, fov: number,
  motion: {cut?: true; dur?: number; creep?: number; blur?: number; roll?: number} = {},
): CameraKey {
  return {
    f: frame(at), pos, look, fov, cut: motion.cut, dur: motion.dur ?? (motion.cut ? undefined : 33),
    creep: motion.creep ?? .043, cInf: motion.blur ?? 7, roll: motion.roll,
  };
}

export const CAMERA = [
  shot(0, [.91, 1.71, 4.19], [-.11, 1.05, 1.41], 42, {cut: true, creep: .035, blur: 8}),
  shot(.60, [.63, 1.45, 3.62], [-.06, 1.03, 1.41], 43, {dur: 37, blur: 9}),
  shot(2.50, [1.01, 1.85, 4.44], [-.12, 1.20, .87], 42, {dur: 33}),
  shot(3.80, [.70, 1.43, 3.70], [-.11, .98, 1.31], 42, {dur: 33}),
  shot(5.14, [1.06, 2.33, 5.61], [-.67, 1.48, -.36], 45, {dur: 34}),
  shot(6.68, [3.42, 2.22, 5.40], [2.64, 1.36, .45], 44, {dur: 39}),
  shot(8.53, [2.52, 2.46, 5.68], [1.66, 1.50, -.04], 44, {dur: 39}),
  shot(11.17, [3.24, 1.74, 3.96], [2.61, 1.34, .85], 39, {dur: 35, blur: 9}),

  shot(15.15, [3.13, 4.96, 9.13], [-1.45, 1.46, -2.38], 47, {cut: true, creep: .077, blur: 3}),
  shot(16.15, [1.00, 1.81, 4.82], [-.63, .96, .43], 43, {dur: 48, blur: 7}),
  shot(17.55, [.63, 1.10, 3.67], [-.49, .53, .40], 41, {dur: 32, blur: 8}),
  shot(18.32, [3.05, 1.84, 5.33], [2.20, 1.13, .80], 46, {dur: 39}),
  shot(20.00, [3.19, 1.78, 4.30], [2.53, 1.19, .83], 43, {dur: 39}),
  shot(22.58, [.80, 1.64, 5.01], [-.56, .96, .66], 43, {dur: 40}),
  shot(24.45, [.76, 1.95, 3.42], [-.81, 1.10, -.96], 41, {dur: 40}),
  shot(26.12, [4.12, 2.32, 6.35], [3.29, 1.54, -.29], 46, {dur: 47}),
  shot(28.41, [4.11, 2.59, 6.32], [3.62, 1.59, -1.76], 45, {dur: 47}),

  shot(30.97, [.84, 1.77, 4.66], [-.70, .96, .26], 43, {cut: true, blur: 7}),
  shot(32.49, [.94, 2.15, 5.08], [-.82, 1.32, .14], 44, {dur: 40}),

  shot(34.53, [.84, 1.77, 4.66], [-.87, .95, .49], 43, {cut: true}),
  shot(36.42, [.21, 1.45, 3.63], [-.91, .88, .50], 40, {dur: 38, blur: 8}),
  shot(38.42, [2.45, 1.99, 6.17], [.47, 1.10, .22], 46, {dur: 42}),
  shot(40.19, [4.62, 1.81, 4.32], [3.62, .96, .83], 43, {dur: 40}),

  // The explanation revisits the farmer inspecting her own iced branch.
  shot(43.41, [.59, 1.57, 3.98], [-.57, 1.10, .55], 41, {cut: true, blur: 7}),
  shot(44.60, [.15, 1.26, 3.05], [-.62, .93, .47], 39, {dur: 45, blur: 9}),
  shot(46.27, [.15, 1.08, 2.68], [-.59, 1.01, .47], 41, {dur: 45, blur: 9}),
  shot(48.53, [.58, 1.51, 3.70], [-.42, 1.05, .58], 41, {dur: 44, blur: 7}),
  shot(50.43, [.94, 2.16, 4.82], [-.66, 1.05, .03], 45, {dur: 43}),

  // Bedroom: the room sits at (2.40, 0, 9.40) with its open window facing the rival's rows, so the
  // camera can leave her bedside and fly through the window to his sprinklers in one move.
  shot(53.02, [3.65, 1.69, 12.32], [1.94, 1.34, 8.77], 43, {cut: true, blur: 8}),
  shot(54.59, [3.32, 1.61, 11.63], [1.94, 1.49, 8.86], 41, {dur: 39}),
  // Same pose the window flight ends on, so this key only takes over the slow settle.
  shot(FLIGHT_END, FLIGHT_POS[FLIGHT_POS.length - 1], FLIGHT_LOOK[FLIGHT_LOOK.length - 1], 44,
    {cut: true, creep: .05, blur: 6}),
];

// Map the authored staging to the Eleven v4 reading at action and dialogue cues.
const VOICE_CUES: readonly (readonly [authored: number, recording: number])[] = [
  [0.000, 0.000],
  [2.496, 2.400],
  [4.133, 4.400],
  [5.236, 5.440],
  [6.722, 6.880],
  [8.046, 8.240],
  [9.323, 9.520],
  [12.272, 11.680],
  [15.302, 14.080],
  [16.788, 15.867],
  [17.983, 17.360],
  [19.353, 18.880],
  [21.211, 20.480],
  [23.382, 22.240],
  [24.787, 23.680],
  [26.285, 25.240],
  [31.044, 30.240],
  [33.169, 32.400],
  [34.550, 33.840],
  [36.338, 35.360],
  [38.068, 37.280],
  [39.392, 38.760],
  [42.422, 42.080],
  [43.478, 42.880],
  [45.359, 44.987],
  [47.159, 46.640],
  [49.690, 49.280],
  [52.128, 52.080],
  [53.115, 52.720],
  [55.077, 54.800],
  [57.225, 57.320],
  [58.374, 58.400],
  [58.906, 59.130],
];

export function authoredTime(recording: number): number {
  for (let i = 1; i < VOICE_CUES.length; i++) {
    const [nextAuthored, nextRecording] = VOICE_CUES[i];
    if (nextRecording < recording) continue;
    const [prevAuthored, prevRecording] = VOICE_CUES[i - 1];
    const progress = (recording - prevRecording) / (nextRecording - prevRecording);
    return prevAuthored + (nextAuthored - prevAuthored) * progress;
  }
  return VOICE_CUES[VOICE_CUES.length - 1][0];
}
