import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {placePbrModel, type PbrBundle} from "../../lib/pbr3d";
import {evalEase, type V3} from "../../lib/camera";
import {DRY_BLOOM} from "./direction";

export const HERO_ORIGIN: V3 = [-1.65, 0, -.15];
export const BRANCH_PIVOT: V3 = [0, 1.56, .28];
export const BRANCH_TIP: V3 = [1.81, .15, .27];
export const EXPLAIN_BLOSSOM: V3 = [1.08, .27, .62];
export const PICK_PEACH: V3 = [1.32, .265, .64];

export const wood = (color: string) => new THREE.MeshStandardMaterial({color, roughness: .86});
const glazeFinish = new THREE.MeshPhysicalMaterial({
  color: "#f0fbff", roughness: .075, transmission: .96, ior: 1.31,
  thickness: .022, clearcoat: .95, clearcoatRoughness: .047,
  transparent: true, opacity: .61, depthWrite: false, envMapIntensity: 1.38,
});
const icicleFinish = new THREE.MeshPhysicalMaterial({
  color: "#e4f5ff", roughness: .06, transmission: .74, ior: 1.31,
  thickness: .028, clearcoat: .95, clearcoatRoughness: .045,
  transparent: true, opacity: .92, depthWrite: false, envMapIntensity: 1.62,
});
const petals = new THREE.MeshStandardMaterial({color: "#ffe4f0", side: THREE.DoubleSide, roughness: .58});
const leaf = new THREE.MeshStandardMaterial({color: "#52c43a", side: THREE.DoubleSide, roughness: .68});
const pollen = new THREE.MeshStandardMaterial({color: "#ffdc52", roughness: .62});

function random(seed: number) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const v = (pt: V3) => new THREE.Vector3(...pt);
const UP = new THREE.Vector3(0, 1, 0);

