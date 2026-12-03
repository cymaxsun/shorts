import {GLIDES, rickEase} from "./story";

export const OPENING_PREVIEW_FRAMES = 102;
export const OPENING_TILT_START = GLIDES.hookToBowl.start;
export const OPENING_TILT_END = GLIDES.hookToBowl.end;

export function openingTiltAt(time: number) {
  return rickEase(time, OPENING_TILT_START, OPENING_TILT_END);
}
