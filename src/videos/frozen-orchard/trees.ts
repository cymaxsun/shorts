import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {placePbrModel, type PbrBundle} from "../../lib/pbr3d";
import type {V3} from "../../lib/camera";

export const HERO_ORIGIN: V3 = [-1.65, 0, -.15];
export const BRANCH_PIVOT: V3 = [0, 1.56, .28];
export const BRANCH_TIP: V3 = [1.81, .15, .27];

export const wood = (color: string) => new THREE.MeshStandardMaterial({color, roughness: .86});
const glazeFinish = new THREE.MeshPhysicalMaterial({
  color: "#f5faf9", roughness: .12, metalness: 0, transmission: .95, ior: 1.31,
  thickness: .041, clearcoat: .45, clearcoatRoughness: .096,
  transparent: true, opacity: .91, depthWrite: false, envMapIntensity: .83, specularIntensity: .83,
});
const icicleFinish = new THREE.MeshPhysicalMaterial({
  color: "#eaf4f2", roughness: .105, metalness: .02, transmission: .66, ior: 1.31,
  thickness: .057, clearcoat: .71, clearcoatRoughness: .09,
  transparent: true, opacity: .85, depthWrite: false, envMapIntensity: 1.15,
});
const petals = new THREE.MeshStandardMaterial({color: "#ffdcea", side: THREE.DoubleSide, roughness: .66});
const leaf = new THREE.MeshStandardMaterial({color: "#65913e", side: THREE.DoubleSide, roughness: .75});
const pollen = new THREE.MeshStandardMaterial({color: "#ffd76c", roughness: .7});

function random(seed: number) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const v = (pt: V3) => new THREE.Vector3(...pt);
const UP = new THREE.Vector3(0, 1, 0);

function branchShell(curve: THREE.CatmullRomCurve3, from: number, to: number, lean = 0) {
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
      const profile = radius * (1 + .10 * Math.sin(a * 3 + lean + t * 3) + .033 * Math.sin(8.0 * a - t * 17));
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
  const shells = runs.map(({path, from, to}) => branchShell(path, from, to, rnd() * 12));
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

function addCanopy(group: THREE.Group, tips: readonly THREE.Vector3[], seed: number, detail: number, heroDetail = false) {
  const rnd = random(seed);
  const flowerCount = tips.length * detail;
  const blooms = new THREE.InstancedMesh(blossomGeo, petals, flowerCount);
  const centers = new THREE.InstancedMesh(budGeo, pollen, flowerCount);
  const leafCount = flowerCount * 4;
  const leaves = new THREE.InstancedMesh(leafGeo, leaf, leafCount);
  const springLeaves = new THREE.InstancedMesh(leafGeo, leaf, tips.length);
  const flowerIce = glazeFinish.clone();
  flowerIce.thickness = .012;
  flowerIce.roughness = .11;
  const film = new THREE.InstancedMesh(frostedBlossomGeo, flowerIce, flowerCount);
  const cling = new THREE.InstancedMesh(beadGlazeGeo, flowerIce, Math.ceil(flowerCount / 4));
  const budColors = ["#e9a0b9", "#f3c3cb", "#cd779c", "#fef1eb"];
  const leafColors = ["#5d9036", "#93b645", "#467037", "#41682c"];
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

      for (let l = 0; l < 4; l++) {
        const index = k * 4 + l;
        dummy.position.copy(tip);
        dummy.position.x += (rnd() - .5) * .37;
        dummy.position.y += (rnd() - .5) * .33;
        dummy.position.z += (rnd() - .5) * .39;
        dummy.rotation.set(rnd() * 5, rnd() * 5, 6.28 * rnd());
        dummy.scale.setScalar(.17 + rnd() * .26);
        dummy.updateMatrix();
        leaves.setMatrixAt(index, dummy.matrix);
        leaves.setColorAt(index, new THREE.Color(leafColors[index % leafColors.length]));
      }
    }
  });
  leaves.castShadow = true;
  group.add(blooms, centers, springLeaves, leaves, film, cling);
  return {
    leaves,
    season(summer: boolean, thickness: number) {
      blooms.visible = centers.visible = !summer;
      springLeaves.visible = !summer;
      leaves.visible = summer;
      film.visible = cling.visible = !summer && thickness > .08;
      film.material.opacity = thickness * .58;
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
  const canopy = addCanopy(root, tips, seed + 706, backdrop ? 2 : 3);
  const coat = rival ? undefined : glazeOn(root, runs, seed + 190);
  canopy.leaves.castShadow = !backdrop;
  const fruits = loadBearingFruit(root, pbr, tips.filter((_, i) => i % 3 === 0), backdrop ? 0 : rival ? 2 : hero ? 12 : 5);

  const heroPivot = new THREE.Group();
  heroPivot.position.set(...BRANCH_PIVOT);
  let heroCoat: ReturnType<typeof glazeOn> | undefined;
  let attached: ReturnType<typeof addCanopy> | undefined;
  let heroFruit: THREE.Group | undefined;
  if (hero) {
    root.add(heroPivot);
    const main = new THREE.CatmullRomCurve3([v([-.16, -.10, -.11]), v([.57, .16, .12]), v([1.24, .26, .22]), v(BRANCH_TIP)]);
    heroPivot.add(castMesh(branchShell(main, .088, .013), pbr.materials.bark));
    const boughRuns: IceRun[] = [{path: main, from: .092, to: .021, dripCount: 26}];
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
    heroCoat = glazeOn(heroPivot, boughRuns, 692);
    attached = addCanopy(heroPivot, offshoots, 1900, 3, true);
    heroFruit = loadBearingFruit(heroPivot, pbr, offshoots, 15);
  }

  return {
    root, heroPivot,
    season(summer: boolean, glazing: number, angle: number) {
      canopy.season(summer, glazing);
      coat?.(glazing);
      fruits.visible = summer;
      heroPivot.rotation.z = angle;
      heroCoat?.(glazing, angle);
      attached?.season(summer, glazing);
      if (heroFruit) heroFruit.visible = summer;
    },
  };
}

export {UP};
