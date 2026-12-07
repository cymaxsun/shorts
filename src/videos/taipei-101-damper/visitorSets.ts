import * as THREE from "three";
import {placePbrModel, type PbrBundle} from "../../lib/pbr3d";
import {addLightShaft, placeMesh, rbox} from "../../lib/smooth3d";
import {StickActor} from "../../lib/stick2d";
import {buildCityVista, placeOfficeTower} from "./cityVista";
import {daylight, litSurface, metal, printTexture, sign, thinGlass, windowBay} from "./setPieces";
import {addRain} from "./rain";
import {ramp} from "./storyDirection";
import {dressTicketOffices} from "./streetOffice";
import {makeVisitor, poseVisitor} from "./visitors";

export function buildRivalDeck(assets: PbrBundle, packed = false) {
  const root = new THREE.Group();
  const floor = new THREE.Group();
  root.add(floor);
  const view = new THREE.Group();
  view.position.set(-3.8, 0.4, -8);
  root.add(view);
  const shadeCity = buildCityVista(view, assets, true);
  shadeCity(Number(packed));
  placePbrModel(view, assets.models, "deco", {at: [-1.85, -26, -10.5], height: 31.0, rotY: 0.16,
    tint: packed ? "#7896b6" : "#c0e6dc", castShadow: false, receiveShadow: false});

  const {deck, oak, wall} = assets.materials;
  const steel = metal("#1e4561", 0.36, 0.56);
  const brass = metal("#c18e43", 0.30, 0.61);
  const glass = thinGlass("#a4d9ed", 0.10);
  const light = litSurface("#ffe0a1");
  rbox(floor, [15.5, 0.3, 13], [0, -0.15, 0.3], deck, 0.04);
  rbox(floor, [14.75, 0.022, 1.28], [0, 0.012, -4.59], oak, 0.01);
  rbox(floor, [15.5, 0.28, 13.0], [0, 4.50, 0.3], wall, 0.045);
  for (const x of [-7.65, 7.65]) rbox(floor, [0.23, 4.45, 13], [x, 2.22, 0.3], wall, 0.033);
  for (const x of [-6.1, -3.65, -1.2, 1.25, 3.70, 6.15]) {
    windowBay(floor, x, 2.21, -6.06, 2.44, 4.36, steel, glass);
    rbox(floor, [2.30, 0.099, 0.18], [x, 0.98, -5.71], brass, 0.02);
    rbox(floor, [0.046, 0.97, 0.046], [x + 1.16, 0.48, -5.71], steel, 0.011);
    rbox(floor, [1.85, 0.031, 0.066], [x, 4.34, -4.75], light, 0.009, 2, false);
  }
  for (const z of [-2.3, 1.37]) {
    rbox(floor, [15.1, 0.18, 0.46], [0, 4.25, z], steel, 0.024);
    for (const x of [-3.85, 0, 3.85]) rbox(floor, [2.5, 0.024, 0.087], [x, 4.15, z], light, 0.01);
  }
  for (const at of [[-4.9, 0, -3.78], [3.97, 0, -3.91], [2.81, 0, 1.51]] as const) {
    placePbrModel(floor, assets.models, "potted_plant_01", {at: [...at], height: 1.22, rotY: at[0] * 0.41});
  }

  const gate = new THREE.Group();
  gate.position.set(0.96, 0, 0.43);
  floor.add(gate);
  rbox(gate, [3.14, 0.23, 0.24], [0, 2.48, 0], steel, 0.034);
  for (const side of [-1, 1]) rbox(gate, [0.16, 2.52, 0.24], [side * 1.57, 1.25, 0], steel, 0.026);
  sign(gate, "SKYLINE OBSERVATORY", 2.58, 0.26, [0, 2.70, 0.13], "#25384a", "#f9dba3", "bold 65px Arial");
  const doors = [-1, 1].map((side) => {
    const door = new THREE.Group();
    gate.add(door);
    windowBay(door, 0, 1.15, 0, 1.38, 2.24, brass, thinGlass("#82bcca", 0.27));
    rbox(door, [0.21, 0.075, 0.11], [-side * 0.45, 1.05, 0.12], brass, 0.023);
    return door;
  });

  const builder = new StickActor({
    seed: 54, build: "tall",
    outfit: {style: "tweed_suit", primary: "#246058", secondary: "#d59751", accent: "#f3c46b"},
    headgear: {hair: "parted", hairColor: "#362b2a"}, mustache: "handlebar",
  }, {scale: 1.09});
  root.add(builder.root);
  const visits = packed ? [3, 5, 2, 4, 6, 9, 11, 12, 13, 15, 16] : [3, 5, 2, 4, 6];
  const visitors = visits.map((id, i) => makeVisitor(root, id, 0.84 + i % 4 * 0.045));
  const lights = daylight(root, packed ? [-5, 7.7, -3.5] : [-4.8, 8.0, -3.6], 12);
  if (packed) {
    lights.sun.intensity = 0.56;
    lights.ambient.intensity = 0.46;
    lights.sun.color.set("#81b5f3");
    lights.ambient.color.set("#93b6ea");
    const warm = new THREE.PointLight("#ffc677", 15, 10, 2);
    warm.position.set(0.02, 3.35, -3.75);
    root.add(warm);
  } else {
    addLightShaft(floor, {from: [-4.25, 4.25, -5.97], to: [0.22, 0.05, 2.9],
      rTop: 0.25, rBot: 1.39, color: "#ffdb98", opacity: 0.075});
  }
  for (const x of [-3.5, 0.05, 4.6]) {
    rbox(floor, [1.35, 0.13, 0.44], [x, 0.50, -3.08], oak, 0.035);
    for (const dx of [-0.49, 0.49]) rbox(floor, [0.085, 0.48, 0.33], [x + dx, 0.23, -3.08], steel, 0.02);
  }
  for (const x of [-2.0, 2.25]) {
    rbox(floor, [0.14, 1.02, 0.18], [x, 0.51, -5.04], brass, 0.025);
    const viewer = rbox(floor, [0.43, 0.23, 0.29], [x, 1.08, -5.04], steel, 0.064);
    viewer.rotation.x = -0.23;
    for (const dx of [-0.13, 0.13]) {
      const lens = placeMesh(floor, new THREE.CylinderGeometry(0.060, 0.072, 0.053, 16), brass,
        [x + dx, 1.12, -4.89]);
      lens.rotation.x = Math.PI / 2 - 0.22;
    }
  }

  const rain = packed ? addRain(root, [-12, 13, -6, 11, -19, -6.22], 4200) : undefined;
  builder.root.visible = !packed;
  return {root, pose(camera: THREE.PerspectiveCamera, time: number) {
    const doorProgress = packed ? 1 : ramp(time, 13.21, 14.45);
    const wobble = packed ? 0.16 * Math.sin((time - 43.7) * 4.1) : 0;
    floor.position.set(wobble, 0, 0);
    doors.forEach((door, i) => { door.position.x = (i * 2 - 1) * (0.707 + doorProgress * 1.30); });
    if (packed) {
      rain?.(time, 1.23, 1.18);
      visitors.forEach((visitor, i) => {
        const row = i < 6 ? 0 : 1;
        const at: [number, number, number] = [-2.6 + (i % 6) * 1.03 + row * 0.51 + wobble,
          0.008, -5.15 + row * 1.72 + 0.18 * Math.sin(i * 2.4)];
        const brace = Math.sin((time - 44.15) * 4.1 + i * 0.34);
        poseVisitor(visitor, camera, time + i * 0.23, {
          at, facing: i % 5 === 3 ? 1 : -1, look: i % 5 === 3 ? 0.88 : -0.86,
          expr: i % 4 === 2 ? "shock" : "nervous", tilt: brace * 8, headTilt: 5 * brace,
          leftArm: row ? "raise" : "rest", rightArm: i % 3 === 0 ? "point" : "rest",
          reachWorld: row ? undefined : {side: 1, amount: 0.8, target: [at[0] + 0.22, 0.99, -5.70]},
        });
      });
      return;
    }

    builder.pose(camera, {t: time, at: [1.96 + 0.21 * doorProgress, 0.008, 1.56], expr: "teeth_grin", facing: -1,
      look: -0.75, leftArm: time > 13.27 && time < 15.62 ? "point" : "hip", rightArm: "rest",
      tilt: 4 - doorProgress * 7, headTilt: -5 * doorProgress});
    visitors.forEach((visitor, i) => {
      const travel = ramp(time, 13.96 + i * 0.15, 16.62 + i * 0.19);
      const x = 0.48 + i * 0.23 + travel * (i * 0.68 - 2.00);
      const at: [number, number, number] = [x, 0.006, 1.47 + i * 0.30 - travel * (6.22 + i * 0.23)];
      const ahead = x - camera.position.x;
      const face = ahead < -0.06 ? -1 : 1;
      poseVisitor(visitor, camera, time + i * 0.31, {
        at, mode: travel > 0.003 && travel < 0.997 ? "walk" : "stand", phase: travel * 25,
        facing: face, look: face * (travel > 0.72 ? 0.94 : 0.61), headTilt: travel > 0.68 ? 6 * face : 0,
        leftArm: i === 1 && travel > 0.83 ? "hold_prop" : i === 3 && travel > 0.84 ? "point" : "rest",
        leftProp: "phone",
      });
    });
  }};
}

