import * as THREE from "three";
import {placePbrModel, type PbrBundle} from "../../lib/pbr3d";

const MODELS = {
  office: "tokyo-office.glb",
  glass: "glass-skyscraper.glb",
  deco: "art-deco.glb",
  round: "round-tower.glb",
  residential: "residential-tower.glb",
} as const;

export const CITY_MODELS = Object.entries(MODELS).map(([id, file]) => ({
  id,
  path: `taipei-101-damper/skyline/${file}`,
}));

export function placeOfficeTower(
  root: THREE.Group, assets: PbrBundle, options: Parameters<typeof placePbrModel>[3],
) {
  const tower = placePbrModel(root, assets.models, "office", options);
  // The downloaded kit includes a podium, one four-floor module, and a crown.
  // Eight repeats of the module fill the 131.2 m between the sample floors and the crown.
  for (const name of ["MD_Shell", "MD_Shell_core"]) {
    const module = tower.getObjectByName(name);
    if (!module?.parent) throw new Error(`Office tower is missing its ${name} module`);
    for (let i = 1; i <= 8; i++) {
      const floor = module.clone();
      floor.position.y += 16.4 * i;
      module.parent.add(floor);
    }
  }
  return tower;
}

type BuildingPlacement = {
  id: keyof typeof MODELS;
  at: [number, number, number];
  height: number;
  rotY?: number;
};

const SKYLINE: readonly BuildingPlacement[] = [
  {id: "office", at: [-0.83, -30, -25.7], height: 33.2, rotY: -0.29},
  {id: "glass", at: [-10.5, -34, -24], height: 36.0, rotY: 0.41},
  {id: "round", at: [6.85, -32, -20.0], height: 32.4, rotY: -0.40},
  {id: "residential", at: [-5.2, -31.2, -15.8], height: 27.0, rotY: 0.24},
  {id: "deco", at: [4.45, -37, -39.5], height: 44.1, rotY: 0.16},
  {id: "residential", at: [1.15, -33, -17.2], height: 26.3, rotY: 1.17},
  {id: "round", at: [-8.1, -35.3, -36.8], height: 39.1, rotY: 0.47},
  {id: "glass", at: [-12.6, -37.8, -45.6], height: 44.6, rotY: 0.88},
  {id: "glass", at: [14.3, -35.5, -33.2], height: 36.7, rotY: 0.23},
  {id: "round", at: [-16.0, -34, -39], height: 32.6, rotY: 0.48},
  {id: "residential", at: [-5.4, -32.5, -43.8], height: 34.6, rotY: -0.28},
  {id: "deco", at: [-21.0, -36, -55.1], height: 43.3, rotY: 0.65},
  {id: "glass", at: [21.6, -33, -55.8], height: 35.4, rotY: -0.54},
  {id: "round", at: [-1.9, -33.5, -54.0], height: 36.7, rotY: -0.24},
  {id: "residential", at: [10.4, -34.2, -51.8], height: 35.8, rotY: -0.19},
];

type Ridge = {
  z: number;
  depth: number;
  center: number;
  base: number;
  summits: readonly [x: number, height: number, spread: number][];
  day: string;
  storm: string;
};

