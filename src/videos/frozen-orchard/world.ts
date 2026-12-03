import * as THREE from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {CHAR} from "../../../templates/bridge/shade";
import {addInstancedGrass, createStylizedSky, placePbrModel, SKY_PRESETS, type PbrBundle} from "../../lib/pbr3d";
import {addLightShaft, rbox} from "../../lib/smooth3d";
import {StickActor} from "../../lib/stick2d";
import {evalEase, type V3} from "../../lib/camera";
import {FPS} from "./direction";
import {footfallTrack} from "./footfalls";
import {branchHighlights} from "./heat";
import {BRANCH_TIP, HERO_ORIGIN, makePeachTree, UP, wood} from "./trees";

const VALVE: V3 = [.46, .94, 1.42];
const RIVAL_VALVE: V3 = [3.92, .93, .56];
const CHECK: V3 = [-.74, .83, -1.58];
const sprinklers: readonly V3[] = [[.73, 2.38, -.39], [-.76, 2.45, -1.58],
  [-2.74, 2.66, -4.44], [-5.84, 2.67, -5.11], [-1.38, 2.66, -8.12],
  [-5.26, 2.66, -9.45], [-3.14, 2.64, -12.88], [3.44, 2.50, -.59], [5.21, 2.59, -4.14]];
const wetRows = 7;
const OPENING_STANCE: V3 = [-.31, 0, 1.43];
const STEP_STANCE: V3 = [-.22, 0, 1.34];
const RIVAL_START: V3 = [3.61, 0, -.18];
const RIVAL_FENCE: V3 = [2.91, 0, .86];
const ROOM_X = 2.40;
const ROOM_Z = 9.40;
const approachSpray = footfallTrack(5.67, OPENING_STANCE, [-.30, 0, .98], [
  {landAt: 6.25, distance: .81}, {landAt: 6.77, distance: 1}, {landAt: 7.13, distance: 1},
]);
const overBranch = footfallTrack(23.42, STEP_STANCE, [-.16, 0, -1.18], [
  {landAt: 23.91, distance: .23, clearance: .12},
  {landAt: 24.43, distance: .53, clearance: .37},
  {landAt: 24.95, distance: .76, clearance: .32},
  {landAt: 25.34, distance: 1, clearance: .11},
  {landAt: 25.74, distance: 1, clearance: .08},
], .135);
const approachFence = footfallTrack(6.44, RIVAL_START, RIVAL_FENCE, [
  {landAt: 6.89, distance: .30}, {landAt: 7.34, distance: .66},
  {landAt: 7.78, distance: 1}, {landAt: 8.16, distance: 1},
]);
const walkDryRow = footfallTrack(26.52, RIVAL_FENCE, [3.15, 0, -.35], [
  {landAt: 26.94, distance: .33}, {landAt: 27.40, distance: .66},
  {landAt: 27.87, distance: 1}, {landAt: 28.29, distance: 1},
]);

const esm = (color: string, roughness = .62, metalness = 0) => new THREE.MeshStandardMaterial({color, roughness, metalness});
const ramp = (t: number, a: number, b: number) => evalEase((t - a) / (b - a));

function rod(parent: THREE.Object3D, a: V3, b: V3, radius: number, mat: THREE.Material, sides = 12) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const diff = end.clone().sub(start);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, diff.length(), sides), mat);
  m.position.copy(start).lerp(end, .5);
  m.quaternion.setFromUnitVectors(UP, diff.normalize());
  parent.add(m);
  return m;
}

function house(world: THREE.Group, pbr: PbrBundle) {
  const g = new THREE.Group();
  g.position.set(-6.65, 0, -14.2);
  world.add(g);
  const trim = wood("#694138");
  const paint = pbr.materials.wall;
  const roof = pbr.materials.roof;
  const luminous = new THREE.MeshStandardMaterial({color: "#f6af65", emissive: "#ef9a4a", emissiveIntensity: .66, roughness: .21});
  rbox(g, [5.56, 2.7, 3.4], [0, 1.35, 0], paint, .032);
  for (const sign of [-1, 1]) {
    const slope = rbox(g, [5.96, .17, 2.29], [0, 3.11, sign * .96], roof, .037);
    slope.rotation.x = sign * .49;
  }
  const gable = new THREE.Shape();
  gable.moveTo(-1.72, 2.60); gable.lineTo(0, 3.56); gable.lineTo(1.72, 2.60);
  for (const s of [-1, 1]) {
    const end = new THREE.Mesh(new THREE.ShapeGeometry(gable), paint);
    end.position.x = 2.78 * s;
    end.rotation.y = Math.PI * .5 * s;
    g.add(end);
  }
  for (const x of [-1.73, 1.71]) {
    rbox(g, [.96, 1.02, .11], [x, 1.66, 1.73], trim, .023);
    rbox(g, [.81, .88, .033], [x, 1.66, 1.80], luminous, .015, 2, false, false);
    rbox(g, [.038, .88, .04], [x, 1.66, 1.83], trim, .007);
    rbox(g, [.81, .035, .04], [x, 1.66, 1.83], trim, .007);
  }
  rbox(g, [1.0, 2.08, .12], [0, 1.05, 1.75], trim, .035);
  rbox(g, [1.42, .19, .48], [0, .10, 1.91], pbr.materials.stone, .026);
  rbox(g, [.59, 1.25, .58], [-1.95, 3.71, -.55], pbr.materials.stone, .023);
  return luminous;
}

