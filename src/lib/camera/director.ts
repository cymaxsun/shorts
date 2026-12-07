// Director Camera Rig for Rick's Clips pacing:
// Eliminates dead-still holds (auto hold-creep), adds snappy whip-pans, punch-in reaction zooms,
// frame-flipping 7-frame impact kicks, dutch tilts, 4-frame flash transitions, and DOF focus distance.
import * as THREE from "three";

export type V3 = [number, number, number];
export type EaseKind = "smooth" | "whip" | "punch" | "linear" | "spline";
export type CameraPathMode = "step" | "spline";

export type CameraKey = {
  f: number;             // frame where this beat begins (or lands if dur > 0)
  pos: V3;
  look: V3;
  fov?: number;          // default 42
  roll?: number;         // dutch tilt in degrees (default 0)
  cut?: boolean;         // true = hard cut at frame f; false = eased glide from previous key
  dur?: number;          // glide duration in frames (default: span from previous key, or 18f if specified)
  ease?: EaseKind;       // default "smooth" (quintic smootherstep)
  creep?: number;        // subtle push-in during hold in m/s (default 0.14 -> never dead-still!)
  cInf?: number;         // optional LensBlur bokeh CoC at 1080p for this beat (default 8)
};

export type CameraKick = {
  f: number;             // impact frame
  amp?: number;          // positional jolt in meters (default 0.085)
  rollDeg?: number;      // dutch jolt in degrees (default 3.2)
  dur?: number;          // decay frames (default 7, matching Rick's Clips)
};

export type PunchZoom = {
  f: number;             // punch frame
  fovDelta?: number;     // negative = punch IN (e.g. -6 deg), positive = punch OUT
  inFrames?: number;     // frames to snap in (default 4)
  holdFrames?: number;   // hold frames (default 8)
  outFrames?: number;    // ease back frames (default 10; set 0 to stay punched until next key)
};