function buildRidge(root: THREE.Group, ground: THREE.MeshStandardMaterial, ridge: Ridge) {
  const width = 156;
  const geo = new THREE.PlaneGeometry(width, ridge.depth, 116, 52);
  geo.rotateX(-Math.PI / 2);
  geo.translate(ridge.center, 0, ridge.z);
  const points = geo.attributes.position;
  const variation = new Float32Array(points.count * 3);
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i);
    const axis = ridge.z + 3.5 * Math.sin(x * 0.084) + 1.9 * Math.cos(x * 0.18);
    const crossSection = Math.exp(-(((z - axis) / (ridge.depth * 0.24)) ** 2));
    const crest = ridge.summits.reduce((height, [peak, elevation, spread]) =>
      height + elevation * Math.exp(-(((x - peak) / spread) ** 2)), 0);
    const folded = Math.cos(x * 0.45 + z * 0.32) * Math.sin(z * 0.42 - x * 0.16);
    const gullies = 1.44 * Math.sin(x * 0.21 - z * 0.43) + 0.87 * folded;
    points.setY(i, ridge.base + crossSection * (crest + gullies));
    const tone = 0.83 + 0.19 * folded + 0.14 * Math.cos(x * 0.09 + z * 0.26);
    variation.set([tone, tone, tone], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(variation, 3));
  geo.computeVertexNormals();
  const day = new THREE.Color(ridge.day);
  const storm = new THREE.Color(ridge.storm);
  const mat = ground.clone();
  mat.color.copy(day);
  mat.vertexColors = true;
  mat.envMapIntensity = 0.41;
  const hill = new THREE.Mesh(geo, mat);
  hill.name = "Wooded hillside";
  root.add(hill);
  return (amount: number) => mat.color.copy(day).lerp(storm, amount);
}

export function buildFoothills(root: THREE.Group, assets: PbrBundle, stormExterior = false) {
  const elevation = stormExterior ? 15 : 0;
  const move = stormExterior ? -26 : 0;
  const ridges: Ridge[] = [
    {center: 4, z: -89 + move, depth: 47, base: -16 + elevation,
      summits: [[-59, 21, 18], [-35, 18, 16], [-16, 24, 21], [8, 16, 17], [29, 22, 18], [53, 16, 16], [73, 11, 14]],
      day: "#4e8694", storm: "#2d475e"},
    {center: -4, z: -64 + move, depth: 38, base: -17 + elevation,
      summits: [[-57, 18, 18], [-33, 23, 14], [-11, 16, 16], [12, 11, 14], [33, 23, 17], [57, 18, 16]],
      day: "#5f9a69", storm: "#273f52"},
  ];
  const tint = ridges.map(ridge => buildRidge(root, assets.materials.hillside, ridge));
  return (storm: number) => tint.forEach(update => update(storm));
}

const OUTER_DISTRICT: readonly BuildingPlacement[] = [
  {id: "residential", at: [-24, -23, -45], height: 20, rotY: 0.57},
  {id: "deco", at: [-18, -26, -52], height: 24, rotY: 0.37},
  {id: "residential", at: [-11, -24, -60], height: 26, rotY: -0.34},
  {id: "round", at: [-6, -28, -53], height: 24, rotY: 0.47},
  {id: "residential", at: [2.4, -23, -61], height: 25, rotY: 0.55},
  {id: "deco", at: [7.4, -23, -58], height: 24, rotY: -0.54},
  {id: "residential", at: [16.7, -21, -46], height: 20, rotY: -0.19},
  {id: "round", at: [26, -26, -55], height: 25, rotY: 0.26},
];

export function buildCityVista(root: THREE.Group, assets: PbrBundle, publicDeck = false) {
  const shadeHills = buildFoothills(root, assets);
  const facades = new Map<THREE.MeshStandardMaterial, THREE.Color>();
  const overcast = new THREE.Color("#718eac");
  const cityTint = new THREE.Color();
  for (const {id, at, height, rotY} of [...SKYLINE, ...OUTER_DISTRICT]) {
    if (publicDeck && (id === "office" || (id === "round" && at[0] > 0 && at[2] > -32))) continue;
    const options: Parameters<typeof placePbrModel>[3] = {
      at, height, rotY, envMapIntensity: 0.54, castShadow: false, receiveShadow: false,
      tint: id === "residential" ? "#dec6ac" : id === "glass" ? "#accedd" : "#e4e8e4",
    };
    const tower = id === "office" ? placeOfficeTower(root, assets, options) : placePbrModel(root, assets.models, id, options);
    tower.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (material instanceof THREE.MeshStandardMaterial) facades.set(material, material.color.clone());
      }
    });
  }
  return (storm: number) => {
    shadeHills(storm);
    cityTint.setRGB(1, 1, 1).lerp(overcast, storm * 0.75);
    for (const [material, daylight] of facades) material.color.copy(daylight).multiply(cityTint);
  };
}
