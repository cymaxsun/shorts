import {auditCameraKeys, type CameraKey, type CameraKick, type PunchZoom, type V3} from "../../lib/camera";
import type {WordTiming} from "../../lib/captions";
import rawWords from "./voice/words.json";

export const CRYO_FPS = 30;
export const CRYO_DURATION_S = 61.03;
export const CRYO_FRAMES = Math.ceil(CRYO_DURATION_S * CRYO_FPS); // 1831 frames (tight 0.185s tail after last syllable at 60.845s)

export const at = (seconds: number) => Math.round(seconds * CRYO_FPS);

const key = (
  seconds: number,
  pos: V3,
  look: V3,
  fov: number,
  roll = 0,
  cInf = 5.5,
): CameraKey => ({
  f: at(seconds),
  pos,
  look,
  fov,
  roll,
  cInf,
});

/**
 * Continuous left-to-right camera travel across the connected 3-bay Cryonics Facility:
 * Bay 1 (X=-5.4 Sci-Fi Pod) -> Bay 1/2 (X=-1.4 Flip + 10-ft Dewar) -> Bay 2A (X=+2.7 Standby)
 * -> Bay 2B (X=+6.0 Vitrification) -> Bay 3 (X=+10.8 Unplugged Cutaway Dewar + Center Neuro Tube).
 */
export const CAM_KEYS: readonly CameraKey[] = [
  // Hook Pt 1: Sleek $220,000 sci-fi glass pod display + visitor (lifted above 70.3% captions)
  key(0.0, [-5.62, 1.46, 2.38], [-5.48, 0.68, -1.18], 46, -1.0, 5.0),
  key(2.8, [-5.42, 1.44, 1.98], [-5.40, 0.68, -1.20], 43, 0.4, 5.2),

  // Hook Pt 2: Flip upside down in harness + giant 10-ft steel thermos
  key(3.75, [-2.12, 1.56, 2.45], [-1.72, 1.42, -0.75], 45, 1.4, 5.5),
  key(5.45, [-2.30, 1.60, 2.95], [-1.85, 1.46, -1.15], 47, -0.8, 5.5),
  key(7.85, [-0.88, 1.54, 2.95], [-0.72, 1.62, -1.78], 48, 0.6, 4.8),
  key(10.55, [-0.66, 1.72, 2.70], [-0.65, 1.74, -1.80], 45, 0.0, 4.8),

  // Beat 1: Legal death prerequisite in Standby Bay (hospital bed + headboard + IV + unclipped ECGScreen)
  key(11.85, [2.48, 1.56, 2.95], [2.60, 1.04, -1.24], 47, -0.5, 5.2),
  key(14.65, [2.60, 1.55, 2.82], [2.66, 1.06, -1.28], 46, 0.3, 5.6),
  key(16.85, [2.66, 1.54, 2.74], [2.69, 1.08, -1.32], 46, 0.2, 5.8),

  // Beat 2: Strawberry freeze + mush collapse -> 3-stage Perfusion Circuit -> -320°F Vitrification
  key(18.25, [5.12, 1.50, 0.50], [5.16, 1.06, -1.04], 40, -1.2, 6.0),
  key(20.75, [5.15, 1.48, 0.42], [5.17, 1.06, -1.04], 39, 1.5, 6.2),
  key(22.25, [5.20, 1.45, 0.34], [5.18, 1.05, -1.04], 38, -0.4, 6.2),
  key(23.45, [6.02, 1.50, 1.02], [6.04, 1.18, -1.10], 43, 0.2, 5.4),
  key(25.05, [6.12, 1.48, 0.90], [6.14, 1.22, -1.10], 42, -0.3, 5.4),
  key(26.45, [6.82, 1.64, 0.72], [6.88, 1.42, -1.22], 42, -0.8, 5.2),
  key(29.25, [6.86, 1.54, 0.56], [6.89, 1.32, -1.16], 39, 0.3, 5.6),

  // Beat 3: Lowered head-first into LN2 -> Unplugged Utility Column (duplex + breaker) -> MLI vacuum wall
  key(30.45, [10.45, 2.24, 2.02], [10.60, 1.82, -1.45], 45, 0.8, 5.0),
  key(33.25, [9.30, 1.24, 0.64], [9.20, 1.12, -0.96], 41, -1.4, 5.4),
  key(34.65, [9.24, 1.22, 0.52], [9.18, 1.15, -0.96], 39, 0.6, 5.6),
  key(35.85, [9.82, 1.66, 1.48], [10.14, 1.48, -1.16], 42, 0.4, 5.2),

  // Beat 4 & Payoff: Top-down boil-off -> LabTech valve refill -> drops inch by inch -> feet thaw vs submerged brain
  key(38.80, [10.82, 2.20, 2.58], [10.85, 2.06, -1.50], 45, 0.0, 4.6),
  key(41.55, [11.98, 1.62, 2.18], [11.96, 1.38, -0.92], 46, 0.5, 4.8),
  key(44.50, [10.55, 1.62, 2.48], [10.65, 1.54, -1.45], 46, -0.4, 4.6),
  key(48.65, [10.22, 2.28, 1.04], [10.42, 1.98, -1.30], 42, -1.1, 5.2),
  key(50.55, [10.24, 1.06, 1.06], [10.44, 0.84, -1.30], 41, 0.6, 5.6),
  key(53.50, [10.28, 1.04, 0.88], [10.46, 0.82, -1.30], 40, 0.0, 5.8),

  // Button: Clean HeroNeuroCanister viewport centered (no floating plaque)
  key(55.35, [10.98, 1.74, 1.45], [10.99, 1.68, -1.32], 43, 0.4, 5.4),
  key(58.20, [10.98, 1.73, 0.34], [10.99, 1.70, -1.26], 39, 0.0, 5.8),
  key(CRYO_DURATION_S, [10.99, 1.72, 0.14], [10.99, 1.71, -1.25], 37, 0.0, 6.0),
];

