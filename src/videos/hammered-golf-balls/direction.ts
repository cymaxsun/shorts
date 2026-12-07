import {auditCameraKeys, type CameraKey, type CameraKick, type V3} from "../../lib/camera";

export const FPS = 30;
export const VOICE_START = 2;
export const FRAMES = 1905; // 63.50 s — tight hard cut right at the splash crest & final word "sea."

export type Location = "world";

// Exact story timestamps (seconds, synced to ElevenLabs words.json + VOICE_START offset)
export const T_HAMMER_1 = 0.65;
export const T_HAMMER_2 = 1.65;
export const T_HAMMER_3 = 2.68;
export const T_HAMMER_4 = 14.85;
export const T_HAMMER_5 = 15.85;
export const T_CHALL_LAUNCH = 30.02;
export const T_RIVAL_LAUNCH = 36.78;
export const T_CROWD_ROAR = 40.55;
export const T_AIR_SMOOTH = 42.45;
export const T_AIR_HAMMERED = 48.68;
export const T_GREEN_SHOT = 53.40;
export const T_GREEN_LAND = 55.65;
export const T_SPLASH_SHOT = 58.35;
export const T_SPLASH_HIT = 62.96;

type Waypoint = readonly [seconds: number, pos: V3, look: V3, fov: number];
export type Shot = {
  id: string;
  start: number;
  location: Location;
  keys: CameraKey[];
  cut?: boolean;
};

function shot(id: string, points: readonly Waypoint[], cut = false): Shot {
  const keys = points.map(([seconds, pos, look, fov]) => ({
    f: Math.round(seconds * FPS),
    pos,
    look,
    fov,
    creep: 0.018,
  }));
  return {id, start: keys[0].f, location: "world", keys, cut};
}

// Deterministic midair ball positions shared 1:1 between camera & world so the hero ball NEVER drifts out of frame!
export function smoothMidairPos(time: number): V3 {
  const u = Math.max(0, Math.min(1, (time - T_AIR_SMOOTH) / (T_AIR_HAMMERED - T_AIR_SMOOTH)));
  const x = 25.5 + u * 5.2;
  const y = 22.8 - u * 1.1;
  return [x, y, 0.9];
}

export function hammeredMidairPos(time: number): V3 {
  const u = Math.max(0, Math.min(1, (time - T_AIR_HAMMERED) / (T_GREEN_SHOT - T_AIR_HAMMERED)));
  const x = 32.0 + u * 12.5;
  const y = 24.4 + Math.sin(u * Math.PI) * 1.1 - u * 0.4;
  return [x, y, -0.5];
}