function printNewspaper() {
  return printTexture(840, 1050, (ctx) => {
    ctx.fillStyle = "#ede3c9";
    ctx.fillRect(0, 0, 840, 1050);
    ctx.textAlign = "center";
    ctx.fillStyle = "#1f2b2b";
    ctx.font = "bold 55px Georgia";
    ctx.fillText("THE CITY LEDGER", 420, 93);
    ctx.fillRect(47, 111, 746, 4);
    ctx.fillRect(47, 149, 746, 2);
    ctx.font = "600 21px Arial";
    ctx.fillText("CITY EDITION    •    OPENING DAY", 420, 139);
    ctx.font = "bold 85px Georgia";
    ctx.fillText("WRECKING", 420, 242);
    ctx.fillText("BALL TOWER", 420, 326);

    // Halftone illustration of the damper and gallery, printed on the prop.
    const lead = ctx.createLinearGradient(55, 370, 790, 795);
    lead.addColorStop(0, "#263238"); lead.addColorStop(1, "#86938e");
    ctx.fillStyle = lead;
    ctx.fillRect(52, 370, 737, 435);
    ctx.save();
    ctx.beginPath(); ctx.rect(52, 370, 737, 435); ctx.clip();
    ctx.strokeStyle = "#687b7d";
    ctx.lineWidth = 8;
    for (let x = 30; x < 855; x += 104) {
      ctx.beginPath(); ctx.moveTo(x, 371); ctx.lineTo(x + 40, 805); ctx.stroke();
    }
    ctx.fillStyle = "#2a3130";
    for (let x = 263; x < 327; x += 16) ctx.fillRect(x, 370, 5, 145);
    const ball = ctx.createRadialGradient(223, 524, 14, 295, 607, 179);
    ball.addColorStop(0, "#e5d5a5"); ball.addColorStop(0.61, "#8c8260"); ball.addColorStop(1, "#222f30");
    ctx.fillStyle = ball;
    ctx.beginPath(); ctx.ellipse(298, 602, 176, 155, 0, 0, 2 * Math.PI); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = "#55665b";
    ctx.lineWidth = 3;
    for (let y = 469; y < 764; y += 15) {
      ctx.beginPath(); ctx.moveTo(100, y); ctx.quadraticCurveTo(298, y + 21, 495, y - 4); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = "#30383a";
    ctx.fillRect(248, 445, 101, 23);
    ctx.fillRect(267, 428, 65, 16);
    ctx.fillStyle = "#5c6863";
    ctx.beginPath(); ctx.moveTo(515, 805); ctx.lineTo(789, 581); ctx.lineTo(789, 805); ctx.fill();
    ctx.strokeStyle = "#202d31";
    ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(510, 740); ctx.lineTo(808, 506); ctx.stroke();
    for (const [x, y] of [[537, 719], [624, 650], [723, 571]]) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 79); ctx.stroke();
    }
    ctx.fillStyle = "#252d29";
    for (let y = 371; y < 806; y += 5) {
      for (let x = 54 + y % 2; x < 790; x += 5) {
        ctx.globalAlpha = 0.19 + 0.22 * (Math.sin(x * 19 + y * 7) ** 2);
        ctx.fillRect(x, y, 1.4, 1.4);
      }
    }
    ctx.restore();
    ctx.fillStyle = "#37403b";
    ctx.font = "italic 25px Georgia";
    ctx.fillText("The new tower’s viewing gallery", 420, 844);
    for (let column = 0; column < 3; column++) {
      for (let row = 0; row < 12; row++) ctx.fillRect(53 + column * 249, 879 + row * 10, 156 + (row * 37) % 66, 2);
    }
  });
}

