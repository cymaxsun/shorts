import * as THREE from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {enamelToon, matteToon, placeMesh, rbox, woodPlankMat, type XYZ} from "../../lib/smooth3d";
import {ImpactRing} from "../../lib/vfx";
import {ARCH_RADIUS, ARCH_SPRING, liner, portal} from "./countryside";
import {clamp, ease, group, mix, oval, paint, rod} from "./geometry";
import {buildTrack, buildTrain} from "./train";

function cylinderX(parent: THREE.Group, radius: number, width: number, at: XYZ, mat: THREE.Material) {
  const cylinder = placeMesh(parent, new THREE.CylinderGeometry(radius, radius, width, 48), mat, at);
  cylinder.rotation.z = -Math.PI / 2;
  return cylinder;
}

class PressureContours {
  private readonly rings: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>[];
  private readonly streaks: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>[];
  private readonly glow: THREE.PointLight;

  constructor(parent: THREE.Group, count: number) {
    const ring = new THREE.TorusGeometry(1, .018, 8, 72);
    ring.rotateY(Math.PI / 2);
    const dash = new THREE.SphereGeometry(1, 14, 8);
    this.rings = Array.from({length: count}, (_, i) => {
      const contour = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({
        color: i === 0 ? "#e1f9ff" : i % 2 === 1 ? "#f0c384" : "#8cdee9",
        transparent: true, depthWrite: false,
      }));
      contour.layers.set(NOINK);
      parent.add(contour);
      return contour;
    });
    this.streaks = Array.from({length: 7}, (_, i) => {
      const streak = new THREE.Mesh(dash, new THREE.MeshBasicMaterial({
        color: i % 3 ? "#9de7f4" : "#ffd48e", transparent: true, depthWrite: false,
      }));
      streak.layers.set(NOINK);
      parent.add(streak);
      return streak;
    });
    this.glow = new THREE.PointLight("#ffb75a", 2.8, 4, 2);
    parent.add(this.glow);
  }

  update(center: XYZ, radius: number, spacing: number, strength: number, bore: readonly [number, number]) {
    const [x, y, z] = center;
    const [back, front] = bore;
    const edgeFade = Math.min(.16, (front - back) * .24);
    const visibleAt = (x: number, halfWidth: number) => strength
      * ease(x - halfWidth, back, back + edgeFade)
      * (1 - ease(x + halfWidth, front - edgeFade, front));
    this.glow.position.set(x, y + radius * .40, z);
    this.glow.intensity = visibleAt(x, .025) * radius * 1.8;
    this.rings.forEach((ring, i) => {
      const at = x - spacing * i;
      const size = radius * (1 - .055 * i);
      const opacity = visibleAt(at, size * .018) * (1 - .15 * i);
      ring.visible = opacity > .004;
      ring.position.set(at, y, z);
      ring.scale.setScalar(size);
      ring.material.opacity = opacity;
    });
    this.streaks.forEach((streak, i) => {
      const angle = i * 2.39996 + .16 * Math.sin(x * 2.3);
      const trail = (i * .38 + .23) * spacing;
      const at = x - trail;
      const length = Math.min(radius * .22, spacing * (.18 + (i % 3) * .10));
      const width = radius * .012;
      const opacity = visibleAt(at, length) * .64;
      streak.visible = opacity > .004;
      streak.position.set(at, y + Math.cos(angle) * radius * .71, z + Math.sin(angle) * radius * .83);
      streak.scale.set(length, width, width);
      streak.material.opacity = opacity;
    });
  }
}

export class TunnelSection {
  readonly root: THREE.Group;
  private readonly train;
  private readonly pressure: PressureContours;
  private readonly outletWave;
  private readonly outlet;
  private readonly outletFloor;