export const SHOTS: Shot[] = [
  // ONE CONTINUOUS 29.45-SECOND 3D ONE-TAKE (ZERO CUTS from shed -> sea cliff -> rival -> shed entrance -> caddy -> cliff tee!):
  // - 0:00–4.3 s: Inside the Golf Shed (3/4 angle showing Challenger's full head + forward-facing perpendicular hammer denting the ball!)
  // - 4.3–10.0 s: Glides smoothly OUT through the open shed doorway past the HOLE 18 sign and high over the 200-yard sea cliff toward the far green!
  // - 10.0–14.3 s: Swoops continuously back from the cliff onto the cobblestone terrace framing Rival flashing his mirror-smooth ball!
  // - 14.3–22.0 s: Tracks Rival walking straight across the plaza up to the OPEN SHED ENTRANCE (looking IN from outside at Challenger still hammering the exact same bench!)
  // - 22.0–29.45 s: Tracks Challenger walking out of the shed past Caddy (pushing the offered ball away!) all the way to the cliffside tee!
  shot("opening_onetake", [
    // Inside shed: wide-enough 3/4 view framing BOTH Challenger's full head AND the entire forward-pointing hammer + golf ball!
    [0.00, [-8.86, 15.36, 4.22], [-8.16, 15.10, 5.62], 46],
    [1.80, [-8.82, 15.38, 4.08], [-8.14, 15.12, 5.58], 46],
    [3.40, [-8.65, 15.46, 3.55], [-8.05, 15.16, 5.45], 46],
    // Pull straight out through open north shed entrance -> swing east past HOLE 18 sign
    [4.85, [-7.20, 15.72, 1.45], [-2.80, 15.35, -3.60], 46],
    [6.35, [-1.80, 17.60, -2.20], [18.00, 14.20, -1.00], 50],
    // High over sea cliff showing 200-yard ocean carry & far green + red flag
    [8.80, [14.50, 22.60, -6.20], [64.00, 14.60, -0.35], 44],
    [10.20, [11.50, 21.40, -5.20], [42.00, 14.80, -0.80], 45],
    // Continuous swoop back onto cobblestone clubhouse terrace -> Rival flashing gleaming smooth ball!
    [11.85, [-4.80, 15.48, 1.35], [-8.40, 15.16, -1.25], 43],
    [13.80, [-5.35, 15.44, 1.40], [-7.85, 15.18, -0.15], 43],
    // Track Rival right up to the OPEN SHED ENTRANCE — close, unobstructed 2-shot: Rival (screen left) laughing & mocking Challenger hammering inside (screen right)!
    [15.40, [-7.25, 15.28, 2.55], [-7.72, 15.14, 5.45], 50],
    [17.40, [-7.25, 15.28, 2.55], [-7.72, 15.14, 5.45], 50],
    [19.60, [-7.28, 15.28, 2.50], [-7.70, 15.15, 5.42], 49],
    [21.95, [-7.10, 15.32, 2.35], [-7.65, 15.15, 5.25], 49],
    // Smoothly track Challenger rounding the east end of the workbench and stepping out the open doorway!
    [22.75, [-5.65, 15.36, 2.55], [-6.78, 15.14, 4.60], 47],
    // Challenger steps out of shed carrying hammered ball -> Caddy runs up pleading -> Challenger pushes offered ball away -> walks to cliff tee & places ball!
    [23.75, [-4.35, 15.38, 3.25], [-5.80, 15.10, 0.85], 44],
    [25.55, [-3.35, 15.38, 3.15], [-4.80, 15.08, 0.45], 44],
    [27.40, [-0.30, 15.34, 2.75], [0.40, 15.04, -0.65], 45],
    [28.50, [0.35, 14.94, 1.48], [1.52, 14.56, -0.82], 44],
    [29.45, [0.72, 14.62, 0.76], [1.55, 14.22, -0.75], 40],
  ]),

  // Shot 2 (29.45–32.35 s, HARD CUT): Centered side-on tee framing holding FULL 2-handed address -> backswing -> impact -> high follow-through BEFORE tracking the ball!
  shot(
    "challenger_swing",
    [
      [29.45, [1.35, 15.22, 2.55], [1.52, 15.02, -0.85], 47],
      [30.55, [1.45, 15.26, 2.65], [1.75, 15.12, -0.82], 47],
      [32.35, [3.8, 17.6, 4.4], [22.8, 22.8, -0.65], 48],
    ],
    true,
  ),

  // Shot 3 (32.35–40.55 s): Centered side-on Rival tee framing — holds ball -> bends to place on tee -> FULL 2-handed smash -> faster overtake!
  shot("rival_smash", [
    [32.35, [1.32, 15.24, 4.15], [1.52, 15.02, 0.85], 47],
    [35.80, [1.32, 15.24, 4.15], [1.52, 15.02, 0.85], 47],
    [37.35, [1.48, 15.30, 4.25], [2.15, 15.18, 0.88], 47],
    [40.55, [4.8, 17.8, 5.8], [26.5, 21.8, 0.3], 49],
  ]),

  // Shot 4 (40.55–42.45 s, HARD CUT): Clear unobstructed plaza view of all 7 cheering spectators in front of the yellow cottage & pines!
  shot(
    "crowd_roar",
    [
      [40.55, [-4.3, 15.46, -2.35], [-4.3, 15.22, -6.9], 49],
      [42.45, [-4.3, 15.52, -2.95], [-4.3, 15.28, -6.9], 47],
    ],
    true,
  ),

  // Shot 5 (42.45–48.68 s): Live midair over sparkling ocean — CAMERA LOCKED 1:1 to smooth ball showing wide peeling wake + open parachute canopy!
  shot("sky_smooth", [
    [42.45, [25.25, 23.38, 3.45], [25.18, 22.74, 0.9], 38],
    [45.56, [27.85, 22.83, 3.45], [27.78, 22.19, 0.9], 38],
    [48.68, [30.45, 22.28, 3.45], [30.38, 21.64, 0.9], 38],
  ]),

  // Shot 6 (48.68–53.40 s): Live midair over sparkling ocean — CAMERA LOCKED 1:1 to hammered ball showing tight hugging air collapsing the wake in half!
  shot("sky_hammered", [
    [48.68, [31.78, 24.95, 2.05], [31.68, 24.36, -0.5], 38],
    [51.04, [38.03, 25.85, 2.05], [37.93, 25.26, -0.5], 38],
    [53.40, [44.28, 24.55, 2.05], [44.18, 23.96, -0.5], 38],
  ]),

  // Shot 7 (53.40–58.35 s): Far cliff green — ball immediately clears sculpted cliff edge, bounces twice, rolls softly ABOVE 70.3% captions with FULL red "18" flag!
  shot("green_landing", [
    [53.40, [56.2, 18.6, 8.2], [58.5, 17.6, -0.4], 46],
    [55.65, [61.2, 16.5, 6.8], [65.2, 14.65, -0.4], 45],
    [57.20, [63.5, 15.85, 5.6], [66.95, 14.62, -0.35], 45],
    [58.35, [64.0, 15.72, 5.2], [67.05, 14.60, -0.35], 44],
  ]),

  // Shot 8 (58.35–63.50 s, HARD CUT): Open sea climax! Smooth ball stalls, wobbles halfway out, plunges into sea -> splash cleanly framed ABOVE 70.3% captions!
  shot(
    "sea_splash",
    [
      [58.35, [37.6, 17.8, 9.2], [32.8, 17.2, 0.95], 44],
      [60.65, [39.2, 13.8, 10.2], [34.8, 12.6, 0.95], 45],
      [62.25, [40.4, 7.4, 11.4], [35.6, 3.6, 0.95], 46],
      [63.50, [40.8, 5.0, 12.2], [35.8, 0.72, 0.95], 47],
    ],
    true,
  ),
];