function fence(world: THREE.Group, pbr: PbrBundle) {
  const caps = wood("#745848");
  // The wide span at the meeting point leaves both faces visible as the
  // camera moves from the farmer's row across the boundary to the rival.
  const posts = [4.05, -.85, -2.95, -5.05, -7.15, -9.25, -11.35, -13.45, -15.55];
  for (let i = 0; i < posts.length; i++) {
    const z = posts[i];
    const height = .98 + (i % 3) * .055;
    const post = rbox(world, [.14, height, .17], [2.23, height / 2, z], pbr.materials.fence, .017, 2);
    post.rotation.z = (i % 3 - 1) * .025;
    rbox(world, [.16, .042, .194], [2.23, height + .008, z], caps, .015, 2);
    const next = posts[i + 1];
    if (next !== undefined) {
      for (const y of [.38, .72]) {
        const rail = rbox(world, [.075, .105, z - next], [2.225, y, (z + next) / 2], pbr.materials.fence, .012, 2);
        rail.rotation.x = .012 * Math.sin(i * 2 + y);
      }
    }
  }
}

function waterWorks(world: THREE.Group) {
  const metal = esm("#526d67", .4, .61);
  const brass = esm("#d4a660", .35, .66);
  const valvePaint = esm("#ca5031", .36, .28);
  const black = esm("#252f2f", .76);
  const createValve = (at: V3) => {
    const [x,y,z] = at;
    rod(world, [x, .02, z - .10], [x, y + .10, z - .10], .049, metal);
    const wheel = new THREE.Group();
    wheel.position.set(...at);
    world.add(wheel);
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(.148, .019, 10, 36), valvePaint));
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3;
      rod(wheel, [0, 0, 0], [Math.cos(a) * .139, Math.sin(a) * .139, 0], .014, valvePaint);
    }
    rod(wheel, [0, 0, -.1], [0, 0, .018], .031, brass);
    return wheel;
  };
  const wheel = createValve(VALVE);
  const rivalWheel = createValve(RIVAL_VALVE);
  rod(world, [.73, .031, -.39], [VALVE[0], .031, VALVE[2] - .1], .031, black);
  rod(world, [.73, .031, -.39], [-.76, .031, -1.58], .028, black);
  rod(world, [3.44, .031, -.59], [RIVAL_VALVE[0], .031, RIVAL_VALVE[2] - .1], .029, black);
  rod(world, [CHECK[0], CHECK[1], CHECK[2]], [CHECK[0] + .12, CHECK[1], CHECK[2]], .031, brass);

  const frost = new THREE.MeshPhysicalMaterial({color: "#dbe8eb", roughness: .18, clearcoat: .9,
    transparent: true, opacity: .48, depthWrite: false});
  const heads = sprinklers.map(([x, y, z], i) => {
    rod(world, [x, 0, z], [x, y - .02, z], .026, metal);
    rod(world, [x, 0, z], [x, .24, z], .044, brass);
    const head = new THREE.Group();
    head.position.set(x, y, z);
    world.add(head);
    rod(head, [0, -.04, 0], [0, .036, 0], .056, brass);
    rod(head, [-.092, .025, 0], [.095, .025, 0], .026, metal);
    rod(head, [.076, .026, 0], [.124, .06, 0], .024, brass);
    const frozen = new THREE.Group();
    frozen.position.set(x, y, z);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(.044, .015, 9, 16), frost);
    collar.rotation.x = -Math.PI / 2;
    collar.position.y = -.052;
    frozen.add(collar);
    for (let k = 0; k < 4; k++) {
      const angle = k * 2.4;
      const needle = new THREE.Mesh(new THREE.ConeGeometry(.009 + (k % 3) * .004, .16 + (k % 2) * .065, 7), frost);
      needle.rotation.x = Math.PI;
      needle.position.set(Math.cos(angle) * .044, -.113 - (k % 2) * .026, Math.sin(angle) * .044);
      frozen.add(needle);
    }
    if (i < wetRows) world.add(frozen);
    return {head, frozen};
  });
  const count = 106;
  const data = new Float32Array(sprinklers.length * count * 6);
  const geo = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(data, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", positions);
  const streams = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
    color: "#d1ecf3", transparent: true, opacity: .54, depthWrite: false, fog: true,
  }));
  streams.layers.set(NOINK);
  streams.frustumCulled = false;
  world.add(streams);

  const makeGrip = (wheelObject: THREE.Group): V3 => {
    const angle = wheelObject.rotation.z + 2.77;
    return [wheelObject.position.x + .148 * Math.cos(angle), wheelObject.position.y + .148 * Math.sin(angle),
      wheelObject.position.z + .025];
  };
  return {
    grip: () => makeGrip(wheel),
    rivalGrip: () => makeGrip(rivalWheel),
    update(t: number, first: number, last: number, glaze: number) {
      wheel.rotation.z = -.9 * ramp(t, .08, 1.72) - 1.17 * ramp(t, 3.01, 4.94);
      // He opened his valve before she woke, then gives it a last turn as the camera arrives.
      rivalWheel.rotation.z = -.9 * ramp(t, 53.30, 54.30) - 1.2 * ramp(t, 56.90, 58.40);
      streams.visible = first > 0 || last > 0;
      frost.opacity = .48 * glaze;
      sprinklers.forEach(([x, y, z], index) => {
        const active = index < wetRows ? first : last;
        const clock = t * (.99 + index * .095) + index * 2.14;
        const {head, frozen} = heads[index];
        head.rotation.y = -clock;
        frozen.visible = glaze > .14;
        frozen.scale.y = .57 + glaze * .43;
        if (!streams.visible) return;
        for (let i = 0; i < count; i++) {
          const age = (t * 1.42 + i * .618034) % 1;
          const secondary = i >= 70;
          const spread = Math.sin(i * 23.2) * (secondary ? .46 : .07);
          const a = clock - age * .69 + spread + (secondary ? 2.65 : 0);
          const force = ((secondary ? .61 : .92) + (i % 9) * .057) * active;
          const dx = Math.cos(a) * force;
          const dz = Math.sin(a) * force;
          const len = secondary ? .013 : .021 + (i % 5) * .008;
          const offset = (index * count + i) * 6;
          const fall = (p: number) => y + p * (secondary ? .73 : 1.85) - p * p * (secondary ? 3.6 : 4.45);
          const visible = active > .04 && fall(age) > .016;
          data[offset] = x + dx * age * 3.8;
          data[offset + 1] = visible ? fall(age) : -1;
          data[offset + 2] = z + dz * age * 3.8;
          data[offset + 3] = x + dx * (age + len) * 3.8;
          data[offset + 4] = visible ? Math.max(.01, fall(age + len)) : -1;
          data[offset + 5] = z + dz * (age + len) * 3.8;
        }
      });
      positions.needsUpdate = true;
    },
  };
}