export const CAM_KICKS: readonly CameraKick[] = [
  {f: at(4.40), amp: 0.075, rollDeg: 3.1, dur: 7},   // flip upside down
  {f: at(16.05), amp: 0.055, rollDeg: -2.2, dur: 7}, // ECG flatline
  {f: at(20.45), amp: 0.075, rollDeg: 3.0, dur: 7},  // strawberry ice shards erupt
  {f: at(21.75), amp: 0.055, rollDeg: -2.2, dur: 7}, // strawberry collapses into mush
  {f: at(34.45), amp: 0.065, rollDeg: -2.4, dur: 7}, // industrial breaker switch OFF clack
  {f: at(48.85), amp: 0.060, rollDeg: 2.4, dur: 7},  // feet thaw first
  {f: at(60.52), amp: 0.075, rollDeg: -2.8, dur: 7}, // "keeps your head." button
];

export const CAM_PUNCHES: readonly PunchZoom[] = [
  {f: at(4.24), fovDelta: -4.5, inFrames: 4, holdFrames: 10, outFrames: 14},
  {f: at(15.92), fovDelta: -4.0, inFrames: 4, holdFrames: 12, outFrames: 12},
  {f: at(34.36), fovDelta: -4.2, inFrames: 4, holdFrames: 12, outFrames: 12},
  {f: at(55.35), fovDelta: -3.5, inFrames: 5, holdFrames: 12, outFrames: 14},
];

export const BEATS = {
  flipStart: 4.05,
  flipEnd: 4.85,
  flatline: 15.88,
  strawberryFreeze: 18.85,
  strawberryShatter: 20.35,
  strawberryMushStart: 21.45,
  strawberryMushEnd: 22.35,
  bloodDrainStart: 23.05,
  bloodDrainEnd: 24.45,
  antifreezePumpStart: 24.10,
  antifreezePumpEnd: 26.55,
  vitrifyCoolStart: 26.10,
  vitrifyCoolEnd: 29.15,
  perfusionStart: 23.05,
  perfusionEnd: 28.45,
  lowerStart: 29.95,
  lowerEnd: 32.15,
  breakerFlip: 34.42,
  refillStart: 41.20,
  refillEnd: 42.95,
  boilDropStart: 44.80,
  boilDropEnd: 51.60,
  neuroFocus: 55.20,
} as const;

export const cameraWarnings = auditCameraKeys(CAM_KEYS, CRYO_FPS, "spline");

function normalizeCryoWords(words: readonly WordTiming[]): WordTiming[] {
  const out: WordTiming[] = [];
  for (let i = 0; i < words.length; i++) {
    // "two hundred twenty thousand dollars" -> "$220,000"
    if (
      i + 4 < words.length &&
      words[i].word.toLowerCase() === "two" &&
      words[i + 1].word.toLowerCase() === "hundred" &&
      words[i + 2].word.toLowerCase() === "twenty" &&
      words[i + 3].word.toLowerCase() === "thousand" &&
      words[i + 4].word.toLowerCase().startsWith("dollars")
    ) {
      out.push({word: "$220,000", start: words[i].start, end: words[i + 4].end});
      i += 4;
      continue;
    }
    // "minus three hundred twenty degrees" -> "-320°F"
    if (
      i + 4 < words.length &&
      words[i].word.toLowerCase() === "minus" &&
      words[i + 1].word.toLowerCase() === "three" &&
      words[i + 2].word.toLowerCase() === "hundred" &&
      words[i + 3].word.toLowerCase() === "twenty" &&
      words[i + 4].word.toLowerCase().startsWith("degrees")
    ) {
      out.push({word: "-320°F", start: words[i].start, end: words[i + 4].end});
      i += 4;
      continue;
    }
    // "eighty-thousand-dollar" -> "$80,000"
    if (words[i].word.toLowerCase() === "eighty-thousand-dollar") {
      out.push({word: "$80,000", start: words[i].start, end: words[i].end});
      continue;
    }
    out.push(words[i]);
  }
  return out;
}

export const cryoWords: readonly WordTiming[] = normalizeCryoWords(rawWords);
