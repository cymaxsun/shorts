import {useEffect, useLayoutEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {
  BloomEffect, BrightnessContrastEffect, HueSaturationEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from "postprocessing";
import * as T from "three";
import {GrainEffect, LensBlur} from "../../../templates/bridge/lensblur";
import {applyCamera, evaluateCamera, evalEase} from "../../lib/camera";
import {buildCaptionChunks, KineticCaptions} from "../../lib/captions";
import {
  buildEnvMap, createHybridInkPass, createStylizedSky, markNoInk, NOINK, noInkFallback, placePbrModel, stylizeModel, usePbrAssets,
  type PbrBundle,
} from "../../lib/pbr3d";
import {useRemotionThreeSync} from "../../lib/smooth3d";
import {StickActor} from "../../lib/stick2d";
import {DISSOLVE, DOORWAY_FPS, at, cameraWarnings, doorwayWords, sets, shotFrame, storyTime, type SetCue} from "./direction";

const FOLDER = "motel-room-he-never-entered";
const HDRI = "assets/pbr/hdri/citrus_orchard_puresky_1k.hdr";
const ASSETS = {hdris: [HDRI], models: [...new Set(sets.map(({asset}) => asset))].map(id => ({id, path: `${FOLDER}/${id}.glb`}))};
const CAPTIONS = buildCaptionChunks(doorwayWords);
const ramp = (time: number, start: number, end: number) => evalEase((time - start) / (end - start), "smooth");
const move = T.MathUtils.lerp;
/** World yaw from one floor point toward another, in the StickActor `heading` convention. */
const headingTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
const blendAngle = (a: number, b: number, u: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u;
const towardCamera = (cam: T.Camera, x: number, z: number) => Math.atan2(cam.position.x - x, cam.position.z - z);

function direction(root: T.Group, from: [number, number, number], color: string, power: number, center: T.Vector3, size: number) {
  const light = new T.DirectionalLight(color, power);
  light.position.copy(center).add(new T.Vector3(...from));
  light.target.position.copy(center);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.camera.left = -size;
  light.shadow.camera.right = size;
  light.shadow.camera.top = size;
  light.shadow.camera.bottom = -size;
  light.shadow.camera.near = .1;
  light.shadow.camera.far = 22;
  light.shadow.normalBias = .029;
  light.shadow.bias = -.00055;
  light.shadow.radius = 2.2;
  root.add(light, light.target);
  return light;
}

function bulb(root: T.Group, x: number, y: number, z: number, color: string, power: number, distance: number) {
  const light = new T.PointLight(color, power, distance);
  light.position.set(x, y, z);
  root.add(light);
}

const lightDesign = {
  porch: {key: [2.3, 3.8, -.8], warm: "#82b1f7", power: 1.42, sky: "#7b9ecb", floor: "#4e3645", fill: .58},
  ticket: {key: [-1.8, 3.6, -1.9], warm: "#a9c5ff", power: 1.20, sky: "#799ac5", floor: "#774747", fill: .52},
  cabin: {key: [1.9, 3.4, .6], warm: "#ddded7", power: 1.46, sky: "#9ebadd", floor: "#615166", fill: .56},
  takeoff: {key: [-3.4, 5.6, 1.8], warm: "#ffd9b7", power: 1.94, sky: "#a3bfea", floor: "#545474", fill: .70},
  travel: {key: [2.5, 5.5, -1.7], warm: "#9fbcff", power: 1.58, sky: "#819bcc", floor: "#52475d", fill: .62},
  ignition: {key: [1.5, 2.6, .4], warm: "#89bbfa", power: 1.55, sky: "#7098cd", floor: "#2e2a40", fill: .48},
  forecourt: {key: [1.1, 3.5, -2.8], warm: "#eac397", power: 1.55, sky: "#83adfa", floor: "#5f4962", fill: .54},
  security: {key: [.50, 3.6, 1.4], warm: "#c4bada", power: 1.85, sky: "#acaeb9", floor: "#726b7c", fill: .64},
  lobby: {key: [-2.5, 3.7, 1.65], warm: "#f6bd93", power: 1.62, sky: "#77aed1", floor: "#623f43", fill: .58},
  site: {key: [-4.8, 2.98, -.85], warm: "#ffcc96", power: 2.45, sky: "#b1c6ee", floor: "#796067", fill: .66},
  stash: {key: [-1.6, 3.6, -1.6], warm: "#a9c5ff", power: 1.15, sky: "#799ac5", floor: "#774747", fill: .52},
  turned: {key: [2.6, 5.2, 1.4], warm: "#9fbcff", power: 1.45, sky: "#7d96c8", floor: "#4a4258", fill: .58},
  crossing: {key: [-2.4, 5.2, 2.2], warm: "#a7c0ff", power: 1.30, sky: "#7189bb", floor: "#40394f", fill: .52},
  bag: {key: [-2.5, 3.7, 1.65], warm: "#f6bd93", power: 1.62, sky: "#77aed1", floor: "#623f43", fill: .58},
  room: {key: [2.2, 2.6, -1.9], warm: "#7f9fe8", power: .72, sky: "#4d5f88", floor: "#3a2d3d", fill: .30},
  scream: {key: [-3.2, 4.6, -1.6], warm: "#7d95d6", power: .62, sky: "#3b4a72", floor: "#272235", fill: .34},
} as const;

const WHEEL_RADIUS = .31;
const WHEELBASE = 2.66;

/** Arrival path into the gas station: a straight run down the near lane, then a gentle curve to the pump.
 *  Sampled by arc length so the body always points along its direction of travel. */
const arrival = (() => {
  const bezier = (u: number) => {
    const a: [number, number][] = [[-2.6, .64], [-1.4, .64], [-.6, .25], [.66, .25]];
    const w = [(1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u * u * (1 - u), u ** 3];
    return [0, 1].map(i => a.reduce((sum, point, j) => sum + point[i] * w[j], 0)) as [number, number];
  };
  const points: [number, number][] = [[-10.9, .64]];
  for (let i = 0; i <= 160; i++) points.push(bezier(i / 160));
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const total = lengths[lengths.length - 1];
  const at = (distance: number) => {
    const d = T.MathUtils.clamp(distance, 0, total);
    let i = lengths.findIndex(length => length >= d);
    i = Math.max(1, i);
    const u = (d - lengths[i - 1]) / Math.max(1e-6, lengths[i] - lengths[i - 1]);
    const [x0, z0] = points[i - 1];
    const [x1, z1] = points[i];
    return {x: move(x0, x1, u), z: move(z0, z1, u), yaw: Math.atan2(x1 - x0, z1 - z0)};
  };
  return {total, at};
})();

/** Cruise at constant speed, then brake evenly to a stop: position and speed stay continuous. */
function arrivalDistance(progress: number) {
  const brake = .68;
  const speed = 1 / (brake + (1 - brake) / 2);
  const p = T.MathUtils.clamp(progress, 0, 1);
  if (p < brake) return speed * p * arrival.total;
  const q = p - brake;
  return (speed * brake + speed * q - speed * q * q / (2 * (1 - brake))) * arrival.total;
}

const BORDER_PAINT = {turned: "#8c3a31", crossing: "#2f4a6b"} as const;

function duffel() {
  const group = new T.Group();
  const canvas = new T.MeshStandardMaterial({color: "#4c5a45", roughness: .86});
  const trim = new T.MeshStandardMaterial({color: "#2a2730", roughness: .7});
  const body = new T.Mesh(new T.CapsuleGeometry(.105, .30, 6, 18), canvas);
  body.rotation.z = Math.PI / 2;
  body.castShadow = true;
  group.add(body);
  for (const x of [-.09, .09]) {
    const band = new T.Mesh(new T.TorusGeometry(.107, .008, 6, 24), trim);
    band.rotation.y = Math.PI / 2;
    band.position.x = x;
    group.add(band);
  }
  const handle = new T.Mesh(new T.TorusGeometry(.075, .011, 6, 20, Math.PI), trim);
  handle.position.y = .1;
  group.add(handle);
  return group;
}

/** He drives the silver sedan himself in the travel shot: seated in the left seat, hands on the wheel. */
const DRIVER_SCALE = .82;
const DRIVER_SEAT = new T.Vector3(.38, .30, -.02);
const STEERING_GRIP = new T.Vector3(.30, 1.06, .46);

const visitor = {
  seed: 247, outfit: {style: "casual", primary: "#a24d3c", secondary: "#d9ab66", accent: "#553b44"},
  headgear: {hair: "parted", hairColor: "#36252a"},
} as const;

function buildSet(bundle: PbrBundle, cue: SetCue) {
  const root = new T.Group();
  const set = placePbrModel(root, bundle.models, cue.asset, {centerXZ: false, ground: false});
  stylizeModel(set, {
    blurAlbedo: 0, envMapIntensity: .52, normalFactor: .42, matteRoughness: [.46, .94],
    skipNames: ["Amber Lamps", "office", "fuel", "ticket-de", "ticket-dc", "usd", "cad", "dem", "puddle", "glass", "sedan-paint", "tire", "key-hand-ink", "cash-hand-ink"],
  });
  set.traverse(obj => {
    if (/^GroundFloor|^Distant|^Lane_paint|^Shoulder_line|^Single_strand|^Puddle|^HandInk/.test(obj.name)) {
      markNoInk(obj);
      if (obj instanceof T.Mesh) obj.castShadow = false;
    }
    if (/^HandInk/.test(obj.name) && obj instanceof T.Mesh && obj.material instanceof T.MeshStandardMaterial) {
      obj.material.transparent = false;
      obj.material.alphaTest = .35;
      obj.material.depthWrite = true;
      obj.material.needsUpdate = true;
    }
  });

  const actor = ["porch", "ticket", "cabin", "travel", "turned", "crossing", "forecourt", "lobby", "security", "stash", "bag"].includes(cue.id)
    ? new StickActor(visitor, {scale: cue.id === "porch" ? .96 : ["travel", "turned", "crossing"].includes(cue.id) ? DRIVER_SCALE : .99})
    : cue.id === "site" ? new StickActor({
      seed: 117, outfit: {style: "overalls", primary: "#427174", secondary: "#a4784f"},
      headgear: {hat: "hardhat", hatColor: "#df9a4c", hair: "tuft", hairColor: "#342b32"},
    }, {scale: 1.04}) : null;
  const clerk = cue.asset === "lobby" ? new StickActor({
    seed: 35, outfit: {style: "office", primary: "#385e5d", secondary: "#c99961"},
    headgear: {hair: "bob", hairColor: "#3a303b"},
  }, {scale: 1.12}) : null;
  const officer = cue.asset === "border" || cue.id === "scream" ? new StickActor({
    seed: cue.id === "scream" ? 88 : 72, build: cue.id === "scream" ? "stout" : "adult",
    outfit: {style: "guard", primary: cue.id === "scream" ? "#3c4150" : "#2f4560", secondary: "#c9b58a", accent: "#d8b45a"},
    headgear: {hat: "police_cap", hatColor: cue.id === "scream" ? "#2b2f3b" : "#25344a", hair: "tuft", hairColor: "#2f2730"},
  }, {scale: 1.0}) : null;
  const driver = cue.id === "forecourt" || cue.id === "site" || cue.id === "bag" ? new StickActor({
    seed: cue.id === "site" ? 63 : 57, build: "stout",
    outfit: {style: "overalls", primary: cue.id === "site" ? "#6e503d" : "#4a5369", secondary: "#b47e51"},
    headgear: {hat: cue.id === "site" ? "hardhat" : "baseball_cap", hatColor: cue.id === "site" ? "#bc9c5c" : "#626b5e", hair: "tuft", hairColor: "#322a30"},
  }, {scale: .96}) : null;
  for (const character of [actor, clerk, driver, officer]) if (character) root.add(character.root);

  const {key, sky: skyColor, floor, fill, warm, power} = lightDesign[cue.id];
  root.add(new T.HemisphereLight(skyColor, floor, fill));
  const sun = direction(root, [...key], warm, power, new T.Vector3(0, .1, 0), cue.asset === "road" ? 5.5 : 3.6);
  const bounce = new T.DirectionalLight(cue.id === "site" ? "#c0d2ee" : "#bfcee0", .24);
  bounce.position.set(3.1, 3.4, -.4);
  root.add(bounce);
  if (cue.id === "porch") {
    bulb(root, .96, 2.16, -.155, "#ffb269", 16.4, 3.5);
    bulb(root, -.57, 1.69, 1.34, "#f7ba79", 5.4, 3.5);
  }
  if (cue.id === "ticket") bulb(root, .57, 1.23, -.244, "#ffbf84", 5.7, 2.75);
  if (cue.id === "cabin") {
    bulb(root, .37, 1.58, -.37, "#93baff", 3.95, 2.63);
    bulb(root, -.47, 2.19, -.05, "#ffd2a2", 3.1, 2.74);
  }
  if (cue.asset === "lobby") {
    bulb(root, 1.15, 1.46, -.72, "#ffbf76", 9.4, 2.48);
    bulb(root, -1.69, 1.89, -2.05, "#ffb96d", 10.4, 3.5);
    bulb(root, 1.68, 1.91, -2.04, "#ffbe7c", 8.1, 3.36);
    bulb(root, -1.71, 2.07, -.19, "#7fbcf6", 10.2, 3.94);
  }
  if (cue.asset === "road") {
    bulb(root, 1.68, 2.86, -1.79, "#ffe0ad", 36, 5.8);
    bulb(root, -1.76, 2.89, -1.79, "#d3defb", 27, 5.3);
  }
  if (cue.id === "ignition") bulb(root, .50, 1.26, .67, "#ffca9a", 4.0, 2.5);
  if (cue.id === "stash") bulb(root, .57, 1.23, -.244, "#ffbf84", 6.2, 2.75);
  if (cue.asset === "border") {
    bulb(root, .2, 3.4, -.6, "#e4ecff", 22, 6.5);
    bulb(root, .2, 3.4, 1.7, "#e4ecff", 18, 6.5);
    bulb(root, -.55, 1.35, -1.48, "#ffc68f", 3.2, 2.4);
  }
  if (cue.id === "room") {
    bulb(root, 1.0, 2.1, 3.0, "#ffbf84", 2.3, 4.6);
    bulb(root, 1.95, 1.6, -1.6, "#7d9ff0", 2.6, 3.2);
  }
  const flashlight = cue.id === "scream" ? new T.SpotLight("#ffe7b8", 6.5, 9, .33, .55, 1.6) : null;
  if (flashlight) root.add(flashlight, flashlight.target);
  const clueLight = cue.id === "site" ? new T.SpotLight("#ffe1b4", 0, 1.55, .39, .86, 2) : null;
  if (clueLight) {
    clueLight.position.set(.07, .72, .66);
    clueLight.target.position.set(.46, .042, .306);
    root.add(clueLight, clueLight.target);
  }

  const sky = ["porch", "cabin", "takeoff", "site", "scream"].includes(cue.id) || cue.asset === "road" || cue.asset === "border"
    ? createStylizedSky({moonDir: [-.12, .38, -1], glowDir: cue.id === "site" ? [-.8, 0, -1] : [.7, 0, -1]})
    : null;
  if (sky) {
    markNoInk(sky.mesh);
    root.add(sky.mesh);
  }
  noInkFallback(root);
  const node = (name: string) => {
    // Blender suffixes duplicate names across scenes (CarPivot.001), which glTF sanitizes to CarPivot001.
    const object = set.getObjectByName(name) ?? set.getObjectByName(`${name}001`);
    if (!object) throw new Error(`The ${cue.asset} Blender export is missing ${name}`);
    return object;
  };
  const wheels = cue.asset === "road" || cue.asset === "border" ? [0, 1, 2, 3].map(i => node(`SedanWheel${i}`)) : [];
  if (cue.asset === "border") {
    set.traverse(object => {
      if (!(object instanceof T.Mesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      object.material = materials.map(material => {
        if (material.name !== "sedan-paint") return material;
        const paint = (material as T.MeshStandardMaterial).clone();
        paint.color.set(BORDER_PAINT[cue.id as keyof typeof BORDER_PAINT]);
        return paint;
      });
      if (object.material.length === 1) object.material = object.material[0];
    });
  }
  if (cue.asset === "ticket") {
    node("Stash").visible = cue.id === "stash";
    if (cue.id === "stash") set.traverse(object => { if (/^Open_fare_schedule/.test(object.name)) object.visible = false; });
    for (const name of ["GermanyTicket", "WashingtonTicket"]) node(name).visible = cue.id === "ticket";
  }
  if (cue.asset === "site") node("Evidence").visible = cue.id === "site";
  if (cue.id === "room") set.traverse(object => {
    if (object instanceof T.Mesh && !Array.isArray(object.material) && object.material.name === "Amber Lamps") {
      const lamp = (object.material as T.MeshStandardMaterial).clone();
      lamp.emissiveIntensity = .04;
      lamp.color.multiplyScalar(.45);
      object.material = lamp;
    }
  });
  // Car windows are clear glass so the cabin reads through them.
  const carGlass = new T.MeshStandardMaterial({
    color: "#9fb6c8", transparent: true, opacity: .34, roughness: .05, metalness: .2, depthWrite: false, envMapIntensity: 1.2,
  });
  set.traverse(object => {
    if (object instanceof T.Mesh && /^Sedan_(windshield|rear_window|front_door_glass|rear_door_glass)/.test(object.name)) {
      object.material = carGlass;
      object.renderOrder = 2;
    }
  });
  const bag = cue.id === "bag" ? duffel() : null;
  if (bag) root.add(bag);
  const bills = cue.id === "site" ? [0, 1, 2, 3, 4, 5, 6].map(i => {
    const object = node(`EvidenceBill${i}`);
    return {object, height: object.position.y};
  }) : [];
  const change = cue.asset === "lobby" ? node("CounterChange") : null;
  if (change) change.visible = false;
  const coins = change?.children.map(object => ({object, rest: object.position.clone()})) ?? [];
  return {root, actor, clerk, driver, officer, sun, node, sky, wheels, bills, change, coins, clueLight, flashlight, bag};
}

type Set = ReturnType<typeof buildSet>;
const turn = (t: number, start: number, stop: number) => {
  const progress = ramp(t, start, stop);
  return Math.sin(Math.PI * progress);
};

/** Seats the visitor behind the wheel of the sedan, wherever the car is this frame. */
function driveSeat(actor: StickActor, cam: T.PerspectiveCamera, geometry: T.Object3D, live: number, o: {
  heading?: number; look?: number; lookDown?: number; tilt?: number; headTilt?: number; grip?: number;
  light?: number;
}) {
  geometry.updateWorldMatrix(true, false);
  const world = (v: T.Vector3) => geometry.localToWorld(v.clone()).toArray() as [number, number, number];
  const yaw = new T.Euler().setFromQuaternion(geometry.getWorldQuaternion(new T.Quaternion()), "YXZ").y;
  actor.pose(cam, {
    at: world(DRIVER_SEAT), t: live, mode: "sit",
    heading: yaw + (o.heading ?? 0), expr: "nervous",
    look: o.look ?? 0, lookDown: o.lookDown ?? .05, tilt: o.tilt ?? 0, headTilt: o.headTilt ?? 0, light: o.light ?? -1.55,
    feetWorld: [
      {ankle: world(new T.Vector3(.30, .71, .42)), toe: world(new T.Vector3(.30, .71, .52))},
      {ankle: world(new T.Vector3(.48, .71, .40)), toe: world(new T.Vector3(.48, .71, .50))},
    ],
    reachWorld: {side: 1, target: world(STEERING_GRIP), amount: o.grip ?? 1, lockTip: true},
  });
}

function act(cue: SetCue, world: Set, cam: T.PerspectiveCamera, frame: number) {
  const t = storyTime(cue, frame);
  const live = frame / DOORWAY_FPS;
  const {actor, clerk, driver, officer, sun, node, wheels, bills, change, coins, clueLight, flashlight, bag} = world;
  if (cue.id === "porch" && actor) {
    const open = ramp(t, .02, .75);
    const step = ramp(t, .45, 1.07);
    const meetsGaze = ramp(t, .49, .90);
    const towardViewer = ramp(t, 1.08, 1.74);
    const x = move(.073, .152, step);
    const z = move(-.91, -.65, step);
    node("DoorHinge").rotation.y = -.90 - .68 * open + .04 * Math.sin(t * 8) * (1 - open);
    actor.pose(cam, {
      at: [x, 0, z], t: live, turn: -135 * (1 - meetsGaze) ** 1.4,
      mode: step > .03 && step < .99 ? "walk" : "stand", phase: step * .92,
      expr: "nervous",
      blink: Math.max(0, 1 - Math.abs(t - .71) / .07), sweat: false,
      tilt: -11 * (1 - meetsGaze) + 8 * towardViewer, headTilt: -13 * (1 - meetsGaze) + 4 * towardViewer,
      look: move(-.45, .02, meetsGaze), lookDown: move(.16, .03, meetsGaze),
      leftArm: "rest", rightArm: "rest", light: -1.20,
    });
  }

  if (cue.id === "ticket" && actor) {
    const discard = ramp(t, 4.94, 5.64);
    const germany = node("GermanyTicket");
    const washington = node("WashingtonTicket");
    germany.position.set(-.09 - .50 * discard, .968 + .054 * Math.sin(Math.PI * discard), .23 + .15 * discard);
    germany.rotation.y = -.11 - .64 * discard;
    germany.rotation.z = .14 * Math.sin(Math.PI * discard);
    washington.position.set(.29, .968, .045);
    washington.rotation.y = .045;
    const amount = ramp(t, 4.35, 5.05) * (1 - ramp(t, 5.57, 5.98));
    actor.pose(cam, {
      at: [-.99 - .061 * discard, 0, .234 + .068 * discard], t: live, expr: "nervous",
      turn: 50, lookDown: .54 + .19 * amount, look: .4,
      tilt: 14 * amount, headTilt: 6 * amount, light: -1.65, leftArm: "rest",
      reachWorld: {side: 1, target: [germany.position.x - .31, germany.position.y + .022, germany.position.z + .024], amount, lockTip: t > 4.93 && t < 5.72},
    });
  }

  if (cue.id === "cabin" && actor) {
    const acceleration = ramp(t, 5.76, 6.73);
    const buckle = turn(t, 5.87, 6.42);
    const check = ramp(t, 5.63, 6.36);
    node("WindowRunway").position.set(-.34 - 2.16 * acceleration, -.25 * acceleration, 0);
    actor.pose(cam, {
      at: [-.443 + .037 * buckle, .185, .145 - .041 * acceleration], t: live, mode: "sit",
      expr: "nervous", turn: 18 + 38 * check, look: .1 + .3 * check, lookDown: .12 + .25 * buckle,
      tilt: -9 * acceleration, headTilt: 8 * check - 8 * buckle, light: -.97,
      feetWorld: [
        {ankle: [-.52, .025, .432], toe: [-.565, .025, .49]},
        {ankle: [-.39, .025, .421], toe: [-.363, .025, .48]},
      ],
      reachWorld: {side: 1, target: [-.146, .771, .054], amount: .89 * ramp(t, 5.67, 6.29), lockTip: true},
    });
  }

  if (cue.id === "takeoff") {
    const progress = T.MathUtils.clamp((t - 6.84) / 1.53, 0, 1);
    const lift = T.MathUtils.clamp((t - 7.02) / 1.35, 0, 1);
    const plane = node("Airliner");
    plane.position.set(-.84 + 9.30 * progress, .01 + 3.27 * lift ** 1.44, .25);
    plane.rotation.z = .177 * ramp(t, 7.00, 7.45);
    plane.rotation.x = -.086 * ramp(t, 7.40, 8.24);
    for (let i = 0; i < 3; i++) node(`AirWheel${i}`).rotation.z = -9.30 * Math.min(progress, .48) / (i === 2 ? .271 : .363);
    sun.position.x = plane.position.x - 3.4;
    sun.target.position.x = plane.position.x;
  }

  if (cue.asset === "road") {
    const progress = (t - 8.20) / 4.54;
    const distance = arrivalDistance(progress);
    const pose = arrival.at(distance);
    const ahead = arrival.at(distance + .25);
    const curvature = Math.atan2(Math.sin(ahead.yaw - pose.yaw), Math.cos(ahead.yaw - pose.yaw)) / .25;
    const braking = ramp(t, 8.20 + .68 * 4.54, 8.20 + .86 * 4.54) * (1 - ramp(t, 12.74, 13.15));
    const car = node("CarPivot");
    car.rotation.order = "YXZ";
    car.position.set(pose.x, .004 * Math.sin(distance * 3.1) * (1 - ramp(t, 11.8, 12.6)), pose.z);
    car.rotation.y = pose.yaw;
    car.rotation.x = .016 * braking;
    for (const [i, wheel] of wheels.entries()) {
      wheel.rotation.order = "YXZ";
      wheel.rotation.x = distance / WHEEL_RADIUS;
      wheel.rotation.y = i < 2 ? Math.atan(WHEELBASE * curvature) : 0;
    }
    sun.position.x += car.position.x - sun.target.position.x;
    sun.target.position.x = car.position.x;
    node("CarKey").visible = false;
    if (cue.id === "travel" && actor) {
      const parked = ramp(t, 12.6, 13.3);
      const glance = ramp(t, 9.3, 9.8) * (1 - ramp(t, 10.3, 10.8));
      driveSeat(actor, cam, node("CarGeometry"), live, {
        heading: .35 * glance + .5 * parked, look: .15 * glance + .3 * parked, lookDown: .05 + .1 * parked,
        tilt: -4 * braking, headTilt: 6 * glance, grip: 1 - .7 * parked,
      });
    }
  }

  if (cue.id === "ignition") {
    const turner = node("IgnitionTurn");
    const attempt = turn(t, 14.51, 14.98) + turn(t, 15.02, 15.37) * .71;
    turner.rotation.z = -.72 * attempt;
    turner.position.z = -.048 - .023 * ramp(t, 14.27, 14.46) + .117 * ramp(t, 15.36, 15.85);
  }

  if (cue.id === "forecourt" && actor && driver) {
    const arrival = ramp(t, 15.81, 16.64);
    const offer = ramp(t, 16.09, 16.72);
    const pass = ramp(t, 16.71, 16.97);
    const inspect = ramp(t, 16.96, 17.29) * (1 - ramp(t, 17.87, 18.27));
    const shakePhase = T.MathUtils.clamp((t - 17.29) / .56, 0, 1);
    const shake = Math.sin(shakePhase * Math.PI * 4.3) * Math.sin(Math.PI * shakePhase);
    const lookBack = ramp(t, 17.72, 18.08) * (1 - ramp(t, 18.32, 18.64));
    const leave = ramp(t, 18.35, 19.43);
    const driverX = move(1.19, .52, arrival) - .92 * leave;
    const driverZ = 1.30 - .12 * leave;
    const visitorX = -.355 + .085 * offer * (1-pass) - .075 * lookBack - .90 * leave;
    const visitorZ = 1.42 - .055 * lookBack - .08 * leave;
    const carKey = node("CarKey");
    carKey.visible = true;
    carKey.position.set(
      move(visitorX + .14 + .18 * offer, driverX - .21 - .144 * inspect, pass),
      move(.88 + .22 * offer, 1.038 + .081 * inspect - .158 * leave, pass),
      move(visitorZ + .108, driverZ + .18 + .143 * inspect, pass),
    );
    carKey.rotation.z = -.63 + .47 * offer + .76 * inspect + .15 * shake;
    carKey.rotation.y = .07 + .61 * inspect;
    const grip: [number, number, number] = [carKey.position.x, carKey.position.y + .011, carKey.position.z + .005];
    const walkOff = Math.min(1, leave * 4);
    const visitorHeading = blendAngle(blendAngle(
      blendAngle(towardCamera(cam, visitorX, visitorZ), headingTo(visitorX, visitorZ, driverX, driverZ), .6),
      headingTo(visitorX, visitorZ, .66, .25), lookBack), headingTo(0, 0, -.90, -.08), walkOff);
    actor.pose(cam, {
      at: [visitorX, 0, visitorZ], t: live, heading: visitorHeading,
      mode: leave > .01 ? "walk" : "stand", phase: leave * 2.8,
      expr: "nervous",
      lookDown: .30 * offer * (1-pass) + .28 * lookBack,
      look: .3 - .6 * lookBack,
      tilt: 11 * offer * (1-pass) - 13 * lookBack - leave * 9, headTilt: 6 * offer - 15 * lookBack, light: -1.62,
      rightArm: "rest", reachWorld: {side: 1, amount: 1 - ramp(t, 16.86, 17.12), lockTip: true, target: grip},
    });
    driver.pose(cam, {
      at: [driverX, 0, driverZ], t: live, mode: arrival < .98 || leave > .015 ? "walk" : "stand",
      phase: arrival * 1.88 + leave * 2.5,
      expr: pass < .5 ? "deadpan" : inspect > .6 ? "skeptical" : "stern",
      heading: blendAngle(blendAngle(headingTo(1, 0, 0, 0),
        blendAngle(towardCamera(cam, driverX, driverZ), headingTo(driverX, driverZ, visitorX, visitorZ), .6), Math.min(1, arrival * 1.2)),
        headingTo(0, 0, -.92, -.12), Math.min(1, leave * 4)),
      look: -.2 - .3 * inspect + .22 * shake, lookDown: .47 * inspect,
      headTilt: -6 * inspect + 18 * shake, tilt: 8 * (1 - arrival) - 8 * inspect - 9 * leave, light: -1.85,
      reachWorld: {side: -1, amount: ramp(t, 16.49, 16.86), lockTip: true, target: grip},
    });
  }

  if (cue.id === "security" && actor && clerk) {
    const visit = Math.min(4, Math.floor((t - 19.28) / .63));
    const u = T.MathUtils.clamp((t - 19.28 - visit * .63) / .63, 0, 1);
    const entering = visit % 2 === 0;
    actor.pose(cam, {
      at: [move(entering ? -1.54 : -.53, entering ? -.58 : -1.59, u), 0,
        move(entering ? 1.31 : .27, entering ? .27 : 1.31, u)],
      t: live, mode: "walk", phase: t*2.36,
      heading: entering ? headingTo(-1.54, 1.31, -.58, .27) : headingTo(-.53, .27, -1.59, 1.31),
      expr: "nervous", tilt: entering ? 7 : -9, look: entering ? .3 : -.3, light: -1.0,
    });
    clerk.pose(cam, {at: [.31, .13, -1.39], t: live, expr: "deadpan", turn: -25, headTilt: 5, look: -.2});
  }

  if (cue.id === "stash" && actor) {
    const zip = ramp(t, 2.85, 3.65) * (1 - ramp(t, 4.35, 4.8));
    const glance = ramp(t, 4.5, 4.9) * (1 - ramp(t, 5.3, 5.75));
    actor.pose(cam, {
      at: [-.99, 0, .234], t: live, expr: "nervous", turn: move(55, -95, glance),
      look: move(.35, -.3, glance), lookDown: .12 + .5 * (1 - glance), tilt: 11 * zip - 7 * glance,
      headTilt: 6 * zip - 11 * glance, light: -1.65, leftArm: "rest",
      reachWorld: {side: 1, target: [-.43, 1.07, .33], amount: .92 * zip, lockTip: zip > .6},
    });
  }

  if (cue.asset === "border" && officer) {
    const car = node("CarPivot");
    const gate = node("BorderGate");
    if (cue.id === "turned") {
      const arrive = ramp(t, 8.6, 9.75);
      const back = ramp(t, 12.0, 12.95);
      const x = move(-4.7, -1.45, arrive) - 2.1 * back ** 1.7;
      car.position.set(x, .006 * Math.sin(t * 31) * (1 - arrive), .55);
      car.rotation.y = Math.PI / 2 + .11 * back;
      for (const wheel of wheels) wheel.rotation.x = (x + 4.7) / WHEEL_RADIUS;
      gate.rotation.x = 0;
      const lean = ramp(t, 9.55, 10.1);
      const shakePhase = T.MathUtils.clamp((t - 11.0) / .7, 0, 1);
      const shake = Math.sin(shakePhase * Math.PI * 4.3) * Math.sin(Math.PI * shakePhase);
      const point = ramp(t, 11.7, 12.05);
      officer.pose(cam, {
        at: [-.30, 0, -.62], t: live, expr: t > 10.2 ? "stern" : "skeptical", turn: move(-35, -60, lean) + 35 * point,
        look: .55 - .4 * point, lookDown: .12 * lean, tilt: 9 * lean - 5 * point, headTilt: -8 * lean + 18 * shake,
        rightArm: point > .5 ? "point" : "rest", leftArm: "hip", light: -1.4,
      });
      if (actor) driveSeat(actor, cam, node("CarGeometry"), live, {
        heading: 1.1 * lean * (1 - back), look: .4 * lean, lookDown: .05, tilt: -6 * lean + 4 * shake,
        headTilt: 6 * lean, grip: 1 - .6 * lean * (1 - back), light: -1.4,
      });
    } else {
      const lift = ramp(t, 18.45, 19.35);
      gate.rotation.x = -1.32 * lift;
      const drive = T.MathUtils.clamp((t - 18.1) / 3.8, 0, 1);
      const x = -5.4 + 11.9 * drive ** 1.3;
      car.position.set(x, .005 * Math.sin(t * 29), .55);
      car.rotation.y = Math.PI / 2;
      for (const wheel of wheels) wheel.rotation.x = (x + 5.4) / WHEEL_RADIUS;
      officer.pose(cam, {
        at: [-.30, 0, -.62], t: live, expr: "deadpan", turn: move(-55, -15, drive), look: .2 * drive,
        rightArm: t > 18.6 && t < 21.2 ? "wave" : "rest", phase: live * 2.4, leftArm: "hip", light: -1.4,
      });
      if (actor) driveSeat(actor, cam, node("CarGeometry"), live, {
        heading: .25 * (1 - lift), look: -.1, tilt: -3 * drive, light: -1.4,
      });
    }
  }

  if (cue.id === "bag" && actor && driver && clerk && bag) {
    const enter = ramp(t, 42.3, 43.35);
    const drop = ramp(t, 43.4, 43.85);
    const leave = ramp(t, 44.05, 44.95);
    const dx = move(-1.85, -1.0, enter) - .9 * leave;
    const dz = move(1.65, .88, enter) + .7 * leave;
    bag.position.set(move(-1.85, -1.0, enter) + .22, move(.66, .105, drop), move(1.65, .88, enter) + .06);
    bag.rotation.y = .25;
    driver.pose(cam, {
      at: [dx, 0, dz], t: live, mode: enter < .98 || leave > .01 ? "walk" : "stand", phase: enter * 2.2 + leave * 2.0,
      expr: "deadpan", look: 0, lookDown: .35 * drop * (1 - leave),
      heading: blendAngle(blendAngle(headingTo(-1.85, 1.65, -1.0, .88),
        blendAngle(towardCamera(cam, dx, dz), headingTo(dx, dz, -.32, .50), .55), ramp(t, 43.2, 43.5)),
        headingTo(-1.0, .88, -1.9, 1.58), Math.min(1, leave * 4)),
      tilt: 10 * drop * (1 - leave), light: -1.8,
      reachWorld: {side: 1, target: [bag.position.x, bag.position.y + .17, bag.position.z], amount: 1 - ramp(t, 43.85, 44.05), lockTip: true},
    });
    const notice = ramp(t, 42.75, 43.2);
    actor.pose(cam, {
      at: [-.32, 0, .50], t: live, expr: "nervous", look: -.15 * notice,
      heading: blendAngle(towardCamera(cam, -.32, .50), headingTo(-.32, .50, dx, dz), .5 * notice),
      lookDown: .1 + .35 * drop, tilt: -4 * notice, headTilt: -7 * notice, light: -1.86,
    });
    clerk.pose(cam, {at: [.30, .13, -1.28], t: live, expr: "deadpan", turn: -25, look: -.3, headTilt: -4, light: -1.55});
  }

  if (cue.id === "scream" && officer && flashlight) {
    const walk = ramp(t, 58.5, 61.0);
    const startle = ramp(t, 61.35, 61.7);
    const x = move(2.75, 1.85, walk);
    const z = 3.05 - .15 * walk;
    officer.pose(cam, {
      at: [x, 0, z], t: live, mode: walk > .01 && walk < .99 ? "walk" : "stand", phase: walk * 3.2,
      expr: startle > .4 ? "shock" : "deadpan", look: 0, lookDown: .2 * (1 - startle),
      heading: blendAngle(walk < .99 ? headingTo(2.75, 3.05, 1.85, 2.9) : towardCamera(cam, x, z) - .5,
        blendAngle(towardCamera(cam, x, z), headingTo(x, z, -.3, -1.3), .62), startle),
      tilt: -6 * startle, headTilt: -10 * startle, rightArm: "hold_prop", rightProp: "flashlight", light: -2.2,
    });
    flashlight.position.set(x - .18, .98, z);
    flashlight.target.position.set(move(x - 1.4, -.7, startle), 0, move(z - .9, -.5, startle));
  }

  if (cue.id === "lobby" && actor && clerk && change) {
    const approach = ramp(t, 22.49, 23.31);
    const exit = ramp(t, 24.70, 26.19);
    const atX = move(move(-1.13, -.47, approach), -2.16, exit);
    const atZ = move(.73 - .48 * approach, .93, exit);
    const slip = ramp(t, 23.29, 24.10);
    const pickup = ramp(t, 24.36, 24.65);
    const room = node("RoomKey");
    room.position.set(move(move(.30, .075, slip), atX + .24, pickup),
      move(1.164, .86, pickup) + .095 * turn(t, 24.37, 24.67),
      move(move(-.72, -.234, slip), atZ + .121, pickup));
    room.rotation.y = -.32 * slip - .19 * pickup;
    const target = [room.position.x, room.position.y + .012, room.position.z] as [number, number, number];
    const offer = ramp(t, 23.47, 24.03);
    const release = ramp(t, 24.00, 24.14);
    change.visible = t >= 23.58;
    change.position.set(move(-.015, -.267, offer), move(1.32, 1.176, offer) - .018 * release,
      move(-.69, -.357, offer));
    for (const [i, {object, rest}] of coins.entries()) {
      const settle = ramp(t, 24.00 + i * .019, 24.16 + i * .019);
      object.position.set(rest.x * settle, move((4 - i) * .008 + .004, rest.y, settle) + .010 * turn(t, 24.04, 24.18),
        rest.z * settle);
    }
    const coinContact = [change.position.x, change.position.y + .035, change.position.z - .008] as [number, number, number];
    const nerves = ramp(live, 50.05, 50.45) * (1 - ramp(live, 51.55, 51.95));
    actor.pose(cam, {
      at: [atX, 0, atZ], t: live, expr: "nervous",
      heading: blendAngle(blendAngle(blendAngle(headingTo(-1.13, .73, -.47, .25),
        blendAngle(towardCamera(cam, atX, atZ), headingTo(atX, atZ, .30, -1.28), .4), Math.min(1, approach * 1.15)),
        blendAngle(towardCamera(cam, atX, atZ), headingTo(atX, atZ, -1.72, 1.28), .65), nerves),
        headingTo(-.47, .25, -2.16, .93), Math.min(1, exit * 4)),
      look: exit > .07 ? -.2 : move(.3, -.3, nerves), lookDown: .38 * (1 - exit) * (1 - nerves),
      tilt: exit > .07 ? -10 : 9 - 14 * nerves, headTilt: -12 * nerves,
      mode: exit > .01 || approach < .97 ? "walk" : "stand", phase: t * 2.36,
      light: -1.86, reachWorld: {side: 1, amount: ramp(t, 23.76, 24.42), lockTip: true, target},
    });
    clerk.pose(cam, {
      at: [.30, .13, -1.28], t: live, expr: t < 24.79 ? "skeptical" : "deadpan", turn: -22, look: -.35,
      lookDown: .18 + .42 * turn(t, 23.18, 24.34), tilt: 8 * turn(t, 23.14, 24.23), headTilt: -4, light: -1.55,
      reachWorld: {side: 1, amount: ramp(t, 23.08, 23.42) * (1 - ramp(t, 24.03, 24.31)), lockTip: true, target},
      offHandWorld: {side: -1, amount: ramp(t, 23.44, 23.62) * (1 - ramp(t, 24.02, 24.32)),
        lockTip: true, target: coinContact},
    });
  }

  if (cue.id === "site" && actor && driver) {
    const step = ramp(t, 26.72, 28.37);
    const workerZ = move(-1.53, .49, step);
    const workerTurn = T.MathUtils.smootherstep(workerZ, .11, .48);
    const notice = ramp(t, 28.15, 29.08);
    const traceClue = ramp(t, 29.72, 30.53);
    const closeLight = ramp(t, 34.77, 36.09);
    if (clueLight) clueLight.intensity = 2.85 * closeLight;
    sun.intensity = move(lightDesign.site.power, 1.72, closeLight);
    const platformY = (z: number) => .36 * T.MathUtils.clamp((.14-z)/.62, 0, 1);
    actor.pose(cam, {
      at: [-.11 - .82 * workerTurn, platformY(workerZ), workerZ], t: live,
      mode: step < .985 ? "walk" : "stand", phase: step * 4.7,
      expr: notice > .51 ? "shock" : "deadpan", look: .1 + .2 * notice - .3 * traceClue,
      heading: blendAngle(headingTo(0, -1, -.12 * workerTurn, 0),
        blendAngle(towardCamera(cam, -.11 - .82 * workerTurn, workerZ), headingTo(-.93, .49, -.2, .42), .6), notice),
      lookDown: .74 * notice + .14 * traceClue, tilt: 14 * notice, headTilt: 9 * notice + 5 * traceClue, light: -2.74,
      reachWorld: {side: 1, target: [-.57, .63, .62], amount: .73 * ramp(t, 28.61, 29.39)},
    });
    const arrive = ramp(t, 27.07, 29.06);
    const followerZ = move(-2.07, .11, arrive);
    const followerTurn = T.MathUtils.smootherstep(followerZ, -.018, .107);
    const backAway = ramp(t, 29.82, 31.22);
    driver.pose(cam, {
      at: [-.11 + .79 * followerTurn + .87 * backAway, platformY(followerZ) * (1 - followerTurn), followerZ - .051 * backAway], t: live,
      mode: arrive < .98 || (backAway > .01 && backAway < .99) ? "walk" : "stand", phase: arrive * 5.0 + backAway * 1.64,
      expr: t > 28.75 ? "stern" : "deadpan", look: -.2, lookDown: .61 * notice,
      heading: backAway > .01 && backAway < .99 ? headingTo(0, 0, 1, -.06)
        : blendAngle(headingTo(0, -1, .1 * followerTurn, 0), blendAngle(towardCamera(cam, .68, .06), headingTo(.68, .06, -.2, .42), .55), notice),
      tilt: -8 * notice, headTilt: -5 * notice, light: -2.62,
    });
    for (const [index, {object, height}] of bills.entries()) {
      const flutter = turn(t, 32.57 + .106 * index, 33.34 + .085 * index);
      object.position.y = height + (index % 3 === 0 ? .014 : .0014) * flutter;
      object.rotation.x = flutter * Math.sin(t * 30 + index) * .11;
    }
  }
}

function SetView({bundle, cue, frame}: {bundle: PbrBundle; cue: SetCue; frame: number}) {
  const {scene, gl, camera} = useThree();
  const cam = camera as T.PerspectiveCamera;
  const world = useMemo(() => buildSet(bundle, cue), [bundle, cue]);
  const environment = useMemo(() => buildEnvMap(gl, bundle.hdris[HDRI]), [bundle, gl]);
  const effects = useMemo(() => ({
    ink: createHybridInkPass(scene, cam, {
      color: "#211922", strength: .78, widthNear: 2.70, widthFar: 1.27, distNear: 1.7, distFar: 8.5,
      creaseScale: .52, concaveGain: .41,
    }),
    lens: new LensBlur({maxCoC: 7.0, nearScale: .53}),
    bloom: new BloomEffect({luminanceThreshold: .96, intensity: .25, mipmapBlur: true}),
    tone: new ToneMappingEffect({mode: ToneMappingMode.ACES_FILMIC}),
    saturation: new HueSaturationEffect({saturation: cue.id === "security" ? -.65 : .14}),
    contrast: new BrightnessContrastEffect({brightness: .005, contrast: .077}),
    vignette: new VignetteEffect({offset: .48, darkness: cue.id === "security" ? .39 : .24}),
    grain: new GrainEffect({amount: cue.id === "security" ? .034 : .013, cellPx: cue.id === "security" ? 2.65 : 1.65}),
  }), [scene, cam, cue.id]);
  useLayoutEffect(() => {
    scene.environment = environment;
    scene.environmentIntensity = .31;
    return () => { scene.environment = null; environment.dispose(); };
  }, [scene, environment]);
  useEffect(() => () => {
    for (const character of [world.actor, world.clerk, world.driver, world.officer]) character?.dispose();
    world.root.traverse(object => {
      if (object instanceof T.Mesh && !object.layers.isEnabled(NOINK)) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material.dispose();
      }
    });
    if (world.sky) {
      const {geometry, material} = world.sky.mesh;
      geometry.dispose();
      for (const item of [material].flat()) item.dispose();
    }
    effects.ink.dispose();
    effects.lens.dispose();
  }, [world, effects]);

  const view = evaluateCamera(frame, cue.camera, {fps: DOORWAY_FPS, path: "spline", kicks:
    cue.id === "ignition" ? [{f: shotFrame(cue, 14.76), amp: .016, rollDeg: .63, dur: 7}] : []});
  applyCamera(cam, view);
  cam.layers.enable(NOINK);
  act(cue, world, cam, frame);
  effects.lens.focus = view.focusDist;
  effects.lens.cInf = cue.id === "security" ? 1.9 : 6.2;
  effects.grain.seed = frame;
  const sky = cue.id === "cabin" || cue.id === "takeoff"
    ? {top: "#24375d", mid: "#696d88", horizon: "#d29378", glow: "#f2ac86", glowAmount: .28, clouds: .38, exposure: .85}
    : cue.id === "site"
    ? {top: "#496a9f", mid: "#879fc4", horizon: "#edbb9a", glow: "#ffd779", glowAmount: .35, clouds: .24, exposure: .73}
    : {top: "#0b1840", mid: "#22355a", horizon: "#41466e", glow: "#767bc5", glowAmount: .25, stars: .42, moon: .44, clouds: .36, exposure: .78};
  world.sky?.update(cam, frame / DOORWAY_FPS, sky);
  useRemotionThreeSync(frame, `Motel ${cue.id} set`);
  return <>
    <color attach="background" args={["#262b45"]} />
    {world.sky && <fog attach="fog" args={[sky.horizon, cue.id === "takeoff" ? 16 : cue.id === "site" ? 9 : 7,
      cue.id === "takeoff" ? 52 : cue.id === "site" ? 29 : 37]} />}
    <primitive object={world.root} dispose={null} />
    <EffectComposer multisampling={2}>
      <primitive object={effects.ink} />
      <primitive object={effects.lens.pre} />
      <primitive object={effects.lens.main} />
      <primitive object={effects.bloom} />
      <primitive object={effects.tone} />
      <primitive object={effects.saturation} />
      <primitive object={effects.contrast} />
      <primitive object={effects.vignette} />
      <primitive object={effects.grain} />
    </EffectComposer>
  </>;
}

function CctvStamp({progress}: {progress: number}) {
  const clock = 18 * 3600 + 57 * 60 + 14 + Math.floor(progress * 40 * 60);
  const pad = (value: number) => String(value).padStart(2, "0");
  const time = `${pad(Math.floor(clock / 3600))}:${pad(Math.floor(clock / 60) % 60)}:${pad(clock % 60)}`;
  return <AbsoluteFill style={{padding: "150px 70px", fontFamily: "Menlo, monospace", color: "#eef2e6",
    fontSize: 44, letterSpacing: 2, textShadow: "0 0 6px #000a", opacity: .86}}>
    <div style={{display: "flex", justifyContent: "space-between"}}>
      <span>LOBBY CAM 1</span>
      <span><span style={{color: "#ff5a4f"}}>●</span> REC</span>
    </div>
    <div style={{marginTop: 14}}>07-10-96 {time}</div>
  </AbsoluteFill>;
}

function SetSequence({bundle, cue, fade}: {bundle: PbrBundle; cue: SetCue; fade: number}) {
  const local = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const opacity = fade ? interpolate(local, [0, fade], [0, 1], {extrapolateRight: "clamp"}) : 1;
  const newVisit = local > 0 && local % Math.round(at(.63) / cue.rate) < 2;
  return <AbsoluteFill style={{opacity}}>
    <ThreeCanvas width={width} height={height} camera={{near: .026, far: 52, fov: 44}}
      gl={{antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance"}}
      shadows="percentage">
      <SetView bundle={bundle} cue={cue} frame={local + cue.from} />
    </ThreeCanvas>
    {cue.id === "security" && <AbsoluteFill style={{
      opacity: newVisit ? .33 : .14,
      background: "repeating-linear-gradient(0deg, #20262b 0px 2px, transparent 2px 7px)",
      boxShadow: "inset 0 0 60px #171b23",
    }} />}
    {cue.id === "security" && <CctvStamp progress={local / (cue.to - cue.from)} />}
  </AbsoluteFill>;
}

export function MotelDoorway() {
  const bundle = usePbrAssets(ASSETS);
  if (!bundle) return null;
  if (cameraWarnings.length) throw new Error(cameraWarnings.join("\n"));
  return <AbsoluteFill style={{backgroundColor: "#252938"}}>
    <Audio src={staticFile(`${FOLDER}/mix.wav`)} />
    {sets.map((cue, id) => <Sequence key={cue.id} from={cue.from} durationInFrames={cue.to - cue.from} name={cue.id}>
      <SetSequence bundle={bundle} cue={cue} fade={id === 0 ? 0 : Math.max(0, Math.min(DISSOLVE, sets[id - 1].to - cue.from))} />
    </Sequence>)}
    <KineticCaptions chunks={CAPTIONS} topPct={70.3} fontSize={80} />
  </AbsoluteFill>;
}
