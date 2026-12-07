// Types for the V2 2D Hand-Drawn Stick-Figure Character Engine (Rick's Clips authentic 2D-in-3D style).

export type StickBuild = "adult" | "stout" | "tall" | "kid";

export type StickOutfitStyle =
  | "jumpsuit"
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
  label?: string;         // chest name tag text (e.g. "NEW GUY", "4417")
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
  | "cross";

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
  light?: number;             // 2D light angle in rad (default upper-left -2.25 rad)
  sideView?: boolean;         // draw clean 2D profile side view instead of front/3/4
  rearView?: boolean;         // show the back of the head and jacket when walking away
  flipX?: boolean;            // mirror side view
  /** Continuous 2D turnaround in degrees: 0 faces the camera, +90 faces screen right (profile), ±180 shows the back.
   *  The card itself never turns; face, hair, body, arms and feet are redrawn for the angle (overrides facing/rearView). */
  turn?: number;
};
