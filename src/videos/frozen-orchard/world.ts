import * as THREE from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {CHAR} from "../../../templates/bridge/shade";
import {addInstancedGrass, createStylizedSky, placePbrModel, SKY_PRESETS, type PbrBundle} from "../../lib/pbr3d";
import {rbox} from "../../lib/smooth3d";
import {StickActor} from "../../lib/stick2d";
import {evalEase, type V3} from "../../lib/camera";
import {DAWN, DRY_DETAIL, EXPLANATION, FPS, FULL_PRESSURE, HARVEST, REFUSAL, THAW, WET_DETAIL} from "./direction";
import {footfallTrack} from "./footfalls";
import {blossomEffects} from "./heat";
import {buildKitchenStage} from "./stages";
import {BRANCH_TIP, brokenLimbs, EXPLAIN_BLOSSOM, HERO_ORIGIN, makeDryBlossom, makePeachTree, PICK_PEACH, UP, wood} from "./trees";

const VALVE: V3 = [.46, .94, 1.42];
const RIVAL_VALVE: V3 = [3.92, .93, .56];
const sprinklers: readonly V3[] = [[.73, 2.38, -.39], [-.76, 2.45, -1.58],
  [-2.74, 2.66, -4.44], [-5.84, 2.67, -5.11], [-1.38, 2.66, -8.12],
  [-5.26, 2.66, -9.45], [-3.14, 2.64, -12.88], [3.44, 2.50, -.59], [5.21, 2.59, -4.14]];
const wetRows = 7;
const OPENING_STANCE: V3 = [-.13, 0, 1.49];
const RIVAL_FENCE: V3 = [2.87, 0, .83];
const FARMER_AT_FENCE: V3 = [1.62, 0, .84];
const inspectDamage = footfallTrack(25.78, [-1.08, 0, 1.12], FARMER_AT_FENCE, [
  {landAt: 26.22, distance: .24}, {landAt: 26.68, distance: .50},
  {landAt: 27.14, distance: .77}, {landAt: 27.60, distance: 1}, {landAt: 28.02, distance: 1},
]);
const returnToBranch = footfallTrack(32.58, FARMER_AT_FENCE, [.06, 0, 1.04], [
  {landAt: 33.05, distance: .23}, {landAt: 33.55, distance: .45},
  {landAt: 34.06, distance: .73}, {landAt: 34.56, distance: 1}, {landAt: 34.95, distance: 1},
]);

const FREEZE_START = 8.95;
const FREEZE_PEAK = 10.45;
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

function house(world: THREE.Group, pbr: PbrBundle, at: V3) {
  const g = new THREE.Group();
  g.position.set(...at);
  world.add(g);
  const trim = esm("#fff5e6", .62);
  const paint = pbr.materials.wall;
  const roof = pbr.materials.roof;
  const luminous = new THREE.MeshStandardMaterial({color: "#ffd166", emissive: "#ffae38", emissiveIntensity: 1.05, roughness: .18});
  rbox(g, [5.56, 2.7, 3.4], [0, 1.35, 0], paint, .032);
  // Crisp white corner trim boards for classic vibrant red-barn contrast
  for (const sx of [-2.76, 2.76]) {
    rbox(g, [.16, 2.72, .16], [sx, 1.35, 1.68], trim, .02);
  }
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
    rbox(g, [1.02, 1.08, .12], [x, 1.66, 1.73], trim, .023);
    rbox(g, [.84, .90, .035], [x, 1.66, 1.80], luminous, .015, 2, false, false);
    rbox(g, [.042, .90, .045], [x, 1.66, 1.83], trim, .007);
    rbox(g, [.84, .040, .045], [x, 1.66, 1.83], trim, .007);
  }
  rbox(g, [1.06, 2.12, .13], [0, 1.06, 1.75], trim, .035);
  rbox(g, [.88, 1.94, .10], [0, 1.05, 1.78], esm("#2c7c7b", .68), .025);
  rbox(g, [1.42, .19, .48], [0, .10, 1.91], pbr.materials.stone, .026);
  rbox(g, [.59, 1.25, .58], [-1.95, 3.71, -.55], pbr.materials.stone, .023);
  return luminous;
}

