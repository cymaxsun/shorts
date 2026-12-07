import * as THREE from "three";
import {placeMesh, rbox} from "../../lib/smooth3d";
import {BALL_AT, BALL_RADIUS} from "./atrium";
import {litSurface, metal} from "./setPieces";
import {damperMotion, ramp} from "./storyDirection";

const TORUS_Y = -1.41;
const RAM_Y = -1.89;

export function buildHydraulics(root: THREE.Group) {
  const assembly = new THREE.Group();
  const collar = new THREE.Group();
  root.add(assembly, collar);
  const steel = metal("#455762", 0.34, 0.68);
  const anodized = metal("#294957", 0.38, 0.62);
  const brass = metal("#b38247", 0.34, 0.60);
  const boot = metal("#233339", 0.74, 0.18);
  const chrome = metal("#c8dfeb", 0.25, 0.82);
  const pipe = metal("#7e5038", 0.36, 0.62);
  const ring = placeMesh(collar, new THREE.TorusGeometry(0.97, 0.116, 16, 60), steel, [0, TORUS_Y, 0]);
  ring.rotation.x = Math.PI / 2;
  const joint = placeMesh(collar, new THREE.CylinderGeometry(0.34, 0.46, 1, 40), steel, [0, TORUS_Y, 0]);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const spoke = rbox(collar, [0.83, 0.095, 0.11], [0.52 * Math.cos(a), TORUS_Y - 0.02, 0.52 * Math.sin(a)], brass, 0.023);
    spoke.rotation.y = -a;
  }

  const up = new THREE.Vector3(0, 1, 0);
  const axis = new THREE.Vector3();
  const target = new THREE.Vector3();
  const rams = Array.from({length: 8}, (_, i) => {
    const angle = i * Math.PI / 4 + Math.PI / 8;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const anchor = new THREE.Vector3(BALL_AT[0] + 2.65 * dx, RAM_Y, BALL_AT[2] + 2.65 * dz);
    const pedestalAt: [number, number, number] = [anchor.x, -2.7, anchor.z];
    rbox(assembly, [0.55, 1.48, 0.45], pedestalAt, steel, 0.07);
    rbox(assembly, [0.73, 0.15, 0.64], [anchor.x, -3.42, anchor.z], anodized, 0.036);
    rbox(assembly, [0.58, 0.34, 0.54], [anchor.x, -1.91, anchor.z], brass, 0.065);

    const housing = new THREE.Group();
    housing.position.copy(anchor);
    assembly.add(housing);
    const inspection = i === 0;
    if (inspection) {
      // The front half of this training cutaway is open to the maintenance gallery.
      placeMesh(housing, new THREE.CylinderGeometry(0.26, 0.26, 1.04, 48, 1, true, 1.18, 3.96),
        anodized, [0, 0.62, 0]);
      for (const x of [-0.24, 0.24]) {
        rbox(housing, [0.035, 1.0, 0.034], [x, 0.60, 0.10], brass, 0.008);
      }
      const inner = metal("#0d2631", 0.39, 0.41);
      inner.side = THREE.DoubleSide;
      placeMesh(housing, new THREE.CylinderGeometry(0.232, 0.232, 0.97, 36, 1, true, 1.23, 3.82),
        inner, [0, 0.60, 0], false, false);
    } else {
      placeMesh(housing, new THREE.CylinderGeometry(0.164, 0.18, 0.84, 32), anodized, [0, 0.50, 0]);
    }
    const cap = inspection ? 0.273 : 0.19;
    placeMesh(housing, new THREE.CylinderGeometry(cap, cap + 0.01, 0.12, 36), brass, [0, 0.086, 0]);
    placeMesh(housing, new THREE.CylinderGeometry(cap, cap, 0.10, 36), steel, [0, inspection ? 1.12 : 0.93, 0]);
    for (let j = 0; j < 8; j++) {
      const angle = j * Math.PI / 4;
      placeMesh(housing, new THREE.CylinderGeometry(0.026, 0.026, 0.029, 6), steel,
        [Math.cos(angle) * cap * 0.84, 0.155, Math.sin(angle) * cap * 0.84]);
    }
    const rod = placeMesh(housing, new THREE.CylinderGeometry(0.071, 0.071, 1, 24), chrome, [0, 1, 0]);
    const eye = placeMesh(housing, new THREE.SphereGeometry(0.12, 16, 12), brass, [0, 1, 0]);
    const end = placeMesh(housing, new THREE.CylinderGeometry(0.092, 0.110, 0.12, 24), boot, [0, 1, 0]);

    const p1 = new THREE.Vector3(anchor.x, RAM_Y - 0.10, anchor.z);
    const p2 = new THREE.Vector3(anchor.x + dx * 0.29 - dz * 0.12, RAM_Y - 0.32, anchor.z + dz * 0.29 + dx * 0.12);
    const p3 = new THREE.Vector3(anchor.x + dx * 0.20, -3.41, anchor.z + dz * 0.20);
    placeMesh(assembly, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p1, p2, p3]), 15, 0.035, 10, false),
      pipe, [0, 0, 0]);

    const fluidMaterial = new THREE.MeshStandardMaterial({
      color: "#d77d22", emissive: "#b74b13", emissiveIntensity: 0.32, roughness: 0.26, metalness: 0.19,
    });
    const fluid = inspection ? placeMesh(housing,
      new THREE.CylinderGeometry(0.203, 0.203, 1, 32, 1, false, 1.57, Math.PI),
      fluidMaterial, [0, 0.38, 0], false, false) : undefined;
    const orifices = [[-0.122, 0.035], [0, 0.10], [0.122, 0.035]] as const;
    const valveShape = new THREE.Shape();
    valveShape.absarc(0, 0, 0.218, 0, 2 * Math.PI, false);
    for (const [x, z] of orifices) {
      const hole = new THREE.Path();
      hole.absarc(x, z, 0.038, 0, 2 * Math.PI, true);
      valveShape.holes.push(hole);
    }
    const valve = inspection ? placeMesh(housing,
      new THREE.ExtrudeGeometry(valveShape, {depth: 0.036, bevelEnabled: false, curveSegments: 24}),
      metal("#323e42", 0.27, 0.71), [0, 0.63, 0], false, false) : undefined;
    if (valve) valve.rotation.x = Math.PI / 2;
    const jetMaterial = litSurface("#f6a047", 0.38);
    const jets = inspection ? orifices.map(([x, z]) => placeMesh(housing,
      new THREE.CylinderGeometry(0.011, 0.024, 1, 14), jetMaterial, [x, 0, z], false, false)) : [];
    const drops = inspection ? Array.from({length: 18}, () => placeMesh(housing,
      new THREE.SphereGeometry(0.009, 7, 6), jetMaterial, [0, 0, 0], false, false)) : [];
    return {dx, dz, anchor, housing, rod, eye, end, fluid, valve, jets, drops, orifices};
  });

  const grate = new THREE.Group();
  grate.position.set(-0.13, -3.44, -0.85);
  assembly.add(grate);
  rbox(grate, [3.65, 0.13, 2.95], [0.0, 0, 0], boot, 0.016);
  for (let i = -8; i <= 8; i++) {
    rbox(grate, [0.045, 0.046, 2.90], [i * 0.208, 0.07, 0], steel, 0.002, 1, false);
  }
  for (const z of [-1.44, -0.48, 0.48, 1.44]) {
    rbox(grate, [3.66, 0.055, 0.075], [0, 0.074, z], chrome, 0.007, 1, false);
  }
  for (const x of [-5.36, 1.16]) {
    rbox(assembly, [0.16, 0.24, 7.0], [x, -3.26, -1.61], steel, 0.013);
    rbox(assembly, [0.075, 0.063, 5.85], [x, -2.97, -1.72], pipe, 0.028);
  }
  const maintenanceLight = new THREE.PointLight("#ffb46c", 13, 6, 2);
  maintenanceLight.position.set(-0.25, -0.72, 0.68);
  assembly.add(maintenanceLight);
  return (ball: THREE.Vector3, time: number) => {
    collar.position.set(ball.x, 0, ball.z);
    const neck = ball.y - BALL_RADIUS - TORUS_Y;
    joint.position.y = TORUS_Y + neck / 2;
    joint.scale.y = neck;
    for (const ram of rams) {
      target.set(ball.x + ram.dx * 0.88, TORUS_Y - 0.15, ball.z + ram.dz * 0.88);
      axis.copy(target).sub(ram.anchor);
      const distance = axis.length();
      ram.housing.quaternion.setFromUnitVectors(up, axis.multiplyScalar(1 / distance));
      ram.rod.position.y = (distance + 0.49) / 2;
      ram.rod.scale.y = distance - 0.49;
      ram.eye.position.y = distance;
      ram.end.position.y = distance - 0.13;
      if (!ram.fluid || !ram.valve) continue;
      const load = THREE.MathUtils.clamp((1.87 - distance) * 0.52, -0.14, 0.14);
      const valveY = 0.64 - load;
      ram.fluid.position.y = (valveY + 0.15) / 2;
      ram.fluid.scale.y = valveY - 0.15;
      ram.valve.position.y = valveY;
      const prev = damperMotion(time - 0.035);
      const next = damperMotion(time + 0.035);
      const rate = ((next.side - prev.side) * ram.dx + (next.forward - prev.forward) * ram.dz) / 0.07;
      const flow = Math.min(1, Math.abs(rate) * 2.65) * ramp(time, 53.40, 54.04);
      const direction = rate > 0 ? 1 : -1;
      ram.jets.forEach((jet, i) => {
        const [x, z] = ram.orifices[i];
        const length = 0.21 * flow * (0.83 + Math.sin(time * 19 + i) * 0.17);
        jet.position.set(x, valveY + direction * (0.022 + length / 2), z);
        jet.scale.y = length;
        jet.rotation.z = direction > 0 ? 0 : Math.PI;
        jet.visible = flow > 0.016;
      });
      ram.drops.forEach((drop, i) => {
        const [x, z] = ram.orifices[i % ram.orifices.length];
        const age = (time * 3.2 + i * 0.439) % 1;
        const wander = 0.035 * age;
        drop.position.set(x + wander * Math.sin(i * 7.3), valveY + direction * (0.034 + age * flow * 0.28),
          z + wander * Math.cos(i * 2.41));
        drop.scale.setScalar((1 - 0.44 * age) * flow);
      });
    }
  };
}