  constructor(parent: THREE.Group) {
    this.root = group(parent);
    const p = this.root;
    const rim = matteToon("#47566a");
    const trackBed = matteToon("#534957");
    const lower = matteToon("#3c414e");
    const grass = matteToon("#617c4f");
    const tarmac = matteToon("#344858");
    rbox(p, [90, .19, 80], [0, -.87, 0], tarmac, .06, 2, false);
    rbox(p, [16.9, .59, 3.7], [-1.37, -.375, -.29], trackBed, .082, 3);
    rbox(p, [16.91, .090, 3.70], [-1.368, -.62, -.29], lower, .035, 2);
    rbox(p, [16.9, .096, 3.70], [-1.37, -.169, -.29], rim, .045);
    buildTrack(p, -9.8, 7.06);
    const stone = paint("bored_tunnel", 1024, 256, (g, rand) => {
      g.fillStyle = "#525565";
      g.fillRect(0, 0, 1024, 256);
      for (let x = 0; x <= 1024; x += 64) {
        g.fillStyle = (x / 64) % 2 ? "#a09a8b2e" : "#8b939823";
        g.fillRect(x + 2, 0, 60, 256);
        g.fillStyle = "#292f3c";
        g.fillRect(x, 0, 2, 256);
      }
      for (let i = 0; i < 450; i++) {
        g.fillStyle = i % 2 ? "#d2cdb73b" : "#3542523e";
        g.fillRect(rand() * 1024, rand() * 256, 1 + rand() * 7, 1 + rand() * 2);
      }
    }, 11);
    liner(p, -8.4, 5.1, false, stone);
    rbox(p, [13.5, .11, .13], [-1.65, .345, -1.35], rim, .032);
    rbox(p, [13.5, .09, .10], [-1.65, 1.255, -1.33], enamelToon("#8f7865"), .031);

    const slice = new THREE.Shape();
    slice.moveTo(-8.48, 2.63);
    slice.lineTo(5.09, 2.63);
    slice.lineTo(5.09, 2.96);
    slice.bezierCurveTo(3.25, 3.13, 3.23, 3.80, 1.26, 4.12);
    slice.bezierCurveTo(-.91, 4.47, -2.63, 4.91, -4.19, 4.47);
    slice.bezierCurveTo(-5.48, 4.11, -7.32, 3.24, -8.48, 3.07);
    slice.closePath();
    const strata = paint("geological_strata", 1024, 352, (g, rand) => {
      g.fillStyle = "#65636c";
      g.fillRect(0, 0, 1024, 352);
      for (let j = -3; j < 20; j++) {
        g.lineWidth = 12 + (j % 4 + 1) * 2;
        g.strokeStyle = ["#83817a", "#767571", "#515460", "#627268"][(j + 4) % 4];
        g.beginPath();
        for (let x = 0; x <= 1024; x += 8) {
          const y = 27 + j * 24 + Math.sin(x * .006 + j * .16) * 32 + Math.sin(x * .04 + j * .32) * 4;
          if (!x) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }
      for (let j = 0; j < 730; j++) {
        g.fillStyle = j % 2 ? "#c1ae9440" : "#41475a41";
        g.beginPath();
        g.ellipse(rand() * 1024, rand() * 352, 2.5 + rand() * 10, 1 + rand() * 2, -.16, 0, 7);
        g.fill();
      }
    }, 11);
    const cap = new THREE.ExtrudeGeometry(slice, {depth: 2.26, bevelSize: .035, bevelThickness: .045, bevelSegments: 2, curveSegments: 18});
    const uv = cap.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 8.50) / 13.65, (uv.getY(i) - 2.55) / 2.42);
    const mountain = new THREE.Mesh(cap, [strata, grass]);
    mountain.position.z = -2.05;
    mountain.castShadow = mountain.receiveShadow = true;
    p.add(mountain);
    const rubble = matteToon("#71866b");
    for (let i = 0; i < 13; i++) {
      const x = -7.7 + i * .93;
      const y = 3.19 + Math.sin((i + .57) / 13 * Math.PI) * 1.35;
      oval(p, [x, y, -.66], [.28 + (i % 3) * .085, .15 + (i % 4) * .052, .33], i % 2 ? grass : rubble);
    }

