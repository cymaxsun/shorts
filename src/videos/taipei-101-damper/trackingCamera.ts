import {evaluateCamera, type CameraKey} from "../../lib/camera";

type CameraOptions = NonNullable<Parameters<typeof evaluateCamera>[2]>;

export function trackCamera(frame: number, keys: readonly CameraKey[], options: CameraOptions = {}) {
  return evaluateCamera(frame, keys, {...options, path: "spline"});
}
