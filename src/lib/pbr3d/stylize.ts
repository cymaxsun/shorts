// Stylized-3D + Hybrid Ink toolkit: bridges real modeled 3D hero assets and PBR lighting
// with crisp illustrated readability (world outlines, painterly Canvas2D PBR textures,
// simplified stylized foliage/rocks, and clean material stylization).
import * as THREE from "three";
import {InkPass, NOINK, noInkFallback, type InkOptions} from "../../../templates/bridge/ink";

export {InkPass, NOINK, noInkFallback, type InkOptions};

export const HYBRID_INK_DEFAULTS: InkOptions = {
  color: "#1b1724",
  strength: 0.86,
  widthNear: 3.1,
  widthFar: 1.5,
  distNear: 5,
  distFar: 65,
  creaseScale: 0.64,
  depthLo: 0.014,
  depthHi: 0.036,
  angleLo: 38,
  angleHi: 55,
  concaveGain: 0.52,
  farOpacity: 0.62,
  fadeNear: 55,
  fadeFar: 170,
};

/** Create an InkPass tuned for the stylized-3D + 2D stick-figure hybrid aesthetic. */
export function createHybridInkPass(
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  options: InkOptions = {},
): InkPass {
  return new InkPass(scene, camera, {...HYBRID_INK_DEFAULTS, ...options});
}

/** Place an object subtree on the NOINK layer (distant terrain, sky, clouds, billboards). */
export function markNoInk<T extends THREE.Object3D>(obj: T): T {
  obj.traverse((child) => {
    child.layers.set(NOINK);
  });
  return obj;
}

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function adjustHex(hex: string, dl = 0, ds = 0): string {
  const c = new THREE.Color(hex);
  const hsl = {h: 0, s: 0, l: 0};
  c.getHSL(hsl);
  c.setHSL(hsl.h, THREE.MathUtils.clamp(hsl.s + ds, 0, 1), THREE.MathUtils.clamp(hsl.l + dl, 0, 1));
  return `#${c.getHexString()}`;
}

const SOFTENED_TEX_CACHE = new WeakMap<THREE.Texture, Map<string, THREE.CanvasTexture>>();

