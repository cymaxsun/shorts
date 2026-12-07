import {auditCameraKeys, type CameraKey} from "../../lib/camera";

export const FPS = 30;
export const FRAMES = 8 * FPS;
export const SWITCH_FRAME = 79;
export const CAMERA_PATH = "spline";

export const cameraKeys: readonly CameraKey[] = [
  {f: 0, pos: [.62, 1.63, 3.62], look: [.018, 1.29, .19], fov: 47, cInf: 2.8},
  {f: 45, pos: [.46, 1.73, 3.06], look: [-.08, 1.24, .27], fov: 46, cInf: 4.0},
  {f: 84, pos: [.18, 1.73, 2.63], look: [-.19, 1.16, .34], fov: 45, cInf: 4.2},
  {f: 131, pos: [.37, 1.77, 1.87], look: [.51, 1.05, .31], fov: 38, cInf: 4.1},
  {f: 192, pos: [-.21, 1.77, 3.31], look: [.04, 1.29, .16], fov: 46, cInf: 3.0},
  {f: FRAMES - 1, pos: [-.40, 1.80, 3.58], look: [.04, 1.31, .08], fov: 46, cInf: 2.8},
];

export const cameraWarnings = auditCameraKeys(cameraKeys, FPS, CAMERA_PATH);
