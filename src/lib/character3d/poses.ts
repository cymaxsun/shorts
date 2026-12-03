// High-level Rick's Clips pose, walk, sit, acting, blink, and lip-sync helpers for Character3D.
import { CharacterPose, V3 } from "./rig";
import { FaceExpr, TalkViseme } from "./faces";

const TAU = Math.PI * 2;
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Rick's Clips 4-frame blink curve (half / shut / shut / half), every 0.6..2.2s, plus blink on expression swaps. */
export function blinkAt(t: number, seed = 1, swaps: number[] = [], fps = 30): number {
  const LID = [0.5, 1, 1, 0.5];
  for (const ts of swaps) {
    const k = Math.floor((t - ts + 2 / fps) * fps) + 1;
    if (k >= 0 && k < 4) return LID[k];
  }
  let s = 0.4 + 1.5 * hh(seed, 9);
  for (let n = 0; s <= t + 0.2 && n < 200; n++) {
    const k = Math.floor((t - s) * fps);
    if (k >= 0 && k < 4) return LID[k];
    s += 0.6 + 1.6 * hh(seed * 31 + n, 13);
  }
  return 0;
}

/** Simple lively lip-sync viseme cycle when a character is speaking during a dialogue span. */
export function talkAt(t: number, active: boolean, seed = 0): TalkViseme {
  if (!active) return "none";
  const seq: TalkViseme[] = ["mid", "wide", "closed", "o", "mid", "teeth", "wide", "mid"];
  const idx = Math.floor(t * 11.5 + seed * 3) % seq.length;
  return seq[idx];
}

/** Asymmetric Rick's Clips standing pose (never mirror-symmetric robot!). */
export function poseStand(opts: {
  expr?: FaceExpr;
  t?: number;
  seed?: number;
  handOnHip?: "left" | "right" | "none";
  gesture?: "point" | "shrug" | "wave" | "hold_prop" | "arms_crossed" | "none";
  headYaw?: number;
  headRoll?: number;
  lookX?: number;
  talk?: TalkViseme;
} = {}): CharacterPose {
  const t = opts.t ?? 0;
  const seed = opts.seed ?? 1;
  const blink = blinkAt(t, seed);

  let leftHand: V3 = [-0.20, 0.04, 0.03];
  let leftElbow: V3 = [-0.23, 0.24, -0.02];
  let rightHand: V3 = [0.20, 0.04, 0.03];
  let rightElbow: V3 = [0.23, 0.24, -0.02];

  if (opts.handOnHip === "left") {
    leftHand = [-0.145, 0.16, 0.04];
    leftElbow = [-0.29, 0.25, -0.03];
  } else if (opts.handOnHip === "right") {
    rightHand = [0.145, 0.16, 0.04];
    rightElbow = [0.29, 0.25, -0.03];
  }

  if (opts.gesture === "point") {
    rightHand = [0.28, 0.42, 0.28];
    rightElbow = [0.26, 0.30, 0.08];
  } else if (opts.gesture === "shrug") {
    leftHand = [-0.34, 0.34, 0.14]; leftElbow = [-0.30, 0.20, 0.02];
    rightHand = [0.34, 0.34, 0.14]; rightElbow = [0.30, 0.20, 0.02];
  } else if (opts.gesture === "wave") {
    const w = Math.sin(t * 11) * 0.07;
    rightHand = [0.30 + w, 0.60, 0.14];
    rightElbow = [0.28, 0.38, 0.05];
  } else if (opts.gesture === "hold_prop") {
    rightHand = [0.22, 0.32, 0.26];
    rightElbow = [0.26, 0.22, 0.07];
  } else if (opts.gesture === "arms_crossed") {
    leftHand = [0.08, 0.22, 0.16]; leftElbow = [-0.23, 0.22, 0.10];
    rightHand = [-0.08, 0.19, 0.18]; rightElbow = [0.23, 0.20, 0.10];
  }

  return {
    torsoLeanZ: (seed % 2 ? 1 : -1) * 0.045,
    torsoLeanX: 0.03,
    headYaw: opts.headYaw ?? (seed % 2 ? 0.10 : -0.10),
    headRoll: opts.headRoll ?? (seed % 2 ? -0.06 : 0.06),
    leftHand, leftElbow, rightHand, rightElbow,
    leftFoot: [-0.125, 0, 0.02],
    rightFoot: [0.125, 0, -0.015],
    leftFootYaw: -0.45,
    rightFootYaw: 0.45,
    face: { expr: opts.expr ?? "deadpan", blink, lookX: opts.lookX ?? 0, talk: opts.talk ?? "none" },
  };
}

