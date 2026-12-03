// Real sculpted 3D hair, hats, and accessories for Character3D (with matching inverted-hull ink outlines).
// Mounted in headGroup local space where head sphere has radius R = 0.27 scaled [1.0, 0.94, 0.96].
import * as THREE from "three";
import { NOINK } from "../../../templates/bridge/ink";
import { addInkedMesh, makeToon3D } from "./shader";

export type HairStyle = "none" | "tuft" | "curly" | "parted" | "bob" | "bun" | "spiky";
export type HatStyle =
  | "none"
  | "police_cap"
  | "bowler"
  | "fedora"
  | "chef_toque"
  | "baseball_cap"
  | "beanie"
  | "tophat"
  | "hardhat"
  | "headlamp";

export type AccessoryKind = "none" | "aviators" | "round_glasses" | "bowtie" | "bowtie_dots" | "cigar";

export type HeadgearSpec = {
  hair?: HairStyle;
  hairColor?: string;
  hairClip?: string;
  hat?: HatStyle;
  hatColor?: string;
  hatBand?: string;
  accessories?: AccessoryKind[];
  bowtieColor?: string;
};

const R = 0.248;

/** Add matte low-profile bold-inked 3D hair onto the stick-figure headGroup (zero plastic toy shine!). */
export function buildHair(parent: THREE.Object3D, style: HairStyle, color = "#5a3928", hairClip?: string) {
  if (style === "none") return;
  const g = new THREE.Group();
  parent.add(g);
  const mat = makeToon3D({ color, specular: 0.0, rim: 0.25 });

  if (style === "tuft") {
    // Low-profile hugging crown + soft combed top tuft (Space Flush "New Guy" vibe!)
    const cap = new THREE.SphereGeometry(R * 1.025, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.36);
    cap.scale(1.0, 0.93, 0.94);
    addInkedMesh(g, cap, mat, 7.2);

    const puffs: [number, number, number, number, number, number, number][] = [
      [0.0,   0.205, 0.07, 0.11, 0.055, 0.09, -0.20],
      [-0.085, 0.195, 0.05, 0.08, 0.048, 0.075, -0.12],
      [0.085,  0.195, 0.05, 0.08, 0.048, 0.075, -0.12],
    ];
    for (const [x, y, z, sx, sy, sz, rx] of puffs) {
      const s = new THREE.SphereGeometry(1, 16, 12);
      s.scale(sx, sy, sz);
      s.rotateX(rx);
      s.translate(x, y, z);
      addInkedMesh(g, s, mat, 6.8);
    }
  } else if (style === "curly") {
    // Bold outlined matte curl cloud sitting snugly on the crown (Pink Prison inmate vibe!)
    const curls: [number, number, number, number][] = [
      [0.0, 0.215, 0.07, 0.095], [-0.095, 0.20, 0.06, 0.088], [0.095, 0.20, 0.06, 0.088],
      [-0.16, 0.15, 0.02, 0.082], [0.16, 0.15, 0.02, 0.082],
      [-0.11, 0.215, -0.04, 0.088], [0.0, 0.23, -0.03, 0.095], [0.11, 0.215, -0.04, 0.088],
      [-0.15, 0.12, -0.09, 0.082], [0.0, 0.16, -0.12, 0.092], [0.15, 0.12, -0.09, 0.082],
    ];
    for (const [x, y, z, r] of curls) {
      const s = new THREE.SphereGeometry(r, 16, 12);
      s.translate(x, y, z);
      addInkedMesh(g, s, mat, 6.8);
    }
  } else if (style === "parted") {
    // Sleek flush skull-hugging parted hair (Pink Prison scientist vibe — zero Lego helmet lump!)
    const cap = new THREE.SphereGeometry(R * 1.022, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.36);
    cap.scale(1.0, 0.93, 0.94);
    cap.rotateX(-0.14);
    cap.rotateZ(-0.08);
    addInkedMesh(g, cap, mat, 7.6);
  } else if (style === "bob") {
    // Sleek matte bob hugging crown & cheeks with bold ink silhouette
    const cap = new THREE.SphereGeometry(R * 1.032, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.44);
    cap.scale(1.01, 0.93, 0.95);
    cap.rotateX(-0.20);
    addInkedMesh(g, cap, mat, 7.8);
    for (const side of [-1, 1]) {
      const lock = new THREE.CapsuleGeometry(0.054, 0.16, 8, 14);
      lock.rotateZ(side * 0.15);
      lock.translate(side * 0.205, -0.015, -0.035);
      addInkedMesh(g, lock, mat, 7.0);
    }
    const back = new THREE.SphereGeometry(R * 1.028, 22, 16, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.35, Math.PI * 0.50);
    back.rotateY(Math.PI);
    back.scale(1.02, 0.98, 0.93);
    addInkedMesh(g, back, mat, 7.4);
    if (hairClip) {
      const clip = new THREE.BoxGeometry(0.075, 0.020, 0.022);
      clip.rotateZ(-0.30);
      clip.translate(0.125, 0.145, 0.19);
      addInkedMesh(g, clip, makeToon3D({ color: hairClip, specular: 0.4, shininess: 38 }), 3.6);
    }
  } else if (style === "bun") {
    const cap = new THREE.SphereGeometry(R * 1.025, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.42);
    cap.scale(1.0, 0.93, 0.94);
    cap.rotateX(-0.18);
    addInkedMesh(g, cap, mat, 7.6);
    const bun = new THREE.SphereGeometry(0.09, 18, 14);
    bun.scale(1.0, 0.88, 1.0);
    bun.translate(0, 0.275, -0.04);
    addInkedMesh(g, bun, mat, 7.2);
    const tie = new THREE.TorusGeometry(0.065, 0.016, 10, 20);
    tie.rotateX(Math.PI / 2);
    tie.translate(0, 0.225, -0.035);
    addInkedMesh(g, tie, makeToon3D({ color: "#e85a68" }), 3.8);
  } else if (style === "spiky") {
    // Sleek matte crown + crisp tousled spikes hugging the top (no shiny acorn bowl!)
    const cap = new THREE.SphereGeometry(R * 1.024, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.34);
    cap.scale(1.0, 0.93, 0.94);
    addInkedMesh(g, cap, mat, 7.4);
    for (let i = 0; i < 5; i++) {
      const a = (i - 2.0) * 0.36;
      const cone = new THREE.ConeGeometry(0.052, 0.125, 10);
      cone.rotateZ(-a * 0.90);
      cone.rotateX(-0.22);
      cone.translate(Math.sin(a) * 0.135, 0.215, 0.045 - Math.abs(a) * 0.04);
      addInkedMesh(g, cone, mat, 6.4);
    }
  }
}