export const CAM_KICKS: CameraKick[] = [
  {f: Math.round(T_HAMMER_1 * FPS), amp: 0.032, rollDeg: 1.6},
  {f: Math.round(T_HAMMER_2 * FPS), amp: 0.028, rollDeg: -1.4},
  {f: Math.round(T_HAMMER_3 * FPS), amp: 0.026, rollDeg: 1.2},
  {f: Math.round(T_HAMMER_4 * FPS), amp: 0.024, rollDeg: 1.1},
  {f: Math.round(T_HAMMER_5 * FPS), amp: 0.024, rollDeg: -1.1},
  {f: Math.round(T_CHALL_LAUNCH * FPS), amp: 0.055, rollDeg: 2.2},
  {f: Math.round(T_RIVAL_LAUNCH * FPS), amp: 0.082, rollDeg: -3.2},
  {f: Math.round(T_SPLASH_HIT * FPS), amp: 0.095, rollDeg: 3.0},
];

export const cameraWarnings = SHOTS.flatMap(({keys}) => auditCameraKeys(keys, FPS, "spline"));

export function picturesAt(frame: number): {shot: Shot; opacity: number}[] {
  const overlap = SHOTS.findIndex(
    (next, i) => i > 0 && !next.cut && frame >= next.start - 2 && frame < next.start + 2,
  );
  if (overlap > 0) {
    return [
      {shot: SHOTS[overlap - 1], opacity: 1},
      {shot: SHOTS[overlap], opacity: (frame - SHOTS[overlap].start + 3) / 5},
    ];
  }
  return [{shot: [...SHOTS].reverse().find((next) => frame >= next.start) ?? SHOTS[0], opacity: 1}];
}
