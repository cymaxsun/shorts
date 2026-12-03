// Deterministic 3D-space 2D Cartoon VFX & Particle Sprites (Rick's Clips hand-inked comic effects).
// Everything lives on layer NOINK so world InkPass never outlines sprite rectangles, and every emitter
// is a pure function of time/frame for 100% deterministic Remotion rendering & scrubbing.
import * as THREE from "three";
import { NOINK } from "../../../templates/bridge/ink";
import { ctex } from "../../../templates/bridge/paint";

const INK = "#221526";
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

export type ComicPopKind = "bang" | "question" | "anger" | "sparkle" | "bulb" | "dollar" | "sweat";

function popTexture(kind: ComicPopKind): THREE.CanvasTexture {
  return ctex(`vfx_pop_${kind}`, 256, 256, (g) => {
    g.lineCap = "round";
    g.lineJoin = "round";
    if (kind === "bang") {
      // Bold red/yellow comic "!"
      g.fillStyle = "#ff443a"; g.strokeStyle = INK; g.lineWidth = 14;
      g.beginPath();
      g.moveTo(108, 28); g.lineTo(148, 28); g.lineTo(140, 158); g.lineTo(116, 158); g.closePath();
      g.fill(); g.stroke();
      g.beginPath(); g.arc(128, 206, 22, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = "rgba(255,255,255,0.45)";
      g.fillRect(118, 42, 9, 88);
    } else if (kind === "question") {
      g.font = "900 205px Arial, sans-serif";
      g.textAlign = "center"; g.textBaseline = "middle";
      g.strokeStyle = INK; g.lineWidth = 22; g.strokeText("?", 128, 138);
      g.fillStyle = "#ffd644"; g.fillText("?", 128, 138);
    } else if (kind === "anger") {
      // Iconic 4-corner pulsing red comic anger vein mark
      g.strokeStyle = INK; g.lineWidth = 24;
      for (let i = 0; i < 4; i++) {
        g.save(); g.translate(128, 128); g.rotate((i * Math.PI) / 2);
        g.beginPath(); g.moveTo(22, -74); g.quadraticCurveTo(22, -22, 74, -22); g.stroke();
        g.restore();
      }
      g.strokeStyle = "#e62e3d"; g.lineWidth = 12;
      for (let i = 0; i < 4; i++) {
        g.save(); g.translate(128, 128); g.rotate((i * Math.PI) / 2);
        g.beginPath(); g.moveTo(22, -74); g.quadraticCurveTo(22, -22, 74, -22); g.stroke();
        g.restore();
      }
    } else if (kind === "sparkle") {
      // Crisp 4-point cartoon reveal star
      g.fillStyle = "#fff288"; g.strokeStyle = INK; g.lineWidth = 11;
      g.beginPath();
      g.moveTo(128, 18); g.quadraticCurveTo(132, 124, 238, 128);
      g.quadraticCurveTo(132, 132, 128, 238); g.quadraticCurveTo(124, 132, 18, 128);
      g.quadraticCurveTo(124, 124, 128, 18); g.closePath();
      g.fill(); g.stroke();
      g.fillStyle = "#ffffff";
      g.beginPath(); g.arc(128, 128, 22, 0, Math.PI * 2); g.fill();
    } else if (kind === "bulb") {
      // Radiant glowing idea lightbulb
      g.strokeStyle = "#ffd644"; g.lineWidth = 12;
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI * 0.9 + (i / 6) * Math.PI * 0.8;
        g.beginPath(); g.moveTo(128 + Math.cos(a) * 84, 114 + Math.sin(a) * 84);
        g.lineTo(128 + Math.cos(a) * 112, 114 + Math.sin(a) * 112); g.stroke();
      }
      g.fillStyle = "#fff278"; g.strokeStyle = INK; g.lineWidth = 12;
      g.beginPath(); g.arc(128, 114, 58, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = "#94a3b8";
      g.beginPath(); g.roundRect(102, 168, 52, 34, 8); g.fill(); g.stroke();
    } else if (kind === "dollar") {
      // Green cartoon dollar bill
      g.save(); g.translate(128, 128); g.rotate(-0.14);
      g.fillStyle = "#6cc768"; g.strokeStyle = INK; g.lineWidth = 12;
      g.beginPath(); g.roundRect(-94, -52, 188, 104, 12); g.fill(); g.stroke();
      g.strokeStyle = "#3a7d3e"; g.lineWidth = 6; g.strokeRect(-76, -36, 152, 72);
      g.fillStyle = "#2b5e2e"; g.font = "900 68px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("$", 0, 5);
      g.restore();
    } else {
      // Comic blue sweat drop
      g.fillStyle = "#7dd3fc"; g.strokeStyle = INK; g.lineWidth = 13;
      g.beginPath();
      g.moveTo(128, 28);
      g.bezierCurveTo(192, 118, 194, 218, 128, 218);
      g.bezierCurveTo(62, 218, 64, 118, 128, 28);
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#ffffff";
      g.beginPath(); g.ellipse(104, 146, 11, 24, -0.25, 0, Math.PI * 2); g.fill();
    }
  });
}

/** Springy 4-frame pop-in scale curve (0 -> 1.22 -> 0.95 -> 1.0) with crisp tail fade. */
export function popScaleAt(ageSec: number, durSec: number): { scale: number; opacity: number } {
  if (ageSec < 0 || ageSec > durSec) return { scale: 0, opacity: 0 };
  let scale = 1;
  if (ageSec < 0.14) {
    const t = ageSec / 0.14;
    scale = t < 0.65 ? (t / 0.65) * 1.22 : 1.22 - ((t - 0.65) / 0.35) * 0.22;
  } else if (durSec - ageSec < 0.12) {
    scale = Math.max(0.01, (durSec - ageSec) / 0.12);
  }
  const opacity = durSec - ageSec < 0.10 ? Math.max(0, (durSec - ageSec) / 0.10) : 1;
  return { scale, opacity };
}

/** 3D-positioned 2D cartoon comic pop icon (`!`, `?`, anger vein, sparkle, bulb, dollar, sweat). */
export class ComicPop {
  public readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly baseSize: number;

  constructor(parent: THREE.Object3D, kind: ComicPopKind, size = 0.34) {
    this.baseSize = size;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ map: popTexture(kind), transparent: false, alphaTest: 0.5, depthWrite: true, side: THREE.DoubleSide }),
    );
    this.mesh.layers.set(NOINK);
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }

  update(cam: THREE.PerspectiveCamera, at: [number, number, number], ageSec: number, durSec = 0.85, bob = true) {
    const { scale, opacity } = popScaleAt(ageSec, durSec);
    if (scale <= 0.01 || opacity <= 0.01) {
      this.mesh.visible = false;
      return;
    }
    this.mesh.visible = true;
    const dy = bob ? Math.sin(ageSec * 14) * 0.03 * this.baseSize : 0;
    this.mesh.position.set(at[0], at[1] + dy, at[2]);
    this.mesh.quaternion.copy(cam.quaternion);
    this.mesh.scale.setScalar(scale);
  }
}

