// Face rig presets and helpers. A named face is only a starting point: `acting.ts` layers patches, per-character
// quirks, per-beat variation, gaze darts and springy transitions on top, so two characters never wear the
// identical drawing and the same character never repeats one exactly.
import type { BrowState, FacePatch, FaceState, StickExpr } from "./types";

export const NEUTRAL_FACE: FaceState = {
  eye: "dot", eyeSize: 1, pupil: 1, gaze: [0, 0], lid: [0, 0], lowLid: [0, 0],
  brow: [{ y: 0, tilt: 0, arch: 0 }, { y: 0, tilt: 0, arch: 0 }],
  mouth: { shape: "line", w: 1, open: 0, corner: [0, 0], shift: 0, tongue: 0 },
  sweat: 0, tears: 0, blush: 0, bags: 0, vein: 0, gloom: 0,
};

export type FaceName =
  | StickExpr
  | "blank" | "unimpressed" | "smug" | "cheeky" | "alarmed" | "worried" | "scared" | "grimace"
  | "crying_laugh" | "suspicious" | "sneer" | "pleading" | "exhausted" | "proud" | "disgust"
  | "focused" | "sheepish" | "mocking" | "sad" | "thinking" | "scheming" | "impressed" | "strain";

const both = (b: Partial<BrowState>): FacePatch => ({ brows: b });