export type CameraEval = {
  pos: V3;
  look: V3;
  fov: number;
  rollDeg: number;
  focusDist: number;
  cInf: number;
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export function evalEase(t: number, kind: EaseKind = "smooth"): number {
  const u = clamp01(t);
  if (kind === "linear") return u;
  if (kind === "whip") return 1 - (1 - u) ** 4;
  if (kind === "punch") return 1 - (1 - u) ** 3;
  // C2 quintic smootherstep (Rick's Clips glide signature)
  return u * u * u * (u * (u * 6 - 15) + 10);
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Monotone cubic Hermite interpolation (Fritsch-Carlson): C1 smooth velocity through waypoints with zero overshoot. */
function hermiteChannel(
  f: number,
  cur: CameraKey,
  next: CameraKey,
  prev: CameraKey | null,
  after: CameraKey | null,
  read: (k: CameraKey) => number,
): number {
  const span = next.f - cur.f;
  const u = clamp01((f - cur.f) / span);
  const u2 = u * u;
  const u3 = u2 * u;
  const p = read(cur);
  const q = read(next);
  const rate = (q - p) / span;
  const harmonic = (adj: number) => (adj * rate > 0 ? (2 * adj * rate) / (adj + rate) : 0);
  const m0 = prev && cur.f > prev.f ? harmonic((p - read(prev)) / (cur.f - prev.f)) : 0;
  const m1 = after && after.f > next.f ? harmonic((read(after) - q) / (after.f - next.f)) : 0;
  return (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * span * m0 + (-2 * u3 + 3 * u2) * q + (u3 - u2) * span * m1;
}

/** Detect chained short smootherstep stops (keys without `dur`/`cut`/`spline`) that cause stop-start camera stutter. */
export function auditCameraKeys(keys: readonly CameraKey[], fps = 30, path: CameraPathMode = "step"): string[] {
  const warnings: string[] = [];
  if (path === "spline") return warnings;
  for (let i = 1; i + 1 < keys.length; i++) {
    const prev = keys[i - 1];
    const cur = keys[i];
    const next = keys[i + 1];
    const prevSpan = (cur.f - prev.f) / fps;
    const nextSpan = (next.f - cur.f) / fps;
    if (
      !cur.cut && !cur.dur && (cur.ease ?? "smooth") === "smooth" &&
      !next.cut && !next.dur && (next.ease ?? "smooth") === "smooth" &&
      prevSpan < 2.2 && nextSpan < 2.2
    ) {
      warnings.push(
        `Chained smootherstep brake at f=${cur.f} (${(cur.f / fps).toFixed(2)}s): camera hits zero velocity between ${prevSpan.toFixed(2)}s and ${nextSpan.toFixed(2)}s spans. Use ease:"spline" / opts.path:"spline" for continuous travel, or set explicit dur + creep holds.`,
      );
    }
  }
  return warnings;
}

/** Evaluate camera state at frame `f` across keys, kicks, punch-zooms, and subtle hold-creep. */
export function evaluateCamera(
  f: number,
  keys: readonly CameraKey[],
  opts: { kicks?: readonly CameraKick[]; punches?: readonly PunchZoom[]; fps?: number; path?: CameraPathMode } = {},
): CameraEval {
  if (keys.length === 0) throw new Error("evaluateCamera: at least one CameraKey is required");
  const fps = opts.fps ?? 30;

  // Find active key index (last key with key.f <= f)
  let idx = 0;
  for (let i = 0; i < keys.length; i++) {
    if (keys[i].f <= f) idx = i;
    else break;
  }

  const cur = keys[idx];
  const prev = idx > 0 ? keys[idx - 1] : null;
  const next = idx + 1 < keys.length ? keys[idx + 1] : null;
  const after = idx + 2 < keys.length ? keys[idx + 2] : null;
  const splineDefault = opts.path === "spline";

  let pos: V3 = [...cur.pos];
  let look: V3 = [...cur.look];
  let fov = cur.fov ?? 42;
  let rollDeg = cur.roll ?? 0;
  let cInf = cur.cInf ?? 8;

  // 1. Glide INTO `cur` if `cur` is not a hard cut and has an explicit `dur`
  if (prev && !cur.cut && cur.dur && cur.dur > 0 && f < cur.f + cur.dur) {
    const t = evalEase((f - cur.f) / cur.dur, cur.ease ?? "smooth");
    pos = lerp3(prev.pos, cur.pos, t);
    look = lerp3(prev.look, cur.look, t);
    fov = lerp(prev.fov ?? 42, cur.fov ?? 42, t);
    rollDeg = lerp(prev.roll ?? 0, cur.roll ?? 0, t);
    cInf = lerp(prev.cInf ?? 8, cur.cInf ?? 8, t);
  } else if (next && !next.cut && !next.dur && next.f > cur.f) {
    // Continuous span glide from `cur` to `next` when `next` has no fixed `dur`
    const useSpline = splineDefault || next.ease === "spline";
    if (useSpline) {
      const prevSpline = prev && !cur.cut && !cur.dur && (splineDefault || cur.ease === "spline") ? prev : null;
      const afterSpline = after && !after.cut && !after.dur && (splineDefault || after.ease === "spline") ? after : null;
      const ch = (read: (k: CameraKey) => number) => hermiteChannel(f, cur, next, prevSpline, afterSpline, read);
      pos = [ch((k) => k.pos[0]), ch((k) => k.pos[1]), ch((k) => k.pos[2])];
      look = [ch((k) => k.look[0]), ch((k) => k.look[1]), ch((k) => k.look[2])];
      fov = ch((k) => k.fov ?? 42);
      rollDeg = ch((k) => k.roll ?? 0);
      cInf = ch((k) => k.cInf ?? 8);
    } else {
      const t = evalEase((f - cur.f) / (next.f - cur.f), next.ease ?? "smooth");
      pos = lerp3(cur.pos, next.pos, t);
      look = lerp3(cur.look, next.look, t);
      fov = lerp(cur.fov ?? 42, next.fov ?? 42, t);
      rollDeg = lerp(cur.roll ?? 0, next.roll ?? 0, t);
      cInf = lerp(cur.cInf ?? 8, next.cInf ?? 8, t);
    }
  } else {
    // Hold beat: apply Rick's Clips creeping push-in so NO frame is ever dead-still!
    const holdStart = prev && !cur.cut && cur.dur ? cur.f + cur.dur : cur.f;
    const holdSec = Math.max(0, (f - holdStart) / fps);
    const creep = cur.creep ?? 0.14;
    if (creep !== 0 && holdSec > 0) {
      const dx = look[0] - pos[0], dy = look[1] - pos[1], dz = look[2] - pos[2];
      const len = Math.hypot(dx, dy, dz) || 1;
      const d = Math.min(len * 0.25, creep * holdSec);
      pos = [pos[0] + (dx / len) * d, pos[1] + (dy / len) * d, pos[2] + (dz / len) * d];
    }
  }

  // 2. Comedic Punch-In Zooms (snappy FOV kick on punchlines / shock beats)
  if (opts.punches) {
    for (const pz of opts.punches) {
      const age = f - pz.f;
      if (age < 0) continue;
      const inF = pz.inFrames ?? 4;
      const holdF = pz.holdFrames ?? 8;
      const outF = pz.outFrames ?? 10;
      const delta = pz.fovDelta ?? -6;
      if (age < inF) {
        fov += delta * evalEase(age / inF, "punch");
      } else if (age < inF + holdF) {
        fov += delta;
      } else if (outF > 0 && age < inF + holdF + outF) {
        fov += delta * (1 - evalEase((age - inF - holdF) / outF, "smooth"));
      }
    }
  }

  // 3. Rick's Clips Frame-Flipping Impact Kicks (flips sign every frame, decays cleanly over ~7f!)
  if (opts.kicks) {
    for (const k of opts.kicks) {
      const age = f - k.f;
      const dur = k.dur ?? 7;
      if (age < 0 || age >= dur) continue;
      const decay = (1 - age / dur) ** 1.6;
      const sign = age % 2 === 0 ? 1 : -1;
      const amp = k.amp ?? 0.085;
      pos = [
        pos[0] + sign * amp * 0.65 * decay,
        pos[1] + sign * amp * decay,
        pos[2],
      ];
      look = [
        look[0] + sign * amp * 0.35 * decay,
        look[1] + sign * amp * 0.55 * decay,
        look[2],
      ];
      rollDeg += sign * (k.rollDeg ?? 3.2) * decay;
    }
  }

  const focusDist = Math.max(0.35, Math.hypot(look[0] - pos[0], look[1] - pos[1], look[2] - pos[2]));
  return { pos, look, fov, rollDeg, focusDist, cInf };
}

/** Apply an evaluated camera state cleanly to a Three.js PerspectiveCamera (including dutch roll!). */
export function applyCamera(cam: THREE.PerspectiveCamera, st: CameraEval, outFocus = new THREE.Vector3()): THREE.Vector3 {
  cam.position.set(...st.pos);
  outFocus.set(...st.look);
  cam.fov = st.fov;
  cam.up.set(0, 1, 0);
  cam.lookAt(outFocus);
  if (Math.abs(st.rollDeg) > 0.001) {
    cam.rotateZ(THREE.MathUtils.degToRad(st.rollDeg));
  }
  cam.updateProjectionMatrix();
  return outFocus;
}

/** 4-frame Rick's Clips flash opacity curve (for hook transitions & comedic shock cuts). */
export function flashOpacityAt(f: number, flashFrames: readonly number[]): number {
  const CURVE = [0.92, 0.66, 0.34, 0.12];
  let best = 0;
  for (const at of flashFrames) {
    const k = f - at;
    if (k >= 0 && k < CURVE.length) best = Math.max(best, CURVE[k]);
  }
  return best;
}
