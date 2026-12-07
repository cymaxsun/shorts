// Live in-world aerodynamic airflow visualizer, flight ribbon trails, & organic stylized ocean splash VFX.
// All meshes live on NOINK so they stay luminous, soft, and never get heavy charcoal wireframe outlines.
import * as THREE from "three";
import {markNoInk} from "../../../lib/pbr3d";

/**
 * Stylized 3D midair airflow streamlines wrapping around a flying golf ball (flying along +X in local space).
 * - mode "smooth": streamlines flare sharply outward at x ≈ 0, opening a WIDE turbulent crimson-orange drag pocket
 *   and an unmistakable curved open-parachute drag canopy pulling backward!
 * - mode "hammered": sleek golden-cyan streamlines hug tightly around the entire back curve (-X), collapsing
 *   the wake to a razor-thin narrow slipstream!
 */
export function createAirflowVisualizer(
  mode: "smooth" | "hammered",
  ballRadius: number,
): {group: THREE.Group; tick: (time: number, intensity: number) => void} {
  const group = new THREE.Group();
  group.name = `airflow_${mode}`;

  const ribbons: {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    phase: number;
    speed: number;
  }[] = [];

  // 12 crisp streamlines arrayed around the ball, clearly diverging vs hugging behind x = 0!
  const streamCount = 12;
  for (let i = 0; i < streamCount; i++) {
    const angle = (i / streamCount) * Math.PI * 2;
    const isOuter = i % 2 === 1;
    const baseOffset = ballRadius * (isOuter ? 1.42 : 1.12);
    const pts: THREE.Vector3[] = [];
    const steps = 32;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      // Shorter, tight framing footprint so the entire wake + parachute fits cleanly inside 9:16 vertical!
      const x = THREE.MathUtils.lerp(ballRadius * 3.0, -ballRadius * 5.6, u);
      let r: number;
      if (x >= 0) {
        const front = Math.exp(-Math.pow(x / (ballRadius * 1.5), 2));
        r = baseOffset * (0.48 + 0.56 * front + (1 - front) * 0.42);
      } else {
        const back = -x / ballRadius; // 0 -> 5.6
        if (mode === "smooth") {
          // Dramatic early separation -> wide flaring funnel!
          const flare = 1.0 + 0.92 * (1 - Math.exp(-back * 0.78));
          const flutter = 0.14 * Math.sin(back * 2.8 + i * 1.3) * Math.min(1, back * 0.5);
          r = baseOffset * flare + ballRadius * flutter;
        } else {
          // Tightly attached hugging airflow -> pinches right back together behind the ball!
          const hug = 0.24 + 0.76 * Math.exp(-back * 1.25);
          r = baseOffset * hug;
        }
      }
      pts.push(new THREE.Vector3(x, Math.sin(angle) * r, Math.cos(angle) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 40, ballRadius * (isOuter ? 0.052 : 0.072), 6, false);
    const mat = new THREE.MeshBasicMaterial({
      color: mode === "smooth" ? "#dff4ff" : "#fff4bf",
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    group.add(mesh);
    ribbons.push({mesh, mat, phase: i * 0.55, speed: 6.2 + (i % 3) * 1.4});
  }

  // Wake drag pocket & vortex rings
  const wakeGroup = new THREE.Group();
  const wakeLen = mode === "smooth" ? ballRadius * 4.4 : ballRadius * 1.9;
  const wakeRad = mode === "smooth" ? ballRadius * 1.85 : ballRadius * 0.46;

  const wakeGeo = new THREE.CylinderGeometry(wakeRad * 0.48, wakeRad, wakeLen, 20, 1, true);
  wakeGeo.rotateZ(-Math.PI / 2);
  const wakeMat = new THREE.MeshBasicMaterial({
    color: mode === "smooth" ? "#d93d35" : "#4ec9a8",
    transparent: true,
    opacity: mode === "smooth" ? 0.36 : 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wakeShell = new THREE.Mesh(wakeGeo, wakeMat);
  wakeShell.position.x = -ballRadius * 0.7 - wakeLen * 0.5;
  wakeGroup.add(wakeShell);

  const ringCount = mode === "smooth" ? 4 : 2;
  const wakeRings: {mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial}[] = [];
  for (let r = 0; r < ringCount; r++) {
    const frac = (r + 0.5) / ringCount;
    const rad = wakeRad * (0.55 + 0.45 * Math.sin(frac * Math.PI));
    const rGeo = new THREE.TorusGeometry(rad, ballRadius * (mode === "smooth" ? 0.09 : 0.048), 8, 22);
    rGeo.rotateY(Math.PI / 2);
    const rMat = new THREE.MeshBasicMaterial({
      color: mode === "smooth" ? "#ff684d" : "#7bf0cf",
      transparent: true,
      opacity: mode === "smooth" ? 0.78 : 0.48,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(rGeo, rMat);
    wakeGroup.add(ring);
    wakeRings.push({mesh: ring, mat: rMat});
  }

  // Smooth mode: unmistakable open-parachute drag canopy + tether lines pulling the ball backward!
  let chuteGroup: THREE.Group | null = null;
  let chuteMat: THREE.MeshBasicMaterial | null = null;
  if (mode === "smooth") {
    chuteGroup = new THREE.Group();
    const cGeo = new THREE.SphereGeometry(wakeRad * 0.96, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45);
    cGeo.rotateZ(Math.PI / 2); // Open cupped face catching forward airflow like an actual braking parachute!
    chuteMat = new THREE.MeshBasicMaterial({
      color: "#ff6647",
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const canopy = new THREE.Mesh(cGeo, chuteMat);
    canopy.position.x = -ballRadius * 3.1;
    chuteGroup.add(canopy);

    // 4 crisp tether lines connecting ball wake edge back to the parachute canopy rim
    const lineMat = new THREE.MeshBasicMaterial({color: "#ffb499", transparent: true, opacity: 0.65, depthWrite: false});
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const p0 = new THREE.Vector3(-ballRadius * 0.8, Math.sin(a) * ballRadius * 0.65, Math.cos(a) * ballRadius * 0.65);
      const p1 = new THREE.Vector3(
        -ballRadius * 3.1,
        Math.sin(a) * wakeRad * 0.88,
        Math.cos(a) * wakeRad * 0.88,
      );
      const lGeo = new THREE.TubeGeometry(new THREE.LineCurve3(p0, p1), 4, ballRadius * 0.032, 5, false);
      chuteGroup.add(new THREE.Mesh(lGeo, lineMat));
    }
    wakeGroup.add(chuteGroup);
  }

  group.add(wakeGroup);
  markNoInk(group);

  const tick = (time: number, intensity: number) => {
    group.visible = intensity > 0.01;
    if (!group.visible) return;
    ribbons.forEach((rb, i) => {
      const pulse = 0.68 + 0.32 * Math.sin(time * rb.speed + rb.phase);
      rb.mat.opacity = intensity * 0.84 * pulse;
      rb.mesh.rotation.x = Math.sin(time * 2.8 + i) * (mode === "smooth" ? 0.07 : 0.025);
    });
    wakeMat.opacity = intensity * (mode === "smooth" ? 0.36 : 0.22);
    wakeRings.forEach((wr, i) => {
      const cycle = (time * (mode === "smooth" ? 1.65 : 2.5) + i / ringCount) % 1;
      wr.mesh.position.x = -ballRadius * 0.85 - cycle * wakeLen;
      const s = 0.72 + cycle * 0.42;
      wr.mesh.scale.set(1, s, s);
      wr.mesh.rotation.x = time * 4 * (i % 2 === 0 ? 1 : -1);
      wr.mat.opacity = intensity * (1 - cycle) * (mode === "smooth" ? 0.82 : 0.5);
    });
    if (chuteGroup && chuteMat) {
      // Rhythmic backward tug so the parachute drag reads immediately!
      const tug = Math.sin(time * 7.5) * ballRadius * 0.16;
      chuteGroup.position.x = tug;
      chuteMat.opacity = intensity * 0.42;
    }
  };

  return {group, tick};
}

/** Crisp luminous comet-tail flight trail behind launched golf balls (never leaves a static frozen stripe back at the tee!). */
export function createFlightTrail(
  points: THREE.Vector3[],
  color: string,
  radius = 0.085,
  tailWindow = 0.48,
): {mesh: THREE.Mesh; setProgress: (u: number) => void} {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 56;
  const radial = 6;
  const geo = new THREE.TubeGeometry(curve, segs, radius, radial, false);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  markNoInk(mesh);

  const totalIndices = geo.index ? geo.index.count : 0;
  const setProgress = (u: number) => {
    const endU = THREE.MathUtils.clamp(u, 0, 1);
    const startU = THREE.MathUtils.clamp(endU - tailWindow, 0, 1);
    mesh.visible = endU > 0.01 && endU > startU + 0.005;
    if (!mesh.visible) return;
    const startIdx = Math.floor((startU * totalIndices) / 6) * 6;
    const endIdx = Math.floor((endU * totalIndices) / 6) * 6;
    geo.setDrawRange(startIdx, Math.max(0, endIdx - startIdx));
  };
  setProgress(0);
  return {mesh, setProgress};
}

/** Short wind streaks aimed along the ball's travel direction. */
export function createWobbleWindTrail() {
  const group = new THREE.Group();
  group.name = "wobble_wind_trail";
  group.visible = false;

  function addStreak(offset: number, gap: number, length: number, width: number, color: string, opacity: number) {
    const segments = 12;
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= segments; i++) {
      const progress = i / segments;
      const taper = Math.sin(Math.PI * progress) * (1 - 0.65 * progress);
      const x = offset * (1 + progress * 0.4);
      const y = gap + progress * length;
      positions.push(x + width * taper, y, 0, x - width * taper, y, 0);
      if (i < segments) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    group.add(new THREE.Mesh(geometry, material));
  }

  addStreak(0, 0.5, 2.1, 0.10, "#ffffff", 0.55);
  addStreak(-0.28, 0.42, 1.3, 0.065, "#dff5ff", 0.45);
  addStreak(0.3, 0.63, 1.6, 0.065, "#dff5ff", 0.45);
  markNoInk(group);

  const tick = (ballPos: THREE.Vector3, courseBefore: THREE.Vector3, courseAfter: THREE.Vector3) => {
    const backX = courseBefore.x - courseAfter.x;
    const backY = courseBefore.y - courseAfter.y;
    group.position.copy(ballPos);
    group.rotation.z = Math.atan2(-backX, backY);
  };

  return {group, tick};
}

/**
 * Polished stylized liquid ocean splash:
 * - Translucent fluted aqua-to-foam sculpted water crown (zero chunky spheres!)
 * - Slender central Worthington liquid jet spurt
 * - 16 razor-tapered curved liquid sheets fanning gracefully outward
 * - 42 fine stretched teardrop spray droplets arcing with gravity
 * - 4 crisp expanding concentric foam ripple rings
 */
export function createOceanSplash(): {group: THREE.Group; tick: (age: number) => void} {
  const group = new THREE.Group();
  group.name = "ocean_splash";

  // 1. Sculpted fluted liquid crown sheet (open flared chalice with scalloped 12-spike white-foam rim!)
  const radSegs = 60;
  const hSegs = 16;
  const crownGeo = new THREE.BufferGeometry();
  const cPos = new Float32Array((radSegs + 1) * (hSegs + 1) * 3);
  const cCol = new Float32Array((radSegs + 1) * (hSegs + 1) * 3);
  const cIdx: number[] = [];

  const colDeep = new THREE.Color("#2fa6db");
  const colMid = new THREE.Color("#88e0ff");
  const colFoam = new THREE.Color("#ffffff");
  const tmpCol = new THREE.Color();

  for (let iy = 0; iy <= hSegs; iy++) {
    const v = iy / hSegs; // 0 = ocean base, 1 = scalloped liquid crest
    for (let ix = 0; ix <= radSegs; ix++) {
      const u = ix / radSegs;
      const a = u * Math.PI * 2;
      // Organic 10-peak + 6-harmonic scalloped crown tips
      const scallop =
        0.5 +
        0.34 * Math.pow(Math.max(0, Math.sin(a * 5 + 0.3)), 1.6) +
        0.22 * Math.sin(a * 9 - 0.8) +
        0.12 * Math.cos(a * 13 + 1.1);
      const y = v * (1.85 + scallop * 1.45 * Math.pow(v, 1.35));
      // Flared concave chalice profile: pinched waist near base -> sweeps gracefully outward at rim!
      const flare = 0.58 + 1.35 * Math.pow(v, 1.45) + 0.24 * scallop * v * v;
      const ripple = 1 + 0.09 * Math.sin(a * 10) * v;
      const r = flare * ripple;

      const idx = (iy * (radSegs + 1) + ix) * 3;
      cPos[idx + 0] = Math.cos(a) * r;
      cPos[idx + 1] = y;
      cPos[idx + 2] = Math.sin(a) * r;

      // Color gradient: luminous turquoise water at base -> bright white aerated foam on upper crest!
      if (v < 0.55) {
        tmpCol.copy(colDeep).lerp(colMid, v / 0.55);
      } else {
        tmpCol.copy(colMid).lerp(colFoam, Math.pow((v - 0.55) / 0.45, 0.75));
      }
      cCol[idx + 0] = tmpCol.r;
      cCol[idx + 1] = tmpCol.g;
      cCol[idx + 2] = tmpCol.b;
    }
  }
  for (let iy = 0; iy < hSegs; iy++) {
    for (let ix = 0; ix < radSegs; ix++) {
      const a = iy * (radSegs + 1) + ix;
      const b = a + 1;
      const c = a + (radSegs + 1);
      const d = c + 1;
      cIdx.push(a, c, b, b, c, d);
    }
  }
  crownGeo.setAttribute("position", new THREE.BufferAttribute(cPos, 3));
  crownGeo.setAttribute("color", new THREE.BufferAttribute(cCol, 3));
  crownGeo.setIndex(cIdx);
  crownGeo.computeVertexNormals();

  const crownMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.14,
    metalness: 0.04,
    emissive: "#5ec8f2",
    emissiveIntensity: 0.24,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const crownMesh = new THREE.Mesh(crownGeo, crownMat);
  group.add(crownMesh);

  // 2. Slender central liquid Worthington jet spurt (tapered organic water column!)
  const jetPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const v = i / 16;
    const rad =
      v < 0.85
        ? 0.48 * Math.pow(1 - v * 0.78, 1.3) + 0.08 * Math.sin(v * Math.PI * 3)
        : THREE.MathUtils.lerp(0.16, 0.02, (v - 0.85) / 0.15);
    jetPts.push(new THREE.Vector2(Math.max(0.015, rad), v * 3.85));
  }
  const jetGeo = new THREE.LatheGeometry(jetPts, 20);
  const jetMat = new THREE.MeshStandardMaterial({
    color: "#dff7ff",
    emissive: "#9be6ff",
    emissiveIntensity: 0.32,
    roughness: 0.18,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const jetMesh = new THREE.Mesh(jetGeo, jetMat);
  group.add(jetMesh);

  // 3. 16 razor-tapered curved liquid arcs fanning gracefully outward (fat liquid base -> fine pointed spray tip!)
  const arcMatA = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    emissive: "#b8edff",
    emissiveIntensity: 0.34,
    roughness: 0.2,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const arcMatB = new THREE.MeshStandardMaterial({
    color: "#9ae3ff",
    emissive: "#5cc8f2",
    emissiveIntensity: 0.28,
    roughness: 0.16,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  function makeLiquidTendril(out: number, peakH: number, baseW: number): THREE.BufferGeometry {
    const n = 18;
    const positions = new Float32Array((n + 1) * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = 0.42 + out * u;
      const y = Math.sin(u * Math.PI * 0.88) * peakH - u * u * 0.22;
      // Wide liquid blade at base tapering cleanly to a sharp needle tip!
      const halfW = baseW * Math.pow(1 - u, 1.45);
      const tiltZ = Math.sin(u * Math.PI) * 0.08;
      positions[i * 6 + 0] = x;
      positions[i * 6 + 1] = y + halfW * 0.35;
      positions[i * 6 + 2] = halfW + tiltZ;
      positions[i * 6 + 3] = x;
      positions[i * 6 + 4] = y - halfW * 0.35;
      positions[i * 6 + 5] = -halfW + tiltZ;
      if (i < n) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }

  const tendrils: {mesh: THREE.Mesh; heightBias: number; outBias: number}[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (i % 3) * 0.08;
    const h = 2.15 + (i % 4) * 0.58;
    const out = 1.65 + (i % 3) * 0.45;
    const geo = makeLiquidTendril(out, h, 0.26 - (i % 2) * 0.06);
    const m = new THREE.Mesh(geo, i % 3 === 0 ? arcMatB : arcMatA);
    m.rotation.y = a;
    group.add(m);
    tendrils.push({mesh: m, heightBias: 0.88 + (i % 3) * 0.12, outBias: 0.92 + (i % 4) * 0.06});
  }

  // 4. 44 crisp fine teardrop spray droplets arcing outward (elongated along velocity, NOT oversized balls!)
  const dropGeo = new THREE.SphereGeometry(1, 8, 6);
  const dropMat = new THREE.MeshBasicMaterial({color: "#f4fcff", transparent: true, opacity: 0.92, depthWrite: false});
  const drops: {mesh: THREE.Mesh; vx: number; vy: number; vz: number; r: number}[] = [];
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2 + (i % 7) * 0.19;
    const spd = 2.2 + (i % 7) * 0.72;
    const vy = 6.4 + (i % 6) * 1.65;
    const r = 0.048 + (i % 4) * 0.022;
    const m = new THREE.Mesh(dropGeo, dropMat);
    group.add(m);
    drops.push({mesh: m, vx: Math.cos(a) * spd, vy, vz: Math.sin(a) * spd, r});
  }

  // 5. 4 crisp thin concentric foam ripple rings on the ocean surface
  const rings: {mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; delay: number; speed: number}[] = [];
  for (let i = 0; i < 4; i++) {
    const inner = i === 0 ? 0.84 : 0.90;
    const rGeo = new THREE.RingGeometry(inner, 1.0, 48);
    rGeo.rotateX(-Math.PI / 2);
    const pos = rGeo.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < pos.count; k++) {
      const px = pos.getX(k);
      const pz = pos.getZ(k);
      const ang = Math.atan2(pz, px);
      const wave = 1 + 0.05 * Math.sin(ang * 9 + i * 1.7);
      pos.setX(k, px * wave);
      pos.setZ(k, pz * wave);
    }
    const rMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? "#ffffff" : "#c6f0ff",
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(rGeo, rMat);
    ring.position.y = 0.07 + i * 0.012;
    group.add(ring);
    rings.push({mesh: ring, mat: rMat, delay: i * 0.065, speed: 9.2 - i * 1.1});
  }

  // Delicate white foam splash collar right on the water surface
  const collarGeo = new THREE.RingGeometry(0.18, 0.95, 36);
  collarGeo.rotateX(-Math.PI / 2);
  const collarMat = new THREE.MeshBasicMaterial({
    color: "#ffffff",
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.y = 0.06;
  group.add(collar);

  markNoInk(group);

  const velVec = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);

  const tick = (age: number) => {
    group.visible = age >= 0 && age < 2.2;
    if (!group.visible) return;

    const rise = 1 - Math.pow(1 - Math.min(1, age / 0.24), 2.5);
    const jetRise = 1 - Math.pow(1 - Math.min(1, Math.max(0, age - 0.03) / 0.28), 2.2);
    const spread = 0.52 + age * 1.65;
    const fall = Math.max(0.08, 1 - Math.max(0, age - 0.36) / 0.85);

    crownMesh.scale.set(spread * 1.05, rise * fall * 1.18, spread * 1.05);
    crownMat.opacity = Math.max(0, 0.88 * fall);

    jetMesh.scale.set(0.85 + age * 0.45, jetRise * fall * 1.12, 0.85 + age * 0.45);
    jetMat.opacity = Math.max(0, 0.90 * fall);

    collar.scale.setScalar(0.85 + age * 2.8);
    collarMat.opacity = Math.max(0, 0.75 * (1 - age * 0.95));

    tendrils.forEach((p) => {
      p.mesh.scale.set(spread * p.outBias, rise * fall * p.heightBias * 1.15, spread * p.outBias);
    });

    for (const d of drops) {
      const y = d.vy * age - 6.8 * age * age;
      const curVy = d.vy - 13.6 * age;
      d.mesh.position.set(d.vx * age, Math.max(-0.4, y), d.vz * age);
      // Elongate droplet gracefully along its ballistic flight vector!
      velVec.set(d.vx, curVy, d.vz);
      if (velVec.lengthSq() > 0.01) {
        velVec.normalize();
        d.mesh.quaternion.setFromUnitVectors(upAxis, velVec);
      }
      const s = d.r * Math.max(0.01, 1 - age * 0.65);
      d.mesh.scale.set(s * 0.85, s * 2.35, s * 0.85);
      d.mesh.visible = y > -0.1;
    }

    for (const r of rings) {
      const t = age - r.delay;
      if (t < 0) {
        r.mesh.visible = false;
      } else {
        r.mesh.visible = true;
        const rad = 0.78 + t * r.speed;
        r.mesh.scale.setScalar(rad);
        r.mat.opacity = Math.max(0, (1 - t / 1.05) * 0.90);
      }
    }
  };

  return {group, tick};
}