function waterOnGround(parent: THREE.Group) {
  const finish = new THREE.MeshPhysicalMaterial({color: "#414a42", roughness: .26, metalness: .07, clearcoat: .62,
    clearcoatRoughness: .19, transparent: true, opacity: 0, depthWrite: false, envMapIntensity: .68});
  const patches = new THREE.Group();
  for (let i = 0; i < 24; i++) {
    const outline = new THREE.Shape();
    for (let j = 0; j < 28; j++) {
      const a = 2 * Math.PI * j / 28;
      const radial = 1 + .13 * Math.sin(3 * a + i) + .074 * Math.cos(6 * a - i);
      const x = Math.cos(a) * radial;
      const y = Math.sin(a) * radial;
      if (j === 0) outline.moveTo(x, y);
      else outline.lineTo(x, y);
    }
    const patch = new THREE.Mesh(new THREE.ShapeGeometry(outline), finish);
    patch.rotation.x = -Math.PI * .5;
    patch.rotation.z = i * 1.74;
    patch.scale.set(.20 + (i % 6) * .086, .29 + (i % 5) * .095, 1);
    patch.position.set(-5.75 + (i * .963) % 7.23, .014 + i * .00003, .97 - (i * 1.634) % 11.8);
    patches.add(patch);
  }
  parent.add(patches);
  return (saturation: number, ice: number) => {
    patches.visible = saturation > .025;
    finish.opacity = saturation * (.28 + ice * .065);
    finish.roughness = .22 + ice * .12;
  };
}