function orchardProps(world: THREE.Group, pbr: PbrBundle) {
  // 1. Glowing warm lantern posts for rich warm-vs-cool contrast at night & dawn
  const postMat = wood("#6e4630");
  const bulbMat = new THREE.MeshStandardMaterial({
    color: "#ffe49e", emissive: "#ffae38", emissiveIntensity: 1.5, roughness: .2,
  });
  const lanternLights: THREE.PointLight[] = [];
  for (const [x, z] of [[-2.38, .68], [2.16, -1.25]] as readonly [number, number][]) {
    rbox(world, [.09, 1.78, .09], [x, .89, z], postMat, .015);
    rbox(world, [.36, .06, .06], [x + (x < 0 ? .16 : -.16), 1.72, z], postMat, .01);
    const lx = x + (x < 0 ? .28 : -.28);
    rbox(world, [.16, .22, .16], [lx, 1.54, z], bulbMat, .025, 2, false, false);
    rbox(world, [.22, .05, .22], [lx, 1.67, z], esm("#2e353b", .4, .5), .01);
    const pt = new THREE.PointLight("#ffb852", 1.8, 5.5, 1.6);
    pt.position.set(lx, 1.52, z);
    world.add(pt);
    lanternLights.push(pt);
  }

  // 2. Colorful hand-painted wooden farm sign ("PEACHES") on her side
  const signCanvas = document.createElement("canvas");
  signCanvas.width = 384;
  signCanvas.height = 192;
  const sctx = signCanvas.getContext("2d")!;
  sctx.fillStyle = "#fff5df";
  sctx.fillRect(0, 0, 384, 192);
  sctx.strokeStyle = "#e85d3f";
  sctx.lineWidth = 12;
  sctx.strokeRect(10, 10, 364, 172);
  sctx.fillStyle = "#e85d3f";
  sctx.font = "bold 54px Georgia";
  sctx.textAlign = "center";
  sctx.fillText("PEACHES", 192, 92);
  sctx.fillStyle = "#2d8a42";
  sctx.font = "bold 32px sans-serif";
  sctx.fillText("SUNNY ORCHARD", 192, 146);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signGroup = new THREE.Group();
  signGroup.position.set(-3.28, 0, -1.65);
  signGroup.rotation.y = .34;
  rbox(signGroup, [.08, 1.25, .08], [-.44, .62, 0], postMat, .012);
  rbox(signGroup, [.08, 1.25, .08], [.44, .62, 0], postMat, .012);
  rbox(signGroup, [1.06, .54, .06], [0, 1.02, 0], pbr.materials.fence, .015);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(.98, .48),
    new THREE.MeshStandardMaterial({map: signTex, roughness: .72}),
  );
  signFace.position.z = .034;
  signFace.position.y = 1.02;
  signGroup.add(signFace);
  world.add(signGroup);

  // 3. Vivid red-and-white outdoor thermometer post on the neighbor's right side
  // (clearly visible on the freeze hit, and 100% clear of the buyout paper at the fence!)
  const thermo = new THREE.Group();
  thermo.position.set(3.66, 0, .96);
  thermo.rotation.y = -.22;
  rbox(thermo, [.075, 1.38, .075], [0, .69, 0], postMat, .012);
  rbox(thermo, [.24, .66, .045], [0, 1.18, .04], esm("#fff7ea", .55), .02);
  // Crisp tick marks on left & right of tube
  for (let i = 0; i < 6; i++) {
    rbox(thermo, [.045, .012, .01], [-.062, .99 + i * .078, .068], esm("#313a45", .6), .003);
    rbox(thermo, [.045, .012, .01], [.062, .99 + i * .078, .068], esm("#313a45", .6), .003);
  }
  const mercWarm = new THREE.Color("#f03a30");
  const mercCold = new THREE.Color("#29c4ff");
  const mercMat = new THREE.MeshStandardMaterial({
    color: mercWarm, emissive: mercWarm, emissiveIntensity: .45, roughness: .22,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.052, 14, 12), mercMat);
  bulb.position.set(0, .93, .068);
  thermo.add(bulb);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .44, 10), mercMat);
  tube.position.set(0, 1.15, .068);
  thermo.add(tube);
  world.add(thermo);

  // 4. Colorful scattered wildflowers across the sunlit meadow
  const flowerColors = ["#ffe14d", "#ff6b9d", "#5cc8ff", "#ff8c42", "#ffffff"];
  const flowerCount = 220;
  const flowerGeo = new THREE.CircleGeometry(.045, 7);
  flowerGeo.rotateX(-Math.PI / 2);
  const flowerMat = new THREE.MeshStandardMaterial({roughness: .65, side: THREE.DoubleSide});
  const wildflowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  for (let i = 0; i < flowerCount; i++) {
    const fx = -7.8 + ((i * 1.913) % 16.2);
    const fz = 2.4 - ((i * 2.371) % 15.8);
    if (fx > .05 && fx < 1.72) continue;
    dummy.position.set(fx, .022 + (i % 4) * .005, fz);
    dummy.rotation.set((i % 5 - 2) * .12, i * 1.4, (i % 3 - 1) * .12);
    dummy.scale.setScalar(.75 + (i % 4) * .28);
    dummy.updateMatrix();
    wildflowers.setMatrixAt(i, dummy.matrix);
    wildflowers.setColorAt(i, cTmp.set(flowerColors[i % flowerColors.length]));
  }
  wildflowers.instanceMatrix.needsUpdate = true;
  if (wildflowers.instanceColor) wildflowers.instanceColor.needsUpdate = true;
  world.add(wildflowers);

  // 5. Cheerful red-and-white striped wooden peach harvest stand (visible in July!)
  const stand = new THREE.Group();
  stand.position.set(-2.72, 0, -2.05);
  stand.rotation.y = .34;
  rbox(stand, [1.85, .86, .88], [0, .43, 0], pbr.materials.fence, .02);
  rbox(stand, [1.96, .08, .98], [0, .89, 0], esm("#ffe7bd", .65), .02);
  for (const sx of [-.84, .84]) {
    rbox(stand, [.09, 1.98, .09], [sx, .99, -.36], postMat, .012);
    rbox(stand, [.09, 1.78, .09], [sx, .89, .36], postMat, .012);
  }
  // Bold red-and-white striped awning slats
  const redStripe = esm("#e63935", .6);
  const whiteStripe = esm("#fff7ea", .6);
  for (let i = 0; i < 8; i++) {
    const slat = rbox(stand, [.24, .06, 1.12], [-.84 + i * .24, 1.92, 0], i % 2 ? whiteStripe : redStripe, .01);
    slat.rotation.x = .24;
  }
  world.add(stand);

  return (night: boolean, july: boolean, freezeHit: number) => {
    const lit = night ? 1.8 : july ? 0 : .7;
    bulbMat.emissiveIntensity = night ? 1.8 : july ? .05 : .8;
    lanternLights.forEach(l => { l.intensity = lit; });
    stand.visible = july;
    // Thermometer mercury drops smoothly from 85% height to 16% height and shifts crimson -> icy cyan on freeze hit
    const level = july ? .92 : night ? THREE.MathUtils.lerp(.72, .16, freezeHit) : .34;
    tube.scale.y = level;
    tube.position.y = .93 + .22 * level;
    const coldMix = july ? 0 : night ? freezeHit : .55;
    mercMat.color.copy(mercWarm).lerp(mercCold, coldMix);
    mercMat.emissive.copy(mercMat.color);
    mercMat.emissiveIntensity = night ? .65 : .25;
  };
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
  createValve(RIVAL_VALVE);
  rod(world, [.73, .031, -.39], [VALVE[0], .031, VALVE[2] - .1], .031, black);
  rod(world, [.73, .031, -.39], [-.76, .031, -1.58], .028, black);
  rod(world, [3.44, .031, -.59], [RIVAL_VALVE[0], .031, RIVAL_VALVE[2] - .1], .029, black);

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
  const count = 192;
  const data = new Float32Array(sprinklers.length * count * 6);
  const droplets = new Float32Array(sprinklers.length * count * 3);
  const geo = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(data, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", positions);
  const streams = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
    color: "#d8f5ff", transparent: true, opacity: .72, depthWrite: false, fog: true,
  }));
  streams.layers.set(NOINK);
  streams.frustumCulled = false;
  world.add(streams);
  const sprayGeo = new THREE.BufferGeometry();
  const sprayPositions = new THREE.BufferAttribute(droplets, 3).setUsage(THREE.DynamicDrawUsage);
  sprayGeo.setAttribute("position", sprayPositions);
  const mistCanvas = document.createElement("canvas");
  mistCanvas.width = mistCanvas.height = 32;
  const mistCtx = mistCanvas.getContext("2d")!;
  const gradient = mistCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(.22, "#c4c4c4");
  gradient.addColorStop(1, "#000000");
  mistCtx.fillStyle = gradient;
  mistCtx.fillRect(0, 0, 32, 32);
  const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({
    color: "#b5e1ff", size: .093, alphaMap: new THREE.CanvasTexture(mistCanvas),
    transparent: true, opacity: .60, depthWrite: false,
  }));
  spray.layers.set(NOINK);
  spray.frustumCulled = false;
  world.add(spray);

  const makeGrip = (wheelObject: THREE.Group, phase = 2.77): V3 => {
    const angle = wheelObject.rotation.z + phase;
    return [wheelObject.position.x + .148 * Math.cos(angle), wheelObject.position.y + .148 * Math.sin(angle),
      wheelObject.position.z + .025];
  };
  return {
    grip: (phase?: number) => makeGrip(wheel, phase),
    update(t: number, flow: number, glaze: number) {
      wheel.rotation.z = -.67 * ramp(t, .24, 2.21) - 1.27 * ramp(t, 12.34, FULL_PRESSURE);
      spray.visible = streams.visible = flow > 0;
      frost.opacity = .48 * glaze;
      sprinklers.forEach(([x, y, z], index) => {
        const active = index < wetRows ? flow : 0;
        const clock = t * (.99 + index * .095) + index * 2.14;
        const {head, frozen} = heads[index];
        head.rotation.y = -clock;
        frozen.visible = glaze > .14;
        frozen.scale.y = .57 + glaze * .43;
        if (!streams.visible) return;
        for (let i = 0; i < count; i++) {
          const age = (t * 1.42 + i * .618034) % 1;
          const secondary = i >= 92;
          const spread = Math.sin(i * 23.2) * (secondary ? .60 : .055);
          const a = clock - age * .69 + spread + (secondary ? 2.65 : 0);
          const force = ((secondary ? .61 : .92) + (i % 9) * .057) * active;
          const dx = Math.cos(a) * force;
          const dz = Math.sin(a) * force;
          const len = secondary ? .010 : .024 + (i % 5) * .010;
          const offset = (index * count + i) * 6;
          const fall = (p: number) => y + p * (secondary ? .73 : 1.85) - p * p * (secondary ? 3.6 : 4.45);
          const visible = active > .04 && fall(age) > .016;
          data[offset] = x + dx * age * 3.8;
          data[offset + 1] = visible ? fall(age) : -1;
          data[offset + 2] = z + dz * age * 3.8;
          data[offset + 3] = x + dx * (age + len) * 3.8;
          data[offset + 4] = visible ? Math.max(.01, fall(age + len)) : -1;
          data[offset + 5] = z + dz * (age + len) * 3.8;
          droplets[offset / 2] = data[offset] + Math.sin(i * 12.7) * (secondary ? .062 : .014);
          droplets[offset / 2 + 1] = data[offset + 1];
          droplets[offset / 2 + 2] = data[offset + 2] + Math.cos(i * 8.9) * (secondary ? .062 : .014);
        }
      });
      positions.needsUpdate = true;
      sprayPositions.needsUpdate = true;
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

function landscape(parent: THREE.Group, pbr: PbrBundle) {
  const heightAt = (x: number, z: number) => {
    const edge = Math.hypot(x * .83, z + 2);
    const hills = 2.75 + 1.2 * Math.sin(x * .20 + z * .071) + .92 * Math.sin(x * .095 - z * .22);
    return -.055 + ramp(edge, 14, 29) * hills;
  };
  const land = new THREE.PlaneGeometry(156, 148, 100, 96);
  land.rotateX(-Math.PI / 2).translate(0, 0, -17);
  const points = land.getAttribute("position");
  for (let i = 0; i < points.count; i++) points.setY(i, heightAt(points.getX(i), points.getZ(i)));
  land.computeVertexNormals();
  const finish = esm("#47534f", .97);
  parent.add(new THREE.Mesh(land, finish));
  for (let i = 0; i < 21; i++) {
    const x = -32 + i * 3.15;
    const z = -23.5 - 4.9 * Math.sin(i * .62);
    placePbrModel(parent, pbr.models, "shrub_01", {at: [x, heightAt(x, z) - .08, z],
      height: 1.5 + .86 * Math.sin(i * 2.41) ** 2, rotY: i * 2.19, castShadow: false});
  }
  if (pbr.models.pine_tree_01) {
    for (const [x, z, h] of [[-18, -22, 6.2], [-11, -24, 5.4], [-3, -25, 6.6], [6, -24, 5.8], [14, -22, 6.4], [21, -25, 5.6]]) {
      placePbrModel(parent, pbr.models, "pine_tree_01", {at: [x, heightAt(x, z) - .15, z],
        height: h, rotY: x * 1.1, castShadow: false});
    }
  }
  return finish;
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

type FallingPeach = {
  startAt: number; hitAt: number; hit: V3; vel: V3; landY: number;
  driftX: number; size: number; bonkDir?: -1 | 1;
};

const PEACH_DROPS: readonly FallingPeach[] = [
  {startAt: 50.56, hitAt: 51.08, hit: [-1.01, 1.45, 1.32], vel: [.95, 1.85, .52], landY: .24, driftX: -.06, size: .19, bonkDir: 1},
  {startAt: 50.92, hitAt: 51.45, hit: [-1.20, 1.06, 1.32], vel: [-.92, 1.45, .24], landY: .09, driftX: .07, size: .18, bonkDir: -1},
  {startAt: 51.34, hitAt: 51.88, hit: [-1.03, 1.45, 1.33], vel: [.88, 1.95, .48], landY: .24, driftX: .05, size: .20, bonkDir: 1},
  {startAt: 51.66, hitAt: 52.24, hit: [-.56, .27, 1.70], vel: [.18, .98, .10], landY: .22, driftX: -.04, size: .18},
  {startAt: 51.96, hitAt: 52.50, hit: [-.98, 1.43, 1.32], vel: [-.90, 1.85, .36], landY: .09, driftX: -.06, size: .19, bonkDir: -1},
  {startAt: 52.26, hitAt: 52.86, hit: [-1.42, .10, 1.50], vel: [-.34, 1.22, .20], landY: .09, driftX: .05, size: .18},
  {startAt: 52.58, hitAt: 53.12, hit: [-.96, 1.42, 1.33], vel: [.92, 1.90, .46], landY: .24, driftX: .06, size: .20, bonkDir: 1},
  {startAt: 52.90, hitAt: 53.44, hit: [-1.18, 1.05, 1.33], vel: [-.88, 1.40, .32], landY: .09, driftX: -.05, size: .18, bonkDir: -1},
  {startAt: 53.16, hitAt: 53.70, hit: [-.97, 1.43, 1.34], vel: [.84, 1.92, .48], landY: .24, driftX: .04, size: .19, bonkDir: 1},
  {startAt: 53.38, hitAt: 53.96, hit: [-.36, .26, 1.62], vel: [.24, 1.05, .18], landY: .20, driftX: -.05, size: .18},
  {startAt: 53.60, hitAt: 54.14, hit: [-1.00, 1.44, 1.33], vel: [-.86, 1.95, .38], landY: .09, driftX: -.06, size: .20, bonkDir: -1},
  {startAt: 53.84, hitAt: 54.42, hit: [-.18, .10, 1.48], vel: [.40, 1.18, .22], landY: .09, driftX: .05, size: .18},
  {startAt: 54.04, hitAt: 54.58, hit: [-1.01, 1.44, 1.33], vel: [.90, 1.85, .46], landY: .24, driftX: .05, size: .19, bonkDir: 1},
];

function fallingPeaches(world: THREE.Group, pbr: PbrBundle) {
  const g = 10.5;
  const v0 = 1.1;
  const items = PEACH_DROPS.map((drop, i) => ({
    drop,
    spin: [(i % 2 ? 1 : -1) * (4.8 + (i % 3) * 1.4), (i % 3 ? -1 : 1) * (3.6 + (i % 4) * 1.1)],
    mesh: placePbrModel(world, pbr.models, "peach", {
      height: drop.size, rotY: i * 1.1, ground: false, castShadow: true,
    }),
  }));
  return {
    update(visible: boolean, t: number) {
      let headBump = 0;
      let bodyBump = 0;
      for (const {drop, spin, mesh} of items) {
        if (!visible || t < drop.startAt) {
          mesh.visible = false;
          continue;
        }
        mesh.visible = true;
        const duration = drop.hitAt - drop.startAt;
        const dropH = v0 * duration + .5 * g * duration * duration;
        if (t < drop.hitAt) {
          const dt = t - drop.startAt;
          const u = dt / duration;
          mesh.position.set(
            drop.hit[0] - drop.driftX * (1 - u),
            drop.hit[1] + dropH - (v0 * dt + .5 * g * dt * dt),
            drop.hit[2],
          );
          mesh.rotation.set(dt * spin[0] * .45, dt * 1.6, dt * spin[1] * .45);
          continue;
        }
        const s = t - drop.hitAt;
        if (drop.bonkDir && s < .28) {
          const env = Math.exp(-11 * s) * Math.sin(s * 24);
          headBump += -13 * env * drop.bonkDir;
          bodyBump += 4.2 * env * drop.bonkDir;
        }
        const [vx, vy, vz] = drop.vel;
        const dh = Math.max(0, drop.hit[1] - drop.landY);
        const s1 = (vy + Math.sqrt(vy * vy + 2 * g * dh)) / g;
        if (s <= s1) {
          mesh.position.set(
            drop.hit[0] + vx * s,
            drop.hit[1] + vy * s - .5 * g * s * s,
            drop.hit[2] + vz * s,
          );
          mesh.rotation.set(s * spin[0], s * 2.4, s * spin[1]);
        } else {
          const vy2 = .26 * Math.sqrt(vy * vy + 2 * g * dh);
          const s2 = 2 * vy2 / g;
          const u = Math.min(s - s1, s2);
          mesh.position.set(
            drop.hit[0] + vx * s1 + vx * .42 * u,
            drop.landY + vy2 * u - .5 * g * u * u,
            drop.hit[2] + vz * s1 + vz * .42 * u,
          );
          mesh.rotation.set(s1 * spin[0] + u * spin[0] * .5, (s1 + u) * 2.1, s1 * spin[1] + u * spin[1] * .5);
        }
      }
      return {headBump, bodyBump};
    },
  };
}

function freezeFront(world: THREE.Group) {
  const puffCanvas = document.createElement("canvas");
  puffCanvas.width = puffCanvas.height = 64;
  const ctx = puffCanvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(235, 248, 255, 1)");
  grad.addColorStop(.45, "rgba(210, 238, 255, .62)");
  grad.addColorStop(1, "rgba(180, 224, 255, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const puffTex = new THREE.CanvasTexture(puffCanvas);

  // Swirling frost crystals & wind-driven flurry across the orchard
  const flakeCount = 260;
  const flakePos = new Float32Array(flakeCount * 3);
  const flakeGeo = new THREE.BufferGeometry();
  const flakeAttr = new THREE.BufferAttribute(flakePos, 3).setUsage(THREE.DynamicDrawUsage);
  flakeGeo.setAttribute("position", flakeAttr);
  const flakeMat = new THREE.PointsMaterial({
    color: "#e8f7ff", size: .11, map: puffTex,
    transparent: true, opacity: 0, depthWrite: false,
  });
  const flakes = new THREE.Points(flakeGeo, flakeMat);
  flakes.layers.set(NOINK);
  flakes.frustumCulled = false;
  world.add(flakes);

  // Crisp pale ice-blue wind streaks sweeping across frame during the sudden cold snap
  const streakCount = 62;
  const streakPos = new Float32Array(streakCount * 6);
  const streakGeo = new THREE.BufferGeometry();
  const streakAttr = new THREE.BufferAttribute(streakPos, 3).setUsage(THREE.DynamicDrawUsage);
  streakGeo.setAttribute("position", streakAttr);
  const streakMat = new THREE.LineBasicMaterial({
    color: "#cceeff", transparent: true, opacity: 0, depthWrite: false,
  });
  const streaks = new THREE.LineSegments(streakGeo, streakMat);
  streaks.layers.set(NOINK);
  streaks.frustumCulled = false;
  world.add(streaks);

  // Stray pink petals whipped off the blossoms by the freeze gust
  const petalCount = 26;
  const petalGeo = new THREE.PlaneGeometry(.055, .036);
  const petalMat = new THREE.MeshStandardMaterial({color: "#ffcce0", side: THREE.DoubleSide, roughness: .6});
  const petals = Array.from({length: petalCount}, () => {
    const m = new THREE.Mesh(petalGeo, petalMat);
    m.visible = false;
    world.add(m);
    return m;
  });

  // Visible frosty breath puffs from the neighbor (on freeze hit) and farmer (when panning back)
  type BreathCue = {start: number; dur: number; origin: V3; dir: V3};
  const breathCues: readonly BreathCue[] = [
    {start: 9.48, dur: 1.00, origin: [2.64, 1.14, 1.00], dir: [-.38, .12, .14]},
    {start: 10.22, dur: .90, origin: [2.64, 1.14, 1.00], dir: [-.42, .11, .14]},
    {start: 11.28, dur: .90, origin: [-.01, 1.15, 1.62], dir: [.36, .14, .14]},
  ];
  const breaths = breathCues.map(cue => ({
    cue,
    puffs: Array.from({length: 4}, () => {
      const mat = new THREE.SpriteMaterial({map: puffTex, transparent: true, opacity: 0, depthWrite: false});
      const sprite = new THREE.Sprite(mat);
      sprite.layers.set(NOINK);
      sprite.visible = false;
      world.add(sprite);
      return {sprite, mat};
    }),
  }));

  const hash = (n: number) => {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };

  return (night: boolean, t: number, freezeHit: number, gust: number) => {
    const active = night && t >= FREEZE_START - .05;
    flakes.visible = active && freezeHit > .01;
    streaks.visible = active && gust > .02;

    if (flakes.visible) {
      flakeMat.opacity = Math.min(.88, .28 * freezeHit + .56 * gust);
      const speed = 1.45 + 4.4 * gust;
      for (let i = 0; i < flakeCount; i++) {
        const s1 = hash(i + 1), s2 = hash(i + 301), s3 = hash(i + 601);
        const spanX = 11.5;
        const x = -4.2 + (((s1 * spanX) + (t - FREEZE_START) * speed * (.75 + .55 * s2)) % spanX + spanX) % spanX;
        const y = .18 + (((s2 * 3.8) - (t - FREEZE_START) * (.48 + .35 * s3) + .16 * Math.sin(t * 5.2 + i)) % 3.8 + 3.8) % 3.8;
        const z = -2.2 + s3 * 5.4;
        flakePos[i * 3] = x;
        flakePos[i * 3 + 1] = y;
        flakePos[i * 3 + 2] = z;
      }
      flakeAttr.needsUpdate = true;
    }

    if (streaks.visible) {
      streakMat.opacity = .74 * gust;
      for (let i = 0; i < streakCount; i++) {
        const s1 = hash(i + 901), s2 = hash(i + 1201), s3 = hash(i + 1501);
        const spanX = 10.5;
        const x = -3.8 + (((s1 * spanX) + (t - FREEZE_START) * (6.2 + 3.2 * s2)) % spanX + spanX) % spanX;
        const y = .45 + s2 * 2.85 + .14 * Math.sin(t * 6.5 + i);
        const z = -1.6 + s3 * 4.8;
        const len = (.48 + .55 * s3) * (.55 + .45 * gust);
        const dy = -.10 * len;
        const o = i * 6;
        streakPos[o] = x - len;
        streakPos[o + 1] = y - dy;
        streakPos[o + 2] = z;
        streakPos[o + 3] = x;
        streakPos[o + 4] = y;
        streakPos[o + 5] = z;
      }
      streakAttr.needsUpdate = true;
    }

    const showPetals = active && gust > .05;
    petals.forEach((m, i) => {
      m.visible = showPetals;
      if (!showPetals) return;
      const s1 = hash(i + 1801), s2 = hash(i + 2101), s3 = hash(i + 2401);
      const dt = t - FREEZE_START;
      const spanX = 9.5;
      const x = -2.5 + (((s1 * spanX) + dt * (2.8 + 2.4 * s2)) % spanX + spanX) % spanX;
      const y = .35 + (((s2 * 2.6) - dt * (.35 + .25 * s3) + .18 * Math.sin(t * 7 + i * 2.1)) % 2.6 + 2.6) % 2.6;
      const z = -.8 + s3 * 3.4;
      m.position.set(x, y, z);
      m.rotation.set(t * (5 + s1 * 4) + i, t * (4 + s2 * 3), t * 3.5);
    });

    for (const {cue, puffs} of breaths) {
      const age = t - cue.start;
      puffs.forEach(({sprite, mat}, idx) => {
        const local = age - idx * .09;
        if (!night || local < 0 || local > cue.dur) {
          sprite.visible = false;
          return;
        }
        const u = local / cue.dur;
        sprite.visible = true;
        const drift = u * (.9 + idx * .12);
        sprite.position.set(
          cue.origin[0] + cue.dir[0] * drift + gust * .38 * u * u,
          cue.origin[1] + cue.dir[1] * drift + .06 * Math.sin(u * 6 + idx),
          cue.origin[2] + cue.dir[2] * drift,
        );
        const s = .065 + .24 * Math.pow(u, .70) + idx * .02;
        sprite.scale.set(s * 1.3, s, 1);
        mat.opacity = Math.sin(Math.PI * Math.min(1, u)) * .48 * (1 - u * .35);
      });
    }
  };
}

function buyoutOffer(parent: THREE.Group) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 400;
  const paint = canvas.getContext("2d")!;
  paint.fillStyle = "#f4e7cb";
  paint.fillRect(0, 0, 512, 400);
  paint.strokeStyle = "#705949";
  paint.lineWidth = 5;
  paint.strokeRect(26, 22, 458, 355);
  paint.fillStyle = "#35302b";
  paint.font = "bold 60px Georgia";
  paint.fillText("BUYOUT", 68, 113);
  paint.fillText("OFFER", 68, 179);
  paint.fillStyle = "#8a7566";
  for (let i = 0; i < 4; i++) paint.fillRect(68, 216 + i * 21, 300 - (i % 2) * 62, 5);
  paint.fillRect(65, 324, 166, 4);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(.55, .43, 14, 10),
    new THREE.MeshStandardMaterial({map: texture, side: THREE.DoubleSide, roughness: .92}));
  paper.castShadow = true;
  const grip = new THREE.Group();
  paper.geometry.translate(-.259, .04, 0);
  grip.add(paper);
  parent.add(grip);
  const positions = paper.geometry.getAttribute("position");
  return (visible: boolean, heldAt: V3, unfolded: number, crumpled: boolean, t: number) => {
    grip.visible = visible;
    if (!visible) return;
    grip.position.set(...heldAt);
    grip.rotation.set(.04 * Math.sin(t * 20) * unfolded, -.26 + .19 * unfolded,
      crumpled ? .67 : .49 * (1 - unfolded) + .10 * Math.sin(t * 17) * unfolded);
    paper.scale.set(crumpled ? .40 : .52 + .48 * unfolded, crumpled ? .72 : .65 + .35 * unfolded, 1);
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), y = positions.getY(i);
      const bend = crumpled ? .049 * Math.sin(x * 44 + y * 24) :
        .044 * (x * x * 4) * Math.sin(t * 18 + x * 7) * unfolded;
      positions.setZ(i, bend);
    }
    positions.needsUpdate = true;
    paper.geometry.computeVertexNormals();
  };
}