/** Starting faces. Brow units are face units (1/100 head width); `tilt` + = inner ends down (angry). */
export const FACES: Record<FaceName, FacePatch> = {
  // ---- the 18 legacy expressions, rebuilt on the rig ----
  deadpan:    { lid: [0.45, 0.45], ...both({ y: 0, tilt: 0.5 }), mouth: { w: 0.9 } },
  smile:      { ...both({ y: 2.5, tilt: -0.3, arch: 1 }), mouth: { w: 1.1, corner: [0.7, 0.7] } },
  grin:       { ...both({ y: 3, arch: 1 }), mouth: { shape: "teeth", open: 0.5, w: 1.25, corner: [0.8, 0.8] } },
  teeth_grin: { eye: "happy", ...both({ y: 4 }), mouth: { shape: "teeth", open: 0.55, w: 1.1, corner: [0.5, 0.5] } },
  happy:      { eye: "happy", ...both({ y: 3.5, arch: 1 }), mouth: { w: 1.4, corner: [1, 1] } },
  laugh:      { eye: "squeeze", ...both({ y: 4.5 }), mouth: { shape: "open", open: 0.9, w: 1.3, corner: [0.9, 0.9], tongue: 0.6 } },
  smirk:      { eye: "white", lid: [0.35, 0.35], gaze: [0.5, 0], brow: [{ y: 5 }, { y: -0.5, tilt: 1.5 }],
                mouth: { w: 0.9, corner: [-0.2, 0.9], shift: 2 } },
  skeptical:  { eye: "white", lid: [0.3, 0.3], gaze: [0.4, 0], brow: [{ y: 5, tilt: -1 }, { y: -1.5, tilt: 1.5 }],
                mouth: { corner: [-0.4, 0.3], shift: 1.5 } },
  awkward:    { eye: "white", eyeSize: 0.95, gaze: [0.6, 0], ...both({ y: 1, tilt: -4 }),
                mouth: { shape: "teeth", open: 0.45, w: 1.05 }, sweat: 1 },
  stern:      { lid: [0.45, 0.45], ...both({ y: -1, tilt: 4 }), mouth: { w: 1.1, corner: [-0.8, -0.8] } },
  angry:      { lid: [0.4, 0.4], ...both({ y: -2, tilt: 5.5 }), mouth: { shape: "teeth", open: 0.4, corner: [-0.6, -0.6] }, vein: 0.8 },
  shock:      { eye: "white", eyeSize: 1.35, pupil: 0.85, ...both({ y: 8, arch: 2 }), mouth: { shape: "o", open: 1, w: 0.9 } },
  nervous:    { eye: "white", eyeSize: 1.1, pupil: 0.9, ...both({ y: 1, tilt: -4.5 }), mouth: { shape: "wave" }, sweat: 1 },
  unhinged:   { eye: "white", eyeSize: 1.25, pupil: 0.75, ...both({ tilt: 5 }), mouth: { shape: "teeth", open: 0.55, w: 1.2 }, gloom: 1, vein: 1 },
  determined: { ...both({ y: -1, tilt: 3 }), mouth: { corner: [-0.1, 0.5], shift: 1 } },
  dazed:      { eye: "spiral", ...both({ tilt: -2.5 }), mouth: { shape: "wave" } },
  pained:     { eye: "squeeze", ...both({ y: 1, tilt: -4 }), mouth: { shape: "teeth", open: 0.45, corner: [-0.5, -0.5] }, sweat: 1 },
  whisper:    { lid: [1, 0.45], ...both({ y: -1 }), mouth: { shape: "o", open: 0.35, w: 0.5 } },
  // ---- new faces from the Rick's Clips / WinkLore audit ----
  blank:        { mouth: { w: 0.7 } },
  unimpressed:  { eye: "white", eyeSize: 0.95, lid: [0.55, 0.55], gaze: [0, 0.2], ...both({ y: -1, arch: -0.5 }),
                  mouth: { w: 0.8, corner: [-0.5, -0.5] } },
  smug:         { eye: "white", lid: [0.45, 0.45], lowLid: [0.35, 0.35], brow: [{ y: 4 }, { y: 0, tilt: 1 }],
                  mouth: { corner: [0.1, 0.85], shift: 2.5 } },
  cheeky:       { eye: "white", lid: [0.45, 0.45], lowLid: [0.3, 0.3], brow: [{ y: 4, tilt: 1 }, { y: 0, tilt: 2 }],
                  mouth: { w: 0.8, corner: [0.1, 0.6], shift: 2, tongue: 0.85 } },
  alarmed:      { eye: "white", eyeSize: 1.25, pupil: 0.8, ...both({ y: 6, tilt: -1.5, arch: 1.5 }),
                  mouth: { shape: "open", open: 0.45, w: 0.9, corner: [-0.3, -0.3] } },
  worried:      { eye: "white", eyeSize: 1.05, ...both({ y: 2, tilt: -4 }), mouth: { w: 0.8, corner: [-0.5, -0.5] }, sweat: 0.6 },
  scared:       { eye: "white", eyeSize: 1.3, pupil: 0.7, ...both({ y: 6, tilt: -4 }),
                  mouth: { shape: "teeth", open: 0.5, corner: [-0.8, -0.8] }, sweat: 1 },
  grimace:      { eye: "white", eyeSize: 1.1, pupil: 0.8, ...both({ y: 3, tilt: -3 }),
                  mouth: { shape: "teeth", open: 0.55, w: 1.3, corner: [-0.6, -0.6] }, sweat: 1 },
  crying_laugh: { eye: "squeeze", ...both({ y: 3, tilt: -2 }), mouth: { shape: "open", open: 0.95, w: 1.35, corner: [0.9, 0.9], tongue: 0.6 }, tears: 1 },
  suspicious:   { eye: "white", lid: [0.5, 0.5], gaze: [0.7, 0], brow: [{ y: -1, tilt: 3 }, { y: 3, tilt: -0.5 }],
                  mouth: { w: 0.7, corner: [-0.3, -0.1], shift: 2 } },
  sneer:        { lid: [0.35, 0.35], lowLid: [0.2, 0.2], brow: [{ y: -1, tilt: 4 }, { y: 3, tilt: 2 }],
                  mouth: { shape: "teeth", open: 0.25, w: 0.8, corner: [-0.5, 0.6], shift: 3 } },
  pleading:     { eye: "white", eyeSize: 1.2, pupil: 1.35, ...both({ y: 3, tilt: -5, arch: 1 }), mouth: { shape: "wave", w: 0.7 } },
  exhausted:    { eye: "white", lid: [0.6, 0.6], gaze: [0, 0.3], ...both({ y: -1, tilt: -1.5 }), mouth: { w: 0.8, corner: [-0.3, -0.3] }, bags: 1 },
  proud:        { eye: "happy", ...both({ y: 4 }), mouth: { w: 1.1, corner: [0.7, 0.7] } },
  disgust:      { lid: [0.3, 0.5], lowLid: [0.3, 0.5], brow: [{ y: -1, tilt: 4 }, { y: 2 }],
                  mouth: { w: 0.9, corner: [-0.8, -0.3], shift: -2 } },
  focused:      { lid: [0.3, 0.3], ...both({ y: -1, tilt: 3 }), mouth: { w: 0.6, shift: 3, tongue: 0.45 } },
  sheepish:     { eye: "happy", ...both({ tilt: -3 }), mouth: { shape: "teeth", open: 0.3, w: 0.9, corner: [0.3, 0.3] }, blush: 0.8, sweat: 0.6 },
  mocking:      { eye: "white", lid: [0.45, 0.45], lowLid: [0.25, 0.25], brow: [{ y: 6, arch: 2 }, { y: 1 }],
                  mouth: { shape: "open", open: 0.5, w: 1.1, corner: [0.5, 0.9], shift: 1.5 } },
  sad:          { eyeSize: 0.9, gaze: [0, 0.4], ...both({ y: 1, tilt: -4 }), mouth: { w: 0.8, corner: [-0.8, -0.8] } },
  thinking:     { eye: "white", gaze: [0.5, -0.7], brow: [{ y: 4 }, { y: -1, tilt: 1 }], mouth: { w: 0.5, corner: [-0.2, 0.1], shift: 3 } },
  scheming:     { eye: "white", lid: [0.4, 0.4], lowLid: [0.4, 0.4], ...both({ y: -1, tilt: 4 }),
                  mouth: { shape: "teeth", open: 0.45, w: 1.2, corner: [0.8, 0.8] } },
  impressed:    { eye: "white", eyeSize: 1.1, ...both({ y: 5, arch: 1 }), mouth: { shape: "o", open: 0.3, w: 0.7 } },
  strain:       { eye: "squeeze", ...both({ y: -1, tilt: 4 }), mouth: { shape: "teeth", open: 0.5, w: 1.2, corner: [-0.4, -0.4] }, sweat: 0.7 },
};

