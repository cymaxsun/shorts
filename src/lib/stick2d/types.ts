// Types for the V2 2D Hand-Drawn Stick-Figure Character Engine (Rick's Clips authentic 2D-in-3D style).

/** Named body types. The first four are the original builds and draw exactly as before; the rest are
 *  starting points on the continuous `StickBody` controls (see BODY_PRESETS in draw.ts) and get a small
 *  per-seed variation so two characters of the same type never share a silhouette. */
export type StickBuild =
  | "adult" | "stout" | "tall" | "kid"
  | "slim"       // narrow pill, average height
  | "big"        // wide barrel, wider than the head, short thick legs
  | "pear"       // bottom-heavy bean
  | "broad"      // top-heavy: wide shoulders, narrow waist
  | "lanky"      // long torso, very long legs, narrow
  | "petite"     // short and narrow adult
  | "elder"      // short legs, soft low belly
  | "round_kid"; // kid with a round belly

/** Continuous body shape. Every field is optional and overrides the build's value. */
export type StickBody = {
  head?: number;   // head size multiplier (1 = build default)
  width?: number;  // torso width relative to head width (adult 0.68, big ~1.35)
  torso?: number;  // torso length in head heights (adult 1.16)
  legs?: number;   // leg length in head heights (adult 1.48, kid 1.06)
  shape?: number;  // -1 top-heavy (broad shoulders) .. 0 pill .. 1 pear (bottom-heavy)
  round?: number;  // 0 soft pill .. 1 boxy barrel
  limbs?: number;  // arm/leg stroke thickness multiplier
  hips?: number;   // hip and foot spread multiplier
  vary?: number;   // per-seed variation (default 1 for the new named builds, 0 for the original four)
};

export type StickOutfitStyle =
  | "jumpsuit"
  | "skisuit"
  | "tweed_suit"
  | "guard"
  | "office"
  | "prisoner"
  | "overalls"
  | "chef"
  | "hoodie"
  | "sweater"
  | "dress"
  | "casual";

export type StickOutfit = {
  style: StickOutfitStyle;
  primary: string;        // main jacket/shirt/jumpsuit color
  secondary?: string;     // undershirt / tie / stripe / overalls denim
  accent?: string;        // badge / buttons / belt buckle / pocket square
  label?: string;         // chest name tag text (e.g. "NEW GUY", "4417"); skisuit: start-bib number
  flagPatch?: boolean;    // tiny chest flag patch
};

export type StickHairStyle = "none" | "tuft" | "curly" | "parted" | "bob" | "bun" | "spiky";

export type StickHatStyle =
  | "none"
  | "police_cap"
  | "bowler"
  | "boater"
  | "fedora"
  | "chef_toque"
  | "baseball_cap"
  | "beanie"
  | "tophat"
  | "hardhat"
  | "ski_helmet"
  | "headlamp";

export type StickAccessory = "aviators" | "round_glasses" | "bowtie" | "bowtie_dots" | "cigar";

export type StickHeadgear = {
  hair?: StickHairStyle;
  hairColor?: string;
  hairClip?: string;
  hat?: StickHatStyle;
  hatColor?: string;
  hatBand?: string;
  accessories?: StickAccessory[];
  bowtieColor?: string;
};

export type StickExpr =
  | "deadpan"
  | "smile"
  | "grin"
  | "teeth_grin"
  | "happy"
  | "laugh"
  | "smirk"
  | "skeptical"
  | "awkward"
  | "stern"
  | "angry"
  | "shock"
  | "nervous"
  | "unhinged"
  | "determined"
  | "dazed"
  | "pained"
  | "whisper";

export type TalkViseme = "none" | "closed" | "mid" | "wide" | "o" | "teeth";
export type MustacheKind = "none" | "handlebar" | "bushy" | "stubble" | "goatee";
export type HandPropKind = "none" | "mug" | "stopwatch" | "mirror" | "cards" | "clipboard" | "phone" | "flashlight" | "wrench";

export type StickCharacterSpec = {
  seed?: number;
  build?: StickBuild;
  body?: StickBody;           // continuous overrides on top of `build`
  headColor?: string;         // Default "#fdfbfc" (crisp Rick's Clips pure white!)
  outfit: StickOutfit;
  headgear?: StickHeadgear;
  mustache?: MustacheKind;
  mustacheColor?: string;
};

export type ArmPose =
  | "rest"
  | "hip"
  | "point"
  | "wave"
  | "raise"
  | "hold_prop"
  | "shrug"
  | "table"
  | "cross"
  | "point_up"   // index finger up beside the head ("listen", "run!")
  | "chin"       // hand at the chin (thinking, smug)
  | "palm_out"   // open palm toward the camera ("stop", "wait")
  | "both_up";   // forearm up, as in a celebration or "whoa"

/** What the hand at the end of an arm is doing. "dot" is the classic ink-dot hand. */
export type HandShape = "dot" | "point" | "fist" | "palm" | "thumb";

// ---------------------------------------------------------------------------------------------
// Face rig: a face is a set of continuous controls, not a preset. `src/lib/stick2d/face.ts` builds
// these from named starting faces plus per-character quirks; `acting.ts` animates them over time.
// ---------------------------------------------------------------------------------------------
export type EyeStyle = "dot" | "white" | "happy" | "squeeze" | "spiral";
export type MouthShape = "line" | "open" | "teeth" | "o" | "wave";

