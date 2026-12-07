import * as THREE from "three";
import {placePbrModel, type PbrBundle} from "../../lib/pbr3d";
import {placeMesh} from "../../lib/smooth3d";
import {placeOfficeTower} from "./cityVista";
import {buildFinaleDistrict} from "./finaleDistrict";
import {buildImpactFire} from "./impactFire";
import {addRain} from "./rain";
import {metal, printTexture} from "./setPieces";
import {BUCKLE_TIME, GROUND_IMPACT_TIME, ramp} from "./storyDirection";

const RIVAL_HEIGHT = 36.2;
const GROUND_Y = 0.083;
const PODIUM_HEIGHT = 8.2;
const FLOOR_MODULE_HEIGHT = 16.4;
const FLOOR_MODULES = 9;
const CROWN_BOTTOM = PODIUM_HEIGHT + FLOOR_MODULES * FLOOR_MODULE_HEIGHT;
const MODEL_HEIGHT = 170;
const MODEL_SCALE = RIVAL_HEIGHT / MODEL_HEIGHT;
const CRUSH_START = BUCKLE_TIME + 0.09;
const RIVAL_X = 6.56;
const RIVAL_Z = -1.10;

const tierBases = [0, ...Array.from({length: FLOOR_MODULES}, (_, i) => PODIUM_HEIGHT + i * FLOOR_MODULE_HEIGHT),
  CROWN_BOTTOM];

function tierStart(index: number) {
  return CRUSH_START + index * 0.099;
}

function squeeze(index: number, time: number) {
  const start = tierStart(index);
  const end = index === tierBases.length - 1 ? GROUND_IMPACT_TIME : start + 0.58;
  return ramp(time, start, end);
}

function tierHeight(index: number) {
  return ((tierBases[index + 1] ?? MODEL_HEIGHT) - tierBases[index]) * MODEL_SCALE;
}

function tierScale(index: number, time: number) {
  const compressedHeight = index === tierBases.length - 1 ? 0.30 : 0.044 + 0.012 * (index % 3);
  return THREE.MathUtils.lerp(1, compressedHeight, squeeze(index, time));
}

function divideTower(tower: THREE.Group) {
  const source = tower.getObjectByName("MD_Shell")?.parent;
  if (!source) throw new Error("Office tower has no façade modules");
  const tiers = tierBases.map(base => {
    const tier = new THREE.Group();
    tier.position.y = base * MODEL_SCALE;
    tower.add(tier);
    return tier;
  });
  tower.updateWorldMatrix(true, true);
  for (const part of [...source.children]) {
    const index = part.name.startsWith("POD_") ? 0 : part.name.startsWith("CR_") ? tiers.length - 1
      : 1 + Math.round(part.position.y / FLOOR_MODULE_HEIGHT);
    tiers[index].attach(part);
  }
  return tiers;
}

function poseTower(tower: THREE.Group, tiers: THREE.Group[], time: number) {
  const gust = ramp(time, 57.63, 58.91);
  const collapse = ramp(time, BUCKLE_TIME, BUCKLE_TIME + 0.25);
  tower.rotation.z = -0.018 * gust * (1 - collapse);
  let height = 0;
  tiers.forEach((tier, index) => {
    const amount = squeeze(index, time);
    const caught = Math.sin(Math.PI * amount);
    tier.position.set(0.27 * Math.sin(index * 2.13) * amount, height, 0.16 * Math.cos(index * 1.92) * amount);
    const scale = tierScale(index, time);
    tier.scale.set(1 - amount * 0.075, scale, 1 - amount * 0.057);
    tier.rotation.set(0.015 * caught, 0.036 * Math.sin(index * 1.62) * amount, 0.035 * Math.sin(index * 2.35) * caught);
    height += tierHeight(index) * scale;
  });
}

function ejectaHeight(index: number, time: number) {
  let below = GROUND_Y;
  for (let i = 0; i < index; i++) below += tierHeight(i) * tierScale(i, time);
  return below + 0.57 * tierHeight(index) * tierScale(index, time);
}

function makeDustMap() {
  return printTexture(128, 128, ctx => {
    for (let i = 0; i < 34; i++) {
      const angle = i * 2.39996, distance = Math.sqrt(i / 34) * 42;
      const x = 64 + Math.cos(angle) * distance, y = 64 + Math.sin(angle) * distance;
      const radius = 14 + i % 8;
      const cloud = ctx.createRadialGradient(x, y, 1, x, y, radius);
      cloud.addColorStop(0, "#ece9dc42");
      cloud.addColorStop(1, "#ece9dc00");
      ctx.fillStyle = cloud;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
  });
}

function buildDust(root: THREE.Group, map: THREE.CanvasTexture) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const puffs = Array.from({length: 24}, (_, i) => placeMesh(root, geometry,
    new THREE.MeshBasicMaterial({map, color: i % 3 === 0 ? "#707c8a" : "#879197",
      transparent: true, depthWrite: false, fog: true}), [0, 0, 0], false, false));
  return (camera: THREE.PerspectiveCamera, time: number) => {
    puffs.forEach((puff, i) => {
      const tier = i % tierBases.length;
      const release = tierStart(tier) + 0.16 + (i % 4) * 0.025;
      const age = time - release;
      puff.visible = age > 0;
      if (!puff.visible) return;
      const angle = i * 2.39996;
      const drift = 3.2 + age * (2.1 + i % 3);
      puff.position.set(RIVAL_X + Math.cos(angle) * drift,
        Math.max(0.52, ejectaHeight(tier, release) - 5.7 * age ** 2),
        RIVAL_Z + Math.sin(angle) * drift * 0.81);
      puff.quaternion.copy(camera.quaternion);
      puff.rotateZ(i * 0.72 + age * 0.15);
      puff.scale.set(1.48 + age * (2.42 + i % 2), 0.84 + age * 1.27, 1);
      puff.material.opacity = 0.62 * ramp(age, 0.01, 0.21) * (1 - ramp(age, 0.80, 1.65));
    });
  };
}

