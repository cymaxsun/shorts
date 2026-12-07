import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  addStylizedBoulder,
  markNoInk,
  NOINK,
  noInkFallback,
  placePbrModel,
  stylizeModel,
  stylizedCobblestoneMat,
  stylizedGrassMat,
  stylizedRugMat,
  stylizedWoodPlankMat,
  type PbrBundle,
} from "../../lib/pbr3d";
import {addLightShaft} from "../../lib/smooth3d";
import {StickActor, type StickCharacterSpec} from "../../lib/stick2d";
import {
  CATSKILLS_X,
  RIVAL_X,
  SHOP_X,
  STUDIO_X,
  T_ASSISTANT_ASK,
  T_DRIVE_OUT,
  T_FREEZE,
  T_GOTCHA,
  T_HOOK_INK_DONE,
  T_HOOK_INK_START,
  T_INIT_SCRAMBLE,
  T_LOOK_UP,
  T_MAP_SLAM,
  T_MARCH_OFFICE,
  T_OWNER_STORY,
  T_PROVE_IT,
  T_RIVAL_CALM,
  T_RIVAL_SWAP,
  T_SHOP_BUY,
  T_STEP_OUT,
  T_STORE_REVEAL,
  T_WELCOME_BUTTON,
  T_YEARS_LATER,
  type Zone,
} from "./direction";
import {
  addCatskillRidges,
  addHandInkedLeafyTree,
  addMeadowGrassTufts,
  addMossyMeadowStones,
  addPainterlyClouds,
  addRoadsideUtilityPoles,
  catskillsTerrainHeight,
  createAgloeStorePorchAndSign,
  createCashStack,
  createCitySkylineWindow,
  createConvenienceBackCounter,
  createCounterMapHolder,
  createCrossroadsSignpost,
  createDirtRoadMat,
  createFountainPen,
  createLoftSunWindow,
  createMagnifyingGlass,
  createPaintRoller,
  createRoadMapProp,
  createRollingCatskillsTerrain,
  createShopCheckerFloorMat,
  createShopFormicaMat,
  createShopStorefrontBackDetails,
  createShopWainscotWallMat,
  createTerrazzoFloorMat,
  createVintageCashRegister,
  createWallMagnifyingGlass,
  createWallMapChart,
} from "./props";

const rbox = (w: number, h: number, d: number, r = 0.02) =>
  new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w * 0.45, h * 0.45, d * 0.45));

export const HDRI = "assets/pbr/hdri/citrus_orchard_puresky_1k.hdr";

export const ASSETS = {
  hdris: [HDRI],
  models: [
    "WoodenTable_03",
    "WoodenTable_01",
    "WoodenChair_01",
    "ArmChair_01",
    "wooden_bookshelf_worn",
    "wooden_stool_01",
    "desk_lamp_arm_01",
    "wall_clock",
    "book_encyclopedia_set_01",
    "binder_notebook",
    "potted_plant_01",
    "tea_set_01",
    "fancy_picture_frame_01",
    "wooden_crate_01",
    "Lantern_01",
    "painted_wooden_bench",
    {id: "log_cabin", path: "agloe-paper-town/models/log-cabin.glb"},
    {id: "sedan_1950s", path: "agloe-paper-town/models/1950s-sedan.glb"},
    {id: "pickup_1950s", path: "agloe-paper-town/models/1950s-pickup-truck.glb"},
    {id: "tree_small", path: "rjukan-sun-mirrors/models/tree_small_02-lod.gltf"},
  ],
} as const;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth01 = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * clamp01(t);

const MAPMAKER_SPEC: StickCharacterSpec = {
  seed: 11,
  build: "adult",
  outfit: {style: "tweed_suit", primary: "#74573e", secondary: "#e4d8bd", accent: "#a8382c"},
  headgear: {hair: "parted", hairColor: "#4a3324", accessories: ["round_glasses"]},
  mustache: "handlebar",
  mustacheColor: "#4a3324",
};

const ASSISTANT_SPEC: StickCharacterSpec = {
  seed: 22,
  build: "adult",
  outfit: {style: "sweater", primary: "#496d59", secondary: "#f0e7d4", accent: "#c79b4b"},
  headgear: {hair: "curly", hairColor: "#63412b", accessories: ["bowtie"], bowtieColor: "#9c362e"},
};

const RIVAL_SPEC: StickCharacterSpec = {
  seed: 33,
  build: "tall",
  outfit: {style: "office", primary: "#25374f", secondary: "#b8322c", accent: "#d4b26a"},
  headgear: {hair: "parted", hairColor: "#78808d"},
};

const CLERK_SPEC: StickCharacterSpec = {
  seed: 55,
  build: "adult",
  outfit: {style: "casual", primary: "#3a7a5c", secondary: "#f3ead8", accent: "#d99d3b"},
  headgear: {hair: "tuft", hairColor: "#6e4b30", hat: "boater", hatColor: "#e8d5a2", hatBand: "#b5362c"},
};

const OWNER_SPEC: StickCharacterSpec = {
  seed: 44,
  build: "stout",
  outfit: {style: "overalls", primary: "#c45a3a", secondary: "#375c82", accent: "#e5b84b"},
  headgear: {hat: "baseball_cap", hatColor: "#335375", hatBand: "#e5b84b"},
};

type DustPuff = {
  mesh: THREE.Mesh;
  base: [number, number, number];
  dir: [number, number, number];
  t0: number;
  dur: number;
  maxScale: number;
};

function makeDustMat() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
  g.addColorStop(0, "rgba(232, 215, 184, 0.78)");
  g.addColorStop(0.55, "rgba(218, 198, 166, 0.42)");
  g.addColorStop(1, "rgba(218, 198, 166, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map: tex, transparent: true, depthWrite: false});
}

function makeBrickFacadeMat(repeat: [number, number] = [4, 2]): THREE.MeshStandardMaterial {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#b8a995";
  ctx.fillRect(0, 0, 512, 512);
  const cols = ["#a84f3b", "#9b4634", "#b55a44", "#8e3f2f"];
  const rows = 12;
  const bw = 512 / 6;
  const bh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let i = -1; i <= 6; i++) {
      ctx.fillStyle = cols[(Math.abs(i) * 3 + r * 5) % cols.length];
      ctx.fillRect(i * bw + off + 3, r * bh + 3, bw - 6, bh - 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(...repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({map: tex, roughness: 0.88, metalness: 0});
}

function makeNavyCorporateWallMat(): THREE.MeshStandardMaterial {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#26384d";
  ctx.fillRect(0, 0, 512, 512);
  // Sleek mid-century architectural vertical slate slats + brass trim
  for (let x = 0; x < 512; x += 32) {
    ctx.fillStyle = x % 64 === 0 ? "rgba(255,255,255,0.05)" : "rgba(10,18,28,0.18)";
    ctx.fillRect(x, 0, 14, 512);
  }
  ctx.fillStyle = "#c9a45c";
  ctx.fillRect(0, 355, 512, 8);
  ctx.fillStyle = "#1b2838";
  ctx.fillRect(0, 363, 512, 149);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({map: tex, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.12});
}

function addStylizedShrub(parent: THREE.Object3D, at: [number, number, number], scale = 0.65, color = "#4d8048", flowerColor?: string) {
  const g = new THREE.Group();
  g.position.set(...at);
  const bushMat = new THREE.MeshStandardMaterial({color, roughness: 0.88, metalness: 0, flatShading: false});
  const puffs: [number, number, number, number][] = [
    [0, 0.28, 0, 0.36],
    [-0.24, 0.22, 0.14, 0.26],
    [0.24, 0.24, -0.10, 0.28],
    [0.06, 0.34, 0.20, 0.24],
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r * scale, 10, 8), bushMat);
    m.position.set(x * scale, y * scale, z * scale);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
  if (flowerColor) {
    const fMat = new THREE.MeshStandardMaterial({color: flowerColor, roughness: 0.7, metalness: 0});
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26;
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.055 * scale, 6, 5), fMat);
      f.position.set(Math.cos(a) * 0.26 * scale, (0.38 + (i % 2) * 0.08) * scale, Math.sin(a) * 0.24 * scale);
      g.add(f);
    }
  }
  parent.add(g);
}

export type BuiltWorld = {
  root: THREE.Group;
  tick: (cam: THREE.PerspectiveCamera, time: number, zone: Zone) => void;
};