function bedAndWindow(parent: THREE.Group, pbr: PbrBundle) {
  const g = new THREE.Group();
  g.position.set(ROOM_X, 0, ROOM_Z);
  parent.add(g);
  const linen = esm("#e7d7c3", .92);
  const green = esm("#617d68", .89);
  const plank = pbr.materials.fence;
  rbox(g, [6.8, .12, 6.0], [0, -.06, 0], pbr.materials.floor, .008);
  const wall = pbr.materials.wall;
  const back = -1.85;
  const left = -.01, right = 2.15, bottom = 1.22, top = 2.77;
  rbox(g, [left + 3.45, 3.8, .17], [(left - 3.45) / 2, 1.90, back], wall, .015);
  rbox(g, [3.45 - right, 3.8, .17], [(right + 3.45) / 2, 1.90, back], wall, .015);
  rbox(g, [right - left, bottom, .17], [(left + right) / 2, bottom / 2, back], wall, .015);
  rbox(g, [right - left, 3.8 - top, .17], [(left + right) / 2, (3.8 + top) / 2, back], wall, .015);
  rbox(g, [.13, 3.8, 4.2], [3.43, 1.89, .17], wall, .01);
  rbox(g, [6.9, .12, .1], [0, .08, -1.74], plank, .014);
  for (const x of [left, right]) {
    rbox(g, [.077, top - bottom + .12, .25], [x, (top + bottom) / 2, back], plank, .013);
  }
  for (const y of [bottom, top]) {
    rbox(g, [right - left + .15, .095, .31], [(left + right) / 2, y, back], plank, .018);
  }
  const glass = new THREE.MeshPhysicalMaterial({color: "#b3d0e1", roughness: .10, metalness: .04,
    transparent: true, opacity: .14, depthWrite: false, side: THREE.DoubleSide, clearcoat: .7});
  for (const side of [-1, 1]) {
    const casement = new THREE.Group();
    const halfWidth = (right - left) / 2 - .035;
    const height = top - bottom - .086;
    casement.position.set(side < 0 ? left + .05 : right - .05, (bottom + top) / 2, back - .10);
    casement.rotation.y = -.99 * side;
    g.add(casement);
    const mid = -side * halfWidth / 2;
    for (const y of [-height * .5, height * .5]) rbox(casement, [halfWidth, .049, .055], [mid, y, 0], plank, .008);
    for (const x of [0, -side * halfWidth]) rbox(casement, [.050, height, .054], [x, 0, 0], plank, .008);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(halfWidth - .05, height - .045), glass);
    pane.position.x = mid;
    casement.add(pane);
  }

  rbox(g, [1.48, .35, 2.33], [-.52, .29, -.20], plank, .043);
  rbox(g, [1.47, .16, 2.29], [-.52, .52, -.20], linen, .067);
  rbox(g, [1.58, 1.10, .13], [-.52, .57, -1.37], plank, .037);
  rbox(g, [1.08, .18, .50], [-.53, .65, -1.06], linen, .073, 4);
  rbox(g, [1.51, .16, 1.39], [-.52, .63, .23], green, .061, 4, false);
  for (let i = 0; i < 10; i++) {
    rbox(g, [.022, .013, 1.34], [-1.18 + i * .145, .714, .23], esm(i % 2 ? "#879f83" : "#aec39a"), .004, 1, false);
  }
  rbox(g, [.44, .67, .55], [-1.70, .34, -.90], plank, .03);
  const lampMat = new THREE.MeshStandardMaterial({color: "#f8c87e", emissive: "#f0a456", emissiveIntensity: 1.04});
  rod(g, [-1.7, .68, -.9], [-1.7, 1.05, -.9], .024, esm("#8d683c", .34, .58));
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(.125, .24, .25, 30), lampMat);
  shade.position.set(-1.7, 1.075, -.9);
  g.add(shade);
  const lamp = new THREE.PointLight("#ffc487", 4.2, 5.4, 1.45);
  lamp.position.set(-1.7, 1.01, -.88);
  g.add(lamp);
  return {g, lamp};
}

function crate(world: THREE.Group, pbr: PbrBundle, at: V3, fruitCount: number) {
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.y = -.26;
  world.add(g);
  const plank = pbr.materials.fence;
  rbox(g, [.60, .055, .44], [0, .04, 0], plank, .014, 2);
  for (const sign of [-1, 1]) {
    for (const y of [.105, .195]) {
      rbox(g, [.62, .078, .045], [0, y, sign * .22], plank, .009, 2);
      rbox(g, [.045, .078, .44], [sign * .29, y, 0], plank, .009, 2);
    }
  }
  for (let i = 0; i < fruitCount; i++) {
    placePbrModel(g, pbr.models, "peach", {
      at: [((i % 3) - 1) * .16, .14, i < 3 ? .055 : -.075],
      height: .138, rotY: i * 1.3, ground: false, castShadow: false,
    });
  }
  return g;
}