function branchShell(curve: THREE.CatmullRomCurve3, from: number, to: number, lean = 0, ice = false) {
  const segments = 16;
  const sides = 10;
  const positions = [], uvs = [], indices = [];
  const frames = curve.computeFrenetFrames(segments, false);
  const point = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const center = curve.getPointAt(t);
    const radius = THREE.MathUtils.lerp(from, to, t ** .78);
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * Math.PI * 2;
      const profile = radius * (1 + .10 * Math.sin(a * 3 + lean + t * 3) + .033 * Math.sin(8.0 * a - t * 17)
        + (ice ? .085 * Math.sin(a * 5 + t * 26) + .14 * Math.max(0, Math.sin(a - .6)) : 0));
      point.copy(center).addScaledVector(frames.normals[i], Math.cos(a) * profile)
        .addScaledVector(frames.binormals[i], Math.sin(a) * profile);
      positions.push(point.x, point.y, point.z);
      uvs.push(j / sides, t);
      if (i && j) {
        const n = i * (sides + 1) + j;
        indices.push(n, n - 1, n - sides - 2, n, n - sides - 2, n - sides - 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function bladeGeometry(kind: "petal" | "leaf") {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  if (kind === "petal") {
    s.bezierCurveTo(-.41, .48, -.36, 1.02, 0, .95);
    s.bezierCurveTo(.36, 1.06, .43, .52, 0, 0);
  } else {
    s.quadraticCurveTo(-.28, .38, 0, 1);
    s.quadraticCurveTo(.28, .41, 0, 0);
  }
  const geom = new THREE.ShapeGeometry(s, 7);
  const p = geom.getAttribute("position");
  for (let i = 0; i < p.count; ++i) p.setZ(i, p.getY(i) ** 2 * .22 + Math.abs(p.getX(i)) * -.22);
  geom.computeVertexNormals();
  return geom;
}

const leafGeo = bladeGeometry("leaf");
const petalGeo = bladeGeometry("petal");
const budGeo = new THREE.SphereGeometry(.18, 8, 5);

function flowerGeometries() {
  const pieces = Array.from({length: 5}, (_, i) =>
    petalGeo.clone().rotateZ(i * Math.PI * .4).rotateX(.14 * Math.sin(i * 2)));
  const blossom = mergeGeometries(pieces);
  pieces.forEach(g => g.dispose());
  return blossom;
}
const blossomGeo = flowerGeometries();

const frostedBlossomGeo = blossomGeo.clone().scale(1.045, 1.055, 1.10).translate(0, 0, .028);
const beadGlazeGeo = new THREE.SphereGeometry(1, 13, 11);
const beadPositions = beadGlazeGeo.getAttribute("position");
for (let i = 0; i < beadPositions.count; i++) {
  const x = beadPositions.getX(i);
  const y = beadPositions.getY(i);
  const z = beadPositions.getZ(i);
  const variation = 1 + .115 * Math.sin(x * 6 + y * 5 + z * 7) + .055 * Math.cos(x * 11 - y * 8);
  beadPositions.setXYZ(i, x * variation + .12 * y * y, y * variation - .19 * (1 - y) ** 2, z * variation);
}
beadGlazeGeo.computeVertexNormals();
const icicleGeo = new THREE.LatheGeometry([
  new THREE.Vector2(0, -.5), new THREE.Vector2(.13, -.46), new THREE.Vector2(.28, -.26),
  new THREE.Vector2(.43, -.05), new THREE.Vector2(.67, .12), new THREE.Vector2(.71, .29),
  new THREE.Vector2(1, .45), new THREE.Vector2(.65, .50),
], 8);

type IceRun = {path: THREE.CatmullRomCurve3; from: number; to: number; dripCount: number};

function glazeOn(parent: THREE.Group, runs: readonly IceRun[], seed: number) {
  const rnd = random(seed);
  const shells = runs.map(({path, from, to}) => branchShell(path, from, to, rnd() * 12, true));
  const finish = glazeFinish.clone();
  const skin = new THREE.Mesh(mergeGeometries(shells), finish);
  shells.forEach(geo => geo.dispose());
  const icicleMaterial = icicleFinish.clone();
  const drips = runs.flatMap(({path, dripCount}) => Array.from({length: dripCount}, (_, i) => {
    const base = path.getPoint(.17 + (i + rnd() * .73) / dripCount * .79);
    base.z += (rnd() - .5) * .042;
    return {base, length: .032 + rnd() ** 1.77 * .23, width: .0035 + rnd() * .009};
  }));
  const needles = new THREE.InstancedMesh(icicleGeo, icicleMaterial, drips.length);
  // Tips change length as the glaze builds, and the loaded branch can rotate.
  needles.frustumCulled = false;
  parent.add(skin, needles);
  const dummy = new THREE.Object3D();
  const gravity = new THREE.Vector3();
  const localDown = new THREE.Vector3(0, -1, 0);
  const rollAxis = new THREE.Vector3(0, 0, 1);
  let lastCoverage = -1;
  let lastAngle = 10;
  return (coverage: number, angle = 0) => {
    skin.visible = needles.visible = coverage > .035;
    if (!skin.visible) return;
    finish.opacity = glazeFinish.opacity * coverage;
    icicleMaterial.opacity = icicleFinish.opacity * coverage;
    if (Math.abs(lastCoverage - coverage) < .015 && Math.abs(lastAngle - angle) < .007) return;
    gravity.copy(localDown).applyAxisAngle(rollAxis, -angle);
    dummy.quaternion.setFromUnitVectors(UP, gravity.clone().negate());
    drips.forEach(({base, length, width}, i) => {
      const amount = Math.max(.01, coverage * 1.38 - (i % 7) * .054);
      const len = length * Math.min(1, amount);
      dummy.position.copy(base).addScaledVector(gravity, len * .47);
      dummy.scale.set(width * Math.sqrt(amount), len, width * Math.sqrt(amount) * (i % 2 ? .74 : .92));
      dummy.updateMatrix();
      needles.setMatrixAt(i, dummy.matrix);
    });
    needles.instanceMatrix.needsUpdate = true;
    lastCoverage = coverage;
    lastAngle = angle;
  };
}

function addCanopy(group: THREE.Group, tips: readonly THREE.Vector3[], seed: number, detail: number, heroDetail = false, leanHarvest = false) {
  const rnd = random(seed);
  const flowerCount = tips.length * detail;
  const blooms = new THREE.InstancedMesh(blossomGeo, petals, flowerCount);
  const centers = new THREE.InstancedMesh(budGeo, pollen, flowerCount);
  const leavesPerFlower = leanHarvest ? 1 : 4;
  const leafCount = flowerCount * leavesPerFlower;
  const leaves = new THREE.InstancedMesh(leafGeo, leaf, leafCount);
  const springLeaves = new THREE.InstancedMesh(leafGeo, leaf, tips.length);
  const flowerIce = glazeFinish.clone();
  flowerIce.thickness = .012;
  flowerIce.roughness = .11;
  const film = new THREE.InstancedMesh(frostedBlossomGeo, flowerIce, flowerCount);
  const cling = new THREE.InstancedMesh(beadGlazeGeo, flowerIce, Math.ceil(flowerCount / 4));
  const budColors = ["#ff6da8", "#ffa1cb", "#f04c92", "#fff0f7"];
  const damagedBudColors = ["#6e413b", "#8a4e3e", "#593430", "#965e49"];
  const leafColors = ["#30b537", "#6ce042", "#228c2e", "#4ac43b"];
  const dummy = new THREE.Object3D();
  tips.forEach((tip, i) => {
    dummy.position.copy(tip);
    dummy.rotation.set(.45 * Math.sin(i), i * .51, i * .91);
    dummy.scale.setScalar(.065 + (i % 5) * .013);
    dummy.updateMatrix();
    springLeaves.setMatrixAt(i, dummy.matrix);
    springLeaves.setColorAt(i, new THREE.Color(i % 3 ? "#b5bf65" : "#9eaf63"));
    for (let j = 0; j < detail; j++) {
      const k = i * detail + j;
      const size = (heroDetail ? .047 : .034) + rnd() * .031;
      dummy.position.copy(tip);
      dummy.position.x += (rnd() - .5) * .134;
      dummy.position.y += (rnd() - .5) * .128;
      dummy.position.z += (rnd() - .5) * .15;
      dummy.rotation.set((rnd() - .5) * 2.4, (rnd() - .5) * 2.4, rnd() * 6.28);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      blooms.setMatrixAt(k, dummy.matrix);
      film.setMatrixAt(k, dummy.matrix);
      blooms.setColorAt(k, new THREE.Color(budColors[k % budColors.length]));
      if (k % 4 === 0) {
        dummy.translateY(-.17 * size);
        dummy.translateZ(.11 * size);
        dummy.scale.set(size * .56, size * .59, size * .28);
        dummy.updateMatrix();
        cling.setMatrixAt(k / 4, dummy.matrix);
        dummy.translateZ(-.11 * size);
        dummy.translateY(.17 * size);
        dummy.scale.setScalar(size);
      }
      dummy.translateZ(size * .12);
      dummy.updateMatrix();
      centers.setMatrixAt(k, dummy.matrix);

      for (let l = 0; l < leavesPerFlower; l++) {
        const index = k * leavesPerFlower + l;
        dummy.position.copy(tip);
        dummy.position.x += (rnd() - .5) * .37;
        dummy.position.y += (rnd() - .5) * .33;
        dummy.position.z += (rnd() - .5) * .39;
        dummy.rotation.set(rnd() * 5, rnd() * 5, 6.28 * rnd());
        const sparse = leanHarvest && (k % 5 !== 0);
        dummy.scale.setScalar(sparse ? 0 : (leanHarvest ? .10 + rnd() * .11 : .17 + rnd() * .26));
        dummy.updateMatrix();
        leaves.setMatrixAt(index, dummy.matrix);
        leaves.setColorAt(index, new THREE.Color(leanHarvest ? "#7d8b56" : leafColors[index % leafColors.length]));
      }
    }
  });
  leaves.castShadow = true;
  group.add(blooms, centers, springLeaves, leaves, film, cling);
  const budColor = new THREE.Color();
  const frostColor = new THREE.Color();
  let damageLevel = -1;
  return {
    leaves,
    season(summer: boolean, thickness: number, damage = 0) {
      blooms.visible = centers.visible = !summer;
      springLeaves.visible = !summer;
      leaves.visible = summer;
      film.visible = cling.visible = !summer && thickness > .08;
      film.material.opacity = thickness * .58;
      blooms.scale.y = 1 - damage * .09;
      centers.visible = !summer && damage < .6;
      if (Math.abs(damage - damageLevel) < .025) return;
      damageLevel = damage;
      for (let k = 0; k < flowerCount; k++) {
        const i = k % budColors.length;
        blooms.setColorAt(k, budColor.set(budColors[i]).lerp(frostColor.set(damagedBudColors[i]), damage));
      }
      if (blooms.instanceColor) blooms.instanceColor.needsUpdate = true;
    },
  };
}

function loadBearingFruit(group: THREE.Group, pbr: PbrBundle, tips: readonly THREE.Vector3[], total: number) {
  const rnd = random(91 + tips.length);
  const dest = new THREE.Group();
  for (let i = 0; i < total; i++) {
    const tip = tips[i % tips.length];
    const pt: V3 = [tip.x + (rnd() - .5) * .24, tip.y - .18 - rnd() * .11, tip.z + (rnd() - .5) * .32];
    placePbrModel(dest, pbr.models, "peach", {
      at: pt, height: .17 + rnd() * .085, rotY: rnd() * Math.PI * 2,
      rotZ: (rnd() - .5) * .42, ground: false, castShadow: false,
    });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.004, .006, .09, 5), pollen);
    stem.position.set(pt[0], pt[1] + .115, pt[2]);
    dest.add(stem);
  }
  group.add(dest);
  return dest;
}

function castMesh(geometry: THREE.BufferGeometry, material: THREE.Material) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function makePeachTree(
  world: THREE.Group, pbr: PbrBundle, at: V3, seed: number,
  options: {hero?: boolean; rival?: boolean; size?: number; backdrop?: boolean} = {},
) {
  const rnd = random(seed);
  const {hero = false, rival = false, size = 1, backdrop = false} = options;
  const root = new THREE.Group();
  root.position.set(...at);
  root.scale.setScalar(size);
  root.rotation.y = hero ? 0 : (rnd() - .5) * .7;
  world.add(root);

  const trunk = new THREE.CatmullRomCurve3([v([0, -.06, 0]), v([.03, .55, .04]),
    v([-.10, 1.23, -.04]), v([-.31, 2.18, -.39]), v([-.49, 2.77, -.53])]);
  const pieces = [branchShell(trunk, .16, .016, .4)];
  const tips: THREE.Vector3[] = [];
  const runs: IceRun[] = [];
  const spread = hero ? 7 : backdrop ? 5 : 6;
  for (let i = 0; i < spread; i++) {
    const a = (i + .5) / spread * Math.PI * 2 + .55;
    const radial = .77 + rnd() * .62;
    const start = trunk.getPoint(.38 + rnd() * .22);
    const base = v([Math.cos(a) * radial, 2.22 + rnd() * .59, Math.sin(a) * radial]);
    const mid = start.clone().lerp(base, .63).add(v([0, -.08, 0]));
    const main = new THREE.CatmullRomCurve3([start, mid, base]);
    pieces.push(branchShell(main, .061, .012, a));
    runs.push({path: main, from: .064, to: .017, dripCount: backdrop ? 4 : 10});
    tips.push(base, main.getPoint(.76), main.getPoint(.90));
    for (let j = 0; j < 3; j++) {
      const t = base.clone().add(v([(rnd() - .5) * .94, .13 + rnd() * .50, (rnd() - .5) * .82]));
      const twig = new THREE.CatmullRomCurve3([mid.clone().lerp(base, .43 + .12 * j), base, t]);
      pieces.push(branchShell(twig, .020, .004, j));
      runs.push({path: twig, from: .023, to: .007, dripCount: backdrop ? 3 : 6});
      tips.push(t, twig.getPoint(.43), twig.getPoint(.66), twig.getPoint(.83));
      if (!backdrop) {
        const joint = twig.getPoint(.71);
        const end = joint.clone().add(v([(rnd() - .5) * .38, .07 + rnd() * .17, (rnd() - .5) * .35]));
        const spur = new THREE.CatmullRomCurve3([joint, joint.clone().lerp(end, .52), end]);
        pieces.push(branchShell(spur, .008, .003, j));
        runs.push({path: spur, from: .010, to: .005, dripCount: 3});
        tips.push(end);
      }
    }
  }
  const barkMesh = castMesh(mergeGeometries(pieces), pbr.materials.bark);
  pieces.forEach(part => part.dispose());
  barkMesh.castShadow = !backdrop;
  root.add(barkMesh);
  const canopy = addCanopy(root, tips, seed + 706, backdrop ? 2 : 3, false, rival);
  const coat = rival ? undefined : glazeOn(root, runs, seed + 190);
  canopy.leaves.castShadow = !backdrop;
  const fruits = loadBearingFruit(root, pbr, tips.filter((_, i) => i % 3 === 0), backdrop ? 0 : rival ? 0 : hero ? 12 : 5);

  const heroPivot = new THREE.Group();
  heroPivot.position.set(...BRANCH_PIVOT);
  let heroCoat: ReturnType<typeof glazeOn> | undefined;
  let attached: ReturnType<typeof addCanopy> | undefined;
  let heroFruit: THREE.Group | undefined;
  let flower: THREE.Group | undefined;
  let flowerIce: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial> | undefined;
  if (hero) {
    root.add(heroPivot);
    const main = new THREE.CatmullRomCurve3([
      v([-.18, -.055, -.48]), v([.04, -.035, -.26]), v([.54, .15, .08]),
      v([1.21, .29, .21]), v(BRANCH_TIP),
    ]);
    heroPivot.add(castMesh(branchShell(main, .098, .013), pbr.materials.bark));
    const boughRuns: IceRun[] = [{path: main, from: .090, to: .019, dripCount: 26}];
    const offshoots: THREE.Vector3[] = [v(BRANCH_TIP), main.getPoint(.92)];
    for (let i = 0; i < 11; i++) {
      const t = .22 + i * .068;
      const a = main.getPoint(t);
      const b = a.clone().add(v([.09 + rnd() * .26, -.05 + rnd() * .24, (i % 2 ? 1 : -1) * (.16 + rnd() * .30)]));
      const path = new THREE.CatmullRomCurve3([a, a.clone().lerp(b, .56), b]);
      heroPivot.add(castMesh(branchShell(path, .021, .003), pbr.materials.bark));
      boughRuns.push({path, from: .024, to: .007, dripCount: 8});
      offshoots.push(b, path.getPoint(.63), path.getPoint(.83));
    }
    const spur = new THREE.CatmullRomCurve3([v([.91, .23, .20]), v([1.02, .25, .39]), v(PICK_PEACH)]);
    const flowerStem = new THREE.CatmullRomCurve3([spur.getPoint(.55), v([1.09, .26, .51]), v(EXPLAIN_BLOSSOM)]);
    for (const twig of [spur, flowerStem]) {
      heroPivot.add(castMesh(branchShell(twig, .021, .006), pbr.materials.bark));
      boughRuns.push({path: twig, from: .023, to: .009, dripCount: 6});
    }
    flower = new THREE.Group();
    flower.position.set(...EXPLAIN_BLOSSOM);
    const blossom = new THREE.Mesh(blossomGeo, new THREE.MeshStandardMaterial({
      color: "#f29ab0", side: THREE.DoubleSide, roughness: .52,
    }));
    blossom.scale.setScalar(.118);
    const center = new THREE.Mesh(budGeo, pollen);
    center.scale.setScalar(.144);
    center.position.z = .024;
    flowerIce = new THREE.Mesh(frostedBlossomGeo, glazeFinish.clone());
    flowerIce.scale.setScalar(.125);
    for (let i = 0; i < 9; i++) {
      const tip = new THREE.Mesh(budGeo, pollen);
      const angle = i * 2.40;
      const radius = .023 * Math.sqrt((i + 1) / 9);
      tip.position.set(radius * Math.cos(angle), radius * Math.sin(angle), .030 + (i % 2) * .004);
      tip.scale.setScalar(.034);
      flower.add(tip);
    }
    flower.add(blossom, center, flowerIce);
    heroPivot.add(flower);
    heroCoat = glazeOn(heroPivot, boughRuns, 692);
    attached = addCanopy(heroPivot, offshoots, 1900, 3, true);
    heroFruit = loadBearingFruit(heroPivot, pbr, offshoots, 15);
  }

  return {
    root, heroPivot,
    season(summer: boolean, glazing: number, angle: number, damage = 0) {
      canopy.season(summer, glazing, damage);
      coat?.(glazing);
      fruits.visible = summer;
      heroPivot.rotation.z = angle;
      heroCoat?.(glazing, angle);
      attached?.season(summer, glazing);
      if (heroFruit) heroFruit.visible = summer;
      if (flower && flowerIce) {
        flower.visible = !summer;
        flowerIce.visible = glazing > .035;
        flowerIce.material.opacity = glazing * .56;
      }
    },
  };
}

export function makeDryBlossom(parent: THREE.Group, bark: THREE.Material) {
  const twig = new THREE.CatmullRomCurve3([
    v([4.65, 1.42, -1.10]), v([4.42, 1.34, -.61]), v([4.13, 1.34, -.19]), v(DRY_BLOOM),
  ]);
  const group = new THREE.Group();
  parent.add(group);
  group.add(castMesh(branchShell(twig, .051, .004), bark));
  const flower = new THREE.Group();
  flower.position.set(...DRY_BLOOM);
  const pink = new THREE.Color("#eab1c1");
  const brown = new THREE.Color("#866052");
  const finish = new THREE.MeshStandardMaterial({color: pink, side: THREE.DoubleSide, roughness: .69});
  const petals = Array.from({length: 5}, (_, i) => {
    const petal = new THREE.Mesh(petalGeo, finish);
    petal.scale.setScalar(.12);
    petal.rotation.z = i * Math.PI * .4;
    flower.add(petal);
    return petal;
  });
  const bud = new THREE.Mesh(budGeo, pollen);
  bud.scale.setScalar(.14);
  bud.position.z = .025;
  flower.add(bud);
  group.add(flower);
  return (visible: boolean, damage: number, t: number) => {
    group.visible = visible;
    if (!visible) return;
    finish.color.copy(pink).lerp(brown, damage);
    petals.forEach((petal, i) => {
      petal.rotation.x = damage * (.49 + .42 * Math.sin(i * 2.2)) + .035 * Math.sin(t * 7 + i);
      petal.rotation.y = damage * Math.sin(i * 1.9) * .50;
      petal.scale.setScalar(.12 * (1 - damage * .23));
    });
    bud.scale.setScalar(.14 * (1 - damage * .54));
    flower.rotation.z = -.22 - damage * .40;
  };
}

export type LimbCarry = {
  farmerAt: V3;
  lifts: readonly [number, number];
  stacked: boolean;
};

export function brokenLimbs(parent: THREE.Group, bark: THREE.Material) {
  const group = new THREE.Group();
  parent.add(group);
  const exposedWood = new THREE.MeshStandardMaterial({color: "#c99b6a", roughness: .84, side: THREE.DoubleSide});
  const coverage: ReturnType<typeof glazeOn>[] = [];
  // Each broken limb has its own distinct curve, thickness, and fork layout (never cloned shapes).
  // Limbs 0-1 are collected into a natural crossed pair during dawn (never dropped on screen);
  // limbs 2-4 stay scattered on the grass so the wrecked orchard still reads clearly.
  const layouts: readonly {
    at: V3; rotY: number; scale: number; radius: number;
    spine: readonly V3[]; forks: readonly {t: number; dx: number; dy: number; dz: number}[];
  }[] = [
    {
      // Collected #1: thicker, slightly arched main bough with a wide Y-fork
      at: [-1.32, .06, 1.38], rotY: 2.95, scale: .68, radius: .046,
      spine: [[0, 0, 0], [.24, .06, -.05], [.56, .09, .04], [.88, .02, .11]],
      forks: [
        {t: .38, dx: .22, dy: .08, dz: -.26},
        {t: .62, dx: .26, dy: .05, dz: .24},
        {t: .82, dx: .18, dy: -.02, dz: -.17},
      ],
    },
    {
      // Collected #2: slender, blossom-rich crooked twig curving the opposite way
      at: [-.80, .055, 1.54], rotY: 2.68, scale: .74, radius: .028,
      spine: [[0, 0, 0], [.26, -.02, .08], [.58, .05, -.07], [.96, .11, -.14]],
      forks: [
        {t: .28, dx: .20, dy: .06, dz: .22},
        {t: .50, dx: .24, dy: .09, dz: -.25},
        {t: .70, dx: .22, dy: .04, dz: .20},
        {t: .86, dx: .16, dy: .07, dz: -.14},
      ],
    },
    {
      // Floor foreground-right: sturdy snapped bough resting on the grass
      at: [-.24, .064, 1.68], rotY: .28, scale: .92, radius: .052,
      spine: [[0, 0, 0], [.28, .04, -.04], [.58, .03, .06], [.92, -.03, .02]],
      forks: [
        {t: .32, dx: .19, dy: .03, dz: -.20},
        {t: .54, dx: .24, dy: .06, dz: .21},
        {t: .74, dx: .20, dy: .02, dz: -.18},
      ],
    },
    {
      // Floor far-left
      at: [-1.98, .06, 1.50], rotY: 2.10, scale: .90, radius: .048,
      spine: [[0, 0, 0], [.30, .02, .05], [.62, .06, -.03], [.94, -.02, .07]],
      forks: [
        {t: .35, dx: .22, dy: .04, dz: .19},
        {t: .60, dx: .20, dy: .05, dz: -.23},
        {t: .80, dx: .19, dy: .02, dz: .16},
      ],
    },
    {
      // Floor behind hero tree
      at: [-1.82, .072, -.23], rotY: 1.13, scale: .85, radius: .042,
      spine: [[0, 0, 0], [.25, .05, -.03], [.52, .02, .07], [.86, -.01, -.02]],
      forks: [
        {t: .36, dx: .18, dy: .04, dz: -.18},
        {t: .66, dx: .22, dy: .05, dz: .20},
      ],
    },
  ];
  // Natural crossed carry pose: thicker bough angled gently down-left, slender twig angled up-left
  const carryOffsets: readonly V3[] = [
    [.18, .66, .13],
    [.24, .69, .18],
  ];
  const carryRots: readonly V3[] = [
    [.12, 2.98, .06],
    [-.16, 2.74, .34],
  ];
  const stackPositions: readonly V3[] = [
    [-1.46, .065, .78],
    [-1.40, .125, .86],
  ];
  const limbGroups: THREE.Group[] = [];
  layouts.forEach((cfg, i) => {
    const limb = new THREE.Group();
    limb.position.set(...cfg.at);
    limb.rotation.y = cfg.rotY;
    limb.scale.setScalar(cfg.scale);
    group.add(limb);
    limbGroups.push(limb);
    const main = new THREE.CatmullRomCurve3(cfg.spine.map(v));
    limb.add(castMesh(branchShell(main, cfg.radius, .008, i * 1.7), bark));
    const split = new THREE.Mesh(new THREE.CircleGeometry(cfg.radius * .92, 8), exposedWood);
    split.rotation.y = -Math.PI / 2 + .26;
    limb.add(split);
    const iceRuns: IceRun[] = [{path: main, from: cfg.radius * 1.12, to: .014, dripCount: 8}];
    const tips: THREE.Vector3[] = [];
    cfg.forks.forEach(({t: ft, dx, dy, dz}, j) => {
      const a = main.getPoint(ft);
      const b = a.clone().add(v([dx, dy, dz]));
      const fork = new THREE.CatmullRomCurve3([a, a.clone().lerp(b, .58).add(v([0, .02, (j % 2 ? .03 : -.03)])), b]);
      limb.add(castMesh(branchShell(fork, cfg.radius * .32, .003, i + j), bark));
      iceRuns.push({path: fork, from: cfg.radius * .38, to: .006, dripCount: 3});
      tips.push(b, fork.getPoint(.74));
    });
    const foliage = addCanopy(limb, tips, 320 + i * 71, i === 1 ? 3 : 2);
    foliage.season(false, .94);
    coverage.push(glazeOn(limb, iceRuns, 619 + i * 37));
  });
  return (visible: boolean, melt: number, carry?: LimbCarry) => {
    group.visible = visible;
    if (!visible) return;
    coverage.forEach(update => update(evalEase(1 - melt) * .94));
    for (let i = 0; i < 2; i++) {
      const limb = limbGroups[i];
      const restAt = layouts[i].at;
      const restRotY = layouts[i].rotY;
      if (carry?.stacked) {
        limb.position.set(...stackPositions[i]);
        limb.rotation.set(0, 2.7 + i * .35, 0);
      } else if (carry && carry.lifts[i] > .001) {
        const u = carry.lifts[i];
        const off = carryOffsets[i];
        const rot = carryRots[i];
        limb.position.set(
          THREE.MathUtils.lerp(restAt[0], carry.farmerAt[0] + off[0], u),
          THREE.MathUtils.lerp(restAt[1], carry.farmerAt[1] + off[1], u),
          THREE.MathUtils.lerp(restAt[2], carry.farmerAt[2] + off[2], u),
        );
        limb.rotation.set(u * rot[0], THREE.MathUtils.lerp(restRotY, rot[1], u), u * rot[2]);
      } else {
        limb.position.set(...restAt);
        limb.rotation.set(0, restRotY, 0);
      }
    }
  };
}

export {UP};