export function buildFinale(assets: PbrBundle) {
  const root = new THREE.Group();
  buildFinaleDistrict(root, assets);

  const east = new THREE.Group();
  east.position.set(-6.39, GROUND_Y, 1.5);
  root.add(east);
  placePbrModel(east, assets.models, "deco", {height: 36.5, rotY: -0.1, envMapIntensity: 0.65,
    tint: "#bde3d8", castShadow: false, receiveShadow: false});
  const rival = placeOfficeTower(root, assets, {at: [RIVAL_X, GROUND_Y, RIVAL_Z], height: RIVAL_HEIGHT,
    rotY: -0.16, envMapIntensity: 0.51, castShadow: false, receiveShadow: false});
  const tiers = divideTower(rival);
  const landing = new THREE.Vector3(RIVAL_X, GROUND_Y, RIVAL_Z + 1.46);
  const dustMap = makeDustMap();
  const dust = buildDust(root, dustMap);
  const impactFire = buildImpactFire(root, landing);
  const contactGeometry = new THREE.PlaneGeometry(1, 1);
  contactGeometry.rotateX(-Math.PI / 2);
  const contactDust = placeMesh(root, contactGeometry,
    new THREE.MeshBasicMaterial({map: dustMap, color: "#b7ae9f", depthWrite: false, transparent: true}),
    [landing.x, 0.115, landing.z], false, false);

  const ambient = new THREE.HemisphereLight("#a2bbec", "#657278", 0.58);
  const skyLight = new THREE.DirectionalLight("#bdd9fa", 1.55);
  skyLight.position.set(-5, 25, 18);
  root.add(ambient, skyLight);
  const nearRain = addRain(root, [-26, 33, 11, 49, 3, 33], 7100);
  const streetRain = addRain(root, [-37, 38, 0, 44, -17, 1.8], 5200);
  const panels = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.27, 0.049), metal("#71909d", 0.44, 0.42), 73);
  panels.frustumCulled = false;
  panels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(panels);
  const dummy = new THREE.Object3D();

  const debris = Array.from({length: panels.count}, (_, i) => {
    const tier = i % tierBases.length;
    const start = tierStart(tier) + 0.06 + (i % 5) * 0.031;
    return {start, y: ejectaHeight(tier, start), angle: i * 2.39996, speed: 0.7 + (i % 7) * 0.38};
  });

  return {root, pose(camera: THREE.PerspectiveCamera, time: number) {
    const gust = ramp(time, 57.63, 58.91);
    const relax = ramp(time, 58.95, 60.29);
    east.rotation.z = -0.029 * gust + 0.033 * relax + Math.sin(time * 5.3) * 0.0018;
    poseTower(rival, tiers, time);
    nearRain(time, 0.85 + 0.36 * gust, 0.71 + 1.37 * gust);
    streetRain(time + 0.41, 0.70 + 0.38 * gust, 0.42 + 1.12 * gust);
    skyLight.intensity = 1.39 + 0.81 * Math.exp(-(((time - 58.44) / 0.18) ** 2));

    dust(camera, time);
    impactFire(time);
    const hitAge = time - GROUND_IMPACT_TIME;
    contactDust.visible = hitAge >= 0 && hitAge < 0.70;
    if (contactDust.visible) {
      const spread = 1 - Math.exp(-hitAge * 13);
      contactDust.scale.set(5 + 14 * spread, 1, 4.5 + 10 * spread);
      contactDust.material.opacity = 0.82 * (1 - ramp(hitAge, 0.20, 0.70));
    }

    panels.visible = time > CRUSH_START;
    if (panels.visible) {
      debris.forEach(({start, y, angle, speed}, i) => {
        const t = Math.max(0, time - start);
        const radius = 3.42 + speed * t;
        const floor = 0.13;
        const dy = y + t * 1.7 - t ** 2 * 9.6;
        dummy.position.set(RIVAL_X + Math.cos(angle) * radius, Math.max(floor, dy),
          RIVAL_Z + Math.sin(angle) * radius);
        dummy.rotation.set(i + t * 6, t * 8 + i * 0.61, -t * 8.2);
        dummy.scale.setScalar(ramp(t, 0, 0.08) * (0.56 + i % 7 * 0.27) *
          (1 - ramp(t, 1.45, 2.18)));
        dummy.updateMatrix();
        panels.setMatrixAt(i, dummy.matrix);
      });
      panels.instanceMatrix.needsUpdate = true;
    }
  }};
}
