import {auditCameraKeys, type CameraKey, type CameraKick, type V3} from "../../lib/camera";

export const FPS = 30;
export const VOICE_START = 2;
export const FRAMES = 1880; // 62.67 s — locked 1:1 with mastered audio

export type Zone = "studio" | "rival" | "shop" | "catskills";

// Exact story timestamps (seconds, synced 1:1 to locked voice/words.json + VOICE_START/FPS)
export const T_HOOK_INK_START = 0.25;
export const T_HOOK_INK_DONE = 3.25;
export const T_ASSISTANT_ASK = 3.80; // "His assistant stares at the tiny dot..."
export const T_SHOP_BUY = 8.70; // "You see, every time he maps a road, his biggest rival just buys his map,"
export const T_RIVAL_SWAP = 12.60; // "swaps the colors, and sells it as their own."
export const T_INIT_SCRAMBLE = 15.50; // "So he scrambles his initials into a fake name,"
export const T_DOT_ZOOM = 17.30; // zoom straight into the red crossroads dot on the map!
export const T_EMPTY_ROAD = 18.45; // "at an empty dirt crossroads, and prints it..."
export const T_YEARS_LATER = 24.30; // "Years later, he opens his rival's brand-new map,"
export const T_FREEZE = 27.42; // "and freezes."
export const T_MARCH_OFFICE = 31.80; // "He marches into his rival's office,"
export const T_MAP_SLAM = 33.62; // "slams both maps down,"
export const T_GOTCHA = 36.05; // "Gotcha. That town doesn't exist. I made it up."
export const T_RIVAL_CALM = 39.10; // "His rival doesn't panic. Doesn't even blink."
export const T_PROVE_IT = 44.22; // "Prove it."
export const T_DRIVE_OUT = 45.00; // "So he drives out to that empty crossroads,"
export const T_STEP_OUT = 47.25; // "steps out of his car,"
export const T_LOOK_UP = 48.52; // "and looks up."
export const T_STORE_REVEAL = 51.60; // "general store, with his exact fake name..."
export const T_OWNER_STORY = 55.50; // "Someone had followed his map..."
export const T_WELCOME_BUTTON = 59.58; // "The owner just waves from the porch: Welcome to town."

// 4 completely isolated zones (zero ground-plane overlap!)
export const STUDIO_X = -48; // Cozy 1930s Timber Drafting Loft
export const RIVAL_X = 0; // Sleek 1950s Glass-Tower Corporate Office
export const SHOP_X = 48; // Outdoor Corner Newsstand / Map Shop
export const CATSKILLS_X = 160; // Lush Painterly Catskills Crossroads

type Waypoint = readonly [seconds: number, pos: V3, look: V3, fov: number];
export type Shot = {
  id: string;
  start: number;
  zone: Zone;
  keys: CameraKey[];
  cut?: boolean;
};

function shot(id: string, zone: Zone, points: readonly Waypoint[], cut = false): Shot {
  const keys = points.map(([seconds, pos, look, fov]) => ({
    f: Math.round(seconds * FPS),
    pos,
    look,
    fov,
    creep: 0.015,
  }));
  return {id, start: keys[0].f, zone, keys, cut};
}

