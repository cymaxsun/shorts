// Acting layer: turns a short list of beats (keyed to narration times) into per-frame face-rig and body values.
//
// What it adds on top of the beats, so a character reads as performed rather than preset:
//  - Hold and snap: faces and poses change in a few frames with a small spring overshoot, then hold still.
//    No sine-wave idle (the card draws with idle "hold": faint breathing only).
//  - Per-character quirks and per-beat variation (face.ts), so no two faces are the identical drawing.
//  - Eyes jump (saccades) instead of gliding, with small darts during long holds.
//  - Blinks on big changes (head moves, takes) plus seeded natural blinks.
//  - Accents: small head/brow pulses on stressed words.
//  - Body takes: nod, shake, recoil, slump, lean back, laugh, chuckle, shrug, lean in, pop, tremble, sigh,
//    double take.
//  - Arm changes blend with overshoot and a one-or-two-frame smear; hands can point, fist, open, thumb.
import { FACES, type FaceName, jitterFace, mixFace, NEUTRAL_FACE, quirkFace, resolveFace } from "./face";
import { stickBlinkAt } from "./draw";
import type { ArmPose, FacePatch, FaceState, HandShape, StickPoseOpts } from "./types";

export type BodyTake =
  | "hold" | "nod" | "shake" | "recoil" | "slump" | "lean_back" | "laugh" | "chuckle" | "shrug"
  | "lean_in" | "pop" | "tremble" | "sigh" | "double_take";

export type ActBeat = {
  /** Start time in seconds, on the same clock as the frame's `t` (narration time). */
  t: number;
  /** Named face (from neutral) or a patch on top of the previous beat's face. */
  face?: FaceName | FacePatch;
  /** Extra patch applied on top of a named face. */
  mod?: FacePatch;
  /** Gaze override [-1..1, -1..1] (+x screen right, +y down). */
  gaze?: [number, number];
  body?: BodyTake;
  arms?: { left?: ArmPose; right?: ArmPose };
  hands?: { left?: HandShape; right?: HandShape };
  /** Held head tilt (deg, added to the base) from this beat on. */
  headTilt?: number;
  /** Held torso lean (deg, added to the base) from this beat on. */
  tilt?: number;
  /** Held head pitch toward the ground (0..1, added) from this beat on. */
  lookDown?: number;
  /** The character is speaking until the next beat: the mouth flaps on syllable-ish timing. */
  talk?: boolean;
  /** Face settle time in seconds (default 0.09). */
  snap?: number;
};

export type ActingScript = {
  beats: ActBeat[];
  /** Times of stressed words for small head/brow accents (see scripts/acting.py `stressed`). */
  accents?: number[];
  /** Natural blinks (default true). */
  blinks?: boolean;
  /** Small gaze darts during long holds (default true). */
  darts?: boolean;
};

const hash = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const smooth = (x: number) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };

/** Underdamped step response 0 -> 1 reaching its first peak (~16% overshoot) at `peak` seconds. */
export function spring(dt: number, peak = 0.12, zeta = 0.5): number {
  if (dt <= 0) return 0;
  const wd = Math.PI / peak;
  const w0 = wd / Math.sqrt(1 - zeta * zeta);
  const e = Math.exp(-zeta * w0 * dt);
  return 1 - e * (Math.cos(wd * dt) + (zeta * w0 / wd) * Math.sin(wd * dt));
}

/** A quick bump 0 -> 1 -> 0 over `dur` seconds (fast attack, slower release). */
const bump = (dt: number, dur: number) => {
  if (dt <= 0 || dt >= dur) return 0;
  const a = dur * 0.3;
  return dt < a ? smooth(dt / a) : 1 - smooth((dt - a) / (dur - a));
};

type Resolved = { faces: FaceState[] };
const cache = new WeakMap<ActingScript, Map<number, Resolved>>();

function resolveBeats(script: ActingScript, seed: number): Resolved {
  let bySeed = cache.get(script);
  if (!bySeed) cache.set(script, (bySeed = new Map()));
  const hit = bySeed.get(seed);
  if (hit) return hit;
  const faces: FaceState[] = [];
  let raw = NEUTRAL_FACE;
  script.beats.forEach((b, i) => {
    raw = resolveFace(b.face, raw);
    if (b.mod) raw = resolveFace(b.mod, raw);
    if (b.gaze) raw = { ...raw, gaze: [...b.gaze] };
    faces.push(jitterFace(quirkFace(raw, seed), seed * 31 + i * 7 + 1));
  });
  const out = { faces };
  bySeed.set(seed, out);
  return out;
}