export type BrowState = {
  /** Raise in face units (+ up). */
  y: number;
  /** Inner end down (+ = angry/focused, - = worried/sad). */
  tilt: number;
  /** Arch (+ = curved up in the middle). */
  arch: number;
};

export type FaceState = {
  eye: EyeStyle;
  /** Eye size multiplier (dot: oval size; white: sclera size). 1 = normal, 1.4 = shocked, 0.8 = small. */
  eyeSize: number;
  /** Pupil size multiplier for white eyes (0.7 = pinprick fear, 1.3 = soft). */
  pupil: number;
  /** Gaze [-1..1 x, -1..1 y], +x = screen right, +y = down. Pupils move; dot eyes shift. */
  gaze: [number, number];
  /** Upper lids [L, R]: 0 open, 0.5 half-lidded, 1 shut. */
  lid: [number, number];
  /** Lower lids [L, R]: 0 none, 1 pushed up to the middle (smug, squint, laughing). */
  lowLid: [number, number];
  brow: [BrowState, BrowState];
  mouth: {
    shape: MouthShape;
    /** Width multiplier (1 = normal). */
    w: number;
    /** How open (0..1) for open/teeth/o shapes. */
    open: number;
    /** Corner lift [L, R], -1 (down) .. 1 (up). Asymmetric corners make smirks and sneers. */
    corner: [number, number];
    /** Horizontal shift of the mouth in face units (smirks slide to one side). */
    shift: number;
    /** Tongue out 0..1 (cheeky/smug "line" mouth, or inside an open mouth). */
    tongue: number;
  };
  /** Extras, each 0..1. */
  sweat: number;
  tears: number;
  blush: number;
  bags: number;
  vein: number;
  /** Dark shadow over the top of the face (dread, rage). */
  gloom: number;
};

/** A partial face; nested objects merge. */
export type FacePatch = Partial<Omit<FaceState, "brow" | "mouth">> & {
  brow?: [Partial<BrowState>?, Partial<BrowState>?];
  /** Both brows at once (applied before per-side `brow`). */
  brows?: Partial<BrowState>;
  mouth?: Partial<FaceState["mouth"]>;
};

export type StickPoseOpts = {
  mode?: "stand" | "walk" | "sit" | "drama_rage" | "drama_shock";
  phase?: number;             // walk/wave cycle phase
  t?: number;                 // time in seconds (for auto blinks, wave, subtle idle)
  facing?: -1 | 0 | 1;        // shifts eyes/mouth/jaw bulge toward facing side
  look?: number;              // -1..1 horizontal eye gaze
  expr?: StickExpr;
  faceFlush?: number;         // 0..1 red tint rising from chin to crown
  talk?: TalkViseme;
  blink?: number;             // 0 open, 0.5 half, 1 shut (auto if omitted and t supplied)
  sweat?: boolean;
  tilt?: number;              // torso lean in deg
  headTilt?: number;          // head tilt in deg
  lookDown?: number;          // 0..1 head pitch and gaze toward the ground
  leftArm?: ArmPose;
  rightArm?: ArmPose;
  leftProp?: HandPropKind;
  rightProp?: HandPropKind;
  coverEars?: number;         // 0..1 blend from the arm poses to hands at the head contour
  /** Optional 2D card-space target [x, y] in 600x1000 design units for a reaching arm (set automatically by reachWorld!). */
  reach?: { side: -1 | 1; tip: [number, number]; amount?: number; lockTip?: boolean };
  offHand?: StickPoseOpts["reach"];
  /** Projected ankle and toe contact points in the card's design space. */
  feet?: readonly {ankle: [number, number]; toe: [number, number]}[];
  hideLegs?: boolean;
  /** Skip both arms (e.g. a patient tucked under a blanket). */
  hideArms?: boolean;
  light?: number;             // 2D light angle in rad (default upper-left -2.25 rad)
  sideView?: boolean;         // draw clean 2D profile side view instead of front/3/4
  rearView?: boolean;         // show the back of the head and jacket when walking away
  flipX?: boolean;            // mirror side view
  /** Continuous 2D turnaround in degrees: 0 faces the camera, +90 faces screen right (profile), ±180 shows the back.
   *  The card itself never turns; face, hair, body, arms and feet are redrawn for the angle (overrides facing/rearView). */
  turn?: number;

  // ----- Acting layer (set by `acting.ts`; all optional, old tracks never set them) -----
  /** Full face-rig state. When present it replaces `expr` and `talk`. */
  face?: FaceState;
  /** "hold": no sine-wave idle bob/sway/arm float; the body only moves when acted (plus faint breathing). */
  idle?: "sine" | "hold";
  /** Extra vertical body offset in design units (+ down), e.g. a slump or a hop. */
  bodyDy?: number;
  /** Squash (+) / stretch (-) of the whole figure about the soles, e.g. 0.08 on landing. */
  squash?: number;
  /** Arm pose blending: the previous pose and 0..1 progress (values > 1 overshoot). */
  leftArmFrom?: ArmPose;
  rightArmFrom?: ArmPose;
  leftArmMix?: number;
  rightArmMix?: number;
  leftHand?: HandShape;
  rightHand?: HandShape;
};