/** Bouncy, planted Rick's Clips walk cycle (2.6 steps/s, 5% bob, 1-7° forward lean swing). */
export function poseWalk(t: number, opts: { expr?: FaceExpr; speed?: number; seed?: number; holdRight?: boolean } = {}): CharacterPose {
  const hz = opts.speed ?? 1.3; // 1.3 full cycles/s = 2.6 steps/s
  const ph = (t * hz) % 1;
  const a = ph * TAU;
  const stride = 0.26;
  const lift = 0.13;

  const lZ = Math.sin(a) * stride;
  const rZ = Math.sin(a + Math.PI) * stride;
  const lY = Math.max(0, Math.cos(a)) * lift;
  const rY = Math.max(0, Math.cos(a + Math.PI)) * lift;
  const bobY = -Math.abs(Math.sin(a)) * 0.065; // lowest at contact!
  const leanX = 0.07 + 0.05 * Math.cos(2 * a);

  const rHand: V3 = opts.holdRight ? [0.20, 0.32, 0.26] : [0.21, 0.06 + Math.abs(lZ) * 0.2, lZ * 0.85];
  const rElb: V3 = opts.holdRight ? [0.24, 0.22, 0.07] : [0.23, 0.24, lZ * 0.3];

  return {
    bobY,
    torsoLeanX: leanX,
    torsoYaw: Math.sin(a) * 0.12,
    headRoll: Math.sin(a) * 0.04,
    leftFoot: [-0.10, lY, lZ],
    leftKnee: [-0.11, 0.36 + lY * 0.6, lZ * 0.6 + 0.09],
    rightFoot: [0.10, rY, rZ],
    rightKnee: [0.11, 0.36 + rY * 0.6, rZ * 0.6 + 0.09],
    leftFootYaw: -0.14,
    rightFootYaw: 0.14,
    leftHand: [-0.21, 0.06 + Math.abs(rZ) * 0.2, rZ * 0.85],
    leftElbow: [-0.23, 0.24, rZ * 0.3],
    rightHand: rHand,
    rightElbow: rElb,
    face: { expr: opts.expr ?? "deadpan", blink: blinkAt(t, opts.seed ?? 1) },
  };
}

/** Seated pose with real 90-degree bent knees & optional elbows leaning on a table! */
export function poseSit(opts: {
  seatDrop?: number;      // how far pelvis drops from standing (default -0.22 m)
  leanForward?: number;
  elbowsOnTable?: boolean;
  expr?: FaceExpr;
  t?: number;
  seed?: number;
  headYaw?: number;
  talk?: TalkViseme;
} = {}): CharacterPose {
  const drop = opts.seatDrop ?? -0.22;
  const lean = opts.leanForward ?? (opts.elbowsOnTable ? 0.18 : 0.04);
  return {
    bobY: drop,
    torsoLeanX: lean,
    headYaw: opts.headYaw ?? 0,
    leftFoot: [-0.11, 0, 0.34],
    leftKnee: [-0.12, 0.44, 0.36],
    rightFoot: [0.11, 0, 0.34],
    rightKnee: [0.12, 0.44, 0.36],
    leftFootYaw: -0.32,
    rightFootYaw: 0.32,
    leftHand: opts.elbowsOnTable ? [-0.15, 0.22, 0.34] : [-0.19, 0.04, 0.20],
    leftElbow: opts.elbowsOnTable ? [-0.25, 0.19, 0.18] : [-0.23, 0.22, 0.05],
    rightHand: opts.elbowsOnTable ? [0.15, 0.22, 0.34] : [0.19, 0.04, 0.20],
    rightElbow: opts.elbowsOnTable ? [0.25, 0.19, 0.18] : [0.23, 0.22, 0.05],
    face: { expr: opts.expr ?? "deadpan", blink: blinkAt(opts.t ?? 0, opts.seed ?? 2), talk: opts.talk ?? "none" },
  };
}

/** Explosive comedic shock / rage pose (arms flung wide, bent knees, huge expression!). */
export function poseDrama(kind: "shock" | "rage" | "celebrate", t = 0, seed = 1): CharacterPose {
  const shake = kind === "rage" ? Math.sin(t * 48) * 0.025 : 0;
  if (kind === "rage") {
    return {
      bobY: -0.05 + Math.abs(shake) * 0.5,
      torsoLeanX: 0.14,
      torsoLeanZ: shake * 2,
      headPitch: 0.08,
      leftHand: [-0.34, 0.46, 0.16], leftElbow: [-0.31, 0.26, 0.02],
      rightHand: [0.34, 0.46, 0.16], rightElbow: [0.31, 0.26, 0.02],
      leftFoot: [-0.17, 0, 0.04], leftKnee: [-0.18, 0.34, 0.08],
      rightFoot: [0.17, 0, 0.04], rightKnee: [0.18, 0.34, 0.08],
      face: { expr: "unhinged", blink: 0 },
    };
  }
  if (kind === "shock") {
    return {
      bobY: 0.08,
      torsoLeanX: -0.12,
      headPitch: -0.06,
      leftHand: [-0.30, 0.50, 0.18], leftElbow: [-0.28, 0.28, 0.07],
      rightHand: [0.30, 0.50, 0.18], rightElbow: [0.28, 0.28, 0.07],
      leftFoot: [-0.13, 0.05, 0.05], rightFoot: [0.13, 0.05, 0.05],
      face: { expr: "shock", blink: 0, sweat: true },
    };
  }
  return {
    bobY: Math.abs(Math.sin(t * 9)) * 0.10,
    torsoLeanX: -0.05,
    leftHand: [-0.26, 0.66, 0.10], leftElbow: [-0.28, 0.42, 0.04],
    rightHand: [0.26, 0.66, 0.10], rightElbow: [0.28, 0.42, 0.04],
    face: { expr: "laugh", blink: 0 },
  };
}