export function buildOrchard(pbr: PbrBundle) {
  const root = new THREE.Group();
  const orchard = new THREE.Group();
  root.add(orchard);
  const distantLand = landscape(orchard, pbr);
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
    count: 3900, xRange: [-8.5, 9], zRange: [-14, 3], scaleRange: [.24, .67], seed: 938,
    exclude: (x, z) => (x > .07 && x < 1.65) || (z > -.7 && Math.abs(x - 2.55) < .48),
  });
  const palePath = new THREE.Color("#68b44e");
  const frostedGrass = new THREE.Color("#5da6d4");
  const warmNightKey = new THREE.Color("#bfd4ff");
  const coldNightKey = new THREE.Color("#6ec2ff");
  const warmNightFill = new THREE.Color("#cadbff");
  const coldNightFill = new THREE.Color("#96e2ff");
  const warmNightHemi = new THREE.Color("#9ab6f5");
  const coldNightHemi = new THREE.Color("#7ac2ff");
  const skyTopWarm = new THREE.Color("#071454");
  const skyTopCold = new THREE.Color("#041454");
  const skyMidWarm = new THREE.Color("#183cb0");
  const skyMidCold = new THREE.Color("#0e469e");
  const skyHorWarm = new THREE.Color("#3c6fe3");
  const skyHorCold = new THREE.Color("#3ca2e8");
  const skyTmp = new THREE.Color();
  const landWarm = new THREE.Color("#2b4f4a");
  const landCold = new THREE.Color("#1f4868");
  const grassMaterial = grass.material as THREE.MeshStandardMaterial;
  const summerGrass = new THREE.Color("#52cf40");
  fence(orchard, pbr);
  const houseWindows = house(orchard, pbr, [-6.65, 0, -14.2]);
  const updateProps = orchardProps(orchard, pbr);
  for (const [x, z, h] of [[-7.1,-5,.78],[-3.8,-7.8,.67],[6.9,-8.5,.92],[.1,-9.1,.70],[-5.5,-1.9,.54]]) {
    placePbrModel(orchard, pbr.models, "shrub_01", {at: [x, 0, z], height: h, rotY: x, castShadow: false});
  }
  if (pbr.models.fern_02) {
    for (const [x, z, h] of [[-2.55, 1.35, .52], [2.42, .12, .48], [2.38, -2.6, .54], [-3.1, -.45, .56], [4.6, 1.65, .50]]) {
      placePbrModel(orchard, pbr.models, "fern_02", {at: [x, 0, z], height: h, rotY: x * 2, castShadow: false});
    }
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
    crate(orchard, pbr, [-1.88, .245, 1.22], 5), crate(orchard, pbr, [2.92, .01, .98], 1)];

  const farmerSpec = {seed: 32, outfit: {style: "overalls" as const, primary: "#486a79", secondary: "#bd5749"},
    headgear: {hair: "bun" as const, hairColor: "#321e27", hairClip: "#dc884f"}};
  const farmer = new StickActor(farmerSpec, {scale: .98});
  const rival = new StickActor({
    seed: 88, build: "stout", outfit: {style: "overalls", primary: "#5c705a", secondary: "#b59257"},
    headgear: {hair: "tuft", hairColor: "#382a23", hat: "baseball_cap", hatColor: "#9a5437"}, mustache: "stubble",
  }, {scale: 1.05});
  orchard.add(farmer.root, rival.root);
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
  const coatLightOffset = new THREE.Vector3(.34, .42, .44);

  const branchTip = new THREE.Vector3(...BRANCH_TIP);
  const blossom = new THREE.Vector3();
  const hangingFruit = new THREE.Vector3();
  const fog = new THREE.Fog("#1b2a43", 6.2, 30);
  const picked = placePbrModel(orchard, pbr.models, "peach", {height: .181, ground: false, castShadow: true});
  const focalBranch = new THREE.Vector3(1.03, .202, .27);
  const lightOnCoat = new THREE.PointLight("#ffe1be", 0, 4.7, 1.8);
  orchard.add(lightOnCoat);
  const showBlossomEffects = blossomEffects(orchard);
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

  const debris = brokenLimbs(orchard, pbr.materials.bark);
  const dryBlossom = makeDryBlossom(orchard, pbr.materials.bark);
  const offer = buyoutOffer(orchard);
  const peachRain = fallingPeaches(orchard, pbr);
  const updateFreeze = freezeFront(orchard);
  const kitchenStage = buildKitchenStage(root, pbr);

  return {
    root,
    update(cam: THREE.PerspectiveCamera, scene: THREE.Scene, t: number) {
      const frame = Math.round(t * FPS);
      const night = frame < Math.round(DAWN * FPS);
      const july = frame >= Math.round(HARVEST * FPS);
      const kitchenView = frame >= Math.round(THAW * FPS) && frame < Math.round(EXPLANATION * FPS);
      const dawn = !night && !july;
      const orchardView = !kitchenView;
      orchard.visible = orchardView;
      sky.mesh.visible = orchardView;
      kitchenStage.update(cam, kitchenView, t);
      if (kitchenView) {
        scene.fog = null;
        scene.background = new THREE.Color("#ffbe7a");
        scene.environmentIntensity = .68;
        hemi.color.set("#ffe4b8");
        hemi.groundColor.set("#8c5c38");
        hemi.intensity = 1.55;
        key.color.set("#ffd28a");
        key.intensity = 2.2;
        key.position.set(3, 6, 40);
        key.target.position.set(0, 1.4, 42);
        fill.intensity = .5;
        CHAR.uCharTint.value.set(1, .98, .95);
        CHAR.uCharShade.value = .96;
        CHAR.uGrad.value = .036;
        return;
      }

      const explanation = t >= EXPLANATION && dawn;
      const warmed = dawn ? ramp(t, THAW + 2.6, 49.45) : 0;
      const dryDetail = dawn ? ramp(t, DRY_DETAIL + .35, WET_DETAIL) : 0;
      const glazing = july ? 0 : night ? ramp(t, 12.66, 18.93) : .97 - .91 * warmed;
      const freezeHit = night ? ramp(t, FREEZE_START, FREEZE_PEAK) : 0;
      const freezeGust = night ? ramp(t, FREEZE_START, 9.75) * (1 - .78 * ramp(t, 10.65, 12.10)) : 0;

      key.target.position.set(0, .4, 0);
      key.position.set(-4.8, 7.8, july ? -4.2 : dawn ? THREE.MathUtils.lerp(4.5, 2.8, warmed) : -3.4);
      if (night) {
        hemi.color.copy(warmNightHemi).lerp(coldNightHemi, freezeHit);
        key.color.copy(warmNightKey).lerp(coldNightKey, freezeHit);
        fill.color.copy(warmNightFill).lerp(coldNightFill, freezeHit);
      } else {
        hemi.color.set(july ? "#a8dbff" : "#f5b0c8");
        key.color.set(july ? "#ffe2a3" : "#ffc98a");
        fill.color.set(july ? "#8ec8ff" : "#ff9d6e");
      }
      hemi.groundColor.set(july ? "#4d7832" : dawn ? "#785549" : "#2e4166");
      hemi.intensity = july ? 1.85 : dawn ? 1.58 : 1.12 + .14 * freezeHit;
      key.intensity = july ? 2.95 : dawn ? 2.82 : 2.55 + .16 * freezeHit;
      fill.position.set(6, 3, july || dawn ? -9 : 5);
      fill.intensity = july ? .62 : dawn ? .82 : .80 + .20 * freezeHit;
      const skyPreset = july ? {
        ...SKY_PRESETS.day, top: "#0b5ce6", mid: "#3aa4ff", horizon: "#9be4ff", clouds: .58,
      } : dawn ? {
        ...SKY_PRESETS.dawn, top: "#333eb8", mid: "#d66aa3", horizon: "#ff9a59", glow: "#ffcf75", glowAmount: 1.0,
      } : {
        ...SKY_PRESETS.night,
        top: `#${skyTmp.copy(skyTopWarm).lerp(skyTopCold, freezeHit).getHexString()}`,
        mid: `#${skyTmp.copy(skyMidWarm).lerp(skyMidCold, freezeHit).getHexString()}`,
        horizon: `#${skyTmp.copy(skyHorWarm).lerp(skyHorCold, freezeHit).getHexString()}`,
        glowAmount: .30 + .10 * freezeHit,
      };
      fog.color.copy(sky.update(cam, t, skyPreset));
      // Push fog far back so the red barn, hillside pines, and vibrant orchard stay crisp instead of washed out!
      fog.near = july ? 30 : night ? 22 - 3.5 * freezeHit : 26;
      fog.far = july ? 105 : night ? 78 - 10 * freezeHit : 92;
      scene.background = fog.color;
      scene.fog = fog;
      scene.environmentIntensity = july ? .88 : dawn ? .74 : .58 + .08 * freezeHit;
      CHAR.uCharTint.value.set(july ? 1 : .97 - .04 * freezeHit, .98, 1);
      CHAR.uCharShade.value = .96;
      CHAR.uGrad.value = .036;
      houseWindows.emissiveIntensity = july ? .05 : dawn ? .65 : 1.35;
      updateProps(night, july, freezeHit);
      if (july) grassMaterial.color.copy(summerGrass);
      else if (night) grassMaterial.color.copy(palePath).lerp(frostedGrass, freezeHit * .78);
      else grassMaterial.color.copy(palePath).lerp(frostedGrass, (1 - warmed) * .26);
      if (night) distantLand.color.copy(landWarm).lerp(landCold, freezeHit);
      else distantLand.color.set(july ? "#3fa139" : "#4c7544");

      const gustSway = freezeGust * .026 * Math.sin(t * 11.5);
      heroTree.root.rotation.z = gustSway;
      rivalTree.root.rotation.z = -gustSway * 1.15;
      const angle = july ? -.99 : dawn ? -.94 + .44 * warmed : -.08 * glazing;
      heroTree.season(july, glazing, angle);
      rivalTree.season(july, 0, 0, dryDetail);
      orchardRows.forEach(({tree, watered, distance}) => {
        const amount = glazing * Math.min(1, .77 + distance * .10);
        tree.season(july, watered ? amount : 0, 0, watered ? 0 : dryDetail);
      });
      updateFreeze(night, t, freezeHit, freezeGust);
      const gait = dawn ? (t < 32.58 ? inspectDamage : returnToBranch)(t) : undefined;
      const farmerAt: V3 = gait?.at ?? (july ? [-1.02, 0, 1.24] : OPENING_STANCE);
      // During dawn, she collects two distinct snapped branches off the grass into a crossed pair
      // (a thicker forked bough during the crane-in, then a slender blossom twig on "Snapped limbs")
      // and carries them smoothly out of frame without ever dropping them on screen.
      const collecting = dawn && t < 27.1;
      const lift0 = collecting ? ramp(t, 19.65, 20.65) : 0;
      const lift1 = collecting ? ramp(t, 22.15, 23.25) : 0;
      const reach1 = collecting ? ramp(t, 21.35, 22.10) * (1 - ramp(t, 22.25, 23.25)) : 0;
      const bendDown = collecting
        ? Math.max(
            ramp(t, 19.35, 19.70) * (1 - ramp(t, 19.80, 20.65)),
            reach1,
          )
        : 0;
      const holdingBundle = collecting ? ramp(t, 19.45, 20.15) : 0;
      const bundleLeft: V3 = [farmerAt[0] - .14, farmerAt[1] + .68, farmerAt[2] + .15];
      const bundleRight: V3 = [farmerAt[0] + .12, farmerAt[1] + .70, farmerAt[2] + .17];
      const grab1At: V3 = [-.92, .085, 1.48];
      const rightCollectTarget: V3 = reach1 > .01
        ? [
            THREE.MathUtils.lerp(bundleRight[0], grab1At[0], reach1),
            THREE.MathUtils.lerp(bundleRight[1], grab1At[1], reach1),
            THREE.MathUtils.lerp(bundleRight[2], grab1At[2], reach1),
          ]
        : bundleRight;
      dryBlossom(!july, dryDetail, t);
      debris(dawn, warmed, {
        farmerAt,
        lifts: [lift0, lift1],
        stacked: dawn && t >= 27.1,
      });
      crates.forEach(box => { box.visible = july; });
      const farmerWater = night ? .35 * ramp(t, .63, 1.72) + .65 * ramp(t, 12.52, FULL_PRESSURE) : 0;
      irrigation.update(t, farmerWater, glazing);
      wetGround(farmerWater + glazing * .29, glazing);

      heroTree.heroPivot.updateWorldMatrix(true, false);
      const bough = heroTree.heroPivot.localToWorld(focalBranch.set(1.03, .202, .27));
      const lowTip = heroTree.heroPivot.localToWorld(branchTip.set(...BRANCH_TIP));
      heroTree.heroPivot.localToWorld(blossom.set(...EXPLAIN_BLOSSOM));
      heroTree.heroPivot.localToWorld(hangingFruit.set(...PICK_PEACH));

      const valveGrip = night ?
        1 - .57 * ramp(t, 2.40, 3.10) + .57 * ramp(t, 11.45, 12.31) - ramp(t, 13.95, 14.68) : 0;
      const refusing = dawn ? ramp(t, 31.12, 31.60) * (1 - ramp(t, 31.80, 32.36)) : 0;
      const picking = july ? ramp(t, 52.24, 52.97) * (1 - ramp(t, 54.91, 55.17)) : 0;
      const lowerFruit = ramp(t, 53.12, 54.89);
      const fruitHand: V3 = [THREE.MathUtils.lerp(hangingFruit.x, -.47, lowerFruit),
        THREE.MathUtils.lerp(hangingFruit.y - .083, .28, lowerFruit) + .15 * Math.sin(Math.PI * lowerFruit),
        THREE.MathUtils.lerp(hangingFruit.z + .014, 1.63, lowerFruit)];
      // Keep the picked peach in the crate after she lets it go.
      picked.visible = july;
      picked.position.set(fruitHand[0], fruitHand[1] - .069, fruitHand[2]);

      const turnEffort = (ramp(t, .19, .57) * (1 - ramp(t, 2.18, 2.93)) +
        ramp(t, 12.22, 12.75) * (1 - ramp(t, 13.93, 14.53))) * 9;
      const handTarget = july ? fruitHand : dawn ? (holdingBundle > .01 ? rightCollectTarget : [2.15, 1.16, .96] as V3) : irrigation.grip();
      const reachingAmount = Math.max(picking, refusing, valveGrip, holdingBundle);
      const offHandReach = valveGrip > .42
        ? {side: -1 as const, target: irrigation.grip(1.79), amount: (valveGrip - .42) / .58, lockTip: true}
        : holdingBundle > .01
          ? {side: -1 as const, target: bundleLeft, amount: holdingBundle, lockTip: true}
          : undefined;
      const peachBump = peachRain.update(july, t);
      farmer.pose(cam, {
        at: farmerAt, t,
        mode: gait?.walking ? "walk" : "stand",
        feetWorld: gait?.feet, phase: gait?.phase,
        facing: dawn && t > 32.78 ? -1 : 1,
        expr: july ? "happy" : dawn ? (t > REFUSAL && t < 32.62 ? "smirk" : "smile") :
          valveGrip > .72 ? "stern" : "determined",
        look: july ? .57 : dawn && t > 32.78 ? -.62 : dawn && t < 25.8 ? .62 : .83,
        lookDown: valveGrip * .43 + picking * .58 + (dawn ? (t < 25.8 ? .28 + .42 * bendDown : .21 * (1 - refusing)) : 0),
        tilt: turnEffort + 7 * valveGrip + 8 * picking + 5 * refusing + 14 * bendDown + peachBump.bodyBump,
        headTilt: -10 * valveGrip - 6 * refusing - 8 * bendDown + peachBump.headBump,
        leftArm: july && picking < .2 ? "hip" : "rest", rightArm: "rest",
        reachWorld: reachingAmount > .01 ? {side: 1, target: handTarget, amount: reachingAmount, lockTip: true} : undefined,
        offHandWorld: offHandReach,
      });

      const delivery = dawn ? ramp(t, 28.99, 29.61) * (1 - .68 * ramp(t, 31.38, 32.29)) : 0;
      const paperShowing = night || july || dawn && t >= 28.80;
      const paperFlutter = Math.max(delivery, freezeGust * .75);
      const paperAt: V3 = [
        (july ? 3.15 : 2.62) - delivery * .31 + .03 * freezeGust * Math.sin(29 * t),
        (july ? .80 : .91) + delivery * .28 + .026 * paperFlutter * Math.sin(23 * t),
        (july ? 1.24 : .92) + .12 * delivery,
      ];
      offer(paperShowing, paperAt, paperFlutter, july, t);
      const dialogue = t >= 17.35 && t <= 19.19;
      const laughing = t >= 14.88 && t <= 19.25;
      const shivering = night && t >= 9.35 && t <= 11.05;
      const shiverWave = shivering ? Math.sin(t * 46) * (1 - ramp(t, 10.65, 11.05)) : 0;
      rival.pose(cam, {
        at: july ? [3.57, 0, 1.18] : RIVAL_FENCE, t, facing: -1,
        expr: july ? "deadpan" : laughing ? "teeth_grin" : shivering ? "nervous" : dawn ? "smirk" : "skeptical",
        talk: dialogue ? (Math.sin(t * 32) > .15 ? "wide" : "mid") : "none",
        look: july ? -.35 : shivering ? -.15 : -.84,
        lookDown: july ? .37 : shivering ? -.32 : .12,
        tilt: laughing ? -8 + 5 * Math.sin(t * 17) : july ? -3 : shivering ? 4.5 + 3.8 * shiverWave : -7 * delivery,
        headTilt: laughing ? -14 + 4 * Math.sin(t * 15) : shivering ? 9 + 4.5 * shiverWave : -3,
        leftArm: paperShowing ? "rest" : "cross",
        rightArm: laughing ? "point" : "rest",
        reachWorld: paperShowing ? {side: -1, target: paperAt, lockTip: true} : undefined,
      });

      lightOnCoat.position.copy(blossom).add(coatLightOffset);
      lightOnCoat.intensity = explanation ? .48 : t > 14.60 && t < 17.40 ? .61 : 0;
      showBlossomEffects(t, blossom);
      wetBeads.forEach((bead, i) => {
        const life = (t * (1.16 + i * .105) + i * .271) % 1;
        bead.visible = dawn && t >= THAW && glazing > .11 && life < .92;
        bead.position.copy(bough).lerp(lowTip, .48 + (i % 3) * .184);
        bead.position.x += (i - 2) * .036;
        bead.position.z += .076 * Math.cos(i);
        bead.position.y -= .12 + life * life * .31;
      });
    },
  };
}
