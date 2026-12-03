import * as THREE from "three";
import {enamelToon, matteToon, placeMesh, rbox, type XYZ} from "../../lib/smooth3d";
import {group, loft, paint, rod, slats} from "./geometry";

const FINISH = {
  old: {silver: "#e8e8dc", belly: "#868f99", stripe: "#22649e", crown: "#ced9e1", glass: "#193e58"},
  beak: {silver: "#b7cbd9", belly: "#626d85", stripe: "#2b4f86", crown: "#27548d", glass: "#16334c"},
};

function livery(beak: boolean, cab: boolean) {
  const c = FINISH[beak ? "beak" : "old"];
  return paint(`livery_${beak}_${cab}`, 2048, 512, (g) => {
    const w = 2048;
    const h = 512;
    g.fillStyle = c.silver;
    g.fillRect(0, 0, w, h);
    g.fillStyle = c.belly;
    g.fillRect(0, 0, w, h * .091);
    g.fillRect(0, h * .909, w, h);
    const stripe = (start: number, end: number, color: string) => {
      g.fillStyle = color;
      g.fillRect(0, start * h, w, (end - start) * h);
    };
    stripe(.418, .582, c.crown);
    stripe(.262, .395, c.stripe);
    stripe(.605, .738, c.stripe);
    stripe(.259, .269, "#bad5e8");
    stripe(.731, .741, "#bad5e8");
    const sheen = g.createLinearGradient(0, 0, 0, h);
    sheen.addColorStop(0, "#10162838");
    sheen.addColorStop(.32, "#f8ffff15");
    sheen.addColorStop(.5, "#effaff25");
    sheen.addColorStop(.68, "#f8ffff15");
    sheen.addColorStop(1, "#10162838");
    g.fillStyle = sheen;
    g.fillRect(0, 0, w, h);

    const last = cab ? (beak ? 540 : 1590) : 1830;
    const step = cab ? 155 : 213;
    for (const y of [.315, .685]) {
      for (let x = 204; x < last; x += step) {
        g.fillStyle = "#192f49";
        g.beginPath();
        g.roundRect(x, y * h - 14, step * .63, 28, 12);
        g.fill();
        const glass = g.createLinearGradient(0, y * h - 11, 0, y * h + 12);
        glass.addColorStop(0, "#497c9e");
        glass.addColorStop(.43, "#264c70");
        glass.addColorStop(1, "#102942");
        g.fillStyle = glass;
        g.beginPath();
        g.roundRect(x + 4, y * h - 11, step * .63 - 8, 22, 9);
        g.fill();
        g.fillStyle = "#c0e8f433";
        g.fillRect(x + 11, y * h - 9, step * .49, 2);
      }
      g.strokeStyle = "#5c7488";
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(76, y < .5 ? .234 * h : .627 * h, 92, .139 * h, 10);
      g.stroke();
      g.fillStyle = c.glass;
      g.beginPath();
      g.roundRect(103, y * h - 9, 32, 18, 6);
      g.fill();
    }
    if (!cab) return;

    // Wraparound cockpit glass follows the sloping metal rather than floating above it.
    const left = beak ? .365 * w : .796 * w;
    const right = beak ? .641 * w : .971 * w;
    const glazing = g.createLinearGradient(left, .42 * h, right, .59 * h);
    glazing.addColorStop(0, "#183348");
    glazing.addColorStop(.55, "#2d617e");
    glazing.addColorStop(1, "#101e30");
    g.beginPath();
    g.moveTo(left, .382 * h);
    g.bezierCurveTo(left + .066 * w, .394 * h, right, .40 * h, right, .461 * h);
    g.quadraticCurveTo(right + .022 * w, .5 * h, right, .539 * h);
    g.bezierCurveTo(right, .6 * h, left + .066 * w, .606 * h, left, .618 * h);
    g.quadraticCurveTo(left - .015 * w, .5 * h, left, .382 * h);
    g.fillStyle = glazing;
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = "#1b3047";
    g.stroke();
    g.fillStyle = "#bdddec79";
    g.beginPath();
    g.moveTo(left + 25, .419 * h);
    g.quadraticCurveTo(right - 130, .418 * h, right - 26, .466 * h);
    g.lineTo(right - 39, .482 * h);
    g.quadraticCurveTo(right - 145, .444 * h, left + 28, .441 * h);
    g.fill();
    const nose = beak ? .927 : .977;
    for (const y of [.291, .709]) {
      g.fillStyle = "#213449";
      g.beginPath();
      g.ellipse(nose * w, y * h, beak ? 53 : 22, 13, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#fff4c5";
      g.beginPath();
      g.ellipse(nose * w + 5, y * h, beak ? 40 : 15, 9, 0, 0, Math.PI * 2);
      g.fill();
    }
  }, 51);
}

export function buildTrain(parent: THREE.Object3D, beak: boolean, cars = 3) {
  const root = group(parent);
  const leading = beak
    ? loft([[-8.42, .96, .674, .78], [-7.74, .96, .674, .78], [-5.78, .96, .674, .78],
      [-4.64, .92, .612, .741], [-3.45, .81, .470, .655], [-2.1, .70, .319, .505],
      [-.85, .607, .213, .302], [-.19, .565, .117, .126], [0, .558, .004, .006]])
    : loft([[-6.45, .96, .668, .758], [-5.7, .96, .668, .758], [-2.02, .96, .668, .758],
      [-1.11, .957, .659, .751], [-.49, .924, .609, .706], [-.115, .87, .467, .576],
      [-.012, .85, .289, .439], [0, .817, .005, .006]]);
  placeMesh(root, leading, livery(beak, true), [0, 0, 0]);
  const carLength = 6.2;
  const carriage = loft([[-carLength, .96, .604, .712], [-carLength + .22, .96, .674, .772],
    [-carLength + 1, .96, .674, .778], [-.85, .96, .674, .778], [-.20, .96, .674, .772],
    [0, .96, .607, .712]], 32, 36);
  const carriageMat = livery(beak, false);
  const under = matteToon("#303543");
  const wheelMat = enamelToon("#4e5159", 31);
  const leadingLength = beak ? 8.42 : 6.45;
  const wheel = new THREE.CylinderGeometry(.225, .225, .105, 20);
  for (let n = 0; n < cars; n++) {
    const offset = n === 0 ? 0 : -leadingLength - .12 - (n - 1) * (carLength + .12);
    const rear = n === 0 ? leadingLength : carLength;
    const front = n === 0 ? (beak ? 3.8 : .90) : .24;
    if (n) {
      placeMesh(root, carriage, carriageMat, [offset, 0, 0]);
      rbox(root, [.18, 1.03, 1.31], [offset + .077, .94, 0], under, .075);
    }
    rbox(root, [rear - front - .20, .26, 1.24], [offset - (front + rear) / 2, .332, 0], under, .053);
    for (const x of [offset - front - .45, offset - rear + .65]) {
      for (const dx of [-.24, .24]) {
        for (const z of [-.54, .54]) {
          const mesh = placeMesh(root, wheel, wheelMat, [x + dx, .259, z], false);
          mesh.rotation.x = Math.PI / 2;
        }
      }
    }
    if (n === 1 && beak) {
      rbox(root, [1.09, .12, .55], [offset - 2.9, 1.66, 0], under, .045);
      for (const z of [-.21, .21]) {
        rod(root, [offset - 3.20, 1.71, z], [offset - 2.76, 2.05, z], .038, wheelMat);
        rod(root, [offset - 2.76, 2.05, z], [offset - 2.41, 2.20, z], .033, wheelMat);
      }
      rod(root, [offset - 2.41, 2.20, -.39], [offset - 2.41, 2.20, .39], .039, wheelMat);
    }
  }
  return root;
}

export function buildTrack(parent: THREE.Object3D, x1: number, x2: number, z = 0, y = 0) {
  const length = x2 - x1;
  const mid = (x1 + x2) / 2;
  const ballast = paint("ballast", 512, 512, (g, rand) => {
    g.fillStyle = "#645c66";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1350; i++) {
      g.fillStyle = ["#817786", "#99939f", "#484654", "#b8a494", "#716e7b"][i % 5];
      g.beginPath();
      g.ellipse(rand() * 512, rand() * 512, 2 + rand() * 6, 1 + rand() * 5, rand() * 6, 0, 7);
      g.fill();
    }
  }, 6);
  if (ballast.map) {
    ballast.map = ballast.map.clone();
    ballast.map.wrapT = ballast.map.wrapS = THREE.RepeatWrapping;
    ballast.map.repeat.set(Math.max(2, length / 3.5), 1);
  }
  rbox(parent, [length, .13, 2.03], [mid, y + .013, z], ballast, .06, 2);
  const ties: XYZ[] = [];
  for (let x = x1 + .2; x < x2 - .15; x += .43) ties.push([x, y + .09, z]);
  slats(parent, [.17, .069, 1.64], ties, matteToon("#8a8180"), .022);
  const flange = enamelToon("#4a4f60", 30);
  const rail = enamelToon("#a8b8be", 84);
  for (const railZ of [-.54, .54]) {
    rbox(parent, [length, .041, .115], [mid, y + .13, z + railZ], flange, .017, 1);
    rbox(parent, [length, .055, .060], [mid, y + .156, z + railZ], rail, .015, 2);
  }
}