/** Add bold-inked low-sitting 3D hats onto headGroup (scaled cleanly to R = 0.248). */
export function buildHat(parent: THREE.Object3D, style: HatStyle, color = "#25314a", bandColor = "#f0c84b") {
  if (style === "none") return;
  const g = new THREE.Group();
  parent.add(g);

  if (style === "police_cap") {
    const crownPts = [
      new THREE.Vector2(0.222, 0.0),
      new THREE.Vector2(0.232, 0.048),
      new THREE.Vector2(0.272, 0.118),
      new THREE.Vector2(0.235, 0.154),
      new THREE.Vector2(0.07, 0.172),
      new THREE.Vector2(0.0, 0.175),
    ];
    const crown = new THREE.LatheGeometry(crownPts, 28);
    crown.scale(1.01, 1.0, 1.02);
    crown.rotateX(-0.12);
    crown.translate(0, 0.135, -0.01);
    addInkedMesh(g, crown, makeToon3D({ color, specular: 0.05 }), 8.2);

    const visor = new THREE.CylinderGeometry(0.235, 0.252, 0.022, 22, 1, false, -Math.PI * 0.36, Math.PI * 0.72);
    visor.scale(1.0, 1.0, 1.22);
    visor.rotateX(0.18);
    visor.translate(0, 0.138, 0.068);
    addInkedMesh(g, visor, makeToon3D({ color: "#1c1f29", specular: 0.65, shininess: 48 }), 6.8);

    const band = new THREE.CylinderGeometry(0.228, 0.224, 0.038, 26);
    band.rotateX(-0.12);
    band.translate(0, 0.155, -0.005);
    addInkedMesh(g, band, makeToon3D({ color: "#191c26", specular: 0.15 }), 5.2);

    const badge = new THREE.OctahedronGeometry(0.036, 0);
    badge.scale(1.0, 1.1, 0.35);
    badge.translate(0, 0.205, 0.238);
    addInkedMesh(g, badge, makeToon3D({ color: bandColor, specular: 0.75, shininess: 50 }), 3.8);
  } else if (style === "bowler") {
    const brim = new THREE.TorusGeometry(0.250, 0.036, 12, 32);
    brim.scale(1.02, 1.04, 0.42);
    brim.rotateX(Math.PI / 2 - 0.08);
    brim.translate(0, 0.148, 0.0);
    addInkedMesh(g, brim, makeToon3D({ color, specular: 0.14, shininess: 26 }), 8.2);

    const dome = new THREE.SphereGeometry(0.218, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.54);
    dome.scale(1.0, 0.96, 0.98);
    dome.rotateX(-0.08);
    dome.translate(0, 0.142, 0.0);
    addInkedMesh(g, dome, makeToon3D({ color, specular: 0.18, shininess: 28 }), 8.4);

    const ribbon = new THREE.CylinderGeometry(0.216, 0.220, 0.042, 26);
    ribbon.rotateX(-0.08);
    ribbon.translate(0, 0.172, 0.0);
    addInkedMesh(g, ribbon, makeToon3D({ color: bandColor }), 4.6);
  } else if (style === "fedora") {
    const brim = new THREE.CylinderGeometry(0.31, 0.32, 0.020, 30);
    brim.scale(0.95, 1.0, 1.06);
    brim.rotateX(-0.06);
    brim.translate(0, 0.155, 0.01);
    addInkedMesh(g, brim, makeToon3D({ color, specular: 0.08 }), 8.0);

    const crown = new THREE.CylinderGeometry(0.17, 0.215, 0.16, 26);
    crown.scale(0.96, 1.0, 1.04);
    crown.rotateX(-0.06);
    crown.translate(0, 0.23, 0.0);
    addInkedMesh(g, crown, makeToon3D({ color, specular: 0.08 }), 8.0);

    const ribbon = new THREE.CylinderGeometry(0.208, 0.216, 0.040, 26);
    ribbon.scale(0.97, 1.0, 1.05);
    ribbon.rotateX(-0.06);
    ribbon.translate(0, 0.18, 0.0);
    addInkedMesh(g, ribbon, makeToon3D({ color: bandColor }), 4.4);
  } else if (style === "chef_toque") {
    const base = new THREE.CylinderGeometry(0.225, 0.218, 0.16, 26);
    base.translate(0, 0.21, 0);
    addInkedMesh(g, base, makeToon3D({ color: "#faf9f6", isHead: true }), 8.0);
    const puffs: [number, number, number, number][] = [
      [0, 0.37, 0, 0.17], [-0.115, 0.34, 0.07, 0.125], [0.115, 0.34, 0.07, 0.125],
      [-0.115, 0.34, -0.08, 0.125], [0.115, 0.34, -0.08, 0.125], [0, 0.35, 0.115, 0.125],
    ];
    for (const [x, y, z, r] of puffs) {
      const s = new THREE.SphereGeometry(r, 18, 14);
      s.translate(x, y, z);
      addInkedMesh(g, s, makeToon3D({ color: "#ffffff", isHead: true }), 7.4);
    }
  } else if (style === "baseball_cap") {
    const dome = new THREE.SphereGeometry(R * 1.032, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.42);
    dome.scale(1.0, 0.94, 0.95);
    dome.rotateX(-0.12);
    addInkedMesh(g, dome, makeToon3D({ color, specular: 0.0 }), 8.2);

    const bill = new THREE.CylinderGeometry(0.215, 0.225, 0.022, 20, 1, false, -Math.PI * 0.34, Math.PI * 0.68);
    bill.scale(0.95, 1.0, 1.32);
    bill.rotateX(0.08);
    bill.translate(0, 0.105, 0.085);
    addInkedMesh(g, bill, makeToon3D({ color: bandColor, specular: 0.0 }), 7.6);

    const btn = new THREE.SphereGeometry(0.024, 12, 10);
    btn.translate(0, 0.238, -0.025);
    addInkedMesh(g, btn, makeToon3D({ color: bandColor, specular: 0.0 }), 4.6);
  } else if (style === "beanie") {
    const dome = new THREE.SphereGeometry(R * 1.04, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.46);
    dome.scale(1.0, 1.0, 0.95);
    dome.rotateX(-0.14);
    dome.translate(0, 0.015, 0);
    addInkedMesh(g, dome, makeToon3D({ color }), 8.2);
    const cuff = new THREE.TorusGeometry(0.234, 0.038, 12, 28);
    cuff.rotateX(Math.PI / 2 - 0.14);
    cuff.translate(0, 0.118, 0.0);
    addInkedMesh(g, cuff, makeToon3D({ color: bandColor }), 7.4);
  } else if (style === "tophat") {
    const brim = new THREE.CylinderGeometry(0.30, 0.30, 0.022, 30);
    brim.translate(0, 0.155, 0);
    addInkedMesh(g, brim, makeToon3D({ color, specular: 0.18, shininess: 28 }), 8.0);
    const body = new THREE.CylinderGeometry(0.20, 0.175, 0.30, 28);
    body.translate(0, 0.305, 0);
    addInkedMesh(g, body, makeToon3D({ color, specular: 0.18, shininess: 28 }), 8.2);
    const band = new THREE.CylinderGeometry(0.182, 0.179, 0.048, 28);
    band.translate(0, 0.19, 0);
    addInkedMesh(g, band, makeToon3D({ color: bandColor }), 4.6);
  } else if (style === "hardhat") {
    const dome = new THREE.SphereGeometry(R * 1.055, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.45);
    dome.translate(0, 0.015, 0);
    addInkedMesh(g, dome, makeToon3D({ color, specular: 0.45, shininess: 42 }), 8.2);
    const ridge = new THREE.BoxGeometry(0.052, 0.052, 0.38);
    ridge.translate(0, 0.255, 0);
    addInkedMesh(g, ridge, makeToon3D({ color, specular: 0.45, shininess: 42 }), 6.2);
    const brim = new THREE.CylinderGeometry(0.265, 0.278, 0.022, 28);
    brim.scale(1.0, 1.0, 1.10);
    brim.translate(0, 0.098, 0.025);
    addInkedMesh(g, brim, makeToon3D({ color, specular: 0.4 }), 7.4);
  } else if (style === "headlamp") {
    const strap = new THREE.TorusGeometry(R * 1.01, 0.020, 10, 32);
    strap.scale(1.0, 0.94, 0.94);
    strap.rotateX(Math.PI / 2);
    strap.translate(0, 0.098, 0);
    addInkedMesh(g, strap, makeToon3D({ color: "#272b38" }), 5.2);

    const housing = new THREE.CylinderGeometry(0.050, 0.056, 0.054, 18);
    housing.rotateX(Math.PI / 2);
    housing.translate(0, 0.102, R * 0.96);
    addInkedMesh(g, housing, makeToon3D({ color: "#3d4659", specular: 0.4 }), 5.2);

    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.042, 18),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.8, 1.8) }),
    );
    lens.position.set(0, 0.102, R * 0.96 + 0.030);
    lens.layers.set(NOINK);
    g.add(lens);
  }
}