    const housing = matteToon("#434857");
    const light = new THREE.MeshBasicMaterial({color: "#ffca85"});
    for (let x = -7.85; x < 5.0; x += 1.11) {
      rbox(p, [.24, .095, .071], [x, 1.91, -1.13], housing, .021);
      rbox(p, [.14, .048, .035], [x, 1.903, -1.08], light, .014, 2, false);
    }
    this.outlet = portal(p, [5.10, 0, 0], Math.PI / 2);
    this.outletFloor = group(p, [5.10, -.01, 0]);
    // The portal's near jamb blocks part of the full section until the camera follows the wave.
    this.train = buildTrain(p, false, 2);
    this.pressure = new PressureContours(p, 4);
    this.outletWave = new ImpactRing(this.outletFloor, "#d8f4ff");
    this.outletWave.mesh.geometry.dispose();
    this.outletWave.mesh.geometry = new THREE.RingGeometry(.965, 1, 72);
  }

  animate(cam: THREE.PerspectiveCamera, time: number, entry: number, release: number, overview: boolean) {
    const phase = clamp((time - entry) / (release - entry), 0, 1.14);
    this.train.position.x = overview ? mix(-8.35, -6.95, phase * 2.18) : mix(-6.70, .22, phase);
    const waveX = mix(-6.10, 5.08, phase ** 1.34);
    const launch = ease(time, entry + .19, entry + 1.0);
    const spill = 1 - ease(time, release -.13, release + .36);
    // Contours fade before their full thickness reaches the nose or the exit plane.
    this.pressure.update([waveX, ARCH_SPRING + .01, 0], ARCH_RADIUS * .78, mix(.57, .24, phase),
      .83 * launch * spill, [this.train.position.x + .10, 5.10]);
    this.outlet.visible = time > release - 1.86;
    this.outletWave.update(cam, [1.55 * Math.max(0, time - release), 1.34, 0], time - release, .64, 1.48);
    this.outletWave.mesh.rotation.set(0, Math.PI / 2, 0);
    this.outletWave.mesh.material.opacity *= .72;
  }
}

export class SyringeBench {
  readonly root: THREE.Group;
  private readonly piston;
  private readonly pressure: PressureContours;