const QUEUE: readonly [number, number][] = [
  [-2.18, 2.46], [-3.15, 2.10], [-3.75, 1.39], [-4.30, 2.99], [-3.55, 3.63],
  [-3.82, 4.15], [-4.77, 4.34], [-4.47, 4.87], [-4.96, 4.97],
];

export function buildTicketStreet(assets: PbrBundle) {
  const root = new THREE.Group();
  const {deck, wall, oak} = assets.materials;
  const asphalt = assets.materials.road;
  const paint = metal("#b8b69b", 0.85, 0.04);
  const rail = metal("#54636c", 0.28, 0.72);
  const rope = metal("#973d3d", 0.73, 0.03);
  rbox(root, [33, 0.26, 60], [0, -0.36, -10], asphalt, 0.035);
  const yellowLine = metal("#a78747", 0.8, 0.05);
  for (let z = -28; z < 16; z += 2.7) {
    if (z > 0.5 && z < 5.4) continue;
    rbox(root, [0.038, 0.007, 1.24], [1.4, -0.224, z], yellowLine, 0.002, 1, false);
  }
  const pavers = deck.clone();
  pavers.color.set("#c8bb9f");
  rbox(root, [12.85, 0.29, 34], [-6.66, -0.15, -2.8], pavers, 0.038);
  rbox(root, [13.03, 0.29, 34], [9.61, -0.15, -2.8], pavers, 0.038);
  for (const x of [-4.10, 5.10]) {
    rbox(root, [3.88, 0.043, 2.89], [x, 0.002, 0.15], wall, 0.021);
    for (const offset of [-1.89, 1.89]) {
      rbox(root, [0.045, 0.016, 2.77], [x + offset, 0.029, 0.15], oak, 0.004, 1, false);
    }
  }
  for (let i = 0; i < 7; i++) {
    rbox(root, [3.05, 0.013, 0.23], [1.42, -0.214, 1.54 + i * 0.43], paint, 0.007, 1, false);
  }
  for (const x of [-0.22, 3.10]) {
    rbox(root, [0.17, 0.19, 25], [x, -0.105, -5], wall, 0.016);
    for (const z of [-3.2, 4.77, 7.20]) {
      rbox(root, [0.17, 0.78, 0.16], [x, 0.38, z], rail, 0.037);
      rbox(root, [0.18, 0.08, 0.17], [x, 0.64, z], metal("#d9aa49"), 0.022);
    }
  }
  const poseClerks = dressTicketOffices(root, assets);

  for (const [x, z, id, height] of [
    [-6.0, -11.40, "deco", 37], [0.1, -30, "residential", 23],
    [-13.6, -21.2, "round", 26], [18, -25.0, "glass", 30], [6.4, -35.5, "deco", 35],
  ] as const) {
    placePbrModel(root, assets.models, id, {at: [x, -0.2, z], height, rotY: x * 0.032, castShadow: false});
  }
  placeOfficeTower(root, assets, {at: [7.6, -0.2, -13.1], height: 35, rotY: 0.24, castShadow: false});
  const passingCar = placePbrModel(root, assets.models, "streetSedan", {
    at: [2.16, -0.22, -8.4], width: 1.25, rotY: Math.PI, tint: "#bfdbdf",
  });
  placePbrModel(root, assets.models, "streetSedan", {at: [0.64, -0.22, -15.8], width: 1.25, tint: "#d2a88d"});
  const lacquer = metal("#31505c", 0.43, 0.39);
  const lantern = litSurface("#e8bb83", 0.45);
  for (const [x, z] of [[-0.58, -5.1], [3.64, -9.2], [-0.58, -18.1], [3.59, -22.3]]) {
    placeMesh(root, new THREE.CylinderGeometry(0.045, 0.077, 3.62, 10), lacquer, [x, 1.81, z]);
    const arm = x < 0 ? 0.41 : -0.41;
    rbox(root, [0.91, 0.085, 0.095], [x + arm, 3.54, z], lacquer, 0.01);
    rbox(root, [0.31, 0.093, 0.23], [x + 2 * arm, 3.48, z], lantern, 0.032);
  }
  for (const [x, z, id, height, tint] of [
    [-7.55, -4.8, "residential", 9.5, "#e7cfb5"], [7.1, -6.0, "deco", 12.4, "#ded1b9"],
    [-4.1, -7.7, "residential", 10.3, "#bad2cd"], [4.5, -10.8, "round", 12.7, "#ddd1a8"],
  ] as const) {
    placePbrModel(root, assets.models, id, {at: [x, 0, z], height, rotY: x < 0 ? 0.12 : -0.19, tint});
  }

  // Give the opening-day plaza a readable curb, drainage, planted edges and queue furniture.
  for (const x of [-0.30, 3.22]) {
    for (const z of [-3, 0.3, 5.4]) {
      rbox(root, [0.21, 0.027, 0.46], [x, -0.003, z], lacquer, 0.012);
      for (let k = 0; k < 7; k++) {
        rbox(root, [0.161, 0.005, 0.013], [x, 0.012, z + (k - 3) * 0.054], rail, 0.002, 1, false);
      }
    }
  }
  for (const [x, z] of [[-6.03, 0.76], [6.79, 0.48], [3.53, -1.93], [-4.2, -3.66]]) {
    placePbrModel(root, assets.models, "potted_plant_01", {at: [x, -0.004, z], height: 0.75, rotY: x * 0.56});
  }
  for (const [x, z, name, color] of [
    [-5.77, 1.22, "EAST TOWER", "#24594e"], [7.02, 1.09, "TICKETS", "#203d63"],
  ] as const) {
    const notice = new THREE.Group();
    notice.position.set(x, 0, z);
    notice.rotation.y = x < 0 ? 0.17 : -0.19;
    rbox(notice, [0.57, 0.78, 0.067], [0, 0.48, 0], oak, 0.018).rotation.x = -0.13;
    rbox(notice, [0.52, 0.74, 0.064], [0, 0.41, -0.21], oak, 0.018).rotation.x = 0.37;
    sign(notice, name, 0.50, 0.19, [0, 0.66, 0.064], color, "#fff0d4").rotation.x = -0.13;
    sign(notice, "售票   ENTRY", 0.46, 0.16, [0, 0.45, 0.036], "#f1d99e", color).rotation.x = -0.13;
    root.add(notice);
  }
  for (const [x, z, height] of [[-7.4, 2.2, 3.71], [7.9, -1.2, 4.08], [8.0, 5.8, 3.64], [-3.5, -2.19, 3.19]]) {
    rbox(root, [1.35, 0.38, 1.38], [x, 0.17, z], wall, 0.065);
    rbox(root, [1.19, 0.025, 1.20], [x, 0.35, z], oak, 0.015);
    placePbrModel(root, assets.models, "tree_small_02", {at: [x, 0.34, z], height, rotY: z * 0.42});
  }
  for (const x of [-5.3, -1.30, 3.48, 6.75]) {
    for (const z of [0.67, 1.92]) {
      placeMesh(root, new THREE.CylinderGeometry(0.043, 0.054, 0.83, 12), rail, [x, 0.42, z]);
      placeMesh(root, new THREE.CylinderGeometry(0.14, 0.16, 0.05, 16), rail, [x, 0.025, z]);
    }
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, 0.71, 0.67), new THREE.Vector3(x, 0.52, 1.3),
      new THREE.Vector3(x, 0.71, 1.92));
    placeMesh(root, new THREE.TubeGeometry(curve, 12, 0.029, 7, false), rope, [0, 0, 0]);
  }

  const paperRoot = new THREE.Group();
  root.add(paperRoot);
  const paperGeo = new THREE.PlaneGeometry(0.62, 0.72, 24, 12);
  const vertex = paperGeo.attributes.position;
  for (let i = 0; i < vertex.count; i++) {
    const x = vertex.getX(i), y = vertex.getY(i);
    vertex.setZ(i, 0.10 * x ** 2 - 0.063 * x * y + 0.032 * Math.exp(-Math.abs(x) * 33));
  }
  paperGeo.computeVertexNormals();
  const paperFace = new THREE.MeshStandardMaterial({map: printNewspaper(), side: THREE.DoubleSide, roughness: 0.88});
  placeMesh(paperRoot, paperGeo, paperFace, [0, 0, 0], false, false);
  const cast = QUEUE.map((_, i) => makeVisitor(root, i, i === 0 ? 1.02 : 0.84 + (i % 3) * 0.06));
  const streetLight = daylight(root, [-6.9, 8.6, 4.8], 13);
  streetLight.ambient.intensity = 0.50;
  const customer = makeVisitor(root, 6, 0.89);

  return {root, pose(camera: THREE.PerspectiveCamera, time: number) {
    poseClerks(camera, time);
    passingCar.position.z = -6.0 - 12.0 * (time - 18.8);
    const purchase = ramp(time, 19.27, 19.81) * (1 - ramp(time, 20.70, 21.18));
    const exit = ramp(time, 21.35, 23.51);
    poseVisitor(customer, camera, time, {
      at: [-4.55 - exit * 1.25, 0.008, 1.25 + exit * 1.42], facing: -1, look: -0.7,
      mode: exit > 0.002 && exit < 0.997 ? "walk" : "stand", phase: exit * 21,
      reachWorld: purchase > 0 ? {side: 1, target: [-4.42, 1.15, 0.99], amount: purchase} : undefined,
    });
    const show = ramp(time, 19.64, 20.58) * (1 - ramp(time, 21.87, 22.75));
    const fold = ramp(time, 22.03, 22.85);
    const point = ramp(time, 23.16, 24.08) * (1 - ramp(time, 25.21, 26.14));
    paperRoot.position.set(-1.98 - 0.13 * point, 0.77 + 0.13 * show - 0.10 * point - 0.16 * fold,
      2.64 + 0.10 * show);
    paperRoot.rotation.set(-0.60 + 0.42 * show - 0.22 * point - 0.33 * fold, -0.12 - 0.19 * show + 0.46 * fold,
      -0.07 + 0.054 * Math.sin(time * 3.2) + 0.08 * Math.sin(time * 2.0) * (1 - show));
    paperRoot.updateMatrixWorld(true);
    const contact = [-0.27, 0.27].map(x => paperRoot.localToWorld(new THREE.Vector3(x, -0.23, 0.05)).toArray());
    cast.forEach((actor, i) => {
      const [x, z] = QUEUE[i];
      const move = i < 2 ? 0 : ramp(time, 25.85 + (i % 5) * 0.19, 28.63 + (i % 3) * 0.21);
      const finalX = 4.18 + (i % 3) * 0.74;
      const finalZ = 1.07 + Math.floor(i / 3) * 0.88;
      const crossingZ = 1.83 + (i % 4) * 0.63;
      const xNow = THREE.MathUtils.lerp(x, finalX, move);
      const toCrossing = THREE.MathUtils.lerp(z, crossingZ, ramp(xNow, x, -0.40));
      const zNow = THREE.MathUtils.lerp(toCrossing, finalZ, ramp(xNow, 3.17, finalX));
      const streetDepth = -0.22 * ramp(xNow, -0.30, 0.10) * (1 - ramp(xNow, 2.89, 3.25));
      poseVisitor(actor, camera, time + i * 0.51, {
        at: [xNow, streetDepth + 0.008, zNow], lookDown: i === 0 ? 0.72 * show : i < 4 ? 0.42 * show : 0.12 * show,
        expr: i === 0 ? "skeptical" : move > 0.18 ? "determined" : i < 4 ? "nervous" : "deadpan",
        facing: move > 0.006 || i === 1 ? 1 : -1, look: move > 0.02 ? 0.88 : -0.49 - 0.37 * point,
        headTilt: -6 * point, leftArm: i === 1 && point > 0.48 ? "point" : "rest",
        mode: move > 0.006 && move < 0.995 ? "walk" : "stand", phase: move * 51, tilt: Math.sin(Math.PI * move) * 8,
        reachWorld: i === 0 ? {side: -1, target: contact[0], lockTip: true} : undefined,
        offHandWorld: i === 0 ? {side: 1, target: contact[1], lockTip: true} : undefined,
      });
    });
  }};
}