const cloneFace = (f: FaceState): FaceState => ({
  ...f, gaze: [...f.gaze], lid: [...f.lid], lowLid: [...f.lowLid],
  brow: [{ ...f.brow[0] }, { ...f.brow[1] }], mouth: { ...f.mouth, corner: [...f.mouth.corner] },
});

/** Patch a face (nested objects merge; `brows` applies to both sides before per-side `brow`). */
export function patchFace(base: FaceState, patch: FacePatch | undefined): FaceState {
  const f = cloneFace(base);
  if (!patch) return f;
  const { brow, brows, mouth, ...rest } = patch;
  Object.assign(f, rest);
  if (rest.gaze) f.gaze = [...rest.gaze];
  if (rest.lid) f.lid = [...rest.lid];
  if (rest.lowLid) f.lowLid = [...rest.lowLid];
  if (brows) f.brow = [{ ...f.brow[0], ...brows }, { ...f.brow[1], ...brows }];
  if (brow) f.brow = [{ ...f.brow[0], ...(brow[0] ?? {}) }, { ...f.brow[1], ...(brow[1] ?? {}) }];
  if (mouth) f.mouth = { ...f.mouth, ...mouth, corner: mouth.corner ? [...mouth.corner] : f.mouth.corner };
  return f;
}

/** A named face from neutral, or a patch on top of `prev`. */
export function resolveFace(face: FaceName | FacePatch | undefined, prev: FaceState = NEUTRAL_FACE): FaceState {
  if (face === undefined) return cloneFace(prev);
  if (typeof face === "string") return patchFace(NEUTRAL_FACE, FACES[face] ?? {});
  return patchFace(prev, face);
}