function softenAlbedoTexture(
  src: THREE.Texture,
  blurPx: number,
  saturate: number,
  brightness: number,
): THREE.Texture {
  const img = src.image as (CanvasImageSource & {width?: number; height?: number}) | undefined;
  if (!img || !img.width || !img.height || typeof document === "undefined") return src;
  const key = `${blurPx.toFixed(2)}|${saturate.toFixed(2)}|${brightness.toFixed(2)}`;
  let byKey = SOFTENED_TEX_CACHE.get(src);
  if (!byKey) {
    byKey = new Map();
    SOFTENED_TEX_CACHE.set(src, byKey);
  }
  const hit = byKey.get(key);
  if (hit) return hit;

  const w = Math.min(1024, img.width);
  const h = Math.min(1024, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return src;
  ctx.filter = `blur(${blurPx}px) saturate(${Math.round(saturate * 100)}%) brightness(${Math.round(brightness * 100)}%)`;
  ctx.drawImage(img, -2, -2, w + 4, h + 4);
  ctx.filter = "none";

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = src.flipY;
  tex.wrapS = src.wrapS;
  tex.wrapT = src.wrapT;
  tex.repeat.copy(src.repeat);
  tex.offset.copy(src.offset);
  tex.rotation = src.rotation;
  tex.center.copy(src.center);
  tex.anisotropy = Math.max(src.anisotropy, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  byKey.set(key, tex);
  return tex;
}

export type StylizeModelOpts = {
  /** Multiplier on existing normalMap strength (default 0.18 — removes gritty photo micro-bump). */
  normalFactor?: number;
  /** Gaussian blur px applied to photo albedo maps (default 1.3; 0 disables). */
  blurAlbedo?: number;
  /** Albedo saturation multiplier (default 1.12). */
  saturate?: number;
  /** Albedo brightness multiplier (default 1.04). */
  brightness?: number;
  /** Clamp roughness for non-metallic materials (default [0.68, 0.92]). */
  matteRoughness?: [number, number];
  /** Clamp roughness for metallic materials (default [0.24, 0.48]). */
  metalRoughness?: [number, number];
  /** Env-map intensity cap so speculars stay crisp & graphic (default 0.65). */
  envMapIntensity?: number;
  /** Put the entire model on NOINK (e.g. distant backdrop meshes). */
  noInk?: boolean;
  /** Material names to leave untouched (e.g. custom mirror or glass shaders). */
  skipNames?: readonly string[];
  /** Optional per-material override hook (e.g. light up windows or tweak tint by material name). */
  onMaterial?: (mat: THREE.MeshStandardMaterial, mesh: THREE.Mesh) => void;
};

/**
 * Shift an imported 3D `.glb`/`.gltf` hero asset from raw photo-PBR into the
 * Rick's Clips stylized-3D middle ground: preserves real 3D form, shadows, and
 * metallic speculars while softening gritty photo noise and unifying shading.
 */
export function stylizeModel<T extends THREE.Object3D>(root: T, opts: StylizeModelOpts = {}): T {
  const {
    normalFactor = 0.18,
    blurAlbedo = 1.3,
    saturate = 1.12,
    brightness = 1.04,
    matteRoughness = [0.68, 0.92],
    metalRoughness = [0.24, 0.48],
    envMapIntensity = 0.65,
    noInk = false,
    skipNames,
    onMaterial,
  } = opts;
  const skipSet = skipNames ? new Set(skipNames) : null;

  root.traverse((obj) => {
    if (noInk) obj.layers.set(NOINK);
    if (!(obj instanceof THREE.Mesh)) return;
    const process = (orig: THREE.Material): THREE.Material => {
      if (!(orig instanceof THREE.MeshStandardMaterial)) return orig;
      if (skipSet && skipSet.has(orig.name)) return orig;
      const mat = orig.clone();
      if (orig.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) {
        mat.onBeforeCompile = orig.onBeforeCompile;
        mat.customProgramCacheKey = orig.customProgramCacheKey;
      }
      if (mat.normalMap) {
        mat.normalScale.multiplyScalar(normalFactor);
      }
      if (mat.bumpMap) {
        mat.bumpScale *= normalFactor;
      }
      if (mat.map && blurAlbedo > 0) {
        mat.map = softenAlbedoTexture(mat.map, blurAlbedo, saturate, brightness);
      }
      const isMetal = mat.metalness >= 0.4;
      const [rLo, rHi] = isMetal ? metalRoughness : matteRoughness;
      if (mat.roughnessMap) {
        // Drop noisy photo roughness variation on matte architecture so shading stays silky.
        if (!isMetal) {
          mat.roughnessMap = null;
          mat.roughness = THREE.MathUtils.clamp(mat.roughness, rLo, rHi);
        } else {
          mat.roughness = THREE.MathUtils.clamp(mat.roughness, rLo, rHi);
        }
      } else {
        mat.roughness = THREE.MathUtils.clamp(mat.roughness, rLo, rHi);
      }
      mat.envMapIntensity = Math.min(mat.envMapIntensity ?? 1, isMetal ? envMapIntensity * 1.35 : envMapIntensity);
      onMaterial?.(mat, obj);
      mat.needsUpdate = true;
      return mat;
    };
    obj.material = Array.isArray(obj.material) ? obj.material.map(process) : process(obj.material);
  });

  return root;
}

// ---------------------------------------------------------------------------
// Stylized PBR Material Generators (Canvas2D graphic albedo + MeshStandardMaterial)
// ---------------------------------------------------------------------------

const CANVAS_TEX_CACHE = new Map<string, THREE.CanvasTexture>();

function makeCanvasTex(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, rand: () => number, w: number, h: number) => void,
  repeat: [number, number] = [1, 1],
): THREE.CanvasTexture {
  const baseKey = `${key}|${w}x${h}`;
  let base = CANVAS_TEX_CACHE.get(baseKey);
  if (!base) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    let hash = 2166136261;
    for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
    draw(ctx, seededRand(hash), w, h);
    base = new THREE.CanvasTexture(canvas);
    base.wrapS = THREE.RepeatWrapping;
    base.wrapT = THREE.RepeatWrapping;
    base.colorSpace = THREE.SRGBColorSpace;
    base.anisotropy = 8;
    CANVAS_TEX_CACHE.set(baseKey, base);
  }
  const tex = base.clone();
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.needsUpdate = true;
  return tex;
}