export const SHOTS: Shot[] = [
  // Shot 1a (0.00–3.65 s): Cozy 1930s Timber Drafting Loft — Mapmaker stands at FRONT-LEFT of table so map is RIGHT-SIDE-UP to HIM & camera!
  shot("hook_drafting", "studio", [
    [0.00, [STUDIO_X + 0.56, 1.66, 2.26], [STUDIO_X - 0.18, 1.08, 0.04], 47],
    [2.10, [STUDIO_X + 0.48, 1.60, 2.08], [STUDIO_X - 0.14, 1.04, 0.02], 46],
    [3.65, [STUDIO_X + 0.40, 1.56, 1.94], [STUDIO_X - 0.10, 1.02, 0.02], 45],
  ]),

  // Shot 1b (3.65–8.70 s, HARD CUT): Big framed Wall Survey Map — baffled Assistant holds a brass magnifying glass
  // over the tiny crimson "AGLOE" dot, and camera zooms right into the magnified dot as they exclaim!
  shot(
    "assistant_wall_dot",
    "studio",
    [
      [3.65, [STUDIO_X + 0.36, 1.46, -0.42], [STUDIO_X + 0.32, 1.44, -2.50], 45],
      [5.75, [STUDIO_X + 0.28, 1.44, -0.82], [STUDIO_X + 0.28, 1.43, -2.50], 39],
      [7.35, [STUDIO_X + 0.20, 1.42, -1.22], [STUDIO_X + 0.22, 1.41, -2.50], 30], // Zoom right in on the magnified dot as assistant exclaims!
      [8.70, [STUDIO_X + 0.18, 1.42, -1.32], [STUDIO_X + 0.21, 1.41, -2.50], 28],
    ],
    true,
  ),

  // Shot 2a (8.70–12.60 s, dissolve): Cozy 1950s Esso Service-Station / Corner Shop Counter (Rick's 18_VKsamN3Fk4U / 16_DEe0iKH4KIw style)!
  // Intimate 3/4 counter sweep with soft background DOF: Rival slides cash across Formica counter & snatches crisp Esso map!
  shot("rival_buys_map", "shop", [
    [8.70, [SHOP_X - 0.86, 1.50, 3.05], [SHOP_X - 0.02, 1.24, -0.08], 46],
    [10.80, [SHOP_X - 0.56, 1.46, 2.78], [SHOP_X - 0.04, 1.22, -0.06], 45],
    [12.60, [SHOP_X - 0.36, 1.44, 2.64], [SHOP_X - 0.04, 1.20, -0.04], 44],
  ]),

  // Shot 2b (12.60–15.50 s, dissolve): Rival's Sleek 1950s Glass-Tower Office!
  // Rival stands at FRONT-LEFT of executive desk so map is RIGHT-SIDE-UP to him & camera as he rolls teal paint across it!
  shot("rival_swaps_colors", "rival", [
    [12.60, [RIVAL_X + 0.62, 1.66, 2.42], [RIVAL_X - 0.18, 1.12, 0.06], 47],
    [14.15, [RIVAL_X + 0.50, 1.68, 2.58], [RIVAL_X - 0.14, 1.18, 0.04], 47],
    [15.50, [RIVAL_X + 0.42, 1.70, 2.70], [RIVAL_X - 0.12, 1.22, 0.02], 47],
  ]),

  // Shot 3 (15.50–18.45 s, dissolve): Timber Loft — "INITIALS: O.G.L. -> AGLOE" -> CINEMATIC ZOOM STRAIGHT INTO THE RED DOT!
  shot("initials_dot_zoom", "studio", [
    [15.50, [STUDIO_X + 0.56, 1.66, 2.26], [STUDIO_X - 0.16, 1.06, 0.04], 47],
    [17.15, [STUDIO_X + 0.30, 1.42, 1.26], [STUDIO_X - 0.02, 0.92, -0.02], 40],
    [18.45, [STUDIO_X + 0.00, 1.08, 0.36], [STUDIO_X - 0.02, 0.87, -0.02], 22], // Dive right into the red crossroads dot!
  ]),

  // Shot 4 (18.45–24.30 s, dissolve): Emerge from the red dot into the lush, varied-tree, cloud-backed Catskills Dirt Crossroads!
  shot("empty_crossroads", "catskills", [
    [18.45, [CATSKILLS_X - 5.8, 5.4, 12.0], [CATSKILLS_X - 0.2, 1.3, -0.6], 48],
    [21.40, [CATSKILLS_X - 2.4, 2.35, 7.5], [CATSKILLS_X - 0.4, 1.35, -0.9], 46],
    [24.30, [CATSKILLS_X + 0.8, 3.65, 9.4], [CATSKILLS_X - 0.4, 1.45, -1.2], 47],
  ]),

  // Shot 5 (24.30–31.80 s, dissolve): Timber Loft — Mapmaker stands at FRONT-LEFT holding real-optics brass magnifying glass right-side-up over Rand McNally map!
  shot("spots_it", "studio", [
    [24.30, [STUDIO_X + 0.60, 1.68, 2.48], [STUDIO_X - 0.24, 1.08, 0.04], 47],
    [27.20, [STUDIO_X + 0.50, 1.62, 2.24], [STUDIO_X - 0.18, 1.04, 0.04], 45],
    [29.50, [STUDIO_X + 0.46, 1.60, 2.18], [STUDIO_X - 0.18, 1.04, 0.04], 45],
    [31.80, [STUDIO_X + 0.54, 1.66, 2.46], [STUDIO_X - 0.22, 1.16, 0.08], 46],
  ]),

  // Shot 6 (31.80–45.00 s, HARD CUT): Rival's Sleek Glass-Tower Skyscraper Office!
  // Full mapmaker strides in & slams both maps -> tightens smoothly onto unblinking Rival in front of Manhattan skyline saying "Prove it."!
  shot(
    "confrontation_prove_it",
    "rival",
    [
      [31.80, [RIVAL_X - 0.42, 1.74, 3.68], [RIVAL_X - 0.14, 1.24, 0.02], 48],
      [35.80, [RIVAL_X - 0.46, 1.70, 3.38], [RIVAL_X - 0.14, 1.22, -0.02], 47],
      [39.20, [RIVAL_X + 0.52, 1.66, 2.38], [RIVAL_X + 0.08, 1.34, -0.58], 44],
      [42.40, [RIVAL_X + 0.34, 1.62, 1.88], [RIVAL_X + 0.08, 1.38, -0.68], 41],
      [45.00, [RIVAL_X + 0.28, 1.62, 1.76], [RIVAL_X + 0.08, 1.40, -0.72], 40],
    ],
    true,
  ),

  // Shot 7 (45.00–55.50 s, dissolve): Catskills Crossroads Climax — Drive up -> Step out -> Look UP -> "AGLOE GENERAL STORE"!
  shot("drive_and_store_reveal", "catskills", [
    [45.00, [CATSKILLS_X - 4.4, 1.56, 6.25], [CATSKILLS_X - 3.6, 1.05, 2.60], 44],
    [47.25, [CATSKILLS_X - 2.25, 1.52, 5.55], [CATSKILLS_X - 0.65, 1.18, 2.15], 44],
    [48.90, [CATSKILLS_X - 0.20, 1.72, 7.35], [CATSKILLS_X + 1.80, 2.25, -1.00], 48],
    [51.40, [CATSKILLS_X + 2.25, 2.44, 10.55], [CATSKILLS_X + 3.00, 2.76, -2.25], 50],
    [55.50, [CATSKILLS_X + 2.45, 2.58, 11.15], [CATSKILLS_X + 3.05, 2.88, -2.35], 50],
  ]),

  // Shot 8 (55.50–59.58 s, dissolve): Smiling shopkeeper holding mapmaker's Esso map beside his pickup!
  shot("owner_map_insert", "catskills", [
    [55.50, [CATSKILLS_X - 0.15, 1.68, 4.55], [CATSKILLS_X - 1.15, 1.20, 1.30], 46],
    [57.80, [CATSKILLS_X + 0.35, 1.72, 4.35], [CATSKILLS_X - 0.95, 1.22, 1.15], 46],
    [59.58, [CATSKILLS_X + 0.65, 1.76, 4.45], [CATSKILLS_X - 0.80, 1.24, 1.05], 46],
  ]),

  // Shot 9 (59.58–62.67 s, HARD CUT): Crisp comedic button ("Welcome to town.") beneath full "AGLOE GENERAL STORE"!
  shot(
    "welcome_button",
    "catskills",
    [
      [59.58, [CATSKILLS_X + 2.25, 2.44, 10.55], [CATSKILLS_X + 3.00, 2.76, -2.25], 50],
      [61.35, [CATSKILLS_X + 2.42, 2.52, 10.10], [CATSKILLS_X + 3.10, 2.72, -2.25], 49],
      [62.67, [CATSKILLS_X + 2.48, 2.54, 9.95], [CATSKILLS_X + 3.12, 2.72, -2.25], 48],
    ],
    true,
  ),
];

export const CAM_KICKS: CameraKick[] = [
  {f: Math.round(T_FREEZE * FPS), amp: 0.044, rollDeg: -1.8},
  {f: Math.round(T_MAP_SLAM * FPS), amp: 0.092, rollDeg: 3.2},
  {f: Math.round(T_STORE_REVEAL * FPS), amp: 0.058, rollDeg: -1.9},
  {f: Math.round(T_WELCOME_BUTTON * FPS), amp: 0.032, rollDeg: 1.2},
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