const hash = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const sym = (i: number, s: number) => hash(i, s) * 2 - 1;

/** Per-character quirks (deterministic from the spec seed): brow height and asymmetry, mouth width and lean. */
export function quirkFace(f: FaceState, seed: number): FaceState {
  const q = cloneFace(f);
  const browBias = sym(seed, 1) * 1.0, browAsym = sym(seed, 2) * 1.1;
  q.brow[0].y += browBias + browAsym * 0.5;
  q.brow[1].y += browBias - browAsym * 0.5;
  q.mouth.w *= 1 + sym(seed, 3) * 0.08;
  q.mouth.shift += sym(seed, 4) * 1.2;
  const side = hash(seed, 5) < 0.5 ? 0 : 1; // this character's crooked side
  q.mouth.corner[side] += 0.12;
  q.eyeSize *= 1 + sym(seed, 6) * 0.06;
  return q;
}

/** Small per-beat variation so a repeated face never repeats the drawing exactly. */
export function jitterFace(f: FaceState, key: number): FaceState {
  const j = cloneFace(f);
  j.brow[0].y += sym(key, 11) * 0.7;
  j.brow[1].y += sym(key, 12) * 0.7;
  j.brow[0].tilt += sym(key, 13) * 0.4;
  j.brow[1].tilt += sym(key, 14) * 0.4;
  j.mouth.corner = [j.mouth.corner[0] + sym(key, 15) * 0.08, j.mouth.corner[1] + sym(key, 16) * 0.08];
  j.gaze = [j.gaze[0] + sym(key, 17) * 0.08, j.gaze[1] + sym(key, 18) * 0.05];
  return j;
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp2 = (a: [number, number], b: [number, number], k: number): [number, number] => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

/** Numeric blend from `a` to `b` (k may overshoot past 1). Discrete parts (eye style, mouth shape) come from `b`. */
export function mixFace(a: FaceState, b: FaceState, k: number): FaceState {
  if (k >= 1 && k <= 1.0001) return cloneFace(b);
  // When the mouth shape or eye style changes, the old numbers mean something else: snap those parts.
  const sameMouth = a.mouth.shape === b.mouth.shape;
  const sameEye = a.eye === b.eye;
  const m = (x: number, y: number) => lerp(x, y, k);
  return {
    eye: b.eye,
    eyeSize: sameEye ? m(a.eyeSize, b.eyeSize) : b.eyeSize,
    pupil: m(a.pupil, b.pupil),
    gaze: b.gaze, // eyes jump (saccades), they never glide
    lid: lerp2(a.lid, b.lid, k),
    lowLid: lerp2(a.lowLid, b.lowLid, k),
    brow: [0, 1].map((i) => ({
      y: m(a.brow[i].y, b.brow[i].y), tilt: m(a.brow[i].tilt, b.brow[i].tilt), arch: m(a.brow[i].arch, b.brow[i].arch),
    })) as [BrowState, BrowState],
    mouth: sameMouth
      ? { shape: b.mouth.shape, w: m(a.mouth.w, b.mouth.w), open: m(a.mouth.open, b.mouth.open),
          corner: lerp2(a.mouth.corner, b.mouth.corner, k), shift: m(a.mouth.shift, b.mouth.shift), tongue: m(a.mouth.tongue, b.mouth.tongue) }
      : { ...b.mouth, corner: [...b.mouth.corner] },
    sweat: b.sweat, tears: b.tears, blush: m(a.blush, b.blush), bags: m(a.bags, b.bags), vein: b.vein, gloom: m(a.gloom, b.gloom),
  };
}