/** Illustrated wooden floorboards / table planks with clean ink seams and soft painterly grain. */
export function stylizedWoodPlankMat(opts: {
  key?: string;
  palette?: string[];
  seamColor?: string;
  repeat?: [number, number];
  roughness?: number;
  planks?: number;
} = {}): THREE.MeshStandardMaterial {
  const {
    key = "oak",
    palette = ["#c78b56", "#be804b", "#d19660", "#b67844"],
    seamColor = "#4e2d1b",
    repeat = [4, 4],
    roughness = 0.74,
    planks = 8,
  } = opts;
  const map = makeCanvasTex(
    `sty_wood_${key}_${palette.join("")}_${planks}`,
    512,
    512,
    (ctx, rand, w, h) => {
      const ph = h / planks;
      for (let i = 0; i < planks; i++) {
        const y = i * ph;
        ctx.fillStyle = adjustHex(palette[i % palette.length], (rand() - 0.5) * 0.045, (rand() - 0.5) * 0.04);
        ctx.fillRect(0, y, w, ph);
        // Gentle hand-painted grain ribbons
        for (let k = 0; k < 4; k++) {
          const gy = y + 7 + (k / 4) * (ph - 12);
          ctx.strokeStyle = k % 2 === 0 ? "rgba(74, 36, 16, 0.11)" : "rgba(255, 236, 198, 0.14)";
          ctx.lineWidth = 2 + rand() * 2;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(w * 0.33, gy + (rand() - 0.5) * 6, w * 0.66, gy + (rand() - 0.5) * 6, w, gy);
          ctx.stroke();
        }
        // Subtle bevel highlight along top edge of each board
        ctx.fillStyle = "rgba(255, 240, 210, 0.18)";
        ctx.fillRect(0, y + 2, w, 2.5);
        // Crisp illustrated plank seam
        ctx.fillStyle = seamColor;
        ctx.fillRect(0, y, w, 2.6);
        const joint = Math.floor(((i * 197 + 73) % (w - 80)) + 40);
        ctx.fillRect(joint, y, 2.6, ph);
      }
    },
    repeat,
  );
  return new THREE.MeshStandardMaterial({map, roughness, metalness: 0.02, envMapIntensity: 0.32});
}