/** Index of the last beat with b.t <= t (or -1). Beats must be sorted by time. */
function beatAt(beats: ActBeat[], t: number): number {
  let lo = 0, hi = beats.length - 1, ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (beats[mid].t <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return ans;
}

/** The value of a held per-beat field at beat i (last defined at or before i) and when it was set. */
function heldAt<K extends "headTilt" | "tilt" | "lookDown">(beats: ActBeat[], i: number, key: K): { v: number; prev: number; since: number } {
  let v = 0, since = -1e9, j = i;
  for (; j >= 0; j--) if (beats[j][key] !== undefined) { v = beats[j][key] as number; since = beats[j].t; break; }
  let prev = 0;
  for (let k = j - 1; k >= 0; k--) if (beats[k][key] !== undefined) { prev = beats[k][key] as number; break; }
  return { v, prev, since };
}

function armAt(beats: ActBeat[], i: number, side: "left" | "right"): { pose?: ArmPose; prev?: ArmPose; since: number } {
  let j = i;
  for (; j >= 0; j--) if (beats[j].arms?.[side] !== undefined) break;
  if (j < 0) return { since: -1e9 };
  let prev: ArmPose | undefined;
  for (let k = j - 1; k >= 0; k--) if (beats[k].arms?.[side] !== undefined) { prev = beats[k].arms![side]; break; }
  return { pose: beats[j].arms![side], prev, since: beats[j].t };
}

function handAt(beats: ActBeat[], i: number, side: "left" | "right", arm?: ArmPose): HandShape | undefined {
  for (let j = i; j >= 0; j--) if (beats[j].hands?.[side] !== undefined) return beats[j].hands![side];
  if (arm === "point" || arm === "point_up") return "point";
  if (arm === "palm_out" || arm === "shrug") return "palm";
  return undefined;
}

type BodyOut = { dy: number; tilt: number; headTilt: number; lookDown: number; squash: number; blink: number };

/** Body take curves as a function of time since the beat started. */
function bodyTake(take: BodyTake | undefined, dt: number, seed: number): BodyOut {
  const o: BodyOut = { dy: 0, tilt: 0, headTilt: 0, lookDown: 0, squash: 0, blink: 0 };
  if (!take || take === "hold" || dt < 0) return o;
  const sgn = hash(seed, 9) < 0.5 ? -1 : 1;
  switch (take) {
    case "nod": {
      const b = bump(dt, 0.34);
      o.lookDown = 0.28 * b; o.dy = 3 * b; o.headTilt = 1.5 * sgn * b;
      break;
    }
    case "shake":
      o.headTilt = 7 * Math.sin(dt * Math.PI * 2 * 3.2) * Math.exp(-dt * 2.4) * (dt < 0.9 ? 1 : 0);
      break;
    case "recoil": {
      // anticipation toward, then snap back and settle half way
      const ant = dt < 0.06 ? bump(dt, 0.06) : 0;
      const s = spring(dt - 0.05, 0.11, 0.45);
      o.tilt = 2.5 * ant - 9 * s * (dt < 0.05 ? 0 : 1) + 4 * smooth((dt - 0.3) / 0.4);
      o.headTilt = -6 * s + 3 * smooth((dt - 0.3) / 0.4);
      o.dy = -7 * s + 4 * smooth((dt - 0.25) / 0.4);
      o.squash = 0.05 * ant - 0.05 * bump(dt - 0.05, 0.22);
      o.blink = dt < 0.1 ? 1 : 0;
      break;
    }
    case "slump": {
      const s = smooth(dt / 0.4);
      o.dy = 11 * s; o.lookDown = 0.3 * s; o.headTilt = 4 * sgn * s; o.squash = 0.035 * s;
      break;
    }
    case "sigh": {
      const s = smooth(dt / 0.7);
      o.dy = 5 * s - 3 * bump(dt, 0.35); o.lookDown = 0.15 * s;
      break;
    }
    case "lean_back": {
      const s = spring(dt, 0.18, 0.6);
      o.tilt = -11 * sgn * s; o.headTilt = -6 * sgn * s;
      o.dy = 1.8 * Math.abs(Math.sin(dt * Math.PI * 2 * 4.2)) * smooth(dt / 0.2);
      break;
    }
    case "laugh": {
      const k = Math.sin(dt * Math.PI * 2 * 4.6);
      o.dy = 3.2 * Math.abs(k); o.headTilt = 3 * k * sgn - 3 * sgn * smooth(dt / 0.2); o.tilt = -3 * sgn * smooth(dt / 0.2);
      break;
    }
    case "chuckle": {
      const fade = 1 - smooth((dt - 0.35) / 0.3);
      o.dy = 2 * Math.abs(Math.sin(dt * Math.PI * 2 * 4.2)) * fade; o.headTilt = 2 * sgn * bump(dt, 0.6);
      break;
    }
    case "shrug": {
      const b = bump(dt, 0.7);
      o.dy = -4 * b; o.headTilt = 7 * sgn * b;
      break;
    }
    case "lean_in": {
      const s = spring(dt, 0.14, 0.55);
      o.tilt = 6 * sgn * s; o.headTilt = 3 * sgn * s; o.dy = 2 * s;
      break;
    }
    case "pop": {
      const ant = dt < 0.07 ? bump(dt, 0.07) : 0;
      const up = bump(dt - 0.06, 0.32);
      o.squash = 0.09 * ant - 0.07 * up + 0.05 * bump(dt - 0.36, 0.14);
      o.dy = -20 * up;
      o.blink = dt > 0.05 && dt < 0.12 ? 1 : 0;
      break;
    }
    case "tremble":
      o.dy = 0.9 * Math.sin(dt * Math.PI * 2 * 13); o.headTilt = 0.9 * Math.sin(dt * Math.PI * 2 * 10.5 + 1);
      break;
    case "double_take": {
      o.headTilt = -9 * sgn * bump(dt, 0.22) + 5 * sgn * spring(dt - 0.22, 0.1, 0.45);
      o.dy = -4 * bump(dt - 0.2, 0.25);
      o.blink = dt > 0.16 && dt < 0.24 ? 1 : 0;
      break;
    }
  }
  return o;
}

function defaultTilt(pose: StickPoseOpts, seed: number) {
  if (pose.tilt !== undefined) return pose.tilt;
  return pose.mode === "walk" ? 4 : seed % 2 ? 2.2 : -2.2;
}
function defaultHeadTilt(pose: StickPoseOpts, seed: number) {
  if (pose.headTilt !== undefined) return pose.headTilt;
  return (pose.facing ?? 0) * 3 + (seed % 2 ? -2.5 : 2.5);
}

/**
 * Apply an acting script to one frame's pose. `pose.t` is the narration time. Pose fields set by the caller
 * (reach targets, feet, turn, prop) win over acting arms on that side; tilts and lookDown are added.
 */
export function applyActing(script: ActingScript, pose: StickPoseOpts, seed: number): StickPoseOpts {
  const beats = script.beats;
  const t = pose.t ?? 0;
  const i = beatAt(beats, t);
  const out: StickPoseOpts = { ...pose, idle: "hold", expr: undefined };
  if (i < 0 && !beats.length) return out;
  const { faces } = resolveBeats(script, seed);
  const ii = Math.max(0, i);
  const b = beats[ii];
  const dt = t - b.t;

  // ---- face: snap with a spring from the previous beat's face
  let face = faces[ii];
  if (i > 0) face = mixFace(faces[ii - 1], faces[ii], spring(dt, b.snap ?? 0.09, 0.5));

  // gaze darts during long holds
  const next = beats[ii + 1]?.t ?? Infinity;
  if (script.darts !== false && dt > 0.6 && next - t > 0.25) {
    const slot = Math.floor((dt - 0.6) / 0.85);
    const inSlot = (dt - 0.6) - slot * 0.85;
    const k = seed * 17 + ii * 5 + slot;
    if (hash(k, 21) < 0.55 && inSlot < 0.38 + hash(k, 22) * 0.2) {
      face = { ...face, gaze: [face.gaze[0] + (hash(k, 23) * 2 - 1) * 0.35, face.gaze[1] + (hash(k, 24) * 2 - 1) * 0.15] };
    }
  }

  // accents: brows and head pulse on stressed words
  let accent = 0, accentSign = 1;
  (script.accents ?? []).forEach((a, k) => {
    const v = bump(t - a + 0.02, 0.3);
    if (v > accent) { accent = v; accentSign = k % 2 ? -1 : 1; }
  });
  if (accent > 0) {
    face = { ...face, brow: [{ ...face.brow[0], y: face.brow[0].y + 1.6 * accent }, { ...face.brow[1], y: face.brow[1].y + 1.6 * accent }] };
  }

  // talking mouth
  if (b.talk && dt >= 0 && t < next) {
    const syl = Math.abs(Math.sin(t * 13.5 + Math.sin(t * 5.1) * 1.8));
    const open = 0.12 + 0.55 * syl * syl;
    const m = face.mouth;
    face = { ...face, mouth: { ...m, shape: m.shape === "teeth" && open < 0.3 ? "teeth" : "open", open: Math.max(m.shape === "open" ? m.open * 0.6 : 0, open) } };
  }

  // ---- blinks: natural + on big changes
  let blink = script.blinks === false ? 0 : stickBlinkAt(t, seed);
  const big = (bb: ActBeat | undefined) => !!bb && (bb.body === "nod" || bb.body === "shake" || bb.body === "double_take" ||
    bb.body === "recoil" || (bb.headTilt !== undefined && Math.abs(bb.headTilt) > 6));
  if (big(b) && dt >= -0.04 && dt < 0.1) blink = Math.max(blink, dt < 0 || dt > 0.06 ? 0.5 : 1);
  if (big(beats[ii + 1]) && next - t < 0.04) blink = Math.max(blink, 0.5);

  // ---- body: held values (spring between them) + the current take
  const take = bodyTake(b.body, dt, seed + ii);
  const held = (key: "headTilt" | "tilt" | "lookDown") => {
    const h = heldAt(beats, ii, key);
    return h.prev + (h.v - h.prev) * spring(t - h.since, key === "lookDown" ? 0.16 : 0.13, 0.55);
  };
  out.face = face;
  out.blink = Math.max(pose.blink ?? 0, blink, take.blink);
  out.tilt = defaultTilt(pose, seed) + held("tilt") + take.tilt;
  out.headTilt = defaultHeadTilt(pose, seed) + held("headTilt") + take.headTilt + accent * 2.2 * accentSign;
  out.lookDown = clamp((pose.lookDown ?? 0) + held("lookDown") + take.lookDown, 0, 1);
  out.bodyDy = (pose.bodyDy ?? 0) + take.dy + accent * 1.5;
  out.squash = (pose.squash ?? 0) + take.squash;

  // ---- arms + hands
  for (const side of ["left", "right"] as const) {
    const sideN = side === "left" ? -1 : 1;
    const reached = pose.reach?.side === sideN || pose.offHand?.side === sideN;
    const a = armAt(beats, ii, side);
    const armKey = side === "left" ? "leftArm" : "rightArm";
    let arm = pose[armKey];
    if (a.pose && !reached) {
      arm = a.pose;
      out[armKey] = a.pose;
      const from = a.prev ?? pose[armKey] ?? "rest";
      const k = spring(t - a.since, 0.12, 0.5);
      if (from !== a.pose && k < 1.2 && Math.abs(k - 1) > 0.002) {
        out[side === "left" ? "leftArmFrom" : "rightArmFrom"] = from;
        out[side === "left" ? "leftArmMix" : "rightArmMix"] = k;
      }
    }
    // shrug take: arms go out for the take if the beat didn't set arms
    if (b.body === "shrug" && !reached && !b.arms?.[side] && dt < 0.75) {
      out[armKey] = "shrug";
      out[side === "left" ? "leftArmFrom" : "rightArmFrom"] = arm ?? "rest";
      out[side === "left" ? "leftArmMix" : "rightArmMix"] = clamp(bump(dt, 0.75) * 1.6, 0, 1);
      arm = "shrug";
    }
    const hand = handAt(beats, ii, side, arm);
    if (hand && !reached) out[side === "left" ? "leftHand" : "rightHand"] = hand;
  }
  return out;
}

export { FACES };
export type { FaceName };