export function buildWorld(assets: PbrBundle, environment: THREE.Texture): BuiltWorld {
  const root = new THREE.Group();
  const {models} = assets;

  const hemi = new THREE.HemisphereLight("#c9e2ff", "#5c5040", 0.56);
  root.add(hemi);

  const sun = new THREE.DirectionalLight("#fff2d4", 2.15);
  // Light the roof and west wall so the eaves cast shade forward onto the porch.
  sun.position.set(CATSKILLS_X - 22, 25, -10);
  sun.target.position.set(CATSKILLS_X + 2, 0, -2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 4;
  sun.shadow.camera.far = 72;
  sun.shadow.camera.left = -20;
  sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 20;
  sun.shadow.camera.bottom = -18;
  sun.shadow.bias = -0.00008;
  sun.shadow.normalBias = 0.028;
  sun.shadow.radius = 2.5;
  root.add(sun, sun.target);

  // Separate crisp sunlight for outdoor City Map Shop (Zone D)
  const shopSun = new THREE.DirectionalLight("#fff0d4", 1.85);
  shopSun.position.set(SHOP_X - 8, 14, 12);
  shopSun.target.position.set(SHOP_X, 1, 0);
  root.add(shopSun, shopSun.target);

  // =========================================================================
  // ZONE A: COZY 1930s TIMBER DRAFTING LOFT (x = STUDIO_X = -48)
  // Warm honey-cedar plank walls + sunlit workshop window + golden sunbeam!
  // =========================================================================
  const studio = new THREE.Group();
  studio.position.set(STUDIO_X, 0, 0);
  root.add(studio);

  const studioFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(8.4, 6.8),
    stylizedWoodPlankMat({
      key: "loft_floor",
      palette: ["#945f35", "#8a5730", "#9e673b", "#82502c"],
      seamColor: "#381f10",
      repeat: [5, 4],
      roughness: 0.74,
    }),
  );
  studioFloor.rotation.x = -Math.PI / 2;
  studioFloor.receiveShadow = true;
  markNoInk(studioFloor);
  studio.add(studioFloor);

  const studioRug = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 2.5),
    stylizedRugMat(["#8c382c", "#deb66c", "#4d6b52", "#b8703e"]),
  );
  studioRug.rotation.x = -Math.PI / 2;
  studioRug.position.set(0, 0.006, 0.15);
  studioRug.receiveShadow = true;
  markNoInk(studioRug);
  studio.add(studioRug);

  // Warm timber-plank loft walls (ZERO striped wallpaper — completely distinct from Rival's corporate glass tower!)
  const loftWallMat = stylizedWoodPlankMat({
    key: "loft_cedar_wall",
    palette: ["#c99a64", "#be8f5a", "#d2a46e", "#b58652"],
    seamColor: "#5e3c22",
    repeat: [3, 2],
    roughness: 0.82,
  });
  const studioBackWall = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.6, 0.16), loftWallMat);
  studioBackWall.position.set(0, 1.8, -2.65);
  studioBackWall.receiveShadow = true;
  studio.add(studioBackWall);

  const studioLeftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 6.8), loftWallMat);
  studioLeftWall.position.set(-4.1, 1.8, 0.4);
  studioLeftWall.receiveShadow = true;
  studio.add(studioLeftWall);

  const studioRightWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 6.8), loftWallMat);
  studioRightWall.position.set(4.1, 1.8, 0.4);
  studioRightWall.receiveShadow = true;
  studio.add(studioRightWall);

  // Exposed dark oak timber ceiling rafters & wall beams
  const beamMat = stylizedWoodPlankMat({key: "loft_beam", palette: ["#593b25", "#4c321f"], seamColor: "#26170e", repeat: [2, 1]});
  for (const bx of [-2.4, 0, 2.4]) {
    const beam = new THREE.Mesh(rbox(0.22, 0.24, 6.8, 0.02), beamMat);
    beam.position.set(bx, 3.38, 0.4);
    studio.add(beam);
  }
  const studioCeiling = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 6.8), beamMat);
  studioCeiling.rotation.x = Math.PI / 2;
  studioCeiling.position.set(0, 3.50, 0.4);
  markNoInk(studioCeiling);
  studio.add(studioCeiling);

  // Sunlit workshop window on right-back wall + warm golden volumetric light shaft!
  const loftWindow = createLoftSunWindow(1.55, 1.38);
  loftWindow.position.set(1.95, 2.02, -2.53);
  studio.add(loftWindow);

  const shaft = addLightShaft(studio, {
    from: [1.85, 2.25, -2.2],
    to: [0.25, 0.65, 0.25],
    rTop: 0.45,
    rBot: 1.25,
    color: "#ffdf9e",
    opacity: 0.13,
  });
  shaft.layers.set(NOINK);

  const studioLampLight = new THREE.PointLight("#ffc870", 4.4, 7.5, 1.7);
  studioLampLight.position.set(0.45, 1.48, -0.04);
  studioLampLight.castShadow = true;
  studioLampLight.shadow.bias = -0.001;
  studio.add(studioLampLight);

  const studioSunBounce = new THREE.PointLight("#ffe4ad", 1.8, 9.0, 1.6);
  studioSunBounce.position.set(1.8, 2.1, -1.2);
  studio.add(studioSunBounce);

  const studioFrontFill = new THREE.PointLight("#ffebd2", 0.92, 6.8, 1.8);
  studioFrontFill.position.set(0.25, 1.75, 2.15);
  studio.add(studioFrontFill);

  stylizeModel(placePbrModel(studio, models, "WoodenTable_03", {at: [0, 0, 0], height: 0.86, rotY: 0}), {
    blurAlbedo: 1.2,
    saturate: 1.1,
  });
  stylizeModel(placePbrModel(studio, models, "binder_notebook", {at: [0.76, 0.86, -0.22], width: 0.26, rotY: -0.32}));
  stylizeModel(placePbrModel(studio, models, "WoodenChair_01", {at: [-0.62, 0, -0.78], height: 0.92, rotY: 0.48}));
  stylizeModel(placePbrModel(studio, models, "wooden_stool_01", {at: [0.85, 0, -0.92], height: 0.62, rotY: -0.2}));
  stylizeModel(placePbrModel(studio, models, "wooden_bookshelf_worn", {at: [-2.25, 0, -2.18], height: 1.92, rotY: 0.12}));
  stylizeModel(placePbrModel(studio, models, "book_encyclopedia_set_01", {at: [-2.22, 1.14, -2.12], height: 0.28, rotY: 0.12}));
  stylizeModel(placePbrModel(studio, models, "wall_clock", {at: [-1.15, 2.38, -2.54], height: 0.42, rotY: 0}));

  const studioWallChart = createWallMapChart(1.88, 1.24, "NEW YORK SURVEY • 1930s", "1930s");
  studioWallChart.position.set(0.05, 1.56, -2.53);
  studio.add(studioWallChart);

  // Upright brass magnifying glass with real-time optical wall-map magnification!
  const wallGlass = createWallMagnifyingGlass();
  wallGlass.group.position.set(0.19, 1.41, -2.38);
  wallGlass.group.visible = false;
  studio.add(wallGlass.group);

  // Esso & Rand McNally maps positioned cleanly for front-left right-side-up interaction!
  const studioEssoMap = createRoadMapProp("esso", 0.80, 0.58);
  studioEssoMap.group.position.set(-0.02, 0.864, -0.02);
  studioEssoMap.group.rotation.y = -0.14;
  studio.add(studioEssoMap.group);

  const studioRandMap = createRoadMapProp("rand", 0.80, 0.58);
  studioRandMap.group.position.set(-0.02, 0.866, -0.02);
  studioRandMap.group.rotation.y = -0.14;
  studioRandMap.group.visible = false;
  studio.add(studioRandMap.group);

  const studioPen = createFountainPen();
  studioPen.scale.setScalar(1.34);
  const penHandGrip = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 12, 10),
    new THREE.MeshBasicMaterial({color: "#21192b"}),
  );
  penHandGrip.position.set(0, 0.132, 0);
  penHandGrip.layers.set(NOINK);
  studioPen.add(penHandGrip);
  studioPen.position.set(0.36, 0.878, 0.10);
  studioPen.rotation.set(0, 0.4, Math.PI / 2);
  studio.add(studioPen);

  const studioGlass = createMagnifyingGlass();
  studioGlass.group.position.set(0.04, 0.905, 0.04);
  studioGlass.group.visible = false;
  studio.add(studioGlass.group);

  // Mapmaker stands on FRONT-LEFT (+Z) side of table so maps are RIGHT-SIDE-UP to BOTH him and the camera!
  const mapmakerStudio = new StickActor(MAPMAKER_SPEC, {scale: 0.92, at: [STUDIO_X - 0.56, 0, 0.36]});
  root.add(mapmakerStudio.root);

  const assistantStudio = new StickActor(ASSISTANT_SPEC, {scale: 0.90, at: [STUDIO_X + 0.52, 0, -0.46]});
  root.add(assistantStudio.root);

  // =========================================================================
  // ZONE D: COZY 1950s CORNER SHOP / ESSO SERVICE-STATION COUNTER (x = SHOP_X = +48)
  // Shot 2a (8.70–12.60 s): Rick's Clips 18_VKsamN3Fk4U / 16_DEe0iKH4KIw interior craft!
  // Smooth mint-sage & honey-oak wainscoting walls, checkerboard tile floor, hanging white globe
  // pendant lamps, sunlit glass storefront door & window, clean Formica counter, 3D "25¢" register!
  // =========================================================================
  const shop = new THREE.Group();
  shop.position.set(SHOP_X, 0, 0);
  root.add(shop);

  const shopFloor = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 7.2), createShopCheckerFloorMat());
  shopFloor.rotation.x = -Math.PI / 2;
  shopFloor.receiveShadow = true;
  markNoInk(shopFloor);
  shop.add(shopFloor);

  const shopWallMat = createShopWainscotWallMat(3);
  const shopBackWall = new THREE.Mesh(new THREE.BoxGeometry(8.6, 3.6, 0.16), shopWallMat);
  shopBackWall.position.set(0, 1.8, -2.65);
  shopBackWall.receiveShadow = true;
  shop.add(shopBackWall);

  const shopLeftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 7.2), shopWallMat);
  shopLeftWall.position.set(-4.2, 1.8, 0.4);
  shopLeftWall.receiveShadow = true;
  shop.add(shopLeftWall);

  const shopRightWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 7.2), shopWallMat);
  shopRightWall.position.set(4.2, 1.8, 0.4);
  shopRightWall.receiveShadow = true;
  shop.add(shopRightWall);

  // Clean 1950s acoustic-tile ceiling (matching 18_VKsamN3Fk4U_t09s.jpg & t37s.jpg!)
  const ceilCanvas = document.createElement("canvas");
  ceilCanvas.width = 512;
  ceilCanvas.height = 512;
  const cctx = ceilCanvas.getContext("2d")!;
  cctx.fillStyle = "#f2ecdd";
  cctx.fillRect(0, 0, 512, 512);
  cctx.strokeStyle = "rgba(128, 120, 104, 0.25)";
  cctx.lineWidth = 4;
  for (let i = 0; i <= 512; i += 128) {
    cctx.beginPath();
    cctx.moveTo(i, 0);
    cctx.lineTo(i, 512);
    cctx.moveTo(0, i);
    cctx.lineTo(512, i);
    cctx.stroke();
  }
  const ceilTex = new THREE.CanvasTexture(ceilCanvas);
  ceilTex.wrapS = THREE.RepeatWrapping;
  ceilTex.wrapT = THREE.RepeatWrapping;
  ceilTex.repeat.set(4, 4);
  ceilTex.colorSpace = THREE.SRGBColorSpace;
  const shopCeiling = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 7.2),
    new THREE.MeshStandardMaterial({map: ceilTex, roughness: 0.92}),
  );
  shopCeiling.rotation.x = Math.PI / 2;
  shopCeiling.position.set(0, 3.45, 0.4);
  markNoInk(shopCeiling);
  shop.add(shopCeiling);

  // Storefront glass window, glass shop door, framed "ROAD MAPS • 25¢" plaque & hanging globe lamps!
  shop.add(createShopStorefrontBackDetails());

  // Lived-in convenience-store back-counter credenza & shelf right behind the clerk (gumball jar, soda bottles, coffee, tins!)
  const backCounter = createConvenienceBackCounter();
  backCounter.position.set(0.24, 0, -2.32);
  shop.add(backCounter);

  // Warm overhead pool light on the counter + cool daylight bounce from storefront window (soft Rick's value falloff!)
  const shopKeyLight = new THREE.PointLight("#ffebc4", 4.6, 7.5, 1.65);
  shopKeyLight.position.set(-0.25, 2.25, 0.65);
  shopKeyLight.castShadow = true;
  shopKeyLight.shadow.bias = -0.001;
  shop.add(shopKeyLight);

  const shopWindowFill = new THREE.PointLight("#cce7ff", 2.2, 8.5, 1.6);
  shopWindowFill.position.set(-0.9, 1.95, -1.65);
  shop.add(shopWindowFill);

  const shopFrontBounce = new THREE.PointLight("#fff2dd", 1.1, 6.5, 1.8);
  shopFrontBounce.position.set(0.35, 1.65, 2.25);
  shop.add(shopFrontBounce);

  // Clean 1950s Formica shop counter (smooth muted cream/teal front + speckled gray Formica top + chrome edge trim!)
  const counterFrontMat = new THREE.MeshStandardMaterial({color: "#e6dec8", roughness: 0.72, metalness: 0.02});
  const counterTealStripe = new THREE.MeshStandardMaterial({color: "#367367", roughness: 0.65, metalness: 0.04});
  const chromeTrimMat = new THREE.MeshStandardMaterial({color: "#d4dce3", roughness: 0.25, metalness: 0.82});

  const shopCounterBody = new THREE.Mesh(rbox(2.75, 0.86, 0.74, 0.02), counterFrontMat);
  shopCounterBody.position.set(0.05, 0.43, -0.06);
  shopCounterBody.castShadow = true;
  shopCounterBody.receiveShadow = true;
  shop.add(shopCounterBody);

  const counterBand = new THREE.Mesh(rbox(2.77, 0.14, 0.76, 0.01), counterTealStripe);
  counterBand.position.set(0.05, 0.74, -0.06);
  shop.add(counterBand);

  const shopCounterTop = new THREE.Mesh(rbox(2.86, 0.065, 0.86, 0.016), createShopFormicaMat());
  shopCounterTop.position.set(0.05, 0.885, -0.05);
  shopCounterTop.castShadow = true;
  shopCounterTop.receiveShadow = true;
  shop.add(shopCounterTop);

  const chromeLip = new THREE.Mesh(rbox(2.88, 0.024, 0.88, 0.008), chromeTrimMat);
  chromeLip.position.set(0.05, 0.885, -0.05);
  shop.add(chromeLip);

  // Real 3D vintage "25¢" cash register on right side of counter + compact printed "MAPS • 25¢" holder on left!
  const register = createVintageCashRegister();
  register.position.set(0.76, 0.918, -0.14);
  register.rotation.y = -0.34;
  shop.add(register);

  const miniMapStand = createCounterMapHolder();
  miniMapStand.position.set(-0.74, 0.918, -0.16);
  miniMapStand.rotation.y = 0.28;
  shop.add(miniMapStand);

  // Potted shop plant tucked softly in the far corner behind counter
  stylizeModel(placePbrModel(shop, models, "potted_plant_01", {at: [-2.35, 0, -2.05], height: 1.15, rotY: 0.4}));

  // Hero readable Esso road map handed over the clean Formica counter!
  const shopGrabMap = createRoadMapProp("esso", 0.40, 0.28);
  shopGrabMap.setProgress(0, 0, 0);
  shopGrabMap.group.position.set(-0.02, 0.93, 0.02);
  shopGrabMap.group.rotation.set(0.10, 0.06, 0);
  shop.add(shopGrabMap.group);

  const shopCash = createCashStack();
  shopCash.position.set(0.06, 0.94, 0.04);
  shop.add(shopCash);

  const shopClerk = new StickActor(CLERK_SPEC, {scale: 0.94, at: [SHOP_X + 0.32, 0, -0.68]});
  root.add(shopClerk.root);

  const rivalShop = new StickActor(RIVAL_SPEC, {scale: 0.94, at: [SHOP_X - 0.38, 0, 0.62]});
  root.add(rivalShop.root);

  // =========================================================================
  // ZONE B: RIVAL'S SLEEK 1950s GLASS-TOWER CORPORATE OFFICE (x = RIVAL_X = 0)
  // Terrazzo floor + deep navy slatted wall + giant Manhattan skyline window!
  // =========================================================================
  const rival = new THREE.Group();
  rival.position.set(RIVAL_X, 0, 0);
  root.add(rival);

  const rivalFloor = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 6.8), createTerrazzoFloorMat([4, 4]));
  rivalFloor.rotation.x = -Math.PI / 2;
  rivalFloor.receiveShadow = true;
  markNoInk(rivalFloor);
  rival.add(rivalFloor);

  const rivalRug = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 2.7),
    stylizedRugMat(["#1d3145", "#c8a258", "#2d4c68", "#3a607d"]),
  );
  rivalRug.rotation.x = -Math.PI / 2;
  rivalRug.position.set(0, 0.006, 0.2);
  rivalRug.receiveShadow = true;
  markNoInk(rivalRug);
  rival.add(rivalRug);

  const rivalWallMat = makeNavyCorporateWallMat();
  const rivalBackWall = new THREE.Mesh(new THREE.BoxGeometry(8.6, 3.7, 0.16), rivalWallMat);
  rivalBackWall.position.set(0, 1.85, -2.65);
  rivalBackWall.receiveShadow = true;
  rival.add(rivalBackWall);

  const rivalLeftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.7, 6.8), rivalWallMat);
  rivalLeftWall.position.set(-4.2, 1.85, 0.4);
  rivalLeftWall.receiveShadow = true;
  rival.add(rivalLeftWall);

  const rivalRightWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.7, 6.8), rivalWallMat);
  rivalRightWall.position.set(4.2, 1.85, 0.4);
  rivalRightWall.receiveShadow = true;
  rival.add(rivalRightWall);

  // Crisp bright acoustic-tile modern ceiling
  const rivalCeiling = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 6.8),
    new THREE.MeshStandardMaterial({color: "#c8d4de", roughness: 0.9}),
  );
  rivalCeiling.rotation.x = Math.PI / 2;
  rivalCeiling.position.set(0, 3.65, 0.4);
  markNoInk(rivalCeiling);
  rival.add(rivalCeiling);

  // Giant Manhattan skyscraper panoramic window behind the Rival!
  const skylineWindow = createCitySkylineWindow(3.9, 2.28);
  skylineWindow.position.set(0.05, 2.15, -2.53);
  rival.add(skylineWindow);

  const rivalKey = new THREE.PointLight("#fff0d8", 3.9, 9.0, 1.6);
  rivalKey.position.set(0.65, 1.85, 0.55);
  rivalKey.castShadow = true;
  rivalKey.shadow.bias = -0.001;
  rival.add(rivalKey);

  const rivalSkyBounce = new THREE.PointLight("#8cc4ff", 1.5, 10, 1.5);
  rivalSkyBounce.position.set(0, 3.0, -1.0);
  rival.add(rivalSkyBounce);

  const rivalFrontFill = new THREE.PointLight("#eef5ff", 1.1, 8.0, 1.8);
  rivalFrontFill.position.set(-0.35, 1.85, 2.55);
  rival.add(rivalFrontFill);

  // Sleek dark espresso executive desk + modern office dressing
  stylizeModel(placePbrModel(rival, models, "WoodenTable_01", {at: [0, 0, 0], height: 0.84, tint: "#4a3326"}), {
    blurAlbedo: 1.1,
    saturate: 1.05,
  });
  stylizeModel(placePbrModel(rival, models, "desk_lamp_arm_01", {at: [0.84, 0.84, -0.28], height: 0.50, rotY: -2.4}), {
    blurAlbedo: 1.0,
    envMapIntensity: 0.95,
  });
  stylizeModel(placePbrModel(rival, models, "tea_set_01", {at: [-0.78, 0.836, -0.22], height: 0.18, rotY: 0.3}));
  stylizeModel(placePbrModel(rival, models, "ArmChair_01", {at: [0.08, 0, -0.98], height: 1.02, rotY: 0.05}));
  stylizeModel(placePbrModel(rival, models, "potted_plant_01", {at: [2.45, 0, -2.05], height: 1.32, rotY: -0.35}));
  stylizeModel(placePbrModel(rival, models, "potted_plant_01", {at: [-2.45, 0, -2.05], height: 1.24, rotY: 0.45}));

  // Executive Desk Maps + Paint Roller + Cash Stack (positioned cleanly for right-side-up interaction!)
  const rivalSwapMap = createRoadMapProp("esso", 0.78, 0.56);
  rivalSwapMap.group.position.set(-0.02, 0.846, 0.00);
  rivalSwapMap.group.rotation.y = -0.14;
  rival.add(rivalSwapMap.group);

  const paintRoller = createPaintRoller();
  paintRoller.position.set(-0.35, 0.885, 0.04);
  paintRoller.visible = false;
  rival.add(paintRoller);

  const rivalCash = createCashStack();
  rivalCash.position.set(0.55, 0.865, 0.12);
  rivalCash.visible = false;
  rival.add(rivalCash);

  const rivalRandMap = createRoadMapProp("rand", 0.68, 0.50);
  rivalRandMap.group.position.set(0.28, 0.844, 0.04);
  rivalRandMap.setProgress(1, 0, 0);
  rival.add(rivalRandMap.group);

  const rivalEssoMap = createRoadMapProp("esso", 0.66, 0.48);
  rivalEssoMap.group.position.set(-0.32, 0.848, 0.08);
  rivalEssoMap.group.rotation.y = 0.08;
  rivalEssoMap.setProgress(1, 0, 0);
  rival.add(rivalEssoMap.group);

  const rivalExec = new StickActor(RIVAL_SPEC, {scale: 0.94, at: [RIVAL_X + 0.04, 0, -0.74]});
  root.add(rivalExec.root);

  const mapmakerRival = new StickActor(MAPMAKER_SPEC, {scale: 0.92, at: [RIVAL_X - 0.62, 0, 0.98]});
  mapmakerRival.root.visible = false;
  root.add(mapmakerRival.root);

  // =========================================================================
  // ZONE C: LUSH ROLLING CATSKILLS CROSSROADS (x = CATSKILLS_X = +160)
  // Completely isolated (x = +80..+240) — ZERO green bleed into studio/office!
  // Sculpted rolling hills, Rick's Clips hand-inked leafy hero trees (31_t03s),
  // real CC0 pines/trees, wooded hillside bands (23_t11s), smooth ochre dirt
  // road (23_t26s), hand-drawn grass tufts (17_t02s) & puffy clouds!
  // =========================================================================
  const catskills = new THREE.Group();
  catskills.position.set(CATSKILLS_X, 0, 0);
  root.add(catskills);

  // Sculpted rolling Catskills hills (flat y=0 at roads/crossroads/store lot, rising gently behind z < -10!)
  const terrain = createRollingCatskillsTerrain();
  catskills.add(terrain);

  // Distant painterly Catskills mountain ridges + lush drifting 3D storybook clouds!
  addCatskillRidges(catskills, [0, 0, 0]);
  const clouds = addPainterlyClouds(catskills);

  // Warm continuous golden-ochre Catskills dirt roads with smooth twin tire ruts (RT. 206 & Morton Hill Rd)
  const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 140), createDirtRoadMat([1, 20]));
  roadEW.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  roadEW.position.set(0, 0.018, 2.6);
  roadEW.receiveShadow = true;
  markNoInk(roadEW);
  catskills.add(roadEW);

  const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 140), createDirtRoadMat([1, 20]));
  roadNS.rotation.x = -Math.PI / 2;
  roadNS.position.set(-4.2, 0.024, 0);
  roadNS.receiveShadow = true;
  markNoInk(roadNS);
  catskills.add(roadNS);

  // Rural roadside utility poles + sagging wires along RT. 206!
  addRoadsideUtilityPoles(catskills, [-26, -12, 12, 26], -0.65);

  const signpost = createCrossroadsSignpost();
  signpost.position.set(-1.35, 0, -0.15);
  catskills.add(signpost);

  const fenceMat = stylizedWoodPlankMat({
    key: "fence_rail",
    palette: ["#8d6b4c", "#7d5d42", "#987554"],
    seamColor: "#3e2b1c",
    repeat: [2, 1],
    roughness: 0.88,
  });
  const addFenceRun = (startX: number, startZ: number, dx: number, dz: number, segments: number) => {
    const rotY = Math.atan2(-dz, dx);
    const segLen = Math.hypot(dx, dz);
    for (let i = 0; i <= segments; i++) {
      const px = startX + dx * i;
      const pz = startZ + dz * i;
      const gy = catskillsTerrainHeight(px, pz);
      const post = new THREE.Mesh(rbox(0.14, 1.05, 0.14, 0.02), fenceMat);
      post.position.set(px, gy + 0.52, pz);
      post.castShadow = true;
      catskills.add(post);
      if (i < segments) {
        const gyMid = catskillsTerrainHeight(px + dx * 0.5, pz + dz * 0.5);
        for (const ry of [0.38, 0.78]) {
          const rail = new THREE.Mesh(rbox(segLen + 0.06, 0.09, 0.07, 0.012), fenceMat);
          rail.position.set(px + dx * 0.5, gyMid + ry, pz + dz * 0.5);
          rail.rotation.y = rotY;
          rail.castShadow = true;
          catskills.add(rail);
        }
      }
    }
  };
  addFenceRun(-6.6, -0.35, -2.4, 0, 4);
  addFenceRun(-6.6, -0.35, 0, -2.4, 4);
  addFenceRun(8.4, 5.4, 2.5, 0, 3);

  // Hand-drawn grass-blade tufts & wildflowers scattered along road shoulders, fence & signpost (17_t02s style!)
  addMeadowGrassTufts(catskills, [
    [-1.75, -0.45, 1.15, true],
    [-0.85, -0.30, 0.95, false],
    [-1.55, -0.35, 0.85, false],
    [0.35, -0.35, 1.05, true],
    [1.95, -0.42, 0.90, false],
    [6.45, -0.25, 1.10, true],
    [8.20, -0.55, 1.20, true],
    [9.40, 0.10, 0.95, false],
    [-6.95, -0.65, 1.25, true],
    [-7.40, -2.85, 1.10, false],
    [-6.85, -5.20, 1.15, true],
    [-9.15, -0.70, 1.05, false],
    [-11.2, -0.55, 1.15, true],
    [-6.65, 5.35, 1.15, true],
    [-1.45, 5.25, 0.95, false],
    [0.85, 5.40, 1.10, true],
    [3.85, 5.35, 0.90, false],
    [6.40, 5.55, 1.15, true],
    [9.25, 5.55, 1.20, false],
    [-0.85, -2.65, 1.05, false],
    [-1.55, -4.45, 1.20, true],
    [-1.25, -7.85, 1.15, false],
    [8.95, -4.55, 1.25, true],
    [10.2, -7.25, 1.10, false],
  ]);

  // Smooth warm mossy meadow stones tucked into grass tufts (ZERO harsh faceted rocks!)
  addMossyMeadowStones(catskills, [-1.92, 0, -0.78], 0.92);
  addMossyMeadowStones(catskills, [-7.25, 0, -1.15], 1.15);
  addMossyMeadowStones(catskills, [9.25, 0, -1.55], 1.10);
  addMossyMeadowStones(catskills, [-6.85, 0, 5.85], 0.95);
  addMossyMeadowStones(catskills, [7.35, 0, 6.25], 1.05);

  // HERO + HILLSIDE HAND-INKED LEAFY CATSKILLS TREES (graceful vertical-bark trunks + botanical leaf clusters!)
  // STRICT ROAD CLEARANCE: wide grassy shoulders — NEVER inside Morton Hill Rd (x in [-8.4..+0.0]) or RT. 206 (z in [-1.2..+6.4])!
  // Keeps General Store lot [x: +0.5..+7.5, z: -8..+0.5] completely open for both empty & store beats!
  const leafyHeroTrees: [number, number, number, number][] = [
    // Foreground & midground framing (strictly OUTSIDE both dirt road corridors with wide shoulders!)
    [0.4, -11.6, 7.6, 0],
    [4.0, -13.2, 8.4, 1],
    [9.2, -9.8, 7.4, 3],
    [11.8, -3.6, 7.0, 0],
    [-9.2, -4.4, 7.4, 1],
    [-12.2, -8.4, 8.0, 2],
    [-9.4, -12.4, 7.2, 3],
    [-14.6, -2.4, 7.8, 0],
    [-11.8, 8.2, 7.2, 1],
    [13.4, 7.4, 7.4, 2],
    // Lush rolling hillside canopy row crowning the Catskills slopes (wide-open road corridor along x = -4.2!)
    [-16.4, -14.2, 9.2, 2],
    [-11.0, -16.8, 8.8, 1],
    [-9.2, -18.2, 8.6, 0],
    [0.6, -18.4, 9.0, 2],
    [5.4, -18.2, 9.2, 1],
    [10.6, -16.2, 8.5, 3],
    [16.8, -14.2, 8.8, 0],
    // Upper crest treeline along the high green hilltops (framing the open road corridor cleanly!)
    [-22.0, -23.5, 10.2, 2],
    [-14.8, -24.5, 9.8, 0],
    [-9.8, -25.2, 10.0, 3],
    [0.6, -25.6, 10.2, 1],
    [5.8, -25.8, 10.4, 0],
    [11.5, -24.8, 9.8, 2],
    [17.8, -23.2, 10.2, 0],
    [24.5, -21.5, 9.6, 3],
  ];
  leafyHeroTrees.forEach(([x, z, h, pal], i) => {
    // Hard safety guard: never allow any trunk inside roadNS (x in [-8.4..0.0]) or roadEW (z in [-1.2..+6.4])!
    if (x > -8.4 && x < 0.0) return;
    if (z > -1.2 && z < 6.4) return;
    addHandInkedLeafyTree(catskills, {
      at: [x, catskillsTerrainHeight(x, z), z],
      height: h,
      seed: i + 101,
      paletteIdx: pal,
      castShadow: i < 10,
    });
  });

  // Real CC0 modeled deciduous saplings tucked into midground (strictly outside both roads!)
  for (const [tx, tz, th, rot] of [
    [-9.2, -7.2, 5.0, 0.4],
    [10.2, -2.2, 4.8, 1.9],
    [-10.4, 6.8, 4.6, 2.7],
    [7.4, -13.6, 5.6, 1.2],
  ] as const) {
    const gy = catskillsTerrainHeight(tx, tz);
    stylizeModel(
      placePbrModel(catskills, models, "tree_small", {at: [tx, gy - 0.14, tz], height: th, rotY: rot, castShadow: true}),
      {blurAlbedo: 0.9, saturate: 1.16, brightness: 1.22, noInk: true},
    );
  }

  // AGLOE GENERAL STORE (Northeast Corner: local [3.5, 0, -4.5])
  const storeGroup = new THREE.Group();
  storeGroup.position.set(3.5, 0, -4.5);
  catskills.add(storeGroup);

  stylizeModel(
    placePbrModel(storeGroup, models, "log_cabin", {at: [0, 0, -1.35], height: 5.55, rotY: 0}),
    {
      blurAlbedo: 1.0,
      saturate: 1.14,
      envMapIntensity: 0.24,
      onMaterial: (material) => {
        // Bind the HDRI explicitly so the cabin uses its own weaker sky fill.
        material.envMap = environment;
      },
    },
  );

  const {porch, heroSign} = createAgloeStorePorchAndSign();
  porch.position.set(0, 0, 1.38);
  storeGroup.add(porch);

  stylizeModel(placePbrModel(storeGroup, models, "wooden_crate_01", {at: [-2.25, 0.28, 2.38], width: 0.62, rotY: 0.16}));
  stylizeModel(placePbrModel(storeGroup, models, "painted_wooden_bench", {at: [2.05, 0.28, 1.88], width: 1.28, rotY: 0}));
  stylizeModel(placePbrModel(storeGroup, models, "Lantern_01", {at: [-1.15, 2.55, 3.32], height: 0.34}));

  const porchGlow = new THREE.PointLight("#ffca74", 0.75, 3.2);
  porchGlow.position.set(-1.15, 2.45, 3.32);
  storeGroup.add(porchGlow);

  const ownerEssoMap = createRoadMapProp("esso", 0.56, 0.40);
  ownerEssoMap.setProgress(1, 0, 0);
  ownerEssoMap.group.position.set(-0.72, 0.94, 1.64);
  ownerEssoMap.group.rotation.set(0.64, 0.28, 0.04);
  catskills.add(ownerEssoMap.group);

  const pickup = stylizeModel(
    placePbrModel(catskills, models, "pickup_1950s", {at: [-4.25, 0, -0.45], height: 1.88, rotY: 0.72}),
    {blurAlbedo: 0.8, saturate: 1.15, envMapIntensity: 0.85},
  );

  const sedan = stylizeModel(
    placePbrModel(catskills, models, "sedan_1950s", {at: [-11.5, 0, 2.75], height: 1.66, rotY: Math.PI / 2}),
    {blurAlbedo: 0.8, saturate: 1.16, envMapIntensity: 0.92},
  );
  const sedanWheels: THREE.Object3D[] = [];
  sedan.traverse((o) => {
    if (o.name.includes("wheel")) sedanWheels.push(o);
  });

  const mapmakerClimaxMap = createRoadMapProp("esso", 0.48, 0.36);
  mapmakerClimaxMap.setProgress(1, 0, 0);
  mapmakerClimaxMap.group.visible = false;
  catskills.add(mapmakerClimaxMap.group);

  const ownerActor = new StickActor(OWNER_SPEC, {scale: 0.94, at: [CATSKILLS_X - 1.15, 0, 1.48]});
  root.add(ownerActor.root);

  const mapmakerCatskills = new StickActor(MAPMAKER_SPEC, {scale: 0.94, at: [CATSKILLS_X - 0.05, 0, 2.35]});
  mapmakerCatskills.root.visible = false;
  root.add(mapmakerCatskills.root);

  const dustMat = makeDustMat();
  const puffs: DustPuff[] = [];
  const addPuff = (parent: THREE.Object3D, base: [number, number, number], dir: [number, number, number], t0: number, dur: number, maxScale: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), dustMat.clone());
    m.layers.set(NOINK);
    m.visible = false;
    parent.add(m);
    puffs.push({mesh: m, base, dir, t0, dur, maxScale});
  };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addPuff(rival, [-0.10, 0.87, 0.06], [Math.cos(a) * 0.42, 0.18, Math.sin(a) * 0.34], T_MAP_SLAM, 0.65, 0.34);
  }
  for (let i = 0; i < 8; i++) {
    const t0 = T_DRIVE_OUT + 0.30 + i * 0.22;
    const bx = lerp(-9.8, -4.4, i / 7);
    addPuff(catskills, [bx, 0.24, 2.75 + (i % 2 === 0 ? -0.45 : 0.45)], [-0.95, 0.55, (i % 2 === 0 ? -0.25 : 0.25)], t0, 1.0, 0.92);
  }

  noInkFallback(root);

  // =========================================================================
  // FRAME TICK
  // =========================================================================
  const tick = (cam: THREE.PerspectiveCamera, time: number, zone: Zone) => {
    const isOutdoor = zone === "catskills";
    hemi.intensity = isOutdoor ? 0.50 : zone === "shop" ? 0.42 : zone === "rival" ? 0.44 : 0.36;
    sun.intensity = zone === "catskills" ? 2.15 : 0.0;
    shopSun.intensity = 0.0;

    // Gentle cloud drift in Catskills
    clouds.position.x = Math.sin(time * 0.05) * 3.5;

    // --- ZONE A: TIMBER DRAFTING LOFT ---
    const isSpotShot = time >= T_YEARS_LATER - 0.15;
    const isWallDotShot = time >= 3.63 && time < T_SHOP_BUY + 0.10;
    studioEssoMap.group.visible = !isSpotShot;
    studioRandMap.group.visible = isSpotShot;
    studioGlass.group.visible = isSpotShot;
    wallGlass.group.visible = isWallDotShot;
    mapmakerStudio.root.visible = !isWallDotShot;
    assistantStudio.root.visible = isWallDotShot;

    if (isWallDotShot) {
      // Shot 1b (3.65–8.70 s): Assistant lifts real-optics brass magnifying glass onto the tiny crimson AGLOE dot!
      // Samples exact pixels of studioWallChart directly underneath (lensX, lensY) on every frame!
      const liftU = smooth01((time - 3.65) / 0.72);
      const wobbleX = Math.sin(time * 3.4) * 0.005 * liftU;
      const wobbleY = Math.cos(time * 2.7) * 0.004 * liftU;
      const lensX = lerp(0.38, 0.193, liftU) + wobbleX;
      const lensY = lerp(1.16, 1.394, liftU) + wobbleY;
      const lensZ = -2.38;
      wallGlass.group.visible = true;
      wallGlass.group.scale.setScalar(1.0);
      wallGlass.group.position.set(lensX, lensY, lensZ);
      wallGlass.group.rotation.z = lerp(-0.18, 0, liftU);

      // True real-time optical magnification of whatever is actually under (lensX, lensY) on the wall map!
      const wallCanvas = studioWallChart.userData.canvas as HTMLCanvasElement;
      const wallW = studioWallChart.userData.width as number;
      const wallH = studioWallChart.userData.height as number;
      const wu = (lensX - 0.05) / wallW + 0.5;
      const wv = 0.5 - (lensY - 1.56) / wallH;
      wallGlass.updateLens(wallCanvas, wu, wv, wallW, wallH, 1.56, -wallGlass.group.rotation.z);

      // Handle rotated -1.10 rad + wallGlass.group.rotation.z -> grip clasp at radial distance (0.105 + 0.145) = 0.250
      const hAng = -1.10 + wallGlass.group.rotation.z;
      const gripWorld: [number, number, number] = [
        STUDIO_X + lensX + Math.cos(hAng) * 0.25,
        lensY + Math.sin(hAng) * 0.25,
        lensZ + 0.012,
      ];

      const exclaiming = time >= 5.95;
      assistantStudio.pose(cam, {
        t: time,
        at: [STUDIO_X + 0.62, 0, -2.16],
        expr: exclaiming ? "skeptical" : "awkward",
        sweat: !exclaiming,
        talk: exclaiming && Math.sin(time * 24) > -0.1 ? "wide" : "none",
        facing: -1,
        look: -0.72,
        lookDown: exclaiming ? 0.04 : 0.10,
        tilt: exclaiming ? -5 : -8,
        headTilt: exclaiming ? -6 : 4,
        leftArm: "rest",
        rightArm: exclaiming ? "shrug" : "hip",
        reachWorld: {side: -1, target: gripWorld, amount: 1.0, lockTip: true},
      });
    } else if (!isSpotShot) {
      const isInitShot = time >= T_INIT_SCRAMBLE - 0.15;
      const initP = isInitShot ? smooth01((time - T_INIT_SCRAMBLE) / 1.55) : 0;
      const inkP = isInitShot
        ? smooth01((time - T_INIT_SCRAMBLE) / 1.45)
        : smooth01((time - T_HOOK_INK_START) / (T_HOOK_INK_DONE - T_HOOK_INK_START));
      studioEssoMap.setProgress(inkP, 0, 0);

      // Pen moves left-to-right across the right-side-up Esso map (centered at [-0.02, 0.864, -0.02])!
      const penLocalX = isInitShot ? lerp(-0.04, 0.12, initP) : lerp(-0.06, 0.08, inkP);
      const penLocalZ = isInitShot
        ? -0.02 + Math.sin(time * 18) * 0.008 * (initP > 0.05 && initP < 0.96 ? 1 : 0)
        : -0.02 + Math.sin(time * 18) * 0.008 * (inkP > 0.05 && inkP < 0.98 ? 1 : 0);
      const penWriting =
        (!isInitShot && time >= T_HOOK_INK_START && time <= T_HOOK_INK_DONE + 0.35) ||
        (isInitShot && time >= T_INIT_SCRAMBLE - 0.1 && time <= 17.55);

      penHandGrip.visible = penWriting;
      if (penWriting) {
        studioPen.position.set(penLocalX, 0.874, penLocalZ);
        studioPen.rotation.set(0.18, 0.16, 0.38); // Lean pen cleanly toward Mapmaker standing on FRONT-LEFT (+Z, -X)!
      } else {
        studioPen.position.set(0.36, 0.878, 0.10);
        studioPen.rotation.set(0, 0.4, Math.PI / 2);
      }

      const penGripLocal = new THREE.Vector3(0, 0.132, 0).applyEuler(studioPen.rotation).multiplyScalar(1.34);
      const penGripWorld: [number, number, number] = [
        STUDIO_X + penLocalX + penGripLocal.x,
        0.874 + penGripLocal.y,
        penLocalZ + penGripLocal.z,
      ];

      // Mapmaker stands close along FRONT-LEFT (+Z) edge, shifting naturally with his pen so arm stays 100% connected!
      const mmX = STUDIO_X + (isInitShot ? lerp(-0.44, -0.32, initP) : lerp(-0.40, -0.30, inkP));
      mapmakerStudio.pose(cam, {
        t: time,
        at: [mmX, 0, 0.36],
        expr: isInitShot ? "grin" : time > 2.6 ? "smirk" : "determined",
        facing: 1,
        look: 0.48,
        lookDown: penWriting ? 0.48 : 0.22,
        tilt: penWriting ? 7 : 2,
        leftArm: "hip",
        rightArm: penWriting ? "table" : "rest",
        reachWorld: penWriting ? {side: 1, target: penGripWorld, amount: 1.0, lockTip: true} : undefined,
      });
    } else {
      penHandGrip.visible = false;
      studioPen.position.set(0.36, 0.878, 0.12);
      studioPen.rotation.set(0, 0.4, Math.PI / 2);
      const scanU = smooth01((time - T_YEARS_LATER) / (T_FREEZE - T_YEARS_LATER));
      const frozen = time >= T_FREEZE - 0.05;
      const circleP = smooth01((time - (T_FREEZE + 0.35)) / 1.45);
      studioRandMap.setProgress(1, 0, circleP);

      // Scan real-optics brass magnifying glass smoothly from ROSCOE across RT. 206 directly onto AGLOE!
      const gx = lerp(-0.20, 0.05, scanU);
      const gz = lerp(0.06, -0.02, scanU);
      const gy = frozen ? 0.912 + Math.sin(time * 24) * 0.003 * clamp01(1 - (time - T_FREEZE) / 0.8) : 0.908;
      const glassRotY = -2.56; // Points walnut handle cleanly toward FRONT-LEFT (-X, +Z) right into Mapmaker's hand!
      studioGlass.group.position.set(gx, gy, gz);
      studioGlass.group.rotation.set(0.06, glassRotY, 0.12);

      // Real-time optical magnification sampling exact underlying pixels of studioRandMap!
      const mapRotY = studioRandMap.group.rotation.y;
      const dx = gx - studioRandMap.group.position.x;
      const dz = gz - studioRandMap.group.position.z;
      const cosM = Math.cos(mapRotY);
      const sinM = Math.sin(mapRotY);
      const lx = dx * cosM - dz * sinM;
      const lz = dx * sinM + dz * cosM;
      const mu = lx / studioRandMap.width + 0.5;
      const mv = lz / studioRandMap.depth + 0.5;
      studioGlass.updateLens(
        studioRandMap.canvas,
        mu,
        mv,
        studioRandMap.width,
        studioRandMap.depth,
        2.05,
        glassRotY - mapRotY,
      );

      // Exact world position of dark-ink grip sphere on walnut handle (local x = 0.076 + 0.125 = 0.201)
      const gripLocal = new THREE.Vector3(0.201, 0.004, 0).applyEuler(studioGlass.group.rotation);
      const gripWorld: [number, number, number] = [
        STUDIO_X + gx + gripLocal.x,
        gy + gripLocal.y,
        gz + gripLocal.z,
      ];

      // Mapmaker glides along FRONT-LEFT (+Z) edge with the magnifying glass -> ZERO floating glass & 100% right-side-up!
      const scanMmX = STUDIO_X + lerp(-0.54, -0.34, scanU);
      mapmakerStudio.pose(cam, {
        t: time,
        at: [scanMmX, 0, 0.36],
        expr: time < T_FREEZE - 0.08 ? "determined" : time < 30.2 ? "shock" : "grin",
        facing: 1,
        look: 0.48,
        lookDown: frozen ? 0.54 : 0.44,
        tilt: frozen ? 6 : 3,
        leftArm: time >= 30.2 ? "raise" : "hip",
        rightArm: "table",
        reachWorld: {side: 1, target: gripWorld, amount: 1.0, lockTip: true},
      });
    }

    // --- ZONE D: COZY 1950s CORNER SHOP / SERVICE-STATION COUNTER (8.70–12.60 s) ---
    if (zone === "shop") {
      // Beat 1 (8.70–10.60 s): Rival slides green cash stack across Formica counter to smiling clerk
      // Beat 2 (10.30–12.60 s): Clerk hands crisp readable Esso road map right into smirking Rival's hand!
      const buyU = smooth01((time - (T_SHOP_BUY + 0.35)) / 1.85);
      const cashX = lerp(-0.14, 0.22, buyU);
      const cashY = 0.945 + Math.sin(buyU * Math.PI) * 0.08;
      const cashZ = lerp(0.14, -0.10, buyU);
      shopCash.position.set(cashX, cashY, cashZ);
      shopCash.rotation.y = lerp(0.18, -0.22, buyU);

      const mapGrabU = smooth01((time - (T_SHOP_BUY + 1.45)) / 1.45);
      const mx = lerp(0.06, -0.02, mapGrabU);
      const my = lerp(0.935, 1.00, mapGrabU);
      const mz = lerp(-0.04, 0.22, mapGrabU);
      shopGrabMap.group.position.set(mx, my, mz);
      // Tilt printed front face gently UP & slightly toward Rival on front-left so BOTH Rival & viewer read it right-side-up!
      shopGrabMap.group.rotation.set(lerp(0.05, 0.56, mapGrabU), lerp(-0.06, -0.26, mapGrabU), 0);

      const holdingMap = mapGrabU > 0.25;
      rivalShop.pose(cam, {
        t: time,
        at: [SHOP_X - 0.46, 0, 0.62],
        expr: holdingMap ? "smirk" : "smile",
        facing: 1,
        look: 0.42,
        tilt: holdingMap ? -3 : 4,
        leftArm: "hip",
        rightArm: "table",
        reachWorld: holdingMap
          ? {side: 1, target: [SHOP_X + mx - 0.14, my - 0.01, mz], amount: 0.96, lockTip: true}
          : {side: 1, target: [SHOP_X + cashX, cashY, cashZ], amount: 0.94, lockTip: true},
      });

      shopClerk.pose(cam, {
        t: time,
        at: [SHOP_X + 0.30, 0, -0.68],
        expr: buyU > 0.55 ? "happy" : "smile",
        facing: -1,
        look: -0.40,
        leftArm: "table",
        rightArm: "rest",
        reachWorld: holdingMap
          ? {side: -1, target: [SHOP_X + mx + 0.16, my, mz], amount: 0.85, lockTip: true}
          : {side: -1, target: [SHOP_X + cashX, cashY, cashZ], amount: 0.88, lockTip: true},
      });
    }

    // --- ZONE B: RIVAL'S GLASS-TOWER CORPORATE OFFICE ---
    const isSwapShot = time < T_MARCH_OFFICE - 0.15;
    const isConfront = !isSwapShot;
    mapmakerRival.root.visible = isConfront && time < T_RIVAL_CALM + 0.35;

    if (isSwapShot) {
      // Shot 2b (12.60–15.50 s): Live paint-roller color swap Esso -> Rand McNally + cash stack celebration!
      rivalSwapMap.group.visible = true;
      rivalRandMap.group.visible = false;
      rivalEssoMap.group.visible = false;

      const swapU = smooth01((time - (T_RIVAL_SWAP + 0.15)) / 1.55);
      const sellU = smooth01((time - (T_RIVAL_SWAP + 1.65)) / 0.85);
      rivalSwapMap.setProgress(0, 0, 0, swapU);

      paintRoller.visible = swapU < 0.99;
      const rx = lerp(-0.32, 0.34, swapU);
      paintRoller.position.set(rx, 0.885, 0.00);
      paintRoller.rotation.y = Math.PI - 0.14; // Flip handle toward Rival standing on FRONT-LEFT (+Z, -X)!

      rivalCash.visible = sellU > 0.02;
      const cy = lerp(0.94, 1.42, sellU);
      rivalCash.position.set(-0.02, cy, 0.24);
      rivalCash.rotation.set(0.25, -0.25, sellU * 0.22);

      // Rival glides along FRONT-LEFT (+Z) edge of executive desk with the roller so arm stays 100% connected & map is right-side-up!
      const rollerGripLocal = new THREE.Vector3(0.235, 0.142, -0.02).applyEuler(paintRoller.rotation);
      const rollerGripWorld: [number, number, number] = [
        RIVAL_X + rx + rollerGripLocal.x,
        0.885 + rollerGripLocal.y,
        0.00 + rollerGripLocal.z,
      ];

      const rivalSwapX = RIVAL_X + lerp(-0.56, -0.32, swapU);
      rivalExec.pose(cam, {
        t: time,
        at: [rivalSwapX, 0, 0.56],
        expr: sellU > 0.2 ? "grin" : "smirk",
        facing: 1,
        look: sellU > 0.2 ? 0.35 : 0.48,
        lookDown: sellU > 0.2 ? 0.05 : 0.42,
        tilt: sellU > 0.2 ? -3 : 6,
        leftArm: "hip",
        rightArm: sellU > 0.2 ? "raise" : "table",
        reachWorld: sellU > 0.2
          ? {side: 1, target: [RIVAL_X - 0.02, cy, 0.24], amount: 0.98, lockTip: true}
          : {side: 1, target: rollerGripWorld, amount: 1.0, lockTip: true},
      });
    } else {
      // Shot 6 (31.80–45.00 s): Confrontation — slams both maps, grins "Gotcha!" -> Rival leans back unblinking: "Prove it."
      rivalSwapMap.group.visible = false;
      paintRoller.visible = false;
      rivalCash.visible = false;
      rivalRandMap.group.visible = true;

      const walkU = smooth01((time - T_MARCH_OFFICE) / (T_MAP_SLAM - T_MARCH_OFFICE));
      const slammed = time >= T_MAP_SLAM;
      const slamDrop = smooth01((time - (T_MAP_SLAM - 0.16)) / 0.16);

      rivalRandMap.group.position.set(0.28, 0.844 + (1 - slamDrop) * 0.22 * (time > T_MAP_SLAM - 0.2 ? 1 : 0), 0.04);
      rivalRandMap.group.rotation.y = -0.06;
      rivalRandMap.setProgress(1, 0, slammed ? 1 : 0);

      rivalEssoMap.group.visible = time >= T_MAP_SLAM - 0.18;
      rivalEssoMap.group.position.set(-0.32, 0.848 + (1 - slamDrop) * 0.38, 0.08);

      const ox = RIVAL_X + lerp(-1.12, -0.58, walkU);
      const oz = lerp(1.48, 0.94, walkU);
      const walking = walkU > 0.01 && walkU < 0.99;
      const slamHandWorld: [number, number, number] = [RIVAL_X - 0.24, 0.89, 0.12];
      const talkingGotcha = time >= T_GOTCHA && time < T_RIVAL_CALM - 0.15;

      if (mapmakerRival.root.visible) {
        mapmakerRival.pose(cam, {
          t: time,
          at: [ox, 0, oz],
          mode: walking ? "walk" : "stand",
          phase: time * 7.2,
          facing: 1,
          look: 0.45,
          lookDown: 0.08,
          expr: time >= T_GOTCHA - 0.35 ? "grin" : "angry",
          talk: talkingGotcha && Math.sin(time * 24) > 0 ? "wide" : "none",
          tilt: 7,
          leftArm: time >= T_MAP_SLAM + 0.35 ? "point" : "hip",
          rightArm: "rest",
          reachWorld: time >= T_MAP_SLAM - 0.12 && time < T_MAP_SLAM + 0.85
            ? {side: 1, target: slamHandWorld, amount: 0.95, lockTip: true}
            : undefined,
        });
      }

      const leanBack = smooth01((time - 41.8) / 0.9);
      const sayingProveIt = time >= T_PROVE_IT - 0.05 && time <= T_PROVE_IT + 0.72;
      rivalExec.pose(cam, {
        t: time,
        at: [RIVAL_X + 0.08, 0, -0.74],
        expr: time < 42.3 ? "deadpan" : "smirk",
        blink: time >= T_RIVAL_CALM && time < 42.3 ? 0 : undefined,
        talk: sayingProveIt ? (time < T_PROVE_IT + 0.32 ? "o" : "mid") : "none",
        facing: -1,
        look: -0.15,
        tilt: lerp(0, -7, leanBack),
        headTilt: lerp(0, -5, leanBack),
        leftArm: leanBack > 0.4 ? "cross" : "rest",
        rightArm: leanBack > 0.4 ? "cross" : "table",
      });
    }

    // --- ZONE C: CATSKILLS DIRT CROSSROADS ---
    const isEmptyShot = time < T_DRIVE_OUT - 0.15;
    const isOwnerInsert = time >= T_OWNER_STORY - 0.08 && time < T_WELCOME_BUTTON;
    const isClimaxOrButton = time >= T_DRIVE_OUT - 0.15 && !isOwnerInsert;

    if (isEmptyShot) {
      storeGroup.visible = false;
      heroSign.visible = false;
      ownerEssoMap.group.visible = false;
      pickup.visible = false;
      sedan.visible = false;
      ownerActor.root.visible = false;
      mapmakerCatskills.root.visible = false;
      mapmakerClimaxMap.group.visible = false;
    } else if (isOwnerInsert) {
      storeGroup.visible = true;
      heroSign.visible = true;
      pickup.visible = true;
      pickup.position.set(-4.25, 0, -0.45);
      pickup.rotation.y = 0.72;
      sedan.visible = false;
      mapmakerCatskills.root.visible = false;
      mapmakerClimaxMap.group.visible = false;

      ownerEssoMap.group.visible = true;
      ownerEssoMap.group.position.set(-0.66, 0.94, 1.54);
      // Angled open reading tilt facing UP & toward BOTH storekeeper (on left-front) and camera!
      ownerEssoMap.group.rotation.set(0.56, -0.36, 0.04);
      ownerActor.root.visible = true;
      ownerActor.pose(cam, {
        t: time,
        at: [CATSKILLS_X - 1.12, 0, 1.66],
        expr: time > 57.2 ? "happy" : "smile",
        facing: 1,
        look: time > 57.5 ? 0.55 : 0.32,
        lookDown: time < 57.5 ? 0.36 : 0.08,
        leftArm: time > 57.6 ? "point" : "hip",
        rightArm: "table",
        reachWorld: {side: 1, target: [CATSKILLS_X - 0.80, 0.96, 1.56], amount: 0.92, lockTip: true},
      });
    } else if (isClimaxOrButton) {
      storeGroup.visible = true;
      heroSign.visible = true;
      ownerEssoMap.group.visible = false;

      pickup.visible = true;
      pickup.position.set(8.8, 0, -1.55);
      pickup.rotation.y = 0.35;

      const sayingWelcome = time >= T_WELCOME_BUTTON + 1.5;
      ownerActor.root.visible = true;
      ownerActor.pose(cam, {
        t: time,
        at: [CATSKILLS_X + 3.88, 0.28, -1.02],
        expr: "happy",
        talk: sayingWelcome && Math.sin(time * 22) > -0.1 ? "wide" : "none",
        facing: -1,
        look: -0.45,
        headTilt: Math.sin(time * 4.5) * 6,
        leftArm: "wave",
        rightArm: "hip",
        phase: time * 8.0,
      });

      const driveU = smooth01((time - T_DRIVE_OUT) / (T_STEP_OUT - 0.15 - T_DRIVE_OUT));
      const sedanX = lerp(-11.2, -3.15, driveU);
      sedan.visible = true;
      sedan.position.set(sedanX, 0, 2.75);
      sedan.rotation.y = Math.PI / 2;
      const brakePitch = Math.exp(-Math.pow((time - (T_STEP_OUT - 0.22)) / 0.20, 2)) * 0.032;
      sedan.rotation.x = brakePitch;
      for (const w of sedanWheels) {
        w.rotation.x = (sedanX + 11.2) * 2.6;
      }

      const stepped = time >= T_STEP_OUT - 0.08;
      mapmakerCatskills.root.visible = stepped;
      mapmakerClimaxMap.group.visible = stepped;

      if (stepped) {
        const walkStep = smooth01((time - T_STEP_OUT) / 1.15);
        const ox = CATSKILLS_X + lerp(0.10, 1.66, walkStep);
        const oz = lerp(2.35, 1.65, walkStep);
        const walking = walkStep > 0.02 && walkStep < 0.96;
        const lookedUp = time >= T_LOOK_UP - 0.06;
        const shockLock = time >= T_STORE_REVEAL - 1.4;

        mapmakerClimaxMap.group.position.set(ox - CATSKILLS_X - 0.34, lookedUp ? 0.92 : 1.00, oz + 0.04);
        mapmakerClimaxMap.group.rotation.set(lookedUp ? 0.68 : 0.54, 0.38, lookedUp ? -0.14 : 0.04);

        mapmakerCatskills.pose(cam, {
          t: time,
          at: [ox, 0, oz],
          mode: walking ? "walk" : "stand",
          phase: time * 6.8,
          facing: 1,
          look: 0.35,
          lookDown: 0,
          headTilt: lookedUp ? -16 : 0,
          tilt: shockLock ? -7 : 2,
          expr: !lookedUp ? "determined" : shockLock ? "shock" : "skeptical",
          leftArm: "rest",
          rightArm: shockLock ? "shrug" : "hip",
          reachWorld: {side: -1, target: [ox - 0.32, lookedUp ? 0.94 : 1.06, oz + 0.14], amount: 0.88, lockTip: true},
        });
      }
    }

    // Grounded dust puffs
    for (const p of puffs) {
      const u = (time - p.t0) / p.dur;
      if (u <= 0 || u >= 1) {
        p.mesh.visible = false;
        continue;
      }
      p.mesh.visible = true;
      p.mesh.position.set(
        p.base[0] + p.dir[0] * u,
        p.base[1] + p.dir[1] * u,
        p.base[2] + p.dir[2] * u,
      );
      const s = p.maxScale * (0.35 + 0.85 * Math.sin(u * Math.PI * 0.65));
      p.mesh.scale.set(s, s, 1);
      p.mesh.lookAt(cam.position);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(u * Math.PI) * 0.72;
    }
  };

  return {root, tick};
}