/** Clean graphic town-square stone pavers (rounded illustrated stones + optional winter frost). */
export function stylizedCobblestoneMat(opts: {
  key?: string;
  palette?: string[];
  grout?: string;
  snowDusting?: number;
  repeat?: [number, number];
  roughness?: number;
} = {}): THREE.MeshStandardMaterial {
  const {
    key = "winter",
    palette = ["#9bb2ce", "#a8bdd6", "#8ea6c5", "#b3c6dd", "#95acc9"],
    grout = "#5a7091",
    snowDusting = 0.35,
    repeat = [10, 8],
    roughness = 0.84,
  } = opts;
  const map = makeCanvasTex(
    `sty_cobble_${key}_${palette.join("")}_${snowDusting}`,
    512,
    512,
    (ctx, rand, w, h) => {
      ctx.fillStyle = grout;
      ctx.fillRect(0, 0, w, h);
      const rows = 8;
      const cols = 6;
      const cw = w / cols;
      const rh = h / rows;
      for (let j = 0; j < rows; j++) {
        const off = j % 2 === 0 ? 0 : cw * 0.5;
        for (let i = -1; i <= cols; i++) {
          const pad = 4.5;
          const x = i * cw + off + pad;
          const y = j * rh + pad;
          const bw = cw - pad * 2;
          const bh = rh - pad * 2;
          const col = adjustHex(palette[(Math.abs(i) * 3 + j * 2) % palette.length], (rand() - 0.5) * 0.05);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.roundRect(x, y, bw, bh, 9);
          ctx.fill();
          // Soft top highlight + bottom shadow for tactile storybook bevel
          const grad = ctx.createLinearGradient(x, y, x, y + bh);
          grad.addColorStop(0, "rgba(255,255,255,0.22)");
          grad.addColorStop(0.55, "rgba(255,255,255,0.0)");
          grad.addColorStop(1, "rgba(35,48,80,0.18)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.roundRect(x, y, bw, bh, 9);
          ctx.fill();
          // Crisp dark hairline rim
          ctx.strokeStyle = "rgba(34, 42, 68, 0.28)";
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }
      if (snowDusting > 0) {
        // Soft painterly frost patches tucked into corners/seams
        for (let i = 0; i < 18; i++) {
          const sx = rand() * w;
          const sy = rand() * h;
          const r = 24 + rand() * 48;
          const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
          g.addColorStop(0, `rgba(232, 240, 255, ${(0.42 * snowDusting).toFixed(2)})`);
          g.addColorStop(1, "rgba(232, 240, 255, 0)");
          ctx.fillStyle = g;
          ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
        }
      }
    },
    repeat,
  );
  return new THREE.MeshStandardMaterial({map, roughness, metalness: 0.0, envMapIntensity: 0.28});
}

/** Smooth luminous storybook snow with subtle sculpted drift bands (zero gritty noise). */
export function stylizedSnowMat(opts: {
  key?: string;
  baseColor?: string;
  driftColor?: string;
  highlightColor?: string;
  repeat?: [number, number];
} = {}): THREE.MeshStandardMaterial {
  const {
    key = "pastel",
    baseColor = "#dce7f7",
    driftColor = "#b9cde8",
    highlightColor = "#f5f9ff",
    repeat = [6, 6],
  } = opts;
  const map = makeCanvasTex(
    `sty_snow_${key}_${baseColor}_${driftColor}`,
    512,
    512,
    (ctx, rand, w, h) => {
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) {
        const cx = rand() * w;
        const cy = rand() * h;
        const rx = 50 + rand() * 110;
        const ry = 22 + rand() * 44;
        const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
        g.addColorStop(0, i % 2 === 0 ? `${driftColor}66` : `${highlightColor}88`);
        g.addColorStop(1, `${baseColor}00`);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },
    repeat,
  );
  return new THREE.MeshStandardMaterial({map, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.25});
}

/** Clean painterly meadow grass with soft brushstroke tufts for ridges & hillsides. */
export function stylizedGrassMat(opts: {
  key?: string;
  baseColor?: string;
  lightStroke?: string;
  darkStroke?: string;
  repeat?: [number, number];
} = {}): THREE.MeshStandardMaterial {
  const {
    key = "meadow",
    baseColor = "#7ea65a",
    lightStroke = "#9ec36f",
    darkStroke = "#5d8446",
    repeat = [6, 6],
  } = opts;
  const map = makeCanvasTex(
    `sty_grass_${key}_${baseColor}`,
    512,
    512,
    (ctx, rand, w, h) => {
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 42; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 30 + rand() * 68;
        const g = ctx.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, i % 2 === 0 ? `${lightStroke}58` : `${darkStroke}48`);
        g.addColorStop(1, `${baseColor}00`);
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // Subtle illustrated grass-tuft strokes
      ctx.lineCap = "round";
      for (let i = 0; i < 65; i++) {
        const x = rand() * w;
        const y = rand() * h;
        ctx.strokeStyle = i % 2 === 0 ? `${lightStroke}48` : `${darkStroke}42`;
        ctx.lineWidth = 1.6;
        for (let b = -1; b <= 1; b++) {
          ctx.beginPath();
          ctx.moveTo(x + b * 3.5, y);
          ctx.lineTo(x + b * 5 + (rand() - 0.5) * 2.5, y - 7 - rand() * 5);
          ctx.stroke();
        }
      }
    },
    repeat,
  );
  return new THREE.MeshStandardMaterial({map, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.2});
}

/** Rick's Clips style interior wall: subtle vertical striped wallpaper + warm wood wainscoting. */
export function stylizedWallpaperMat(opts: {
  key?: string;
  wallColor?: string;
  stripeColor?: string;
  motifColor?: string;
  wainscotColor?: string;
  wainscotRatio?: number;
  repeat?: [number, number];
} = {}): THREE.MeshStandardMaterial {
  const {
    key = "nordic",
    wallColor = "#c8d6d0",
    stripeColor = "#b6c7c0",
    motifColor = "#8da59c",
    wainscotColor = "#7a5841",
    wainscotRatio = 0.34,
    repeat = [3, 1],
  } = opts;
  const map = makeCanvasTex(
    `sty_wall_${key}_${wallColor}_${wainscotColor}_${wainscotRatio}`,
    512,
    512,
    (ctx, _rand, w, h) => {
      const splitY = Math.round(h * (1 - wainscotRatio));
      // Upper striped wallpaper
      ctx.fillStyle = wallColor;
      ctx.fillRect(0, 0, w, splitY);
      const stripeW = 32;
      ctx.fillStyle = stripeColor;
      for (let x = 0; x < w; x += stripeW * 2) ctx.fillRect(x, 0, stripeW, splitY);
      // Delicate diamond/botanical wallpaper motifs
      ctx.fillStyle = motifColor;
      for (let y = 32; y < splitY - 16; y += 56) {
        for (let x = 16; x < w; x += 64) {
          const cx = x + (Math.floor(y / 56) % 2) * 32;
          ctx.beginPath();
          ctx.moveTo(cx, y - 7);
          ctx.lineTo(cx + 5, y);
          ctx.lineTo(cx, y + 7);
          ctx.lineTo(cx - 5, y);
          ctx.closePath();
          ctx.fill();
        }
      }
      // Subtle top crown band
      ctx.fillStyle = adjustHex(wainscotColor, -0.06);
      ctx.fillRect(0, 0, w, 14);
      // Wood wainscoting lower panel
      ctx.fillStyle = wainscotColor;
      ctx.fillRect(0, splitY, w, h - splitY);
      const slatW = 24;
      for (let x = 0; x < w; x += slatW) {
        ctx.fillStyle = "rgba(255,235,205,0.08)";
        ctx.fillRect(x + 2, splitY, 3, h - splitY);
        ctx.fillStyle = "rgba(38,20,12,0.28)";
        ctx.fillRect(x, splitY, 2, h - splitY);
      }
      // Chair rail molding
      ctx.fillStyle = adjustHex(wainscotColor, 0.08);
      ctx.fillRect(0, splitY - 8, w, 12);
      ctx.fillStyle = "#3a2216";
      ctx.fillRect(0, splitY - 9, w, 2.5);
      ctx.fillRect(0, splitY + 4, w, 2.5);
    },
    repeat,
  );
  return new THREE.MeshStandardMaterial({map, roughness: 0.85, metalness: 0.0, envMapIntensity: 0.22});
}

/** Illustrated woven/braided room rug texture. */
export function stylizedRugMat(colors = ["#8d3c3b", "#d9b677", "#3f5d6b", "#c57a49"]): THREE.MeshStandardMaterial {
  const map = makeCanvasTex(
    `sty_rug_${colors.join("")}`,
    512,
    512,
    (ctx, _rand, w, h) => {
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, w, h);
      const rings = [0.92, 0.84, 0.72, 0.62, 0.48, 0.35];
      rings.forEach((r, idx) => {
        const padX = ((1 - r) * w) / 2;
        const padY = ((1 - r) * h) / 2;
        ctx.fillStyle = colors[(idx + 1) % colors.length];
        ctx.beginPath();
        ctx.roundRect(padX, padY, w - padX * 2, h - padY * 2, 22);
        ctx.fill();
        ctx.strokeStyle = "rgba(28, 20, 26, 0.26)";
        ctx.lineWidth = 3;
        ctx.stroke();
      });
    },
    [1, 1],
  );
  return new THREE.MeshStandardMaterial({map, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.15});
}

