import * as THREE from "three";
import {placePbrModel, type PbrBundle} from "../../lib/pbr3d";
import {placeMesh, rbox} from "../../lib/smooth3d";
import {buildFoothills} from "./cityVista";
import {litSurface, metal, sign} from "./setPieces";

const BLOCK_TOP = 0.08;

export function buildFinaleDistrict(root: THREE.Group, assets: PbrBundle) {
  const roadway = assets.materials.road.clone();
  roadway.color.set("#647786");
  roadway.roughness = 0.63;
  const pavement = assets.materials.deck.clone();
  pavement.color.set("#9ba5ac");
  pavement.envMapIntensity = 0.60;
  const curb = assets.materials.deck.clone();
  curb.color.set("#cad2ce");
  const paint = metal("#9d9e96", 0.67, 0.03);
  const islands = assets.materials.hillside.clone();
  islands.color.set("#4a6760");
  const post = metal("#293b44", 0.53, 0.48);
  const bulb = litSurface("#ffd9a2", 1.8);

  rbox(root, [114, 0.12, 137], [1, -0.08, -17], roadway, 0.02, 1, false);
  // Two north–south streets feed the principal crossing in the foreground.
  for (const [x0, x1] of [[-54, -19.7], [-15.7, -2.05], [2.05, 25.6], [30, 54]]) {
    for (const [z0, z1] of [[-51, -18.4], [-14.5, 7.7], [11.75, 36]]) {
      const x = (x0 + x1) * 0.5;
      const z = (z0 + z1) * 0.5;
      rbox(root, [x1 - x0, 0.16, z1 - z0], [x, 0, z], pavement, 0.027, 1, false);
      for (const edge of [x0, x1]) {
        rbox(root, [0.17, 0.148, z1 - z0], [edge, 0.007, z], curb, 0.015, 1, false);
      }
      for (const edge of [z0, z1]) {
        rbox(root, [x1 - x0, 0.148, 0.17], [x, 0.007, edge], curb, 0.015, 1, false);
      }
    }
  }

  for (const x of [-17.72, 0, 27.80]) {
    for (let z = -44; z < 30; z += 2.72) {
      if ((z > -20 && z < -13) || (z > 6.2 && z < 12.9)) continue;
      rbox(root, [0.075, 0.008, 1.42], [x, -0.014, z], paint, 0.003, 1, false);
    }
    for (const z of [7.05, 12.41]) {
      for (let i = -2; i <= 2; i++) {
        rbox(root, [0.41, 0.007, 0.82], [x + i * 0.66, -0.014, z], paint, 0.003, 1, false);
      }
    }
  }
  for (let x = -29; x < 36; x += 2.68) {
    if (Math.abs(x) < 2.4 || Math.abs(x + 17.72) < 3.0 || Math.abs(x - 27.8) < 3.0) continue;
    rbox(root, [1.29, 0.007, 0.08], [x, -0.014, 9.68], paint, 0.003, 1, false);
  }

  for (const [x, z, id, height, tint] of [
    [-12.85, -1.9, "residential", 16.1, "#bdd9d8"],
    [-12.1, -8.5, "deco", 13.8, "#dad0ba"],
    [-7.4, -10.4, "round", 11.4, "#a8bdc3"],
    [-21.20, 3.2, "glass", 16.6, "#adcad0"],
    [-26.7, -7.8, "deco", 22.8, "#d3c2a3"],
    [12.8, -7.7, "residential", 13.9, "#c9c4b8"],
    [17.6, -8.3, "deco", 16.8, "#cbbeae"],
    [23.0, -9.3, "round", 16.8, "#a4b4ba"],
    [25.0, -2.7, "residential", 10.9, "#b8c3bd"],
    [31.8, 1.5, "glass", 17.3, "#a3b6cc"],
    [-10.40, 15.5, "residential", 7.4, "#bac4c6"],
    [-17.2, 23.8, "deco", 10.15, "#bba985"],
    [20.35, 16.3, "residential", 6.6, "#9bada9"],
    [23.4, 22.1, "round", 9.7, "#a3b3b9"],
    [8.2, 24.1, "residential", 4.25, "#9eaeab"],
    [-4.3, 29.5, "round", 7.1, "#aab3b4"],
    [-8.6, -26, "deco", 24.4, "#adb8b8"],
    [11.1, -28.1, "glass", 27.4, "#9eb7c5"],
    [24.1, -35.2, "glass", 23.9, "#94acb8"],
    [-18.6, -37.1, "round", 19.2, "#a4b8c5"],
    [-4.2, -49.5, "residential", 20.4, "#9eb4bf"],
    [8.4, -43.1, "deco", 24.6, "#adb7b9"],
  ] as const) {
    placePbrModel(root, assets.models, id, {at: [x, BLOCK_TOP, z], height,
      envMapIntensity: 0.46, tint, castShadow: false, receiveShadow: true});
  }
  buildFoothills(root, assets, true)(1);

  for (const [x, z] of [[-7.45, 5.81], [5.8, 5.17]] as const) {
    placePbrModel(root, assets.models, "ticketOffice", {
      at: [x, BLOCK_TOP, z], height: 1.36, tint: x < 0 ? "#8bb1a2" : "#809cba", castShadow: false,
    });
  }
  sign(root, "EAST TOWER", 1.28, 0.16, [-7.45, 1.25, 6.47], "#244846", "#ffc779");
  sign(root, "TICKETS", 1.2, 0.16, [5.8, 1.25, 5.83], "#263c56", "#f8cd8a");

  // A small park occupies the corner opposite the observatory.
  const garden = [[8.75, 15.6], [14.2, 15.6], [8.75, 20.3], [14.2, 20.3]] as const;
  const slats = assets.materials.oak.clone();
  slats.color.set("#a4784b");
  for (const [x, z] of garden) {
    rbox(root, [4.37, 0.18, 3.32], [x, 0.18, z], curb, 0.065, 1, false);
    rbox(root, [4.22, 0.038, 3.16], [x, 0.264, z], islands, 0.045, 1, false);
    for (const sign of [-1, 1]) {
      placePbrModel(root, assets.models, "shrub_01", {
        at: [x + 1.53 * sign, 0.285, z - 0.75], height: 0.58, rotY: x * sign,
        tint: "#779a7b", castShadow: false,
      });
      rbox(root, [0.08, 0.37, 0.24], [x + 0.57 * sign, 0.29, z + 1.83], post, 0.012, 1, false);
    }
    for (const dz of [1.71, 1.81, 1.91]) {
      rbox(root, [1.49, 0.049, 0.077], [x, 0.48, z + dz], slats, 0.012, 1, false);
    }
  }

  for (const [x, z, size] of [
    [-11.4, 5.5, 3.2], [-13.5, 6.3, 3.8], [-3.7, 6.66, 2.62], [3.65, 6.61, 2.78],
    [-6.48, 13.34, 3.58], [8.26, 13.22, 3.94], [13.11, 13.26, 3.70], [17.55, 13.30, 4.09], [8.8, 20.4, 3.47], [14.22, 20.44, 3.76],
    [22.65, 6.23, 2.72], [24.38, 2.86, 3.56], [24.19, 0.15, 2.95], [-20.7, 5.82, 3.16],
  ]) {
    rbox(root, [1.35, 0.30, 1.32], [x, 0.23, z], curb, 0.035, 1, false);
    rbox(root, [1.22, 0.023, 1.19], [x, 0.383, z], islands, 0.014, 1, false);
    placePbrModel(root, assets.models, "tree_small_02", {
      at: [x, 0.39, z], height: size, rotY: x * 0.7, tint: "#8bb0a1", castShadow: false,
    });
  }

  for (const [x, z] of [
    [-2.53, -7.10], [2.56, 3.81], [-2.58, 6.32], [2.54, 13.02], [-9.0, 7.16],
    [7.64, 11.99], [15.91, 7.24], [19.47, 11.93], [24.28, 6.95], [-15.37, 6.94],
    [-2.56, 21.6], [2.54, 29.1],
  ]) {
    const inward = Math.abs(x) < 3 ? -Math.sign(x) : z < 8 ? 1 : -1;
    placeMesh(root, new THREE.CylinderGeometry(0.042, 0.069, 2.97, 9), post, [x, 1.56, z], false, false);
    rbox(root, [0.082, 0.061, 0.58], [x, 2.99, z + 0.25 * inward], post, 0.02, 1, false);
    rbox(root, [0.16, 0.057, 0.31], [x, 2.94, z + 0.54 * inward], bulb, 0.018, 1, false);
  }

  for (const [x, z, rotY, tint] of [
    [-0.95, 5.65, Math.PI, "#6bafae"], [1.03, 15.7, 0, "#b6a588"],
    [5.28, 9.06, Math.PI / 2, "#b0bfc1"], [-10.21, 10.52, -Math.PI / 2, "#b3a698"],
    [23.22, 10.60, -Math.PI / 2, "#97c0b8"], [27.1, 4.07, 0, "#b0bac2"],
  ] as const) {
    placePbrModel(root, assets.models, "streetSedan", {
      at: [x, -0.02, z], width: 0.84, rotY, tint, castShadow: false,
    });
  }

  // Spread practical amber pools around the crossing without flattening the blue storm light.
  for (const [x, z] of [[-7.0, 6.22], [5.8, 5.98], [11.16, 11.2], [21.90, 8.34]]) {
    const lamps = new THREE.PointLight("#ffd098", 19, 7.1, 2);
    lamps.position.set(x, 2.94, z);
    root.add(lamps);
  }
}