  constructor(parent: THREE.Group) {
    this.root = group(parent);
    const p = this.root;
    const oak = woodPlankMat("pressure_bench_oak", ["#bf9364", "#bf9a73", "#b48863", "#cda87f"], 3, 2);
    const edge = matteToon("#816149");
    const plaster = matteToon("#b59d82");
    const backing = matteToon("#927b64");
    const mat = paint("bench_pad", 512, 512, (g) => {
      g.fillStyle = "#69877a";
      g.fillRect(0, 0, 512, 512);
      g.lineWidth = 1.5;
      g.strokeStyle = "#a2b09348";
      for (let i = 0; i <= 512; i += 32) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i, 512);
        g.moveTo(0, i);
        g.lineTo(512, i);
        g.stroke();
      }
    });
    rbox(p, [7.1, .18, 4.7], [0, -.14, .17], oak, .075);
    rbox(p, [7.02, .12, .09], [0, -.18, 2.48], edge, .027);
    rbox(p, [6.8, .73, 4.41], [0, -.59, .15], backing, .060);
    rbox(p, [4.8, .041, 2.86], [0, -.04, .15], mat, .019, 2, false);
    rbox(p, [14, 5.6, .16], [0, 2.20, -2.90], plaster, .04, 2, false);
    rbox(p, [12, 1.58, .065], [0, .49, -2.78], backing, .022, 2, false);
    rbox(p, [12, .064, .09], [0, 1.30, -2.74], edge, .017);
    const shelf = group(p, [-1.18, 1.27, -2.53]);
    rbox(shelf, [3.48, .105, .56], [0, -.04, -.03], oak, .035);
    const gaugeMetal = enamelToon("#717e84", 36, "#cfdad9");
    for (const x of [-1.12, -.62, .77, 1.11]) {
      cylinderX(shelf, .104, .15, [x, .125, -.04], gaugeMetal);
      cylinderX(shelf, .057, .18, [x, .125, -.04], enamelToon("#d6c39a", 24));
    }
    rbox(shelf, [.64, .22, .38], [.07, .11, .02], matteToon("#506b69"), .040);
    rbox(shelf, [.66, .046, .40], [.07, .236, .02], gaugeMetal, .016);
    const benchLamp = group(p, [-2.41, -.05, -1.74]);
    const lampMetal = enamelToon("#3f5c56", 38);
    oval(benchLamp, [0, .055, 0], [.22, .055, .22], lampMetal);
    rod(benchLamp, [0, .08, 0], [.03, 1.09, -.13], .026, gaugeMetal);
    rod(benchLamp, [.03, 1.09, -.13], [.45, 1.34, -.02], .026, gaugeMetal);
    placeMesh(benchLamp, new THREE.CylinderGeometry(.095, .245, .19, 40), lampMetal, [.47, 1.24, .02]);
    placeMesh(benchLamp, new THREE.SphereGeometry(.061, 18, 12),
      new THREE.MeshBasicMaterial({color: "#ffe1aa"}), [.47, 1.16, .02], false);
    const lampFill = new THREE.PointLight("#ffe0ad", 8.0, 5.2);
    lampFill.position.set(.47, 1.12, .02);
    benchLamp.add(lampFill);
    const barrel = group(p, [0, .52, .00]);
    const translucent = new THREE.MeshPhongMaterial({
      color: "#8eb6be", specular: "#f1ffdf", shininess: 87,
      transparent: true, opacity: .29, depthWrite: false, side: THREE.DoubleSide,
    });
    const wall = placeMesh(barrel, new THREE.CylinderGeometry(.374, .374, 2.05, 64, 1, true, Math.PI / 2, Math.PI * 1.23),
      translucent, [0, 0, 0], false);
    wall.rotation.z = -Math.PI / 2;
    wall.rotation.x = Math.PI * .20;
    wall.layers.set(NOINK);
    const plastic = enamelToon("#8faeac", 68, "#feffe3");
    const plasticLite = enamelToon("#9cb9b0", 61, "#effffe");
    const tip = enamelToon("#d3d6b8", 66, "#f2ffe8");
    cylinderX(barrel, .367, .057, [1.042, 0, 0], plasticLite);
    cylinderX(barrel, .121, .22, [1.167, 0, 0], plastic);
    cylinderX(barrel, .072, .20, [1.354, 0, 0], tip);
    cylinderX(barrel, .040, .005, [1.456, 0, 0], matteToon("#476773"));
    for (const x of [-1.026, 1.019]) {
      const ring = placeMesh(barrel, new THREE.TorusGeometry(.37, .027, 13, 61), plastic, [x, 0, 0]);
      ring.rotation.y = Math.PI / 2;
    }
    rbox(barrel, [.069, .17, .98], [-1.05, .02, 0], plastic, .042);
    rbox(barrel, [1.90, .025, .038], [.005, .325, -.184], plastic, .011);
    rbox(barrel, [1.93, .023, .030], [-.016, -.26, .264], plastic, .009);
    const rubber = enamelToon("#4b4c5d", 33);
    const amber = enamelToon("#c7824b", 61, "#ffedba");
    this.piston = group(barrel);
    cylinderX(this.piston, .344, .116, [0, 0, 0], rubber);
    cylinderX(this.piston, .352, .037, [.043, 0, 0], rubber);
    cylinderX(this.piston, .278, .079, [-.081, 0, 0], amber);
    rbox(this.piston, [1.20, .09, .16], [-.63, 0, 0], amber, .037);
    rbox(this.piston, [1.20, .15, .084], [-.63, 0, 0], amber, .036);
    cylinderX(this.piston, .349, .081, [-1.258, 0, 0], amber);

    const marks = matteToon("#426773");
    for (let i = 0; i < 19; i++) {
      const x = -.91 + .101 * i;
      rod(barrel, [x, .328, -.181], [x, .363, i % 5 === 0 ? -.026 : -.098], i % 5 ? .007 : .011, marks, false);
    }
    for (const x of [-.61, .72]) {
      rbox(p, [.17, .155, .64], [x, .071, 0], matteToon("#53636c"), .047);
    }
    const bright = new THREE.PointLight("#ffe1be", 5.7, 5.0);
    bright.position.set(0, 1.77, -.7);
    p.add(bright);
    this.pressure = new PressureContours(p, 4);
  }

  animate(time: number, squeeze: number) {
    const travel = ease(time, squeeze - .12, squeeze + 1.28);
    this.piston.position.x = mix(-.82, .68, travel);
    this.pressure.update([.923, .52, 0], .316, mix(.251, .054, travel),
      mix(.34, .86, travel), [this.piston.position.x + .09, 1.025]);
  }
}