export type ParticleStyle = "steam" | "splash" | "sparkle" | "bills" | "dust";

function particleTex(style: ParticleStyle): THREE.CanvasTexture {
  if (style === "bills") return popTexture("dollar");
  if (style === "sparkle") return popTexture("sparkle");
  return ctex(`vfx_pt_${style}`, 128, 128, (g) => {
    if (style === "splash") {
      g.fillStyle = "#8ce0ff"; g.strokeStyle = INK; g.lineWidth = 8;
      g.beginPath(); g.arc(64, 64, 42, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(48, 48, 12, 0, Math.PI * 2); g.fill();
    } else {
      // Soft comic steam / dust cloud puff with subtle plum outline
      const col = style === "steam" ? "rgba(255,255,255,0.92)" : "#e8dcc4";
      g.fillStyle = col; g.strokeStyle = style === "steam" ? "rgba(34,21,38,0.28)" : INK; g.lineWidth = 7;
      for (const [x, y, r] of [[64, 64, 34], [44, 70, 22], [84, 70, 22], [64, 48, 22]]) {
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
      g.beginPath(); g.arc(64, 64, 36, 0, Math.PI * 2); g.stroke();
    }
  });
}

/** Deterministic 3D comic particle burst/stream (steam, water splash, bills, sparkles, dust puffs). */
export class ComicParticles {
  private readonly sprites: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly style: ParticleStyle;
  private readonly seed: number;

  constructor(parent: THREE.Object3D, style: ParticleStyle, count = 10, size = 0.22, seed = 1) {
    this.style = style;
    this.seed = seed;
    const tex = particleTex(style);
    const geo = new THREE.PlaneGeometry(size, size);
    const solidCutout = style !== "steam";
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        map: tex,
        transparent: !solidCutout,
        alphaTest: solidCutout ? 0.5 : 0,
        depthWrite: solidCutout,
        side: THREE.DoubleSide,
      }));
      m.layers.set(NOINK);
      m.renderOrder = 5;
      m.visible = false;
      parent.add(m);
      this.sprites.push(m);
    }
  }

  /** Continuous rising loop (steam, ambient sparkles) OR one-shot burst (splash, bills, dust). */
  update(
    cam: THREE.PerspectiveCamera,
    origin: [number, number, number],
    ageSec: number,
    opts: { loop?: boolean; life?: number; spread?: number; rise?: number; gravity?: number } = {},
  ) {
    const loop = opts.loop ?? (this.style === "steam");
    const life = opts.life ?? (this.style === "steam" ? 1.4 : 0.9);
    const spread = opts.spread ?? 0.55;
    const rise = opts.rise ?? (this.style === "steam" ? 0.65 : 1.15);
    const grav = opts.gravity ?? (this.style === "steam" ? 0 : this.style === "bills" ? 0.85 : 2.8);

    this.sprites.forEach((m, i) => {
      const offset = loop ? hh(i, this.seed + 3) * life : hh(i, this.seed + 3) * 0.08;
      const localAge = loop ? ((ageSec + offset) % life + life) % life : ageSec - offset;
      if (localAge < 0 || localAge > life) {
        m.visible = false;
        return;
      }
      const u = localAge / life;
      const ang = hh(i, this.seed + 11) * Math.PI * 2;
      const spd = (0.45 + 0.55 * hh(i, this.seed + 17)) * spread;
      const vx = Math.cos(ang) * spd;
      const vz = Math.sin(ang) * spd * 0.5;
      const vy = (0.65 + 0.55 * hh(i, this.seed + 23)) * rise;

      const flutter = this.style === "bills" ? Math.sin(localAge * 9 + i) * 0.12 : 0;
      m.visible = true;
      m.position.set(
        origin[0] + vx * localAge + flutter,
        origin[1] + vy * localAge - 0.5 * grav * localAge * localAge,
        origin[2] + vz * localAge,
      );
      m.quaternion.copy(cam.quaternion);
      if (this.style === "bills" || this.style === "sparkle") {
        m.rotateZ((hh(i, this.seed + 29) - 0.5) * 4 * localAge);
      }
      const sc = this.style === "steam"
        ? 0.55 + u * 0.95
        : u < 0.14 ? (u / 0.14) * 1.1 : u > 0.72 ? Math.max(0.01, (1 - u) / 0.28) * 1.1 : 1.1;
      m.scale.setScalar(Math.max(0.02, sc));
      if (this.style === "steam") {
        m.material.opacity = u < 0.15 ? u / 0.15 : Math.max(0, 1 - (u - 0.55) / 0.45);
      }
    });
  }
}

/** Expanding cartoon impact shockwave ring in 3D space. */
export class ImpactRing {
  public readonly mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;

  constructor(parent: THREE.Object3D, color = "#fff088") {
    this.mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.89, 1.0, 40),
      new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.mesh.layers.set(NOINK);
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }

  update(cam: THREE.PerspectiveCamera, at: [number, number, number], ageSec: number, durSec = 0.28, maxRadius = 0.65) {
    if (ageSec < 0 || ageSec > durSec) {
      this.mesh.visible = false;
      return;
    }
    const u = ageSec / durSec;
    const ease = 1 - (1 - u) ** 3;
    this.mesh.visible = true;
    this.mesh.position.set(...at);
    this.mesh.quaternion.copy(cam.quaternion);
    this.mesh.scale.setScalar(0.12 + ease * maxRadius);
    this.mesh.material.opacity = (1 - u) * 0.92;
  }
}