/** Add 3D accessories (aviators, round glasses, bow tie, cigar). */
export function buildAccessories(
  headGroup: THREE.Object3D,
  torsoGroup: THREE.Object3D,
  list: AccessoryKind[] = [],
  bowtieColor = "#d93b48",
) {
  for (const kind of list) {
    if (kind === "aviators") {
      // Sleek gold frames + glossy dark teardrop lenses with crisp white shine diagonal!
      const g = new THREE.Group();
      g.position.set(0, 0.015, R * 0.925);
      headGroup.add(g);
      const gold = makeToon3D({ color: "#f2ca52", specular: 0.85, shininess: 60 });
      const lensMat = makeToon3D({ color: "#192238", specular: 0.95, shininess: 70 });
      const glintMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
      for (const [by, len] of [[0.030, 0.115], [0.014, 0.04]]) {
        const bar = new THREE.CylinderGeometry(0.004, 0.004, len, 8);
        bar.rotateZ(Math.PI / 2);
        bar.translate(0, by, 0.008);
        addInkedMesh(g, bar, gold, 1.8);
      }
      for (const s of [-1, 1]) {
        const lens = new THREE.CylinderGeometry(0.048, 0.043, 0.012, 20);
        lens.scale(1.12, 1.0, 0.94);
        lens.rotateX(Math.PI / 2);
        lens.rotateY(s * -0.18);
        lens.translate(s * 0.056, 0, 0.004);
        addInkedMesh(g, lens, lensMat, 3.8);
        const glint = new THREE.Mesh(new THREE.PlaneGeometry(0.010, 0.042), glintMat);
        glint.position.set(s * 0.056 - 0.013, 0.006, 0.014);
        glint.rotation.set(0, s * -0.18, -0.42);
        glint.layers.set(NOINK);
        g.add(glint);
      }
    } else if (kind === "round_glasses") {
      const g = new THREE.Group();
      g.position.set(0, 0.005, R * 0.935);
      headGroup.add(g);
      const frame = makeToon3D({ color: "#201528", specular: 0.0 });
      for (const s of [-1, 1]) {
        const ring = new THREE.TorusGeometry(0.046, 0.008, 10, 22);
        ring.rotateY(s * -0.16);
        ring.translate(s * 0.050, 0, 0.005);
        addInkedMesh(g, ring, frame, 2.2);
      }
      const bridge = new THREE.CylinderGeometry(0.006, 0.006, 0.025, 8);
      bridge.rotateZ(Math.PI / 2);
      bridge.translate(0, 0.004, 0.010);
      addInkedMesh(g, bridge, frame, 2.0);
    } else if (kind === "bowtie" || kind === "bowtie_dots") {
      // Bold cartoon bow tie nestled cleanly right under the chin on the slim pill collar!
      const g = new THREE.Group();
      g.position.set(0, 0.46, 0.115);
      torsoGroup.add(g);
      let mat: THREE.Material;
      if (kind === "bowtie_dots") {
        const cv = document.createElement("canvas");
        cv.width = 128; cv.height = 128;
        const ctx = cv.getContext("2d")!;
        ctx.fillStyle = bowtieColor; ctx.fillRect(0, 0, 128, 128);
        ctx.fillStyle = "#ffffff";
        for (let y = 16; y < 128; y += 32) {
          for (let x = 16; x < 128; x += 32) {
            ctx.beginPath(); ctx.arc(x + ((y / 32) % 2) * 16, y, 7.5, 0, Math.PI * 2); ctx.fill();
          }
        }
        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        mat = makeToon3D({ map: tex, specular: 0.0 });
      } else {
        mat = makeToon3D({ color: bowtieColor, specular: 0.0 });
      }
      for (const s of [-1, 1]) {
        const wing = new THREE.ConeGeometry(0.052, 0.088, 14);
        wing.scale(0.55, 1.0, 0.55);
        wing.rotateZ(s * Math.PI / 2);
        wing.translate(s * 0.048, 0, 0);
        addInkedMesh(g, wing, mat, 5.2);
      }
      const knot = new THREE.SphereGeometry(0.026, 12, 10);
      addInkedMesh(g, knot, mat, 4.8);
    } else if (kind === "cigar") {
      const cigar = new THREE.CylinderGeometry(0.013, 0.010, 0.115, 12);
      cigar.rotateX(Math.PI / 2 - 0.15);
      cigar.rotateY(0.32);
      cigar.translate(0.062, -0.068, R * 0.99);
      addInkedMesh(headGroup, cigar, makeToon3D({ color: "#e8dec2" }), 4.0);
      const tip = new THREE.Mesh(
        new THREE.SphereGeometry(0.012, 10, 8),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.85, 0.25) }),
      );
      tip.position.set(0.080, -0.078, R * 0.99 + 0.056);
      tip.layers.set(NOINK);
      headGroup.add(tip);
    }
  }
}