export function buildOrchard(pbr: PbrBundle) {
  const root = new THREE.Group();
  const orchard = new THREE.Group();
  root.add(orchard);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(64, 58), pbr.materials.grass);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -.015, -9);
  floor.receiveShadow = true;
  orchard.add(floor);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 30), pbr.materials.path);
  path.rotation.x = -Math.PI / 2;
  path.position.set(.88, .004, -8);
  path.receiveShadow = true;
  orchard.add(path);
  const grass = addInstancedGrass(orchard, {
    count: 1850, xRange: [-8.5, 9], zRange: [-14, 3], scaleRange: [.38, .97], seed: 938,
    exclude: (x, z) => (x > .07 && x < 1.65) || (z > -.7 && Math.abs(x - 2.55) < .48),
  });
  // Ground the camera crosses after it leaves the bedroom window; only shown in the final scene so the
  // earlier low cameras keep their clear foreground.
  const windowGrass = addInstancedGrass(orchard, {
    count: 520, xRange: [1.75, 6.4], zRange: [2.6, 7.3], scaleRange: [.38, .92], seed: 417,
    exclude: (x, z) => Math.abs(x - 2.23) < .2 || (z < 3.1 && x < 2.6),
  });
  const windowGrassMaterial = windowGrass.material as THREE.MeshStandardMaterial;
  const palePath = new THREE.Color("#a4aa87");
  const grassMaterial = grass.material as THREE.MeshStandardMaterial;
  const summerGrass = new THREE.Color("#d5e8a6");
  fence(orchard, pbr);
  const houseGlass = house(orchard, pbr);
  for (const [x, z, h] of [[-7.1,-5,.78],[-3.8,-7.8,.67],[6.9,-8.5,.92],[.1,-9.1,.70],[-5.5,-1.9,.54]]) {
    placePbrModel(orchard, pbr.models, "shrub_01", {at: [x, 0, z], height: h, rotY: x, castShadow: false});
  }
  for (const [x, z, h] of [[-2.81, 1.7, .36], [2.34,-1.6,.27], [5.10,1.87,.35],[-3.2,-2.1,.29]]) {
    placePbrModel(orchard, pbr.models, "boulder_01", {at: [x, .006, z], height: h, rotY: x});
  }
  const heroTree = makePeachTree(orchard, pbr, HERO_ORIGIN, 923, {hero: true});
  const rivalTree = makePeachTree(orchard, pbr, [4.78, 0, -1.05], 515, {rival: true, size: 1.06});
  const rows = [[-4.55,-3.2],[-1.7,-4.6],[3.78,-4.5],[6.54,-3.2],[-4.67,-7.6],[-1.82,-8.52],
    [3.55,-8.8],[6.75,-7.6],[-7.61,-10.4],[.12,-13.5],[5.3,-14.3],[8.4,-12.3],[-6.76,-15.6],[2.64,-16.2]];
  const orchardRows = rows.map(([x, z], i) => ({
    tree: makePeachTree(orchard, pbr, [x, 0, z], 101 + 136 * i, {
      size: .81 + (i % 3) * .16, backdrop: i > 5, rival: x > 2,
    }), watered: x < 2, distance: (i % 5) * .5,
  }));
  const irrigation = waterWorks(orchard);
  const wetGround = waterOnGround(orchard);
  const crates = [crate(orchard, pbr, [-.48, .01, 1.66], 5), crate(orchard, pbr, [-1.88, .01, 1.22], 6),
    crate(orchard, pbr, [-1.88, .245, 1.22], 5), crate(orchard, pbr, [2.92, .01, .98], 2)];

  const farmerSpec = {seed: 32, outfit: {style: "overalls" as const, primary: "#486a79", secondary: "#bd5749"},
    headgear: {hair: "bun" as const, hairColor: "#321e27", hairClip: "#dc884f"}};
  const farmer = new StickActor(farmerSpec, {scale: .98});
  const rival = new StickActor({
    seed: 88, build: "stout", outfit: {style: "overalls", primary: "#5c705a", secondary: "#b59257"},
    headgear: {hair: "tuft", hairColor: "#382a23", hat: "baseball_cap", hatColor: "#9a5437"}, mustache: "stubble",
  }, {scale: 1.05});
  orchard.add(farmer.root, rival.root);
  const room = bedAndWindow(root, pbr);
  const inBed = new StickActor({...farmerSpec, outfit: {style: "sweater", primary: "#b75952"}}, {scale: .91});
  root.add(inBed.root);

  const sky = createStylizedSky();
  root.add(sky.mesh);
  const hemi = new THREE.HemisphereLight("#a7c1ec", "#584958", 1);
  const key = new THREE.DirectionalLight("#accef8", 2.1);
  key.position.set(-4, 8, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {left: -8, right: 8, top: 8, bottom: -8, near: .1, far: 36});
  key.shadow.bias = -.0007;
  key.shadow.normalBias = .025;
  root.add(key, key.target, hemi);
  const fill = new THREE.DirectionalLight("#f2a57c", .7);
  fill.position.set(6, 3, -9);
  root.add(fill);
  const torch = new THREE.SpotLight("#ffe1b4", 0, 6.1, .40, .72, 1.35);
  const torchTarget = new THREE.Object3D();
  torch.target = torchTarget;
  orchard.add(torch, torchTarget);
  const beam = addLightShaft(orchard, {from: [0, 0, 0], to: [0, -1, 0], rTop: .022, rBot: .38,
    color: "#ffe1b4", opacity: .09});
  const down = new THREE.Vector3(0, -1, 0);
  const beamDirection = new THREE.Vector3();

  const branchTip = new THREE.Vector3(...BRANCH_TIP);
  const fog = new THREE.Fog("#1b2a43", 6.2, 30);
  const picked = placePbrModel(orchard, pbr.models, "peach", {height: .181, ground: false, castShadow: true});
  const torchBody = new THREE.Group();
  const torchMetal = esm("#444656", .36, .6);
  const torchLens = new THREE.MeshStandardMaterial({color: "#fff0c8", emissive: "#ffd78b", emissiveIntensity: .66});
  rod(torchBody, [0, 0, -.093], [0, 0, .055], .036, torchMetal, 14);
  rod(torchBody, [0, 0, .032], [0, 0, .085], .048, torchMetal, 14);
  rod(torchBody, [0, 0, .084], [0, 0, .092], .039, torchLens, 16);
  orchard.add(torchBody);
  const focalBranch = new THREE.Vector3(1.03, .202, .27);
  const lightOnCoat = new THREE.PointLight("#ffe1be", 0, 4.7, 1.8);
  orchard.add(lightOnCoat);
  const showBranchHighlights = branchHighlights(orchard);
  const waterFinish = new THREE.MeshPhysicalMaterial({
    color: "#eff9f6", roughness: .085, clearcoat: .67, transmission: .96,
    ior: 1.33, thickness: .021, envMapIntensity: .94,
  });
  const wetBeads = Array.from({length: 5}, (_, i) => {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), waterFinish);
    bead.scale.set(.007 + .002 * (i % 2), .014, .007);
    orchard.add(bead);
    return bead;
  });

  return {
    root,
    update(cam: THREE.PerspectiveCamera, scene: THREE.Scene, t: number) {
      const reached = (seconds: number) => t * FPS >= Math.round(seconds * FPS);
      const july = reached(34.53) && !reached(43.41);
      const bedroom = reached(53.02);
      const explanation = reached(43.41) && !reached(53.02);
      const dawn = reached(30.97) && !reached(34.53);
      room.g.visible = bedroom;
      inBed.root.visible = bedroom;
      key.target.position.set(0, .4, 0);
      key.position.set(key.target.position.x - 4.8, 7.8, july ? -4.2 : 5.4);
      key.shadow.autoUpdate = true;
      hemi.color.set(july ? "#bddeff" : dawn ? "#efc9ad" : "#c1d3ea");
      hemi.groundColor.set(july ? "#73694d" : "#5e5561");
      hemi.intensity = july ? 1.82 : dawn ? 1.55 : 1.61;
      key.color.set(july ? "#ffdfad" : dawn ? "#ffdfbc" : "#c5d9f6");
      key.intensity = july ? 2.72 : dawn ? 2.72 : 2.29;
      fill.color.set(july ? "#a1c9ff" : "#f5bd90");
      fill.intensity = july ? .55 : dawn ? .73 : .77;
      const skyPreset = july ? SKY_PRESETS.day : dawn ? SKY_PRESETS.dawn : SKY_PRESETS.night;
      fog.color.copy(sky.update(cam, t, skyPreset));
      scene.background = fog.color;
      fog.near = july ? 12 : 7;
      fog.far = july ? 50 : 38;
      scene.fog = fog;
      scene.environmentIntensity = july ? .84 : dawn ? .64 : .54;
      CHAR.uCharTint.value.set(july ? 1 : .96, .98, 1);
      CHAR.uCharShade.value = .96;
      CHAR.uGrad.value = .036;
      houseGlass.emissiveIntensity = july ? .04 : .96;
      grassMaterial.color.copy(july ? summerGrass : palePath);
      windowGrass.visible = bedroom;
      windowGrassMaterial.color.copy(palePath);

      if (bedroom) {
        const listening = ramp(t, 54.72, 55.47);
        inBed.pose(cam, {at: [ROOM_X - .53, .26 + .115 * listening, ROOM_Z - .64 + .12 * listening],
          mode: "sit", hideLegs: true, t, facing: 1, look: listening * .97,
          lookDown: .25 * (1 - listening), expr: listening > .5 ? "shock" : "deadpan", headTilt: -15 + 18 * listening,
          leftArm: "table", rightArm: listening > .40 ? "raise" : "rest", showContact: false});
      }

      const freeze = explanation ? 1 : ramp(t, 8.61, 15.76) * (1 - ramp(t, 31.26, 34.02));
      const sag = explanation ? 1 : ramp(t, 15.12, 17.87) * (1 - ramp(t, 31.38, 34.02));
      const farmerWater = explanation ? .89 : ramp(t, 5.03, 5.89) * (1 - ramp(t, 31.52, 33.94));
      const rivalWater = ramp(t, 53.55, 54.45);
      heroTree.season(july, freeze, july ? -1.007 : -.94 * sag);
      rivalTree.season(july, 0, 0);
      orchardRows.forEach(({tree, watered, distance}) => {
        const amount = freeze * Math.min(1, .80 + distance * .09);
        tree.season(july, watered ? amount : 0, 0);
      });
      crates.forEach(box => { box.visible = july; });
      irrigation.update(t, farmerWater, rivalWater, freeze);
      wetGround(farmerWater + freeze * .22, freeze);

      heroTree.heroPivot.updateWorldMatrix(true, false);
      const bough = heroTree.heroPivot.localToWorld(focalBranch.set(1.03, .202, .27));
      const lowTip = heroTree.heroPivot.localToWorld(branchTip.set(...BRANCH_TIP));
      const farmReach = 1 - ramp(t, 4.84, 5.32);
      const checking = ramp(t, 24.94, 25.53) * (1 - ramp(t, 26.52, 27.2));
      const gait = t < 15.15 ? approachSpray(t) : overBranch(t);
      const picking = ramp(t, 36.66, 37.48) * (1 - ramp(t, 39.01, 39.38));
      const lowerFruit = ramp(t, 37.95, 38.94);
      const examine = ramp(t, 31.2, 31.80) * (1 - ramp(t, 32.76, 33.87));
      const judgingIce = explanation ? ramp(t, 43.35, 44.32) : 0;
      const testingBough = ramp(t, 15.93, 16.75) * (1 - ramp(t, 17.42, 18.17));
      const followDrip = explanation ? ramp(t, 45.82, 47.43) : 0;
      const strain = Math.sin(t * 5.4);
      const fruitHand: V3 = [THREE.MathUtils.lerp(lowTip.x + .10, -.45, lowerFruit),
        lowTip.y + .18 + .41 * Math.sin(Math.PI * lowerFruit) - .04 * lowerFruit,
        THREE.MathUtils.lerp(lowTip.z + .07, 1.65, lowerFruit)];
      picked.visible = july;
      picked.position.set(...fruitHand);

      let farmerAt: V3 = gait.at;
      if (july) farmerAt = [-1.11, 0, 1.15];
      else if (explanation) farmerAt = [-.21, 0, 1.13];
      else if (dawn) farmerAt = [-1.02, 0, 1.06];
      const grounded = !july && !explanation && !dawn;

      let reach = farmReach;
      let target = irrigation.grip();
      let hand: -1 | 1 = 1;
      if (july) { reach = picking; target = fruitHand; }
      else if (explanation || dawn || testingBough > .01) {
        hand = -1;
        reach = Math.max(judgingIce, examine, testingBough);
        target = [bough.x + .03 + .14 * followDrip, bough.y - .14 * followDrip, bough.z + .025 + .066 * followDrip];
      } else if (checking > 0) { reach = checking; target = CHECK; hand = 1; }

      farmer.root.visible = !bedroom;
      farmer.pose(cam, {
        at: farmerAt,
        t, mode: grounded && gait.walking ? "walk" : "stand",
        phase: gait.phase, feetWorld: grounded ? gait.feet : undefined,
        facing: explanation || dawn ? -1 : 1,
        expr: july ? "smile" : testingBough > .35 ? "nervous" : farmReach > .3 || checking > .4 ? "stern" : "determined",
        look: explanation ? -.78 : .62,
        lookDown: .09 + .51 * farmReach + .36 * checking + .49 * Math.max(picking, examine, judgingIce) +
          .18 * testingBough + .24 * followDrip,
        headTilt: -2 - 12 * farmReach - 10 * checking - 10 * judgingIce + 5 * followDrip,
        tilt: 12 * farmReach + 5 * strain * farmReach + 13 * examine + 8 * judgingIce + 7 * testingBough,
        rightArm: gait.walking ? "rest" : reach < .2 && t > 7 && t < 15 ? "hip" : "rest",
        leftArm: t < 5.1 && t > .25 ? "hip" : july && picking < .2 ? "hip" : "rest",
        reachWorld: {side: hand, target, amount: reach, lockTip: true},
      });

      const rivalGait = t <= 26.52 ? approachFence(t) : walkDryRow(t);
      const bearing = t >= 18.5 && t < 23.1;
      const torchLift = bearing ? ramp(t, 18.45, 19.18) : 0;
      const rivalAction = bedroom ? ramp(t, 53.02, 53.45) : 0;
      const dialogue = (t >= 12.22 && t <= 14.40) || (t >= 21.18 && t <= 22.76);
      const rivalAt: V3 = bedroom ? [3.27, 0, .73] : july ? [3.38, 0, 1.18] : rivalGait.at;
      const torchGrip: V3 = [rivalAt[0] - .28 - .245 * torchLift, .71 + .43 * torchLift, rivalAt[2] + .09];
      const rivalReach = bedroom ? rivalAction : torchLift;
      const jaw = Math.sin(t * 28);
      rival.root.visible = (t >= 6.30 && t < 30.96 && !explanation) || july || bedroom;
      rival.pose(cam, {
        at: rivalAt, t,
        mode: !july && !bedroom && rivalGait.walking ? "walk" : "stand",
        phase: rivalGait.phase, feetWorld: july || bedroom ? undefined : rivalGait.feet,
        facing: bedroom ? 1 : -1, look: bedroom ? .87 : -.82,
        expr: july ? "awkward" : bedroom ? "determined" : dialogue ? "stern" : "skeptical",
        talk: dialogue ? (jaw > .37 ? "wide" : jaw > -.43 ? "mid" : "closed") : "none",
        rightArm: dialogue ? "point" : july ? "hip" : "rest",
        leftArm: dialogue || t >= 27.61 && t < 31.0 ? "point" : "rest",
        tilt: bedroom ? 11 : rivalGait.walking ? -4 : -6,
        lookDown: bearing ? .60 : july ? .62 : bedroom ? .55 : .13,
        headTilt: bearing ? -10 : bedroom ? -8 : -4,
        reachWorld: {side: bedroom ? 1 : -1, target: bedroom ? irrigation.rivalGrip() : torchGrip, amount: rivalReach, lockTip: true},
      });

      const beamPower = bearing ? ramp(t, 18.87, 19.29) * (1 - ramp(t, 22.68, 23.05)) : 0;
      torchBody.visible = bearing;
      torchBody.position.set(...torchGrip);
      torchTarget.position.copy(lowTip).lerp(bough, .71 - .60 * ramp(t, 19.07, 20.35));
      torchTarget.position.y += .04 * Math.sin(t * 2.7);
      torchBody.lookAt(torchTarget.position);
      torch.position.set(0, 0, .094).applyQuaternion(torchBody.quaternion).add(torchBody.position);
      torch.intensity = 16 * beamPower;
      beam.visible = beamPower > 0;
      beam.position.copy(torch.position).lerp(torchTarget.position, .5);
      beamDirection.subVectors(torchTarget.position, torch.position);
      beam.scale.y = beamDirection.length();
      beam.quaternion.setFromUnitVectors(down, beamDirection.normalize());

      lightOnCoat.position.set(bough.x + .6, bough.y + .72, bough.z + .62);
      lightOnCoat.intensity = explanation ? 1.35 : 0;
      showBranchHighlights(t, bough, lowTip, explanation);
      wetBeads.forEach((bead,i) => {
        const life = (t * (1.16 + i * .105) + i * .271) % 1;
        bead.visible = freeze > .38 && (explanation || dawn) && life < .9;
        const span = .48 + (i % 3) * .184;
        bead.position.copy(bough).lerp(lowTip, span);
        bead.position.x += (i - 2) * .036;
        bead.position.z += .076 * Math.cos(i);
        bead.position.y -= .12 + life * life * .31;
      });
    },
  };
}