// ---------------------------------------------------------------------------
// Stylized 3D Nature Kit (replaces noisy photoreal leaf-card trees & rocks)
// ---------------------------------------------------------------------------

const PINE_TIER_GEOS: THREE.ConeGeometry[] = [];
const PINE_SNOW_GEOS: THREE.ConeGeometry[] = [];
let TRUNK_GEO: THREE.CylinderGeometry | null = null;

function ensurePineGeos() {
  if (PINE_TIER_GEOS.length > 0) return;
  // Sleek alpine spruce proportions with subtle organic branch irregularity (avoids toy-cone look)
  const tiers: [radius: number, height: number, y: number][] = [
    [0.33, 0.34, 0.28],
    [0.29, 0.32, 0.44],
    [0.24, 0.30, 0.59],
    [0.18, 0.28, 0.74],
    [0.12, 0.24, 0.88],
  ];
  tiers.forEach(([r, h, y], ti) => {
    const g = new THREE.ConeGeometry(r, h, 10, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      if (py < 0) {
        const a = Math.atan2(pz, px);
        const sag = 0.88 + 0.18 * Math.sin(a * 5 + ti * 1.3);
        const drop = 0.025 * Math.cos(a * 5 + ti);
        pos.setXYZ(i, px * sag, py - drop, pz * sag);
      }
    }
    g.computeVertexNormals();
    g.translate(0, y, 0);
    PINE_TIER_GEOS.push(g);

    const sg = new THREE.ConeGeometry(r * 0.62, h * 0.36, 10, 1);
    sg.translate(0, y + h * 0.34, 0);
    PINE_SNOW_GEOS.push(sg);
  });
  TRUNK_GEO = new THREE.CylinderGeometry(0.048, 0.078, 0.24, 7);
  TRUNK_GEO.translate(0, 0.12, 0);
}

const PINE_MAT_CACHE = new Map<string, THREE.MeshStandardMaterial>();
function cachedStandard(key: string, color: string, roughness = 0.85): THREE.MeshStandardMaterial {
  let m = PINE_MAT_CACHE.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({color, roughness, metalness: 0.0, envMapIntensity: 0.25, flatShading: true});
    PINE_MAT_CACHE.set(key, m);
  }
  return m;
}

export function addStylizedPine(
  parent: THREE.Object3D,
  opts: {
    at: [number, number, number];
    height: number;
    snowCap?: boolean;
    color?: string;
    rotY?: number;
    castShadow?: boolean;
    noInk?: boolean;
  },
): THREE.Group {
  ensurePineGeos();
  const {at, height, snowCap = false, color = "#376953", rotY = 0, castShadow = true, noInk = false} = opts;
  const tree = new THREE.Group();
  tree.position.set(at[0], at[1], at[2]);
  tree.rotation.y = rotY;
  tree.scale.set(height * 0.92, height, height * 0.92);

  const trunkMat = cachedStandard("pine_trunk", "#5f412f", 0.9);
  const trunk = new THREE.Mesh(TRUNK_GEO!, trunkMat);
  trunk.castShadow = castShadow;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const snowMat = snowCap ? cachedStandard("pine_snow", "#e5eefc", 0.86) : null;
  PINE_TIER_GEOS.forEach((geo, idx) => {
    const tierCol = adjustHex(color, (idx - 1.5) * 0.025, 0.02);
    const mat = cachedStandard(`pine_${tierCol}`, tierCol, 0.86);
    const cone = new THREE.Mesh(geo, mat);
    cone.rotation.y = idx * 0.45;
    cone.castShadow = castShadow;
    cone.receiveShadow = true;
    tree.add(cone);
    if (snowMat) {
      const cap = new THREE.Mesh(PINE_SNOW_GEOS[idx], snowMat);
      cap.rotation.y = idx * 0.45;
      cap.castShadow = false;
      cap.receiveShadow = true;
      tree.add(cap);
    }
  });

  if (noInk) markNoInk(tree);
  parent.add(tree);
  return tree;
}

export function addStylizedBoulder(
  parent: THREE.Object3D,
  opts: {
    at: [number, number, number];
    radius: number;
    color?: string;
    snowTop?: boolean;
    seed?: number;
  },
): THREE.Group {
  const {at, radius, color = "#7c8899", snowTop = false, seed = 1} = opts;
  const rand = seededRand(seed * 9137 + 17);
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = 0.84 + 0.28 * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 - seed * 0.6);
    const flatBottom = y < -radius * 0.35 ? -radius * 0.35 : y * 0.72;
    pos.setXYZ(i, x * n * (0.95 + rand() * 0.06), flatBottom, z * n * 0.88);
  }
  geo.computeVertexNormals();
  const group = new THREE.Group();
  group.position.set(at[0], at[1] + radius * 0.24, at[2]);
  group.rotation.y = rand() * Math.PI * 2;
  const rockMat = cachedStandard(`rock_${color}`, color, 0.88);
  const mesh = new THREE.Mesh(geo, rockMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  if (snowTop) {
    const capGeo = new THREE.SphereGeometry(radius * 0.72, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.48);
    capGeo.scale(1.02, 0.42, 0.9);
    const cap = new THREE.Mesh(capGeo, cachedStandard("pine_snow", "#e5eefc", 0.86));
    cap.position.y = radius * 0.34;
    cap.receiveShadow = true;
    group.add(cap);
  }
  parent.add(group);
  return group;
}

export function addSnowDrift(
  parent: THREE.Object3D,
  opts: {
    at: [number, number, number];
    size: [number, number, number];
    rotY?: number;
    material?: THREE.Material;
  },
): THREE.Mesh {
  const {at, size, rotY = 0, material} = opts;
  const geo = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const mesh = new THREE.Mesh(geo, material ?? cachedStandard("snow_drift", "#e4eefc", 0.88));
  mesh.position.set(at[0], at[1] - 0.03, at[2]);
  mesh.rotation.y = rotY;
  mesh.scale.set(size[0] * 0.5, size[1], size[2] * 0.5);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  parent.add(mesh);
  return mesh;
}
