// V2 2D Hand-Drawn Stick-Figure Character Renderer (600x1000 design units, drawn onto high-DPI Canvas2D).
// Authentic Rick's Clips 2D-in-3D aesthetic: organic superellipse white heads, thick-thin dark-plum ink rings,
// soft far-side crescents, slim pill torsos with 11 bespoke outfits, thin stick limbs with ink-dot hands & tick feet,
// 16 expressive deadpan/comedic faces + lip-sync + 4-frame blinks, hand-drawn hair/hats/accessories, and hand-held 2D props.
import { Pen, blobPts, headBlob, mul, mix, INK, type Blob } from "../../../templates/bridge/toon";
import {
  ArmPose,
  FaceState,
  HandPropKind,
  HandShape,
  StickBody,
  StickBuild,
  StickCharacterSpec,
  StickExpr,
  StickHairStyle,
  StickHatStyle,
  StickOutfit,
  StickPoseOpts,
} from "./types";

type P2 = [number, number];
const WHITE = "#fdfbfc";
const SH_WHITE: [number, number, number] = [0.91, 0.89, 0.96]; // clean lavender shadow on white heads
const SH_SKIN: [number, number, number] = [0.95, 0.86, 0.84];
const SH_CLOTH: [number, number, number] = [0.68, 0.70, 0.79];
const MOUTH_DARK = "#591e2a";
const TONGUE = "#eb6c78";

const rad = (d: number) => (d * Math.PI) / 180;
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

type BodyDims = {
  a: number; torso: number; legs: number; tw: number; // head size, torso/leg length (HH), torso width (x head width)
  shape: number; round: number; limbs: number; hips: number; vary: number;
};
const LEGACY_BODY = { shape: 0, round: 0, limbs: 1, hips: 1, vary: 0 };
const BODY_PRESETS: Record<StickBuild, BodyDims> = {
  // Original builds (sleek ~3.7 HH pill people). Unchanged so existing cards redraw pixel-identical.
  adult: { a: 104, torso: 1.16, legs: 1.48, tw: 0.68, ...LEGACY_BODY },
  stout: { a: 106, torso: 1.18, legs: 1.42, tw: 0.78, ...LEGACY_BODY },
  tall:  { a: 102, torso: 1.22, legs: 1.58, tw: 0.64, ...LEGACY_BODY },
  kid:   { a: 100, torso: 0.90, legs: 1.06, tw: 0.66, ...LEGACY_BODY },
  // Silhouette range measured on Rick's casts: barrels wider than the head, pears, long beans, big-headed kids.
  slim:      { a: 102, torso: 1.18, legs: 1.52, tw: 0.54, shape: 0,     round: 0,    limbs: 0.9,  hips: 0.9,  vary: 1 },
  big:       { a: 108, torso: 1.26, legs: 1.14, tw: 1.44, shape: 0.25,  round: 0.55, limbs: 1.25, hips: 1.55, vary: 1 },
  pear:      { a: 102, torso: 1.24, legs: 1.32, tw: 0.96, shape: 1.05,  round: 0.2,  limbs: 1.05, hips: 1.3,  vary: 1 },
  broad:     { a: 104, torso: 1.20, legs: 1.42, tw: 1.16, shape: -1,    round: 0.6,  limbs: 1.2,  hips: 1.1,  vary: 1 },
  lanky:     { a: 98,  torso: 1.38, legs: 1.80, tw: 0.58, shape: 0.05,  round: 0,    limbs: 0.88, hips: 0.95, vary: 1 },
  petite:    { a: 100, torso: 1.02, legs: 1.28, tw: 0.60, shape: 0.15,  round: 0,    limbs: 0.9,  hips: 0.9,  vary: 1 },
  elder:     { a: 104, torso: 1.08, legs: 1.26, tw: 0.84, shape: 0.45,  round: 0.15, limbs: 0.95, hips: 1.05, vary: 1 },
  round_kid: { a: 102, torso: 0.88, legs: 0.92, tw: 0.92, shape: 0.4,   round: 0.3,  limbs: 1.1,  hips: 1.2,  vary: 1 },
};

/** Build preset + `spec.body` overrides + a small per-seed variation. */
function resolveBody(spec: StickCharacterSpec): BodyDims {
  const base = BODY_PRESETS[spec.build ?? "adult"] ?? BODY_PRESETS.adult;
  const o: StickBody = spec.body ?? {};
  const d: BodyDims = {
    a: base.a * (o.head ?? 1),
    torso: o.torso ?? base.torso,
    legs: o.legs ?? base.legs,
    tw: o.width ?? base.tw,
    shape: o.shape ?? base.shape,
    round: o.round ?? base.round,
    limbs: o.limbs ?? base.limbs,
    hips: o.hips ?? base.hips,
    vary: o.vary ?? base.vary,
  };
  if (d.vary > 0) {
    const sd = (spec.seed ?? 17) + 0.37, j = (k: number) => (hh(sd, k) * 2 - 1) * d.vary;
    d.tw *= 1 + 0.08 * j(1);
    d.legs *= 1 + 0.05 * j(2);
    d.torso *= 1 + 0.04 * j(3);
    d.shape += 0.18 * j(4);
    d.a *= 1 + 0.03 * j(5);
  }
  return d;
}

/** Torso half-width (x Ta) of a body blob at normalised height Y (-1 top .. 1 bottom). */
function torsoHalfWidth(Y: number, nTop: number, nBot: number, egg: number) {
  const n = Y < 0 ? nTop : nBot;
  return Math.pow(Math.max(0, 1 - Math.pow(Math.abs(Y), n)), 1 / n) * (1 + egg * Y);
}

function thickAngle(light: number) {
  return Math.atan2(-Math.sin(light) + 0.8, -Math.cos(light));
}

function quadCurve(a: P2, c: P2, b: P2, n = 12): P2[] {
  const out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([
      s * s * a[0] + 2 * s * t * c[0] + t * t * b[0],
      s * s * a[1] + 2 * s * t * c[1] + t * t * b[1],
    ]);
  }
  return out;
}

function throughCurve(a: P2, k: P2, b: P2, n = 12): P2[] {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) * 0.5, 2 * k[1] - (a[1] + b[1]) * 0.5];
  return quadCurve(a, c, b, n);
}

function taper(p: Pen, a: P2, b: P2, wa: number, wb: number, col = INK) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l, ny = dx / l;
  p.poly([
    [a[0] + nx * wa * 0.5, a[1] + ny * wa * 0.5],
    [b[0] + nx * wb * 0.5, b[1] + ny * wb * 0.5],
    [b[0] - nx * wb * 0.5, b[1] - ny * wb * 0.5],
    [a[0] - nx * wa * 0.5, a[1] - ny * wa * 0.5],
  ], col, 0);
  p.dot(a[0], a[1], wa * 0.5, col);
  p.dot(b[0], b[1], wb * 0.5, col);
}

/** 4-frame Rick's Clips blink curve (0 -> 0.5 -> 1 -> 1 -> 0.5 -> 0). */
export function stickBlinkAt(t: number, seed = 1, swaps: number[] = [], fps = 30): number {
  const LID = [0.5, 1, 1, 0.5];
  for (const ts of swaps) {
    const k = Math.floor((t - ts + 2 / fps) * fps) + 1;
    if (k >= 0 && k < 4) return LID[k];
  }
  let s = 0.45 + 1.45 * hh(seed, 9);
  for (let n = 0; s <= t + 0.2 && n < 220; n++) {
    const k = Math.floor((t - s) * fps);
    if (k >= 0 && k < 4) return LID[k];
    s += 0.7 + 1.6 * hh(seed * 31 + n, 13);
  }
  return 0;
}

/** Sharp, sleek curved hair highlight streaks hugging the lit crown (Rick's Clips graphic hair gloss). */
function drawHairGloss(p: Pen, cx: number, cy: number, rx: number, ry: number, light: number, u: number) {
  const lx = cx + Math.cos(light) * rx * 0.26;
  const ly = cy + Math.sin(light) * ry * 0.28;
  p.arc(lx, ly, rx * 0.44, ry * 0.20, 198, 288, 3.0 * u, "rgba(255, 255, 255, 0.56)");
  p.arc(lx + 4 * u, ly + 5.5 * u, rx * 0.32, ry * 0.14, 205, 280, 1.7 * u, "rgba(255, 255, 255, 0.34)");
}

/**
 * Smooth airbrushed Rick's Clips head shading:
 * Pure crisp white (#fdfbfc) across the main face (zero grayness!), paired with a
 * butter-smooth Gaussian-feathered shadow crescent hugging the far cheek contour — zero hard steps!
 */
function drawGlossyHeadFill(p: Pen, hp: P2[], cx: number, hc: number, H: Blob, baseColor: string, isWhiteHead: boolean, light: number, flush: number) {
  const g = p.g;
  p.poly(hp, baseColor, 0);
  p.clip(hp, () => {
    if (flush > 0) {
      const edge = hc + H.b * (1.25 - 2.55 * Math.min(flush, 1));
      const ramp = g.createLinearGradient(...p.P(cx, edge - H.b * 0.14), ...p.P(cx, edge + H.b * 0.20));
      ramp.addColorStop(0, "rgba(238,73,64,0)");
      ramp.addColorStop(0.55, "#f17b64");
      ramp.addColorStop(1, "#df4a40");
      g.fillStyle = ramp;
      g.fillRect(cx - H.a * 1.6, hc - H.b * 1.6, 3.2 * H.a, 3.2 * H.b);
    }
    const c = Math.cos(light), s = Math.sin(light);
    const w = H.a * 0.30;
    const dx = c * w, dy = s * w;
    g.save();
    g.filter = "blur(14px)";
    g.beginPath();
    g.rect(-2000, -2000, 4000, 4000);
    hp.forEach(([x0, y0], i) => {
      const [x, y] = p.P(x0 + dx, y0 + dy);
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    });
    g.closePath();
    g.globalAlpha = isWhiteHead ? 0.27 : 0.30;
    g.fillStyle = isWhiteHead ? "#382c58" : "#6b3844";
    g.fill("evenodd");
    g.restore();
  });
}

/**
 * Smooth Rick's Clips cylindrical pill-torso sheen + soft shadow wrap:
 * Gaussian-feathered lit-edge rim highlight and far-side shadow wrap following the exact pill contour
 * so the torso looks softly 3D-lit with zero hard cel steps.
 */
function drawTorsoGloss(p: Pen, tp: P2[], _tcx: number, _tcy: number, Ta: number, _Tb: number, light: number) {
  const g = p.g;
  const c = Math.cos(light), s = Math.sin(light);
  const drawSoftBand = (offsetW: number, dir: 1 | -1, fill: string, alpha: number, blurPx: number) => {
    const dx = dir * c * offsetW;
    const dy = dir * s * offsetW;
    g.save();
    g.filter = `blur(${blurPx}px)`;
    g.beginPath();
    g.rect(-2000, -2000, 4000, 4000);
    tp.forEach(([x0, y0], i) => {
      const [x, y] = p.P(x0 + dx, y0 + dy);
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    });
    g.closePath();
    g.globalAlpha = alpha;
    g.fillStyle = fill;
    g.fill("evenodd");
    g.restore();
  };

  p.clip(tp, () => {
    // 1. Smooth soft shadow wrap along far edge
    drawSoftBand(Math.max(10, Ta * 0.34), 1, "#18102c", 0.32, 11);
    // 2. Smooth bright cylindrical sheen along the entire lit edge
    drawSoftBand(Math.max(10, Ta * 0.32), -1, "#ffffff", 0.44, 10);
  });
}

/** Subtle inner rim highlight on shadow side of the pill torso (Rick's Clips graphic polish). */
function drawTorsoRim(p: Pen, pts: P2[], col: string, light: number, w: number) {
  const g = p.g;
  const dx = Math.cos(light) * w, dy = Math.sin(light) * w;
  p.clip(pts, () => {
    g.beginPath();
    g.rect(-2000, -2000, 4000, 4000);
    pts.forEach(([x0, y0], i) => {
      const [x, y] = p.P(x0 + dx, y0 + dy);
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    });
    g.closePath();
    g.globalAlpha = 0.45;
    g.fillStyle = col;
    g.fill("evenodd");
    g.globalAlpha = 1;
  });
}

// =============================================================================
// 1. RICH BESPOKE 2D OUTFITS (clipped cleanly inside the slim bean torso)
// =============================================================================
function drawOutfitDetails(
  p: Pen,
  o: StickOutfit,
  tcx: number,
  topY: number,
  botY: number,
  Ta: number,
  u: number,
  facing: number,
) {
  const g = p.g;
  const h = botY - topY;
  const cx = tcx + 5 * u * facing;
  const pri = o.primary;
  const sec = o.secondary ?? "#f7f6f2";
  const acc = o.accent ?? "#f0c84b";
  const lw = 2.0 * u;

  const line = (a: P2, b: P2, w = lw, col = INK) => p.stroke([a, b], w, col);
  const rbox = (x: number, y: number, w: number, hhBox: number, r: number, fill: string, strokeW = lw) => {
    const [px, py] = p.P(x, y);
    g.save();
    g.translate(px, py);
    if (p.rot) g.rotate(p.rot[0]);
    g.beginPath();
    g.roundRect(0, 0, w, hhBox, r);
    g.fillStyle = fill;
    g.fill();
    if (strokeW > 0) {
      g.strokeStyle = INK;
      g.lineWidth = strokeW;
      g.stroke();
    }
    g.restore();
  };

  switch (o.style) {
    case "jumpsuit": {
      // Space Flush "NEW GUY" jumpsuit: center zip, crisp V-collar, flag patch, name tag, dark belt!
      line([cx, topY + h * 0.14], [cx, botY - h * 0.08], 2.0 * u);
      p.poly([[cx - 18 * u, topY + h * 0.06], [cx, topY + h * 0.25], [cx + 18 * u, topY + h * 0.06]], sec, lw);
      if (o.flagPatch !== false) {
        rbox(cx - 29 * u, topY + h * 0.24, 17 * u, 11 * u, 2 * u, "#e03a3e", 1.5 * u);
        rbox(cx - 29 * u, topY + h * 0.24 + 3 * u, 17 * u, 2.2 * u, 0, "#ffffff", 0);
        rbox(cx - 29 * u, topY + h * 0.24 + 7 * u, 17 * u, 2.2 * u, 0, "#ffffff", 0);
        rbox(cx - 29 * u, topY + h * 0.24, 8 * u, 6 * u, 1 * u, "#2655a8", 0);
      }
      if (o.label) {
        rbox(cx + 5 * u, topY + h * 0.24, 30 * u, 13 * u, 2.2 * u, "#ffffff", 1.6 * u);
        const [tx, ty] = p.P(cx + 20 * u, topY + h * 0.24 + 7 * u);
        g.save();
        g.translate(tx, ty);
        if (p.rot) g.rotate(p.rot[0]);
        g.fillStyle = INK;
        g.font = `900 ${Math.round(6.6 * u)}px sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(o.label.slice(0, 8), 0, 0);
        g.restore();
      }
      // Waist belt + buckle
      p.band([[tcx - 1.3 * Ta, botY - h * 0.22], [tcx + 1.3 * Ta, botY - h * 0.22]], "#252030", 11 * u, 1.8 * u);
      rbox(cx - 8 * u, botY - h * 0.22 - 7 * u, 16 * u, 14 * u, 2.5 * u, acc, 1.8 * u);
      break;
    }

    case "skisuit": {
      // Ski-jumping suit: one-piece, close-fitting, a bold diagonal color panel with piping, a high mock
      // collar, and the white start bib (number) tied over the chest. No belt, no zip pull, no patches.
      const panel: P2[] = [
        [cx - 70 * u, topY + h * 0.62], [cx + 70 * u, topY + h * 0.10],
        [cx + 70 * u, topY + h * 0.36], [cx - 70 * u, topY + h * 0.88],
      ];
      p.poly(panel, sec, 0);
      line(panel[0], panel[1], 1.6 * u, acc);
      line(panel[3], panel[2], 1.6 * u, acc);
      // high collar band
      p.band([[tcx - 1.3 * Ta, topY + h * 0.035], [tcx + 1.3 * Ta, topY + h * 0.035]], sec, 10 * u, 1.6 * u);
      // shoulder seams (raglan) for the fitted-suit read
      line([cx - 30 * u, topY + h * 0.08], [cx - 48 * u, topY + h * 0.24], 1.4 * u, mul(pri, [0.6, 0.6, 0.66]));
      line([cx + 30 * u, topY + h * 0.08], [cx + 48 * u, topY + h * 0.24], 1.4 * u, mul(pri, [0.6, 0.6, 0.66]));
      if (o.label) {
        const bw = 38 * u, bh = 30 * u, bx = cx - bw / 2, by = topY + h * 0.24;
        line([bx + 2 * u, by + 4 * u], [cx - 62 * u, by + 10 * u], 1.3 * u);  // side ties
        line([bx + bw - 2 * u, by + 4 * u], [cx + 62 * u, by + 10 * u], 1.3 * u);
        rbox(bx, by, bw, bh, 3 * u, "#f6f4ee", 1.6 * u);
        rbox(bx + 2 * u, by + 2 * u, bw - 4 * u, 5 * u, 1.5 * u, acc, 0);  // event stripe across the top
        const [tx, ty] = p.P(cx, by + bh * 0.6);
        g.save();
        g.translate(tx, ty);
        if (p.rot) g.rotate(p.rot[0]);
        g.fillStyle = INK;
        g.font = `900 ${Math.round(17 * u)}px "Arial Black", sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(o.label.slice(0, 3), 0, 0);
        g.restore();
      }
      break;
    }

    case "tweed_suit": {
      // Horse Mirror gambler: bold plaid grid + shirt V + necktie + lapels + pocket square + crisp buttons!
      g.save();
      const step = 11 * u;
      for (let x = tcx - Ta * 1.4; x <= tcx + Ta * 1.4; x += step) {
        line([x, topY], [x, botY], 1.7 * u, "rgba(42, 24, 18, 0.30)");
      }
      for (let y = topY; y <= botY; y += step) {
        line([tcx - Ta * 1.4, y], [tcx + Ta * 1.4, y], 1.7 * u, "rgba(42, 24, 18, 0.30)");
      }
      g.restore();
      // Crisp shirt V
      p.poly([
        [cx - 19 * u, topY + h * 0.04],
        [cx, topY + h * 0.50],
        [cx + 19 * u, topY + h * 0.04],
      ], sec, 2.2 * u);
      // Necktie
      p.poly([
        [cx - 4.5 * u, topY + h * 0.12],
        [cx + 4.5 * u, topY + h * 0.12],
        [cx + 7.5 * u, topY + h * 0.44],
        [cx, topY + h * 0.50],
        [cx - 7.5 * u, topY + h * 0.44],
      ], acc, 1.8 * u);
      // Notched lapels
      for (const s of [-1, 1]) {
        p.poly([
          [cx + s * 18 * u, topY + h * 0.04],
          [cx + s * 29 * u, topY + h * 0.26],
          [cx + s * 21 * u, topY + h * 0.31],
          [cx + s * 25 * u, topY + h * 0.37],
          [cx + s * 2 * u, topY + h * 0.50],
        ], pri, 2.0 * u);
      }
      // Pocket square
      p.poly([
        [cx + 12 * u, topY + h * 0.45],
        [cx + 21 * u, topY + h * 0.36],
        [cx + 29 * u, topY + h * 0.45],
      ], "#ef6c3b", 1.7 * u);
      line([cx + 10 * u, topY + h * 0.45], [cx + 31 * u, topY + h * 0.45], 2.2 * u);
      // Front seam + bold buttons
      line([cx, topY + h * 0.50], [cx, botY], 2.2 * u);
      for (const f of [0.60, 0.74, 0.86]) {
        p.dot(cx - 5.5 * u, topY + h * f, 3.2 * u, INK);
      }
      break;
    }

    case "guard": {
      // Police / Prison Guard: crisp dark uniform, tie, two buttoned chest pockets, gold star badge, utility belt!
      line([cx, topY + h * 0.12], [cx, botY - h * 0.20], 2.0 * u);
      p.poly([[cx - 17 * u, topY + h * 0.06], [cx, topY + h * 0.22], [cx + 17 * u, topY + h * 0.06]], sec, lw);
      p.poly([
        [cx - 4 * u, topY + h * 0.15],
        [cx + 4 * u, topY + h * 0.15],
        [cx + 6.5 * u, topY + h * 0.56],
        [cx, topY + h * 0.62],
        [cx - 6.5 * u, topY + h * 0.56],
      ], "#191d2e", 1.8 * u);
      for (const s of [-1, 1]) {
        const px = cx + s * 22 * u - 9 * u;
        const py = topY + h * 0.36;
        rbox(px, py, 18 * u, 18 * u, 2.2 * u, "rgba(0,0,0,0.12)", 1.8 * u);
        p.stroke([[px, py + 6 * u], [px + 9 * u, py + 10 * u], [px + 18 * u, py + 6 * u]], 1.6 * u);
        p.dot(px + 9 * u, py + 7 * u, 2.0 * u, acc);
      }
      // Gold 5-point Star Badge
      const bx = cx + 21 * u, by = topY + h * 0.26;
      const star: P2[] = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = (i % 2 === 0 ? 8.2 : 3.8) * u;
        star.push([bx + Math.cos(a) * rr, by + Math.sin(a) * rr]);
      }
      p.poly(star, acc, 1.6 * u);
      // Heavy utility belt + gold buckle
      p.band([[tcx - 1.3 * Ta, botY - h * 0.20], [tcx + 1.3 * Ta, botY - h * 0.20]], "#1d1826", 13 * u, 1.8 * u);
      rbox(cx - 9.5 * u, botY - h * 0.20 - 8 * u, 19 * u, 16 * u, 2.5 * u, acc, 1.8 * u);
      rbox(cx - 4.5 * u, botY - h * 0.20 - 4 * u, 9 * u, 8 * u, 1 * u, "#1d1826", 0);
      break;
    }

    case "office": {
      // Pink Prison scientist: clean white shirt + BOLD diagonal striped tie + pocket w/ pens + belt!
      for (const s of [-1, 1]) {
        p.poly([[cx, topY + h * 0.14], [cx + s * 20 * u, topY + h * 0.06], [cx + s * 15 * u, topY + h * 0.22]], pri, lw);
      }
      const tiePts: P2[] = [
        [cx - 5.5 * u, topY + h * 0.14],
        [cx + 5.5 * u, topY + h * 0.14],
        [cx + 10.5 * u, topY + h * 0.68],
        [cx, topY + h * 0.77],
        [cx - 10.5 * u, topY + h * 0.68],
      ];
      p.poly(tiePts, sec, 0);
      p.clip(tiePts, () => {
        for (let y = topY + h * 0.12; y < topY + h * 0.80; y += 14 * u) {
          line([cx - 14 * u, y], [cx + 14 * u, y + 10 * u], 4.6 * u, acc);
        }
      });
      p.poly(tiePts, null, 2.2 * u);
      // Pocket + 2 colorful pens
      rbox(cx + 15 * u, topY + h * 0.36, 17 * u, 18 * u, 2 * u, "rgba(0,0,0,0.04)", 1.7 * u);
      line([cx + 20 * u, topY + h * 0.36], [cx + 18.5 * u, topY + h * 0.27], 2.8 * u, "#d93b48");
      line([cx + 27 * u, topY + h * 0.36], [cx + 28.5 * u, topY + h * 0.28], 2.8 * u, "#2c64c7");
      p.band([[tcx - 1.3 * Ta, botY - h * 0.14], [tcx + 1.3 * Ta, botY - h * 0.14]], "#261d29", 10 * u, 1.6 * u);
      break;
    }

    case "prisoner": {
      // Pink Prison inmate jumpsuit: center seam, crisp collar, inmate number tag, waist band!
      line([cx, topY + h * 0.12], [cx, botY - h * 0.04], 2.0 * u);
      for (const s of [-1, 1]) {
        p.poly([[cx, topY + h * 0.18], [cx + s * 20 * u, topY + h * 0.06], [cx + s * 23 * u, topY + h * 0.22]], pri, lw);
      }
      rbox(cx + 7 * u, topY + h * 0.30, 26 * u, 13 * u, 2 * u, "#faf8f4", 1.7 * u);
      const [tx, ty] = p.P(cx + 20 * u, topY + h * 0.30 + 7 * u);
      g.save();
      g.translate(tx, ty);
      if (p.rot) g.rotate(p.rot[0]);
      g.fillStyle = INK;
      g.font = `900 ${Math.round(7.4 * u)}px monospace`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(o.label ?? "4417", 0, 0);
      g.restore();
      p.band([[tcx - 1.3 * Ta, botY - h * 0.24], [tcx + 1.3 * Ta, botY - h * 0.24]], mul(pri, [0.85, 0.85, 0.88]), 8 * u, 1.6 * u);
      break;
    }

    case "overalls": {
      // Bright colored shirt + crisp denim bib, shoulder straps, brass buttons, bib pocket!
      p.poly([
        [tcx - Ta * 1.4, topY + h * 0.48],
        [tcx + Ta * 1.4, topY + h * 0.48],
        [tcx + Ta * 1.4, botY + 10],
        [tcx - Ta * 1.4, botY + 10],
      ], sec, lw);
      rbox(cx - 22 * u, topY + h * 0.24, 44 * u, h * 0.28, 3 * u, sec, lw);
      // Straps
      for (const sx of [cx - 20 * u, cx + 10 * u]) {
        rbox(sx, topY, 10 * u, h * 0.28, 0, sec, lw);
      }
      // Brass buttons + bib pocket
      for (const bx of [cx - 15 * u, cx + 15 * u]) {
        p.dot(bx, topY + h * 0.29, 3.8 * u, acc);
        p.ell(bx, topY + h * 0.29, 3.8 * u, 3.8 * u, null, 1.5 * u);
      }
      rbox(cx - 13 * u, topY + h * 0.36, 26 * u, 18 * u, 2.5 * u, "rgba(0,0,0,0.08)", 1.7 * u);
      break;
    }

    case "chef": {
      line([cx + 12 * u, topY + h * 0.15], [cx + 12 * u, botY - h * 0.25], 2.0 * u);
      line([cx - 18 * u, topY + h * 0.12], [cx + 12 * u, topY + h * 0.16], 2.0 * u);
      for (const bx of [cx - 9 * u, cx + 5 * u]) {
        for (const f of [0.27, 0.42, 0.57]) p.dot(bx, topY + h * f, 2.8 * u, INK);
      }
      p.band([[tcx - 1.3 * Ta, botY - h * 0.25], [tcx + 1.3 * Ta, botY - h * 0.25]], sec, 10 * u, 1.8 * u);
      break;
    }

    case "hoodie": {
      p.arc(cx, topY + h * 0.14, 22 * u, 9 * u, 10, 170, 2.2 * u, INK);
      line([cx - 8 * u, topY + h * 0.21], [cx - 10 * u, topY + h * 0.44], 3.4 * u, INK);
      line([cx - 8 * u, topY + h * 0.21], [cx - 10 * u, topY + h * 0.44], 1.8 * u, sec);
      line([cx + 8 * u, topY + h * 0.21], [cx + 10 * u, topY + h * 0.42], 3.4 * u, INK);
      line([cx + 8 * u, topY + h * 0.21], [cx + 10 * u, topY + h * 0.42], 1.8 * u, sec);
      p.poly([
        [cx - 21 * u, topY + h * 0.60],
        [cx + 21 * u, topY + h * 0.60],
        [cx + 28 * u, topY + h * 0.80],
        [cx - 28 * u, topY + h * 0.80],
      ], "rgba(0,0,0,0.09)", 2.0 * u);
      break;
    }

    case "sweater": {
      p.band([[tcx - 1.3 * Ta, topY + h * 0.40], [tcx + 1.3 * Ta, topY + h * 0.40]], sec, 16 * u, 1.8 * u);
      if (o.accent) {
        p.band([[tcx - 1.3 * Ta, topY + h * 0.50], [tcx + 1.3 * Ta, topY + h * 0.50]], acc, 6.5 * u, 1.5 * u);
      }
      // Crisp white Peter-Pan / shirt collar peeking under chin
      p.poly([
        [cx - 18 * u, topY + h * 0.08],
        [cx - 6 * u, topY + h * 0.21],
        [cx, topY + h * 0.14],
        [cx + 6 * u, topY + h * 0.21],
        [cx + 18 * u, topY + h * 0.08],
      ], "#ffffff", 1.8 * u);
      break;
    }

    case "dress": {
      p.poly([
        [cx - 20 * u, topY + h * 0.08],
        [cx - 6 * u, topY + h * 0.22],
        [cx, topY + h * 0.15],
        [cx + 6 * u, topY + h * 0.22],
        [cx + 20 * u, topY + h * 0.08],
      ], sec, 1.8 * u);
      p.band([[tcx - 1.3 * Ta, topY + h * 0.56], [tcx + 1.3 * Ta, topY + h * 0.56]], acc, 11 * u, 1.8 * u);
      break;
    }

    case "casual":
    default: {
      rbox(cx - 16 * u, topY + h * 0.08, 32 * u, h, 0, sec, 2.0 * u);
      rbox(cx + 20 * u, topY + h * 0.34, 15 * u, 15 * u, 2 * u, "rgba(0,0,0,0.06)", 1.6 * u);
      break;
    }
  }
}

// =============================================================================
// 2. HAND-DRAWN 2D EXPRESSIONS (18 Rick-authentic expressions + lip-sync + blinks)
// =============================================================================
type EyeKind = "lid" | "dot" | "small" | "happy" | "dash" | "squeeze" | "shock" | "manic" | "spiral" | "white_side" | "white_worry";
type ExprSpec = {
  eyes: [EyeKind, EyeKind];
  browL: [number, number];
  browR: [number, number];
  mouth: string;
  sweat?: boolean;
  rage?: boolean;
};

const EXPRS: Record<StickExpr, ExprSpec> = {
  deadpan:    { eyes: ["lid", "lid"],                 browL: [0, -1],   browR: [0, -1],   mouth: "dash" },
  smile:      { eyes: ["dot", "dot"],                 browL: [-2, -3],  browR: [-2, -3],  mouth: "smile" },
  grin:       { eyes: ["dot", "dot"],                 browL: [-3, -4],  browR: [-3, -4],  mouth: "toothySmile" },
  teeth_grin: { eyes: ["happy", "happy"],             browL: [-4, -4],  browR: [-4, -4],  mouth: "teethGrin" },
  happy:      { eyes: ["happy", "happy"],             browL: [-3, -4],  browR: [-3, -4],  mouth: "smileWide" },
  laugh:      { eyes: ["squeeze", "squeeze"],         browL: [-4, -5],  browR: [-4, -5],  mouth: "laugh" },
  smirk:      { eyes: ["white_side", "white_side"],   browL: [-5, -5],  browR: [2, -1],   mouth: "smirk" },
  skeptical:  { eyes: ["white_side", "white_side"],   browL: [-6, -4],  browR: [3, 0],    mouth: "skepticalCrook" },
  awkward:    { eyes: ["white_side", "white_side"],   browL: [-5, 3],   browR: [-5, 3],   mouth: "teethGrin", sweat: true },
  stern:      { eyes: ["lid", "lid"],                 browL: [5, -3],   browR: [5, -3],   mouth: "frownDeep" },
  angry:      { eyes: ["lid", "lid"],                 browL: [7, -4],   browR: [7, -4],   mouth: "teeth" },
  shock:      { eyes: ["shock", "shock"],             browL: [-8, -7],  browR: [-8, -7],  mouth: "O" },
  nervous:    { eyes: ["white_worry", "white_worry"], browL: [-5, 4],   browR: [-5, 4],   mouth: "wave", sweat: true },
  unhinged:   { eyes: ["manic", "manic"],             browL: [5, -5],   browR: [5, -5],   mouth: "teeth", rage: true },
  determined: { eyes: ["dot", "dot"],                 browL: [4, -2],   browR: [4, -2],   mouth: "smirk" },
  dazed:      { eyes: ["spiral", "spiral"],           browL: [-3, 2],   browR: [-3, 2],   mouth: "wave" },
  pained:     { eyes: ["squeeze", "squeeze"],         browL: [-4, 4],   browR: [-4, 4],   mouth: "teethGrin", sweat: true },
  whisper:    { eyes: ["dash", "lid"],                browL: [1, -1],   browR: [1, -1],   mouth: "o" },
};

/** Optional mustache (lifted cleanly above the mouth so expressions stay readable). */
function drawMustache(p: Pen, spec: StickCharacterSpec, mx: number, my: number, u: number) {
  const mCol = spec.mustacheColor ?? "#3c2820";
  if (spec.mustache === "handlebar") {
    for (const side of [-1, 1]) {
      p.stroke(throughCurve([mx, my - 9.5 * u], [mx + side * 11 * u, my - 7.5 * u], [mx + side * 19 * u, my - 10.5 * u]), 4.0 * u, mCol);
    }
  } else if (spec.mustache === "bushy") {
    p.poly([
      [mx - 16 * u, my - 6.5 * u],
      [mx - 6.5 * u, my - 13.5 * u],
      [mx, my - 11.5 * u],
      [mx + 6.5 * u, my - 13.5 * u],
      [mx + 16 * u, my - 6.5 * u],
      [mx, my - 8.5 * u],
    ], mCol, 1.7 * u);
  } else if (spec.mustache === "stubble") {
    for (let i = -3; i <= 3; i++) p.dot(mx + i * 5 * u, my + 7 * u + (Math.abs(i) % 2) * 2.5 * u, 1.2 * u, "rgba(40,26,34,0.45)");
  } else if (spec.mustache === "goatee") {
    p.ell(mx, my + 9 * u, 7 * u, 5 * u, mCol, 0, 0, 180);
  }
}

function drawSweatDrop(p: Pen, sx: number, sy: number, u: number, s = 1) {
  p.poly([
    [sx, sy - 9 * u * s],
    [sx + 5.2 * u * s, sy + 1 * u * s],
    [sx + 3.8 * u * s, sy + 7.2 * u * s],
    [sx, sy + 8.4 * u * s],
    [sx - 3.8 * u * s, sy + 7.2 * u * s],
    [sx - 5.2 * u * s, sy + 1 * u * s],
  ], "#8ed6ff", 2.2 * u * Math.min(1, s + 0.2));
  p.dot(sx - 1.5 * u * s, sy + 1.5 * u * s, 1.5 * u * s, "#ffffff");
}

const clampN = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/**
 * Face rig: draws a continuous `FaceState` (see face.ts). Eyes are clipped between the upper and lower lid
 * lines (so half-lids, smug lower lids and blinks are one mechanism), brows are independent per side, and the
 * mouth is built from its corners, so smirks, sneers and grimaces fall out of the numbers instead of presets.
 */
function drawFaceRig(
  p: Pen,
  hp: P2[],
  cx: number,
  cy: number,
  W: number,
  spec: StickCharacterSpec,
  opts: StickPoseOpts,
  F: FaceState,
  blink: number,
  hasBrim: boolean,
) {
  const u = W / 100;
  const facing = opts.facing ?? 0;
  const down = clampN(opts.lookDown ?? 0, 0, 1);
  const head = spec.headColor ?? WHITE;
  const fx = cx + 7.5 * u * facing;
  const ey = cy + (2 + 11 * down) * u;
  const ex = 12.8 * u;
  const lw = 3.5 * u;
  const es = clampN(F.eyeSize, 0.6, 1.7);
  const gx = clampN(F.gaze[0] + (opts.look ?? 0), -1, 1);
  const gy = clampN(F.gaze[1] + down * 0.6, -1, 1);

  // Dread / rage shadow over the top of the face.
  if (F.gloom > 0.01) p.clip(hp, () => {
    const g = p.g;
    const [gx0, gy0] = p.P(fx, cy - 30 * u);
    const gr = g.createRadialGradient(gx0, gy0, 4 * u, gx0, gy0, 48 * u);
    gr.addColorStop(0, `rgba(32, 10, 40, ${0.7 * F.gloom})`);
    gr.addColorStop(0.55, `rgba(50, 20, 60, ${0.33 * F.gloom})`);
    gr.addColorStop(1, "rgba(50, 20, 60, 0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(gx0, gy0, 48 * u, 0, Math.PI * 2);
    g.fill();
    if (F.gloom > 0.5) {
      for (const k of [-2, -1, 0, 1, 2]) {
        const lx = fx + k * 7 * u;
        p.stroke([[lx, cy - 44 * u + Math.abs(k) * 3 * u], [lx, cy - 26 * u + Math.abs(k) * 2 * u]], 1.6 * u, `rgba(40,20,60,${0.8 * F.gloom})`);
      }
    }
  });

  for (const side of [-1, 1] as const) {
    const i = side < 0 ? 0 : 1;
    const x = fx + side * ex;
    if (p.facingCos(x, ey) < 0.17) continue;
    const br = F.brow[i];
    const lidAmt = clampN(Math.max(F.lid[i], blink), 0, 1);
    const lowAmt = clampN(F.lowLid[i], 0, 1);
    const tiltSlope = clampN(br.tilt, -6, 6) * 0.3 * u; // lids follow the brows: angry lids slope down to the nose

    // Bags under the eyes (drawn first so the eye sits on top).
    if (F.bags > 0.01) {
      p.g.save();
      p.g.globalAlpha *= clampN(F.bags, 0, 1);
      p.arc(x, ey + 8.5 * u * es, 8.2 * u, 3.8 * u, 20, 160, 2.0 * u, "rgba(98,70,120,0.75)");
      p.arc(x + side * 1.5 * u, ey + 12 * u * es, 5.5 * u, 2.4 * u, 30, 150, 1.4 * u, "rgba(98,70,120,0.45)");
      p.g.restore();
    }
    if (F.blush > 0.01) {
      p.g.save();
      p.g.globalAlpha *= 0.5 * clampN(F.blush, 0, 1);
      p.ell(x + side * 3 * u, ey + 11 * u, 7.5 * u, 3.4 * u, "#ff7f8e", 0);
      p.g.restore();
    }

    if (F.eye === "happy") {
      p.arc(x, ey + 3.5 * u, 9.0 * u * es, 6.8 * u * es, 200, 340, 3.8 * u);
    } else if (F.eye === "squeeze") {
      p.stroke([[x + 6.5 * u * side, ey - 5.2 * u], [x - 6.5 * u * side, ey], [x + 6.5 * u * side, ey + 5.2 * u]], lw);
    } else if (F.eye === "spiral") {
      const s: P2[] = [];
      for (let t = 1; t < 15; t++) s.push([x + Math.cos(t * 0.9) * t * 0.55 * u, ey + Math.sin(t * 0.9) * t * 0.55 * u]);
      p.stroke(s, 2.5 * u);
    } else {
      const white = F.eye === "white";
      const rx = (white ? 8.6 : 4.1) * u * es;
      const ry = (white ? 9.2 : 5.4) * u * es;
      const cxE = white ? x : x + gx * 3.8 * u;
      const cyE = white ? ey : ey + gy * 2.2 * u;
      const top = cyE - ry, bot = cyE + ry;
      // Upper lid line height at the inner and outer ends of the eye.
      const lidY = top + 2 * ry * lidAmt;
      const lowY = bot - ry * 1.15 * lowAmt;
      if (lidAmt >= 0.93 || lowY - lidY < 1.6 * u) {
        // Shut: one line, curved down a touch when smiling under it.
        const yy = Math.min(Math.max(lidY, cyE - ry * 0.2), lowY);
        const hw = (white ? 9.4 : 8.5) * u;
        p.stroke(throughCurve([x - hw, yy], [x, yy + (lowAmt > 0.3 ? -1.6 : 0.8) * u], [x + hw, yy]), lw);
      } else {
        const wide = rx + 2.5 * u;
        // Inner end of the lid is toward the nose (screen x toward fx).
        const inner = -side; // inner direction in screen x
        const upIn = lidY + tiltSlope, upOut = lidY - tiltSlope * 0.6;
        const yAt = (sx: number, a: number, b: number) => {
          const tt = (sx - (x - wide)) / (2 * wide);
          // tt=0 at screen-left end. Inner end is screen-left for the right eye (side 1).
          const leftV = inner < 0 ? a : b, rightV = inner < 0 ? b : a;
          return leftV + (rightV - leftV) * tt;
        };
        const lowIn = lowY, lowOut = lowY + 0.8 * u;
        // Lower lid bows up in the middle (a smiling, smug squint), so the open region is a half-moon.
        const bow = 3.2 * u * lowAmt * es;
        const lowLine = throughCurve([x + wide, yAt(x + wide, lowIn, lowOut)], [x, lowY - bow],
          [x - wide, yAt(x - wide, lowIn, lowOut)], 10);
        const region: P2[] = [
          [x - wide, yAt(x - wide, upIn, upOut)], [x + wide, yAt(x + wide, upIn, upOut)], ...lowLine,
        ];
        p.clip(region, () => {
          if (white) {
            p.ell(x, cyE, rx, ry, "#ffffff", 2.4 * u);
            const px = x + gx * 4.2 * u * es;
            const py = cyE + (0.8 + gy * 3.2) * u * es;
            p.dot(px, py, 2.7 * u * clampN(F.pupil, 0.5, 1.6) * Math.min(1.15, es), INK);
          } else {
            p.ell(cxE, cyE, rx, ry, INK, 0);
          }
        });
        if (lidAmt > 0.04) {
          const xa = x - (white ? rx + 0.8 * u : 8 * u), xb = x + (white ? rx + 0.8 * u : 8 * u);
          p.stroke([[xa, yAt(xa, upIn, upOut)], [xb, yAt(xb, upIn, upOut)]], white ? 2.8 * u : lw);
        }
        if (lowAmt > 0.06) {
          const xa = x - (white ? rx : 7 * u), xb = x + (white ? rx : 7 * u);
          const ya = yAt(xa, lowIn, lowOut), yb = yAt(xb, lowIn, lowOut);
          p.stroke(throughCurve([xa, ya], [x, lowY - bow], [xb, yb], 8), 2.4 * u);
        }
      }
    }

    // Laughing / crying tears from the outer corner.
    if (F.tears > 0.05) {
      const t0: P2 = [x + side * 8 * u, ey + 3 * u];
      const len = 22 * u * clampN(F.tears, 0, 1);
      const pts = throughCurve(t0, [x + side * 12 * u, ey + 3 * u + len * 0.5], [x + side * 11 * u, ey + 3 * u + len], 8);
      p.band(pts, "#8ed6ff", 4.2 * u, 1.3 * u, "round");
    }

    // Brows: inner end (toward the nose) and outer end move separately.
    const by = ey - (hasBrim ? 15.0 : 17.2) * u - (F.eye === "white" ? Math.max(0, es - 1) * 9 * u + 1.5 * u : 0);
    const yB = by - br.y * u;
    const pIn: P2 = [x - side * 9.0 * u, yB + br.tilt * u];
    const pOut: P2 = [x + side * 9.0 * u, yB - br.tilt * 0.6 * u];
    const pMid: P2 = [(pIn[0] + pOut[0]) * 0.5, (pIn[1] + pOut[1]) * 0.5 - (1.2 + br.arch * 1.3) * u];
    p.stroke(throughCurve(pIn, pMid, pOut, 8), 3.7 * u, INK);
  }

  // Anger vein at the temple.
  if (F.vein > 0.05) {
    const vx = fx + 30 * u, vy = ey - 22 * u, s = 4.2 * u * clampN(F.vein, 0.4, 1);
    for (const [a, b] of [[[-1, -0.3], [-0.3, -1]], [[0.3, -1], [1, -0.3]], [[1, 0.3], [0.3, 1]], [[-0.3, 1], [-1, 0.3]]] as const) {
      p.stroke(throughCurve([vx + a[0] * s, vy + a[1] * s], [vx + (a[0] + b[0]) * 0.25 * s, vy + (a[1] + b[1]) * 0.25 * s], [vx + b[0] * s, vy + b[1] * s], 6), 1.9 * u, "#c72434");
    }
  }

  const hasUpperStache = spec.mustache === "bushy" || spec.mustache === "handlebar";
  const mx = cx + 8 * u * facing + F.mouth.shift * u;
  const my = cy + (21 + (hasUpperStache ? 3.5 : 0) + 6.5 * down) * u;
  drawMustache(p, spec, cx + 8 * u * facing, my, u);

  if (p.facingCos(mx, my) >= 0.17) {
    let M = F.mouth;
    const talk = opts.talk && opts.talk !== "none" ? opts.talk : null;
    if (talk) {
      const open = { closed: 0, mid: 0.4, wide: 0.75, o: 0.5, teeth: 0.4 }[talk];
      M = talk === "closed" ? { ...M, shape: M.shape === "line" || M.shape === "wave" ? M.shape : "line" }
        : talk === "o" ? { ...M, shape: "o", open, w: 0.8 }
        : talk === "teeth" ? { ...M, shape: "teeth", open }
        : { ...M, shape: "open", open: Math.max(open, M.shape === "open" ? M.open : 0) };
    }
    const hw = 9.2 * u * clampN(M.w, 0.4, 1.7) * (M.shape === "teeth" ? 1.2 : 1);
    const cL = clampN(M.corner[0], -1.3, 1.3), cR = clampN(M.corner[1], -1.3, 1.3);
    const yl = my - cL * 5 * u, yr = my - cR * 5 * u;
    const ymid = my + (cL + cR) * 0.5 * 2.4 * u;
    const topCurve = throughCurve([mx - hw, yl], [mx, ymid], [mx + hw, yr], 12);
    const open = clampN(M.open, 0, 1.2);

    if (M.shape === "line" || M.shape === "wave") {
      if (M.tongue > 0.05) {
        const tx = mx + hw * 0.35, ty = (ymid + yr) * 0.5 + 1 * u;
        const th = 7.5 * u * clampN(M.tongue, 0, 1);
        p.ell(tx, ty + th * 0.5, 4.4 * u, th * 0.62 + 1.2 * u, TONGUE, 2.2 * u);
        p.stroke([[tx, ty + 1 * u], [tx, ty + th * 0.6]], 1.2 * u, "#b8404e");
      }
      if (M.shape === "wave") {
        const s: P2[] = [];
        for (let i = 0; i <= 12; i++) s.push([mx - hw * 1.1 + i * hw * 2.2 / 12, my + (cL + cR) * -1.2 * u + 2.2 * u * Math.sin(i * 1.35)]);
        p.stroke(s, 3.1 * u);
      } else {
        p.stroke(topCurve, 3.6 * u, INK);
      }
    } else if (M.shape === "o") {
      const rx = 4.4 * u * M.w + open * 5.4 * u, ry = 5 * u + open * 7.2 * u;
      p.ell(mx, my + open * 2.2 * u, rx, ry, MOUTH_DARK, 0);
      if (open > 0.6) p.ell(mx, my + open * 2.2 * u + ry * 0.55, rx * 0.55, ry * 0.3, TONGUE, 0);
      p.ell(mx, my + open * 2.2 * u, rx, ry, null, 2.8 * u);
    } else {
      const teeth = M.shape === "teeth";
      const drop = teeth ? (6 + open * 11) * u : (2 + open * 16) * u;
      // Open mouths are a D (lips meet at the corners); teeth are a bar with rounded ends that bends with
      // the corners (a grin curves up, a grimace curves down), like the reference's clenched-teeth mouths.
      const n = topCurve.length - 1;
      const botCurve = teeth
        ? topCurve.map(([x, y], i): P2 => [x, y + drop * (0.55 + 0.45 * Math.sin(Math.PI * i / n))]).reverse()
        : throughCurve([mx + hw, yr], [mx, ymid + drop], [mx - hw, yl], 12);
      const shape: P2[] = [...topCurve, ...botCurve];
      if (teeth) {
        p.poly(shape, "#ffffff", 0);
        p.clip(shape, () => {
          const bite = topCurve.map(([x, y], i): P2 => [x, y + drop * (0.55 + 0.45 * Math.sin(Math.PI * i / n)) * 0.5]);
          p.stroke(bite, 1.6 * u, INK);
          for (const fr of [-0.5, 0, 0.5]) {
            const xx = mx + fr * hw;
            p.stroke([[xx, ymid - 10 * u], [xx, ymid + drop + 10 * u]], 1.5 * u, INK);
          }
        });
      } else {
        p.poly(shape, MOUTH_DARK, 0);
        p.clip(shape, () => {
          if (open > 0.25) p.stroke(topCurve.map(([a, b]): P2 => [a, b + 1.4 * u]), 3.6 * u, "#ffffff");
          if (M.tongue > 0.05 || open > 0.55) p.ell(mx + 2 * u, ymid + drop * 0.85, hw * 0.45, drop * 0.32, TONGUE, 0);
        });
      }
      p.poly(shape, null, 2.8 * u);
    }
  }

  if (F.sweat > 0.05 && !p.wrap) {
    const sx = cx + 36 * u * (facing || 1), sy = cy - 19 * u;
    drawSweatDrop(p, sx, sy, u, clampN(0.6 + F.sweat * 0.4, 0.6, 1));
    if (F.sweat > 0.75) drawSweatDrop(p, cx - 34 * u * (facing || 1), sy + 8 * u, u, 0.6);
  }
}

function drawFace2D(
  p: Pen,
  hp: P2[],
  cx: number,
  cy: number,
  W: number,
  spec: StickCharacterSpec,
  opts: StickPoseOpts,
  blink: number,
  hasBrim: boolean,
) {
  const u = W / 100;
  const facing = opts.facing ?? 0;
  const look = opts.look ?? 0;
  const down = Math.min(1, Math.max(0, opts.lookDown ?? 0));
  const expr = opts.expr ?? "deadpan";
  const F = EXPRS[expr];
  const fx = cx + 7.5 * u * facing;
  const ey = cy + (2 + 11 * down) * u;
  const ex = (F.eyes[0] === "shock" || F.eyes[0] === "manic" ? 11.4 : 13.0) * u;
  const lw = 3.5 * u;

  // Soft feathered rage shadow clipped cleanly to head contour (Pink Prison unhinged look!)
  if (F.rage) {
    p.clip(hp, () => {
      const g = p.g;
      const [gx, gy] = p.P(fx, cy - 30 * u);
      const gr = g.createRadialGradient(gx, gy, 4 * u, gx, gy, 48 * u);
      gr.addColorStop(0, "rgba(32, 10, 22, 0.72)");
      gr.addColorStop(0.55, "rgba(60, 14, 28, 0.35)");
      gr.addColorStop(1, "rgba(60, 14, 28, 0.0)");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(gx, gy, 48 * u, 0, Math.PI * 2);
      g.fill();
    });
    // Crimson anger ticks near temples
    p.stroke([[fx - 31 * u, ey - 16 * u], [fx - 25 * u, ey - 11 * u], [fx - 27 * u, ey - 6 * u]], 1.8 * u, "#c72434");
    p.stroke([[fx + 31 * u, ey - 16 * u], [fx + 25 * u, ey - 11 * u], [fx + 27 * u, ey - 6 * u]], 1.8 * u, "#c72434");
  }

  for (const side of [-1, 1] as const) {
    const x = fx + side * ex;
    if (p.facingCos(x, ey) < 0.17) continue; // turned past the silhouette
    const lx = x + look * 3.8 * u;
    const kind: EyeKind = blink >= 0.9 ? "dash" : F.eyes[side < 0 ? 0 : 1];

    if (kind === "dot") {
      p.ell(lx, ey, 4.1 * u, 5.4 * u, INK, 0);
      if (blink >= 0.35 && blink < 0.9) {
        p.ell(lx, ey - 3.4 * u, 6.2 * u, 4.5 * u, spec.headColor ?? WHITE, 0);
        p.stroke([[x - 8 * u, ey - 1 * u], [x + 8 * u, ey - 1 * u]], lw);
      }
    } else if (kind === "small") {
      p.ell(lx, ey, 3.0 * u, 4.4 * u, INK, 0);
    } else if (kind === "lid") {
      p.ell(lx, ey - 0.5 * u, 7.6 * u, 6.4 * u, INK, 0, 0, 180);
      p.stroke([[x - 9.8 * u, ey - 0.5 * u], [x + 9.8 * u, ey - 0.5 * u]], lw);
    } else if (kind === "white_side") {
      // Rick's Clips half-lidded white sclera eyes with darting black pupils (skeptical / smirk / awkward!)
      const rx = 9.4 * u, ry = 6.2 * u;
      p.ell(x, ey + 0.5 * u, rx, ry, "#ffffff", 2.4 * u);
      const px = x + Math.max(-1, Math.min(1, look)) * 4.2 * u;
      p.dot(px, ey + (1.0 + 2.5 * down) * u, 2.7 * u, INK);
      // Clean flat upper lid slicing top 30% of sclera
      p.poly([
        [x - rx - 1 * u, ey - ry - 2 * u],
        [x + rx + 1 * u, ey - ry - 2 * u],
        [x + rx + 1 * u, ey - 1.5 * u],
        [x - rx - 1 * u, ey - 1.5 * u],
      ], spec.headColor ?? WHITE, 0);
      p.stroke([[x - rx - 0.8 * u, ey - 1.5 * u], [x + rx + 0.8 * u, ey - 1.5 * u]], 2.8 * u);
    } else if (kind === "white_worry") {
      // Rick's Clips wide nervous eyes with small alert darting pupils
      const rx = 8.4 * u, ry = 9.4 * u;
      p.ell(x, ey, rx, ry, "#ffffff", 2.4 * u);
      const px = x + Math.max(-1, Math.min(1, look)) * 3.4 * u;
      p.dot(px, ey + (0.6 + 3.0 * down) * u, 2.5 * u, INK);
    } else if (kind === "happy") {
      // Bold cheerful curved ^ ^ eyes (Japan Job toothy grin look!)
      p.arc(x, ey + 3.5 * u, 9.0 * u, 6.8 * u, 200, 340, 3.8 * u);
    } else if (kind === "dash") {
      p.stroke([[x - 8.5 * u, ey], [x + 8.5 * u, ey]], lw);
    } else if (kind === "squeeze") {
      p.stroke([[x + 6.5 * u * side, ey - 5.2 * u], [x - 6.5 * u * side, ey], [x + 6.5 * u * side, ey + 5.2 * u]], lw);
    } else if (kind === "shock" || kind === "manic") {
      // Iconic huge wide white Rick shock eyes (touching oval scleras + crisp small pupils!)
      const rx = 11.4 * u, ry = (kind === "shock" ? 13.0 : 11.4) * u;
      p.ell(x, ey, rx, ry, "#ffffff", 2.6 * u);
      if (kind === "manic") {
        p.stroke([[x - 9 * u, ey - 2.5 * u], [x - 5 * u, ey - 0.5 * u]], 1.2 * u, "#d82230");
        p.stroke([[x + 9 * u, ey + 2 * u], [x + 5.5 * u, ey + 0.5 * u]], 1.2 * u, "#d82230");
      }
      const px = x + Math.max(-1, Math.min(1, look)) * 3.8 * u;
      p.dot(px - side * 0.8 * u, ey + (0.8 + 4.0 * down) * u, (kind === "manic" ? 2.4 : 2.9) * u, INK);
    } else {
      const s: P2[] = [];
      for (let t = 1; t < 15; t++) s.push([x + Math.cos(t * 0.9) * t * 0.55 * u, ey + Math.sin(t * 0.9) * t * 0.55 * u]);
      p.stroke(s, 2.5 * u);
    }

    // Expressive curved eyebrows (positioned clearly below hairline so they ALWAYS pop on white!)
    const [dI, dO] = side < 0 ? F.browL : F.browR;
    const by = ey - (hasBrim ? 15.0 : 17.2) * u;
    if (kind === "shock") {
      p.arc(x, by - 5.0 * u, 9.5 * u, 4.0 * u, 200, 340, 3.6 * u);
    } else {
      const pA: P2 = [x - side * 9.0 * u, by + dI * u];
      const pB: P2 = [x + side * 9.0 * u, by + dO * u];
      const arch = dI < 0 && dO < 0 ? -2.4 * u : dI > 3 ? 1.5 * u : -1.2 * u;
      const pM: P2 = [(pA[0] + pB[0]) * 0.5, (pA[1] + pB[1]) * 0.5 + arch];
      p.stroke(throughCurve(pA, pM, pB, 8), 3.7 * u, INK);
    }
  }

  const hasUpperStache = spec.mustache === "bushy" || spec.mustache === "handlebar";
  const mx = cx + 8 * u * facing;
  const my = cy + (21 + (hasUpperStache ? 3.5 : 0) + 6.5 * down) * u;
  const mw = 3.6 * u;

  drawMustache(p, spec, mx, my, u);

  // Mouth (lip-sync viseme override when speaking!)
  const talk = opts.talk && opts.talk !== "none" ? opts.talk : null;
  const mouthHidden = p.facingCos(mx, my) < 0.17;
  const mKey = mouthHidden ? "none" : talk ? ({ closed: "dash", mid: "talkMid", wide: "laugh", o: "o", teeth: "teethGrin" }[talk]) : F.mouth;

  const dmouth = (rx: number, ry: number, y: number, tongue = false) => {
    p.ell(mx, y, rx, ry, MOUTH_DARK, 0, 0, 180);
    p.clip([[mx - rx, y], [mx + rx, y], [mx + rx, y + 3.4 * u], [mx - rx, y + 3.4 * u]], () => {
      p.ell(mx, y, rx, ry, "#ffffff", 0, 0, 180);
    });
    if (tongue) p.ell(mx + 2 * u, y + 0.62 * ry, 0.42 * rx, 0.30 * ry, TONGUE, 0);
    p.ell(mx, y, rx, ry, null, 2.8 * u, 0, 180);
  };

  const drawRoundedTeethBox = (wHalf: number, hHalf: number, yCenter: number) => {
    const g = p.g;
    const [px, py] = p.P(mx, yCenter);
    const r = Math.min(hHalf * 0.72, 6.2 * u);
    g.save();
    g.translate(px, py);
    if (p.rot) g.rotate(p.rot[0]);
    g.beginPath();
    g.roundRect(-wHalf, -hHalf, wHalf * 2, hHalf * 2, r);
    g.fillStyle = "#ffffff";
    g.fill();
    g.save();
    g.clip();
    g.strokeStyle = INK;
    g.lineWidth = 1.6 * u;
    // Center horizontal bite line + 3 crisp vertical tooth lines (classic Japan Job grin!)
    g.beginPath();
    g.moveTo(-wHalf, 0);
    g.lineTo(wHalf, 0);
    for (const frac of [-0.52, 0, 0.52]) {
      g.moveTo(frac * wHalf, -hHalf);
      g.lineTo(frac * wHalf, hHalf);
    }
    g.stroke();
    g.restore();
    // Re-trace the rounded capsule border so the outer ink outline renders crisply!
    g.beginPath();
    g.roundRect(-wHalf, -hHalf, wHalf * 2, hHalf * 2, r);
    g.strokeStyle = INK;
    g.lineWidth = 3.0 * u;
    g.stroke();
    g.restore();
  };

  switch (mKey) {
    case "dash":
      p.stroke([[mx - 6.5 * u, my], [mx + 6.5 * u, my - 0.8 * u]], mw);
      break;
    case "dashTilt":
      p.stroke([[mx - 7.5 * u, my + 1.6 * u], [mx + 7.5 * u, my - 1.8 * u]], mw);
      break;
    case "skepticalCrook":
      // Expressive crooked mouth with subtle downward corner (clearly legible from any distance!)
      p.stroke(throughCurve([mx - 9.5 * u, my + 2.8 * u], [mx + 0.5 * u, my - 0.5 * u], [mx + 9.0 * u, my - 2.6 * u], 10), 3.6 * u, INK);
      break;
    case "frown":
      p.arc(mx, my + 3.2 * u, 7.5 * u, 4.0 * u, 200, 340, mw);
      break;
    case "frownDeep":
      // Ancient Jar Emperor deep downward frown + tiny chin crease!
      p.arc(mx, my + 5.0 * u, 10.5 * u, 5.8 * u, 200, 340, 3.6 * u);
      p.stroke([[mx - 3.5 * u, my + 6.5 * u], [mx + 3.5 * u, my + 6.5 * u]], 1.8 * u, INK);
      break;
    case "smirk":
      p.stroke(throughCurve([mx - 7.5 * u, my + 0.8 * u], [mx + 1.5 * u, my + 2.5 * u], [mx + 10.5 * u, my - 3.4 * u], 10), 3.6 * u, INK);
      break;
    case "smile":
      p.arc(mx, my - 3.2 * u, 9.2 * u, 5.2 * u, 18, 162, mw);
      break;
    case "smileWide":
      p.arc(mx, my - 4.2 * u, 12.2 * u, 6.8 * u, 15, 165, mw);
      break;
    case "toothySmile": {
      // Space Flush wide curved white toothy crescent grin!
      const rx = 13.5 * u, ry = 7.6 * u, y0 = my - 2.2 * u;
      p.ell(mx, y0, rx, ry, "#ffffff", 0, 0, 180);
      p.clip([[mx - rx, y0], [mx + rx, y0], [mx + rx, y0 + ry], [mx - rx, y0 + ry]], () => {
        for (const k of [-1, 0, 1]) p.stroke([[mx + k * 5.2 * u, y0], [mx + k * 5.2 * u, y0 + ry]], 1.5 * u, INK);
      });
      p.ell(mx, y0, rx, ry, null, 2.7 * u, 0, 180);
      p.stroke([[mx - rx, y0], [mx + rx, y0]], 2.7 * u, INK);
      break;
    }
    case "teethGrin":
      // Iconic Rick's Clips rounded-pill toothy grin!
      drawRoundedTeethBox(13.5 * u, 7.6 * u, my + 0.5 * u);
      break;
    case "grin":
      dmouth(12.8 * u, 8.8 * u, my - 1 * u);
      break;
    case "talkMid":
      dmouth(9.8 * u, 6.4 * u, my - 0.5 * u, true);
      break;
    case "laugh":
      dmouth(16.2 * u, 11.8 * u, my, true);
      break;
    case "o":
      p.ell(mx + 2 * u, my, 4.4 * u, 5.0 * u, MOUTH_DARK, 2.6 * u);
      break;
    case "O":
      p.ell(mx, my + 2.2 * u, 9.8 * u, 12.2 * u, MOUTH_DARK, 3.0 * u);
      p.ell(mx, my + 8.0 * u, 5.2 * u, 3.4 * u, TONGUE, 0);
      p.ell(mx, my + 2.2 * u, 9.8 * u, 12.2 * u, null, 3.0 * u);
      break;
    case "wave": {
      const s: P2[] = [];
      for (let i = 0; i <= 12; i++) s.push([mx - 10.5 * u + i * 1.75 * u, my + 2.2 * u * Math.sin(i * 1.35)]);
      p.stroke(s, 3.1 * u);
      break;
    }
    case "teeth":
      drawRoundedTeethBox(13.2 * u, 5.8 * u, my + 0.4 * u);
      break;
  }

  if ((opts.sweat || F.sweat) && !p.wrap) {
    const sx = cx + 36 * u * (facing || 1), sy = cy - 19 * u;
    p.poly([
      [sx, sy - 9 * u],
      [sx + 5.2 * u, sy + 1 * u],
      [sx + 3.8 * u, sy + 7.2 * u],
      [sx, sy + 8.4 * u],
      [sx - 3.8 * u, sy + 7.2 * u],
      [sx - 5.2 * u, sy + 1 * u],
    ], "#8ed6ff", 2.2 * u);
    // Crisp white specular gleam inside sweat drop (Space worry look!)
    p.dot(sx - 1.5 * u, sy + 1.5 * u, 1.5 * u, "#ffffff");
  }
}

// =============================================================================
// 3. HAND-DRAWN 2D HAIR, HATS & ACCESSORIES (authentic organic 2D Rick's Clips!)
// =============================================================================
function drawHairBack2D(p: Pen, style: StickHairStyle, color: string, cx: number, hc: number, H: Blob, ow: number) {
  if (style !== "bob") return;
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100;
  // Sleeker fitted bob silhouette framing the round head without overwhelming the white face
  const pts: P2[] = [];
  const rx = 52 * u, ry = 51 * u;
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI + (i / 24) * Math.PI;
    pts.push([cx + Math.cos(a) * rx, hc - 3 * u + Math.sin(a) * ry]);
  }
  pts.push(...quadCurve([cx + rx, hc - 3 * u], [cx + 55 * u, hc + 22 * u], [cx + 49 * u, hc + 0.44 * HH], 8).slice(1));
  pts.push([cx + 30 * u, hc + 0.48 * HH], [cx - 30 * u, hc + 0.48 * HH]);
  pts.push(...quadCurve([cx - 49 * u, hc + 0.44 * HH], [cx - 55 * u, hc + 22 * u], [cx - rx, hc - 3 * u], 8));
  p.poly(pts, mul(color, [0.82, 0.80, 0.86]), ow * 0.86);
}

function drawHairFront2D(
  p: Pen,
  style: StickHairStyle,
  color: string,
  clipCol: string | undefined,
  hp: P2[],
  cx: number,
  hc: number,
  H: Blob,
  light: number,
  ow: number,
  facing: number,
) {
  if (style === "none") return;
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, crown = hc - H.b;
  const sh = mul(color, SH_CLOTH);

  if (style === "tuft") {
    // Space Flush "NEW GUY": smooth skull-hugging crown with soft organic swept tuft peaks!
    const tuft: P2[] = [
      ...quadCurve([cx - 46 * u, crown + 0.30 * HH], [cx - 46 * u, crown + 0.08 * HH], [cx - 26 * u, crown - 0.01 * HH], 6),
      ...quadCurve([cx - 26 * u, crown - 0.01 * HH], [cx - 12 * u, crown - 0.06 * HH], [cx - 6 * u, crown + 0.02 * HH], 5).slice(1),
      ...quadCurve([cx - 6 * u, crown + 0.02 * HH], [cx + 4 * u, crown - 0.11 * HH], [cx + 16 * u, crown + 0.01 * HH], 6).slice(1),
      ...quadCurve([cx + 16 * u, crown + 0.01 * HH], [cx + 34 * u, crown - 0.04 * HH], [cx + 46 * u, crown + 0.30 * HH], 7).slice(1),
      ...quadCurve([cx + 46 * u, crown + 0.30 * HH], [cx, crown + 0.16 * HH], [cx - 46 * u, crown + 0.30 * HH], 8).slice(1),
    ];
    p.shadedFill(tuft, color, sh, light, 46 * u);
    p.poly(tuft, null, ow * 0.82);
  } else if (style === "curly") {
    // Pink Prison inmate: lush hand-drawn cloud of overlapping curls!
    const puffs: [number, number, number][] = [
      [-38, 12, 16], [-24, -2, 18], [-6, -9, 19], [14, -6, 18], [32, 2, 17], [42, 14, 15],
      [-14, 10, 15], [8, 10, 16], [24, 12, 14],
    ];
    for (const [dx, dy, r] of puffs) p.ell(cx + dx * u, crown + (dy + 12) * u, r * u, r * 0.88 * u, INK, ow * 0.9);
    for (const [dx, dy, r] of puffs) p.ell(cx + dx * u, crown + (dy + 12) * u, r * u, r * 0.88 * u, color, 0);
    p.arc(cx - 12 * u, crown + 14 * u, 9 * u, 7 * u, 210, 350, 2.2 * u, sh);
    p.arc(cx + 14 * u, crown + 12 * u, 10 * u, 7 * u, 190, 330, 2.2 * u, sh);
  } else if (style === "parted") {
    // Pink Prison scientist: sleek flush hair cap clipped tightly INSIDE head contour with clean curved hairline!
    const partX = cx - (facing || 1) * 16 * u;
    const bandY = crown + 0.25 * HH;
    const headClip = hp.map(([x, y]) => [cx + (x - cx) * 1.01, hc + (y - hc) * 1.01] as P2);
    p.clip(headClip, () => {
      const cap: P2[] = [
        [cx - 65 * u, crown - 12 * u],
        [cx + 65 * u, crown - 12 * u],
        [cx + 65 * u, bandY + 6 * u],
        [partX + 8 * u, bandY - 2 * u],
        [partX, bandY - 9 * u],
        [partX - 7 * u, bandY + 1 * u],
        [cx - 65 * u, bandY + 6 * u],
      ];
      p.shadedFill(cap, color, sh, light, 52 * u);
      drawHairGloss(p, cx, crown + 0.14 * HH, 42 * u, 28 * u, light, u);
      p.stroke([
        [cx - 56 * u, bandY + 4 * u],
        [partX - 7 * u, bandY + 1 * u],
        [partX, bandY - 9 * u],
        [partX + 8 * u, bandY - 2 * u],
        [cx + 56 * u, bandY + 4 * u],
      ], ow * 0.65);
    });
  } else if (style === "bob") {
    // High parted bangs clipped cleanly inside head contour, keeping forehead & eyebrows 100% unobstructed on white!
    const bangY = crown + 0.21 * HH;
    const clipPoly = hp.map(([x, y]) => [cx + (x - cx) * 1.015, hc + (y - hc) * 1.015] as P2);
    p.clip(clipPoly, () => {
      const fillPoly: P2[] = [
        [cx - 65 * u, crown - 12 * u],
        [cx + 65 * u, crown - 12 * u],
        [cx + 65 * u, bangY + 4 * u],
        [cx + 14 * u, bangY - 3 * u],
        [cx - 20 * u, bangY + 4 * u],
        [cx - 65 * u, bangY + 3 * u],
      ];
      p.shadedFill(fillPoly, color, sh, light, 55 * u);
      drawHairGloss(p, cx, crown + 0.14 * HH, 44 * u, 28 * u, light, u);
      p.stroke([[cx - 56 * u, bangY + 3 * u], [cx - 20 * u, bangY + 4 * u], [cx + 14 * u, bangY - 3 * u], [cx + 56 * u, bangY + 4 * u]], ow * 0.65);
    });
    if (clipCol) {
      p.band([[cx + 16 * u, bangY - 9 * u], [cx + 32 * u, bangY - 5 * u]], clipCol, 4.8 * u, 1.7 * u, "round");
    }
  } else if (style === "bun") {
    p.ell(cx, crown - 12 * u, 18 * u, 15 * u, color, ow * 0.85);
    p.band([[cx - 13 * u, crown - 1 * u], [cx + 13 * u, crown - 1 * u]], "#e85a68", 4.5 * u, 1.6 * u, "round");
    drawHairFront2D(p, "parted", color, undefined, hp, cx, hc, H, light, ow, facing);
  } else if (style === "spiky") {
    // Organic curved tousled hair hugging the skull with 3 soft swept spikes (not a paper crown!)
    const spikes: P2[] = [
      ...quadCurve([cx - 46 * u, crown + 0.28 * HH], [cx - 48 * u, crown + 0.04 * HH], [cx - 28 * u, crown - 0.06 * HH], 6),
      ...quadCurve([cx - 28 * u, crown - 0.06 * HH], [cx - 18 * u, crown + 0.02 * HH], [cx - 6 * u, crown - 0.14 * HH], 6).slice(1),
      ...quadCurve([cx - 6 * u, crown - 0.14 * HH], [cx + 4 * u, crown - 0.01 * HH], [cx + 20 * u, crown - 0.10 * HH], 6).slice(1),
      ...quadCurve([cx + 20 * u, crown - 0.10 * HH], [cx + 44 * u, crown - 0.02 * HH], [cx + 46 * u, crown + 0.28 * HH], 7).slice(1),
      ...quadCurve([cx + 46 * u, crown + 0.28 * HH], [cx, crown + 0.14 * HH], [cx - 46 * u, crown + 0.28 * HH], 8).slice(1),
    ];
    p.shadedFill(spikes, color, sh, light, 48 * u);
    p.poly(spikes, null, ow * 0.82);
  }
}

function drawHat2D(
  p: Pen,
  style: StickHatStyle,
  color: string,
  bandColor: string,
  cx: number,
  hc: number,
  H: Blob,
  light: number,
  ow: number,
  facing: number,
) {
  if (style === "none") return;
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, crown = hc - H.b;
  const sh = mul(color, [0.62, 0.62, 0.72]);
  const hw = ow * 0.86;
  const f = facing || 1;

  if (style === "police_cap") {
    const yb = crown + 0.24 * HH;
    const body: P2[] = [
      [cx - 45 * u, yb],
      [cx - 56 * u, yb - 24 * u],
      [cx - 26 * u, yb - 36 * u],
      [cx + 26 * u, yb - 36 * u],
      [cx + 56 * u, yb - 24 * u],
      [cx + 45 * u, yb],
      [cx, yb + 4 * u],
    ];
    p.shadedFill(body, color, sh, light, 55 * u);
    p.poly(body, null, hw);
    // Band + curved dark glossy peak
    p.band([[cx - 44 * u, yb - 2 * u], [cx + 44 * u, yb - 2 * u]], "#1c202c", 7.5 * u, 1.8 * u);
    p.ell(cx + f * 4 * u, yb + 5 * u, 42 * u, 9.5 * u, "#191c26", hw * 0.8, 0, 180);
    // Subtle white visor highlight
    p.stroke([[cx - 22 * u, yb + 7 * u], [cx - 4 * u, yb + 9 * u]], 2.4 * u, "rgba(255,255,255,0.45)");
    // Gold emblem diamond
    p.poly([
      [cx, yb - 28 * u],
      [cx + 7.5 * u, yb - 19 * u],
      [cx, yb - 11 * u],
      [cx - 7.5 * u, yb - 19 * u],
    ], bandColor, 2.0 * u);
  } else if (style === "bowler") {
    // Horse Mirror bowler hat: sleek glossy curved dome + rolled side-tilted brim + warm highlight arc!
    const yb = crown + 0.25 * HH;
    const dome: P2[] = [
      [cx - 44 * u, yb],
      [cx - 42 * u, yb - 18 * u],
      [cx - 28 * u, yb - 32 * u],
      [cx,          yb - 37 * u],
      [cx + 28 * u, yb - 32 * u],
      [cx + 42 * u, yb - 18 * u],
      [cx + 44 * u, yb],
    ];
    p.shadedFill(dome, color, sh, light, 44 * u);
    p.poly(dome, null, hw);
    p.band([[cx - 43 * u, yb - 4 * u], [cx + 43 * u, yb - 4 * u]], bandColor, 6.5 * u, 1.6 * u);
    // Rolled curved brim
    p.stroke(throughCurve([cx - 60 * u, yb - 2 * u], [cx, yb + 7 * u], [cx + 60 * u, yb - 2 * u]), 11.5 * u, INK);
    p.stroke(throughCurve([cx - 58 * u, yb - 2 * u], [cx, yb + 6.5 * u], [cx + 58 * u, yb - 2 * u]), 6.0 * u, color);
    // Soft highlight crescent on dome
    p.arc(cx - 12 * u, yb - 18 * u, 16 * u, 9 * u, 200, 300, 3.0 * u, "rgba(255,245,220,0.35)");
  } else if (style === "boater") {
    const yb = crown + 0.22 * HH;
    const top: P2[] = [[cx - 34 * u, yb], [cx - 34 * u, yb - 24 * u], [cx + 34 * u, yb - 24 * u], [cx + 34 * u, yb]];
    p.shadedFill(top, color, sh, light, 35 * u);
    p.poly(top, null, hw);
    p.band([[cx - 34 * u, yb - 7 * u], [cx + 34 * u, yb - 7 * u]], bandColor, 7 * u, 1.6 * u);
    p.band([[cx - 56 * u, yb + 1 * u], [cx + 56 * u, yb + 1 * u]], color, 6.5 * u, hw * 0.45, "round");
  } else if (style === "fedora") {
    const yb = crown + 0.24 * HH;
    const top: P2[] = [[cx - 40 * u, yb], [cx - 32 * u, yb - 32 * u], [cx - 8 * u, yb - 28 * u], [cx + 12 * u, yb - 34 * u], [cx + 40 * u, yb]];
    p.shadedFill(top, color, sh, light, 42 * u);
    p.poly(top, null, hw);
    p.band([[cx - 39 * u, yb - 5 * u], [cx + 39 * u, yb - 5 * u]], bandColor, 6.5 * u, 1.6 * u);
    p.band([[cx - 62 * u, yb + 1 * u], [cx + 62 * u, yb + 1 * u]], color, 7 * u, hw * 0.45, "round");
  } else if (style === "chef_toque") {
    const yb = crown + 0.20 * HH;
    const puffs: [number, number, number][] = [[-26, -34, 18], [0, -44, 22], [26, -34, 18]];
    for (const [dx, dy, r] of puffs) p.ell(cx + dx * u, yb + dy * u, r * u, r * u, INK, hw);
    p.poly([[cx - 36 * u, yb], [cx - 38 * u, yb - 28 * u], [cx + 38 * u, yb - 28 * u], [cx + 36 * u, yb]], "#faf9f6", hw);
    for (const [dx, dy, r] of puffs) p.ell(cx + dx * u, yb + dy * u, r * u, r * u, "#ffffff", 0);
  } else if (style === "baseball_cap") {
    const yb = crown + 0.28 * HH;
    const dome: P2[] = [
      [cx - 48 * u, yb],
      [cx - 46 * u, yb - 18 * u],
      [cx - 28 * u, yb - 32 * u],
      [cx,          yb - 36 * u],
      [cx + 28 * u, yb - 32 * u],
      [cx + 46 * u, yb - 18 * u],
      [cx + 48 * u, yb],
    ];
    p.shadedFill(dome, color, sh, light, 48 * u);
    p.poly(dome, null, hw);
    p.dot(cx, yb - 37 * u, 4.5 * u, bandColor);
    // Forward-angled bill extending to facing side
    p.ell(cx + f * 18 * u, yb + 2 * u, 42 * u, 9.5 * u, bandColor, hw * 0.85, 0, 180);
  } else if (style === "beanie") {
    const yb = crown + 0.26 * HH;
    p.ell(cx, yb, 47 * u, 38 * u, color, hw, 180, 360);
    p.band([[cx - 49 * u, yb - 2 * u], [cx + 49 * u, yb - 2 * u]], bandColor, 12 * u, hw * 0.45, "round");
  } else if (style === "ski_helmet") {
    // Smooth hard-shell jump helmet sitting low over the ears, with goggles pushed up on the front:
    // a dark strap round the shell and a tinted lens with a glint. Ends above the brows so faces still read.
    const yb = crown + 0.31 * HH;
    const shell: P2[] = [];
    for (let i = 0; i <= 20; i++) {
      const a = Math.PI + (Math.PI * i) / 20;
      shell.push([cx + 52 * u * Math.cos(a), yb + 47 * u * Math.sin(a)]);
    }
    shell.push([cx + 52 * u, yb + 6 * u], [cx - 52 * u, yb + 6 * u]);
    p.shadedFill(shell, color, sh, light, 50 * u);
    p.poly(shell, null, hw);
    drawHairGloss(p, cx - f * 16 * u, yb - 32 * u, 18 * u, 7 * u, light, u);
    p.band([[cx - 51 * u, yb - 13 * u], [cx + 51 * u, yb - 13 * u]], "#22252e", 7 * u, 1.2 * u);
    const gx = cx + f * 8 * u, gy = yb - 13 * u;
    p.poly([[gx - 30 * u, gy - 9 * u], [gx + 30 * u, gy - 9 * u], [gx + 33 * u, gy + 8 * u],
      [gx + 4 * u, gy + 10 * u], [gx, gy + 5 * u], [gx - 4 * u, gy + 10 * u], [gx - 33 * u, gy + 8 * u]], "#e8912c", hw * 0.8);
    p.band([[gx - 22 * u, gy - 3 * u], [gx - 8 * u, gy - 5 * u]], "#fff3cf", 3 * u, 0, "round");
  } else if (style === "tophat") {
    const yb = crown + 0.20 * HH;
    const body: P2[] = [[cx - 32 * u, yb], [cx - 38 * u, yb - 62 * u], [cx + 38 * u, yb - 62 * u], [cx + 32 * u, yb]];
    p.shadedFill(body, color, sh, light, 40 * u);
    p.poly(body, null, hw);
    p.band([[cx - 33 * u, yb - 8 * u], [cx + 33 * u, yb - 8 * u]], bandColor, 8 * u, 1.6 * u);
    p.band([[cx - 56 * u, yb + 1 * u], [cx + 56 * u, yb + 1 * u]], color, 7 * u, hw * 0.45, "round");
  } else if (style === "hardhat") {
    const yb = crown + 0.28 * HH;
    p.ell(cx, yb, 50 * u, 38 * u, color, hw, 180, 360);
    p.poly([[cx - 8 * u, yb - 38 * u], [cx + 8 * u, yb - 38 * u], [cx + 10 * u, yb - 8 * u], [cx - 10 * u, yb - 8 * u]], color, hw * 0.7);
    p.band([[cx - 58 * u, yb + 1 * u], [cx + 58 * u, yb + 1 * u]], color, 7 * u, hw * 0.45, "round");
  } else if (style === "headlamp") {
    const yb = crown + 0.26 * HH;
    p.band([[cx - 48 * u, yb], [cx + 48 * u, yb]], "#272b38", 7.5 * u, 1.6 * u);
    p.ell(cx + f * 6 * u, yb, 11 * u, 11 * u, "#fff3b0", hw * 0.75);
  }
}

function drawAccessories2D(
  p: Pen,
  spec: StickCharacterSpec,
  cx: number,
  hc: number,
  chinY: number,
  W: number,
  facing: number,
  ow: number,
) {
  const list = spec.headgear?.accessories;
  if (!list || list.length === 0) return;
  const u = W / 100;
  const fx = cx + 7 * u * facing;
  const ey = hc + 1 * u;

  for (const kind of list) {
    if (kind === "aviators") {
      // Bank Tunnel guard aviators: sleek gold double bridge + dark teardrop lenses + crisp diagonal white reflection!
      p.stroke([[fx - 26 * u, ey - 8 * u], [fx + 26 * u, ey - 8 * u]], 2.6 * u, "#f2c64b");
      p.stroke([[fx - 7 * u, ey - 2 * u], [fx + 7 * u, ey - 2 * u]], 2.2 * u, "#f2c64b");
      for (const s of [-1, 1]) {
        const lx = fx + s * 14.5 * u;
        const lens: P2[] = [
          [lx - 11.5 * u, ey - 7 * u],
          [lx + 11.5 * u, ey - 7 * u],
          [lx + 10.5 * u, ey + 6 * u],
          [lx + 4 * u,    ey + 11 * u],
          [lx - 5 * u,    ey + 10 * u],
          [lx - 11 * u,   ey + 4 * u],
        ];
        p.poly(lens, "#1a2236", 2.6 * u);
        p.stroke([[lx - 5 * u, ey - 3 * u], [lx + 2 * u, ey + 5 * u]], 2.4 * u, "rgba(255,255,255,0.65)");
      }
    } else if (kind === "round_glasses") {
      const shown = [-1, 1].filter((s) => p.facingCos(fx + s * 14 * u, ey) > 0.1);
      if (shown.length === 2) p.stroke([[fx - 4 * u, ey], [fx + 4 * u, ey]], 2.6 * u, INK);
      const w = p.wrap;
      if (w && Math.abs(w.th) > 0.5) {
        // Turned: the near temple arm runs back from the outer rim of the near lens to the ear.
        const near = w.th > 0 ? -1 : 1;
        const rr = w.rx * Math.sqrt(Math.max(0, 1 - ((w.cy - ey) / w.ry) ** 2));
        const g = p.g;
        g.save();
        g.globalAlpha *= Math.min(1, (Math.abs(w.th) - 0.5) / 0.2);
        p.stroke([[fx + near * 25 * u, ey - 1 * u], [w.cx + near * rr * 0.97, ey - 3 * u]], 2.6 * u, INK);
        g.restore();
      }
      for (const s of shown) {
        p.ell(fx + s * 14 * u, ey, 11.5 * u, 11.5 * u, "rgba(220,240,255,0.22)", 2.8 * u);
      }
    } else if (kind === "bowtie" || kind === "bowtie_dots") {
      // Horse Mirror iconic chunky polka-dot bow tie tucked right under the chin!
      const col = spec.headgear?.bowtieColor ?? "#d93b48";
      const bx = cx + 4 * u * facing, by = chinY + 7 * u;
      for (const s of [-1, 1]) {
        const wing: P2[] = [
          [bx, by],
          [bx + s * 22 * u, by - 12 * u],
          [bx + s * 24 * u, by + 12 * u],
        ];
        p.poly(wing, col, ow * 0.55);
        if (kind === "bowtie_dots") {
          p.dot(bx + s * 12 * u, by - 3 * u, 2.8 * u, "#ffffff");
          p.dot(bx + s * 17 * u, by + 4 * u, 2.8 * u, "#ffffff");
        }
      }
      p.ell(bx, by, 6.2 * u, 6.2 * u, col, ow * 0.55);
    } else if (kind === "cigar") {
      // Horse Mirror gambler angled cigarette/cigar in mouth corner + tiny ember!
      const mx = cx + 8 * u * facing + 5 * u;
      const my = hc + 20 * u;
      const tip: P2 = [mx + 22 * u, my - 7 * u];
      p.band([[mx, my], tip], "#f4ebd6", 4.6 * u, 1.8 * u, "round");
      p.dot(tip[0], tip[1], 3.0 * u, "#ff7b29");
    }
  }
}

// =============================================================================
// 4. HAND-HELD 2D PROPS (gripped cleanly by the stick-figure ink-dot hand!)
// =============================================================================
function drawHandProp2D(p: Pen, kind: HandPropKind, hand: P2, side: -1 | 1, u: number, ow: number) {
  if (kind === "none") return;
  const [hx, hy] = hand;
  const pw = ow * 0.55;

  if (kind === "mug") {
    // Cozy steaming ceramic coffee mug!
    const mx = hx + side * 4 * u, my = hy - 2 * u;
    p.arc(mx + side * 9 * u, my, 6.5 * u, 7.5 * u, side > 0 ? -75 : 105, side > 0 ? 75 : 255, 3.2 * u, INK);
    p.poly([[mx - 9 * u, my - 11 * u], [mx + 9 * u, my - 11 * u], [mx + 8 * u, my + 10 * u], [mx - 8 * u, my + 10 * u]], "#d95645", pw);
    p.ell(mx, my - 11 * u, 9 * u, 3.2 * u, "#6e3e24", pw * 0.8);
    // Subtle steam wisps
    p.stroke(throughCurve([mx - 3 * u, my - 17 * u], [mx - 6 * u, my - 23 * u], [mx - 2 * u, my - 29 * u]), 1.6 * u, "rgba(255,255,255,0.75)");
    p.stroke(throughCurve([mx + 3 * u, my - 18 * u], [mx + 6 * u, my - 24 * u], [mx + 3 * u, my - 30 * u]), 1.6 * u, "rgba(255,255,255,0.75)");
  } else if (kind === "stopwatch") {
    // Pink Prison scientist stopwatch!
    const sy = hy - 14 * u;
    p.poly([[hx - 3 * u, sy - 15 * u], [hx + 3 * u, sy - 15 * u], [hx + 3 * u, sy - 10 * u], [hx - 3 * u, sy - 10 * u]], "#d0d6e0", pw * 0.8);
    p.ell(hx, sy, 12.5 * u, 12.5 * u, "#f8fafc", pw);
    p.stroke([[hx, sy], [hx + 5 * u, sy - 6 * u]], 2.2 * u, "#d93b48");
    p.stroke([[hx, sy], [hx - 4 * u, sy - 3 * u]], 2.2 * u, INK);
    p.dot(hx, sy, 2 * u, INK);
  } else if (kind === "mirror") {
    // Horse Mirror gold hand mirror!
    const my = hy - 16 * u;
    p.band([[hx, hy + 4 * u], [hx, my + 10 * u]], "#a87932", 4.5 * u, 1.5 * u);
    p.ell(hx, my, 12.5 * u, 14 * u, "#d6a442", pw);
    p.ell(hx, my, 9.2 * u, 10.6 * u, "#d6f0ff", pw * 0.6);
    p.stroke([[hx - 4 * u, my - 4 * u], [hx + 4 * u, my + 4 * u]], 2.2 * u, "#ffffff");
  } else if (kind === "cards") {
    // Bank Tunnel fanned playing cards!
    for (const [dx, rot] of [[-7, -18], [0, 0], [7, 18]]) {
      const cx = hx + dx * u, cy = hy - 12 * u;
      const pts: P2[] = [[cx - 7 * u, cy - 11 * u], [cx + 7 * u, cy - 11 * u], [cx + 7 * u, cy + 11 * u], [cx - 7 * u, cy + 11 * u]];
      const r = rad(rot);
      const rpts = pts.map(([x, y]): P2 => [hx + (x - hx) * Math.cos(r) - (y - hy) * Math.sin(r), hy + (x - hx) * Math.sin(r) + (y - hy) * Math.cos(r)]);
      p.poly(rpts, "#ffffff", pw * 0.85);
    }
  } else if (kind === "clipboard") {
    const cx = hx + side * 6 * u, cy = hy - 8 * u;
    p.poly([[cx - 12 * u, cy - 16 * u], [cx + 12 * u, cy - 16 * u], [cx + 12 * u, cy + 16 * u], [cx - 12 * u, cy + 16 * u]], "#b87a42", pw);
    p.poly([[cx - 9 * u, cy - 12 * u], [cx + 9 * u, cy - 12 * u], [cx + 9 * u, cy + 13 * u], [cx - 9 * u, cy + 13 * u]], "#faf8f0", pw * 0.5);
    p.poly([[cx - 5 * u, cy - 18 * u], [cx + 5 * u, cy - 18 * u], [cx + 5 * u, cy - 11 * u], [cx - 5 * u, cy - 11 * u]], "#94a3b8", pw * 0.6);
  } else if (kind === "phone") {
    const cx = hx, cy = hy - 8 * u;
    p.poly([[cx - 7 * u, cy - 12 * u], [cx + 7 * u, cy - 12 * u], [cx + 7 * u, cy + 12 * u], [cx - 7 * u, cy + 12 * u]], "#242836", pw);
    p.poly([[cx - 5 * u, cy - 9 * u], [cx + 5 * u, cy - 9 * u], [cx + 5 * u, cy + 9 * u], [cx - 5 * u, cy + 9 * u]], "#7dd3fc", 0);
  } else if (kind === "flashlight") {
    p.band([[hx - side * 8 * u, hy], [hx + side * 14 * u, hy - 5 * u]], "#475569", 7 * u, 1.8 * u, "round");
    p.dot(hx + side * 15 * u, hy - 5 * u, 4.5 * u, "#fef08a");
  } else if (kind === "wrench") {
    p.band([[hx - side * 6 * u, hy + 4 * u], [hx + side * 16 * u, hy - 14 * u]], "#94a3b8", 5 * u, 1.8 * u, "round");
  }
}

// =============================================================================
// 5. MAIN 2D STICK-FIGURE CHARACTER DRAWER (FRONT / 3-QUARTER / SIDE)
// =============================================================================
/** Hand shapes at the end of a stick arm, oriented along the forearm. */
function drawHandShape(p: Pen, shape: HandShape, pts: P2[], side: -1 | 1, u: number) {
  const hand = pts[pts.length - 1];
  const prev = pts[Math.max(0, pts.length - 4)];
  let dx = hand[0] - prev[0], dy = hand[1] - prev[1];
  const L = Math.hypot(dx, dy) || 1;
  dx /= L; dy /= L;
  const rot = (a: number): P2 => [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
  const at = (d: P2, r: number): P2 => [hand[0] + d[0] * r, hand[1] + d[1] * r];
  if (shape === "fist") {
    p.dot(hand[0], hand[1], 6.6 * u, INK);
  } else if (shape === "point") {
    p.dot(hand[0], hand[1], 5.0 * u, INK);
    p.stroke([hand, at([dx, dy], 13 * u)], 3.3 * u, INK);
    p.stroke([hand, at(rot(-side * 1.3), 6.5 * u)], 2.8 * u, INK);
  } else if (shape === "thumb") {
    p.dot(hand[0], hand[1], 6.0 * u, INK);
    p.stroke([hand, [hand[0], hand[1] - 11 * u]], 3.3 * u, INK);
  } else if (shape === "palm") {
    p.dot(hand[0], hand[1], 5.6 * u, INK);
    for (const a of [-0.55, -0.18, 0.18, 0.55]) p.stroke([hand, at(rot(a), 10.5 * u)], 2.6 * u, INK);
    p.stroke([hand, at(rot(side * 1.35), 7 * u)], 2.6 * u, INK);
  }
}

function computeArm(
  side: -1 | 1,
  pose: ArmPose,
  tcx: number,
  Ta: number,
  chinY: number,
  HH: number,
  u: number,
  t: number,
  walkSwing: number,
  float = 1,
  shK = 1,
): { pts: P2[]; inFront: boolean } {
  const sh: P2 = [tcx + side * 0.85 * Ta * shK, chinY + 0.14 * HH];
  const outX = tcx + side * (1.16 * Ta + 5 * u);
  // Subtle continuous living micro-float on arms (legacy idle); acted characters hold still (float = 0).
  const fY = Math.sin(t * 3.1 + side * 1.2) * 3.6 * u * float;
  const fX = Math.cos(t * 2.3 + side * 0.8) * 2.4 * u * float;

  if (pose === "point_up") {
    return { pts: throughCurve(sh, [outX + side * 32 * u, chinY + 0.26 * HH], [outX + side * 34 * u, chinY - 0.46 * HH]), inFront: true };
  }
  if (pose === "chin") {
    return { pts: throughCurve(sh, [outX + side * 6 * u, chinY + 0.62 * HH], [tcx + side * Math.min(0.34 * Ta, 13 * u), chinY + 0.13 * HH]), inFront: true };
  }
  if (pose === "palm_out") {
    return { pts: throughCurve(sh, [outX + side * 24 * u, chinY + 0.34 * HH], [outX + side * 34 * u, chinY + 0.0 * HH]), inFront: true };
  }
  if (pose === "both_up") {
    return { pts: throughCurve(sh, [outX + side * 28 * u, chinY + 0.02 * HH], [outX + side * 30 * u, chinY - 0.52 * HH]), inFront: true };
  }

  if (pose === "hip") {
    return {
      pts: throughCurve(sh, [tcx + side * (1.42 * Ta + 12 * u) + fX, chinY + 0.48 * HH + fY * 0.6], [tcx + side * 0.92 * Ta, chinY + 0.72 * HH]),
      inFront: false,
    };
  }
  if (pose === "point") {
    return {
      pts: throughCurve(sh, [outX + side * 14 * u, chinY + 0.42 * HH + fY * 0.5], [outX + side * 44 * u + fX, chinY + 0.14 * HH + fY]),
      inFront: true,
    };
  }
  if (pose === "wave") {
    const w = Math.sin(t * 10) * 14 * u;
    return {
      pts: throughCurve(sh, [outX + side * 22 * u, chinY + 0.24 * HH], [outX + side * 34 * u + w, chinY - 0.34 * HH]),
      inFront: true,
    };
  }
  if (pose === "raise") {
    return {
      pts: throughCurve(sh, [outX + side * 20 * u + fX, chinY + 0.18 * HH + fY * 0.5], [outX + side * 26 * u + fX, chinY - 0.26 * HH + fY]),
      inFront: true,
    };
  }
  if (pose === "hold_prop") {
    return {
      pts: throughCurve(sh, [outX + side * 14 * u, chinY + 0.36 * HH + fY * 0.4], [outX + side * 24 * u + fX * 0.6, chinY - 0.02 * HH + fY * 0.8]),
      inFront: true,
    };
  }
  if (pose === "shrug") {
    const shrugBob = Math.sin(t * 5.2 + side * 0.7) * 4.2 * u * float;
    return {
      pts: throughCurve(sh, [outX + side * 16 * u + fX, chinY + 0.48 * HH + shrugBob * 0.5], [outX + side * 34 * u + fX, chinY + 0.20 * HH + shrugBob]),
      inFront: true,
    };
  }
  if (pose === "table") {
    const typeTap = Math.sin(t * 11 + side * 2.1) * 2.5 * u * float;
    return {
      pts: throughCurve(sh, [outX + side * 10 * u, chinY + 0.56 * HH + fY * 0.3], [tcx + side * 0.45 * Ta, chinY + 0.66 * HH + typeTap]),
      inFront: true,
    };
  }
  if (pose === "cross") {
    return {
      pts: throughCurve(sh, [outX + side * 10 * u, chinY + 0.50 * HH + fY * 0.3], [tcx - side * 0.30 * Ta, chinY + 0.48 * HH + fY * 0.3]),
      inFront: true,
    };
  }
  // Natural relaxed hanging / walking swing with living micro-sway
  return {
    pts: throughCurve(sh, [outX + fX * 0.7, chinY + 0.52 * HH + fY * 0.4], [outX + side * 3 * u + walkSwing * 14 * u + fX, chinY + 0.94 * HH - Math.abs(walkSwing) * 8 * u + fY * 0.6]),
    inFront: false,
  };
}

/** Angles for the continuous 2D turnaround (`turn`, degrees). */
export type TurnView = {
  th: number;      // true turn (rad, -PI..PI), + = facing screen right
  s: number; c: number;
  back: boolean;   // more than 90 deg away from camera
  rear: boolean;   // face fully gone: draw the back of the body
  feat: number;    // face-decal wrap angle (rad): eases out so features stay readable like a 3/4, then slides off
  body: number;    // torso/arm turn mirrored into -PI/2..PI/2 (back half is drawn as a mirrored front)
};

export function turnView(turnDeg: number): TurnView {
  let d = ((turnDeg + 180) % 360 + 360) % 360 - 180;
  if (d === -180) d = 180;
  const a = Math.abs(d), sg = Math.sign(d) || 1;
  const featDeg = a <= 90 ? a * 0.62 : 55.8 + (a - 90) * 1.6;
  const bodyDeg = a <= 90 ? a : 180 - a;
  return {
    th: rad(d), s: Math.sin(rad(d)), c: Math.cos(rad(d)),
    back: a > 90, rear: a > 112,
    feat: sg * rad(featDeg), body: sg * rad(bodyDeg) * (a > 90 ? -1 : 1),
  };
}

const smooth01 = (e0: number, e1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Hair as a cap on the head ellipsoid: forehead hairline in front, nape at the back, so it slides round with `turn`. */
function drawHairTurn(p: Pen, color: string, hp: P2[], hc: number, H: Blob, th: number, light: number, ow: number) {
  const R = H.a, Ry = H.b;
  const phiF = Math.asin(0.40), phiN = rad(-58);
  // Hair falls straight to the nape behind the ear. While the face is toward camera the drop is pushed just
  // past the visible limb, so the back hair never peeks round the edge as a sideburn.
  const front = smooth01(0.2, 0.65, Math.cos(th));
  const dropAt = 1.75 + front * Math.max(0, Math.PI / 2 + Math.abs(th) + 0.08 - 1.75);
  const phiAt = (lam: number) => {
    const l = Math.abs(Math.atan2(Math.sin(lam), Math.cos(lam)));
    return phiF + (phiN - phiF) * smooth01(dropAt, dropAt + 0.3, l);
  };
  const n = 96;
  const pts: P2[] = [];
  const line: P2[][] = [[]];
  for (let i = 0; i <= n; i++) {
    const lv = -Math.PI + (2 * Math.PI * i) / n; // screen longitude
    const phi = phiAt(lv - th);
    const vis = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, lv));
    // Hidden (far-side) parts run well outside the drawn head so the clip removes them; pinning them to the
    // ellipse limb put them inside the wider-bottomed head blob and cut a diagonal "sideburn" across the cheek.
    const hidden = Math.abs(lv) > Math.PI / 2;
    const pt: P2 = [hidden ? 300 + Math.sign(vis) * 1.6 * R : 300 + R * Math.cos(phi) * Math.sin(vis), hc - Ry * Math.sin(phi)];
    pts.push(pt);
    if (Math.abs(lv) < Math.PI / 2 - 0.02) line[line.length - 1].push(pt);
  }
  pts.push([300 + R * 1.6, hc - Ry * 2.2], [300 - R * 1.6, hc - Ry * 2.2]);
  p.clip(hp, () => {
    p.shadedFill(pts, color, mul(color, SH_CLOTH), light, R * 1.1);
    for (const seg of line) if (seg.length > 1) p.stroke(seg, ow * 0.7, INK);
  });
  // soft crown gloss on the hair side
  const gl = -Math.sin(th) * 0.45 * R;
  p.clip(hp, () => drawHairGloss(p, 300 + gl, hc - 0.62 * Ry, 0.34 * R, 0.16 * Ry, light, R / 50));
}

export function drawStickCharacter(p: Pen, spec: StickCharacterSpec, opts: StickPoseOpts = {}) {
  const sq = opts.squash ?? 0;
  if (Math.abs(sq) < 1e-4) return drawStickCharacterInner(p, spec, opts);
  // Squash (+) / stretch (-) about the soles, keeping volume roughly constant.
  const g = p.g;
  g.save();
  g.translate(300, 975);
  g.scale(1 + sq * 0.6, 1 - sq);
  g.translate(-300, -975);
  drawStickCharacterInner(p, spec, opts);
  g.restore();
}

function drawStickCharacterInner(p: Pen, spec: StickCharacterSpec, opts: StickPoseOpts) {
  const TV = opts.turn !== undefined ? turnView(opts.turn) : null;
  if (TV) {
    // Back half: mirror the arm assignment so the character's own right arm stays its right arm.
    const flipSide = (c: StickPoseOpts["reach"]) => (c ? {...c, side: (-c.side) as -1 | 1} : c);
    opts = {
      ...opts, facing: 0, rearView: TV.rear, sideView: false,
      ...(TV.back ? {
        leftArm: opts.rightArm, rightArm: opts.leftArm, leftProp: opts.rightProp, rightProp: opts.leftProp,
        leftHand: opts.rightHand, rightHand: opts.leftHand, leftArmFrom: opts.rightArmFrom, rightArmFrom: opts.leftArmFrom,
        leftArmMix: opts.rightArmMix, rightArmMix: opts.leftArmMix,
        reach: flipSide(opts.reach), offHand: flipSide(opts.offHand),
      } : {}),
    };
  }
  const seed = spec.seed ?? 17;
  const B = resolveBody(spec);
  const mode = opts.mode ?? "stand";
  const t = opts.t ?? 0;
  const phase = opts.phase ?? (t * 1.35) % 1;
  const facing = opts.facing ?? 0;
  const light = opts.light ?? rad(-135);
  const headFill = spec.headColor ?? WHITE;
  const isWhiteHead = headFill.toLowerCase() === WHITE || headFill.toLowerCase() === "#ffffff" || headFill.toLowerCase() === "#fcfcfc";

  const H = headBlob(seed, B.a, facing);
  const W = 2 * H.a;
  const HH = 2 * H.b;
  const u = W / 100;
  const ow = 4.5 * u;
  const thick = thickAngle(light);
  const sole = 975;

  const isSit = mode === "sit";
  const isWalk = mode === "walk";
  const isRage = mode === "drama_rage";
  const isShock = mode === "drama_shock";
  const two = Math.PI * 2;
  // Multi-harmonic Rick-style organic idle bobbing & weight shift (never frozen static!)
  // Acted characters ("hold") stay still between acted moves, with only faint breathing.
  const hold = opts.idle === "hold";
  const armFloat = hold ? 0 : 1;
  const idleBob = hold
    ? Math.sin(t * 1.7 + seed * 0.7) * 0.9 * u
    : Math.sin(t * 3.3 + seed * 0.7) * 3.5 * u + Math.sin(t * 6.8 + seed * 1.9) * 1.2 * u;
  const microSway = hold ? 0 : Math.sin(t * 2.1 + seed * 1.1) * 1.7;
  const microHeadBob = hold ? 0 : Math.sin(t * 3.6 + seed * 1.5) * 2.5 + Math.cos(t * 6.2 + seed) * 0.8;
  const bob = isWalk
    ? -Math.abs(Math.sin(two * phase)) * (opts.feet ? 3.2 : 12) * u
    : isRage ? Math.abs(Math.sin(t * 42)) * 4 * u : isShock ? -16 * u : idleBob;
  const seatDrop = isSit ? 0.46 * HH : 0;

  const torsoBot = sole - B.legs * HH + seatDrop + bob + (opts.bodyDy ?? 0);
  const chinY = torsoBot - B.torso * HH;
  const hc = chinY - H.b + 4 * u; // slight overlap so head sits right on top of pill torso with ZERO neck!

  const blink = opts.blink !== undefined ? opts.blink : stickBlinkAt(t, seed);

  // Turned: hips close up toward profile and both feet point the way the body faces.
  const hipSpread = TV ? Math.max(0.3, Math.abs(TV.c)) : 1;
  const toeDir = (side: -1 | 1) => (TV
    ? side * Math.abs(TV.c) * (TV.back ? 0.6 : 1) + Math.sign(TV.s) * Math.abs(TV.s)
    : side);

  // 1. SLENDER STICK LEGS & THIN BENT-STROKE TICK FEET
  const legW = 5.6 * u * B.limbs;
  const footW = 6.8 * u * (B.limbs === 1 ? 1 : Math.sqrt(B.limbs));
  const hipK = B.hips;
  if (opts.feet && !opts.hideLegs) {
    opts.feet.forEach(({ankle, toe}, i) => {
      const side = i === 0 ? -1 : 1;
      const hip: P2 = [300 + side * 14 * u * hipK * hipSpread, torsoBot - .12 * HH];
      const knee: P2 = [(hip[0] + ankle[0]) * .5 + (toe[0] - ankle[0]) * .26, (hip[1] + ankle[1]) * .50];
      p.stroke(throughCurve(hip, knee, ankle), legW, INK);
      p.stroke([ankle, toe], footW, INK);
    });
  } else if (isSit && !opts.hideLegs) {
    // Classic seated stick legs dangling/resting cleanly (Horse Mirror bench look!)
    for (const side of [-1, 1] as const) {
      const hx = 300 + side * 14 * u * hipK;
      const hy = torsoBot - 0.10 * HH;
      const kx = 300 + side * 22 * u * hipK;
      const ky = torsoBot + 0.14 * HH;
      const fx = 300 + side * 23 * u * hipK;
      const fy = sole - 6 * u;
      p.stroke(throughCurve([hx, hy], [kx, ky], [fx, fy]), legW, INK);
      p.stroke([[fx, fy], [fx + side * 15 * u, fy + 2 * u]], footW, INK);
    }
  } else if (!opts.hideLegs) {
    const lift = isWalk ? 58 : isShock ? 14 : 0;
    const spread = isRage ? 28 : 22;
    for (const [side, ph] of [[-1, 0], [1, 0.5]] as const) {
      const up = isWalk ? Math.max(0, Math.sin(two * (phase + ph))) * lift : isShock ? 14 : 0;
      const hx = 300 + side * 14 * u * hipK * hipSpread;
      const hy = torsoBot - 0.12 * HH;
      const fx = 300 + side * spread * u * hipK * hipSpread;
      const fy = sole - 4 * u - up;
      const mid: P2 = [(hx + fx) * 0.5 + side * 2.5 * u * hipSpread, (hy + fy) * 0.5];
      p.stroke(throughCurve([hx, hy], mid, [fx, fy]), legW, INK);
      p.stroke([[fx, fy], [fx + toeDir(side) * 15 * u, fy + 0.6 * u]], footW, INK);
    }
  }

  // Torso lean + subtle organic sway
  const baseTilt = opts.tilt ?? (isRage ? Math.sin(t * 46) * 3.5 : isWalk ? 4 : (seed % 2 ? 2.2 : -2.2));
  const tiltDeg = baseTilt + (isRage ? 0 : microSway);
  const torsoRotation: Pen["rot"] = tiltDeg ? [rad(tiltDeg), 300, torsoBot] : null;
  const baseHeadTilt = opts.headTilt ?? (facing * 3 + (seed % 2 ? -2.5 : 2.5));
  const headTiltDeg = baseHeadTilt + microHeadBob;
  // The torso rotates about the hips (torsoBot), so the neck point moves with it: carry the head along by that
  // displacement (Pen post-translation), then turn it by tilt + headTilt about the neck. Without the shift a
  // strongly leaning body (ski tuck, flight) leaves the head floating where an upright neck would be.
  const tR = rad(tiltDeg);
  const neckDx = -(chinY - torsoBot) * Math.sin(tR);
  const neckDy = (chinY - torsoBot) * Math.cos(tR) - (chinY - torsoBot);
  const headRotation: Pen["rot"] = tiltDeg || headTiltDeg ? [rad(tiltDeg + headTiltDeg), 300, chinY, neckDx, neckDy] : null;
  p.rot = torsoRotation;

  // Torso: a superellipse bean. Pill by default; `round` boxes it into a barrel, `shape` moves the weight
  // to the hips (pear, +) or the shoulders (broad, -). A wide body thins less when turned (it's a drum, not a slab).
  const turnThin = B.tw > 0.8 ? 0.2 * 0.8 / B.tw : 0.2;
  const T: Blob = {
    a: (B.tw * 0.5) * W / 1.04 * (TV ? 1 - turnThin * Math.abs(TV.s) : 1),
    b: 0.5 * (torsoBot - (chinY - 0.22 * HH)),
    nTop: 2.2 + 0.9 * B.round,
    nBot: 2.5 + 1.1 * B.round,
    egg: 0.08 + (B.shape > 0 ? 0.32 : 0.46) * B.shape,
    asym: 0.035 * facing,
    rot: 0,
    noise: 0.006,
    seed: seed + 7,
  };
  const tcx = 300 + 3 * u * facing;
  const tcy = torsoBot - T.b;
  const tp = blobPts(tcx, tcy, T);
  // Shoulders sit on the torso's real outline at shoulder height (narrow on a pear, wide on a broad body).
  const shY = -1 + 0.36 * HH / T.b;
  const shK = B.shape === 0 && B.round === 0
    ? 1
    : torsoHalfWidth(shY, T.nTop, T.nBot, T.egg) / torsoHalfWidth(shY, 2.2, 2.5, 0.08);
  const arm = (side: -1 | 1, pose: ArmPose) => computeArm(side, pose, tcx, T.a, chinY, HH, u, t, side * walkSwing, armFloat, shK);

  const walkSwing = isWalk ? Math.sin(two * phase) : 0;
  const leftPose: ArmPose = opts.leftArm ?? (isRage ? "raise" : isShock ? "shrug" : isSit ? "table" : "rest");
  const rightPose: ArmPose = opts.rightArm ?? (isRage ? "raise" : isShock ? "shrug" : isSit ? "table" : "rest");
  const earCover = Math.min(1, Math.max(0, opts.coverEars ?? 0));

  // Turned: shoulders slide round the torso cylinder; the far arm tucks behind the pill.
  const shoulderShift = (side: -1 | 1) => TV
    ? T.a * Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, side * Math.asin(0.85) + TV.body))) - side * 0.85 * T.a
    : 0;
  const armDepth = (side: -1 | 1) => (TV ? Math.cos(side * Math.asin(0.85) + TV.body) : 1);
  const turned = <A extends { pts: P2[]; inFront: boolean; prop?: HandPropKind }>(side: -1 | 1, arm: A, isReach: boolean): A => {
    if (!TV) return arm;
    const dx = shoulderShift(side);
    const pts = isReach
      ? (() => {
          const hand = arm.pts[arm.pts.length - 1];
          const sh: P2 = [arm.pts[0][0] + dx, arm.pts[0][1]];
          const mid: P2 = [(sh[0] + hand[0]) * 0.5 + side * 10 * u, (sh[1] + hand[1]) * 0.5 + 14 * u];
          return throughCurve(sh, mid, hand);
        })()
      : arm.pts.map(([x, y]): P2 => [x + dx, y]);
    const front = armDepth(side) > -0.2 && arm.inFront || armDepth(side) > 0.55;
    const ghosts = (arm as { ghosts?: P2[][] }).ghosts?.map((gp) => gp.map(([x, y]): P2 => [x + dx, y]));
    return { ...arm, pts, inFront: TV.back ? !front : front, ...(ghosts ? { ghosts } : {}) };
  };

  const buildArm = (side: -1 | 1, armPose: ArmPose, prop: HandPropKind | undefined) => {
    const isReach = earCover <= 0 && (opts.reach?.side === side || opts.offHand?.side === side);
    return turned(side, buildArm0(side, armPose, prop), isReach);
  };
  const buildArm0 = (side: -1 | 1, armPose: ArmPose, prop: HandPropKind | undefined) => {
    if (earCover > 0) {
      // Follow the head's independent idle tilt, then express the hand in the torso's pose.
      p.rot = headRotation;
      const anchor = p.P(300 + side * H.a * .982, hc + H.b * .07);
      p.rot = torsoRotation ? [-torsoRotation[0], torsoRotation[1], torsoRotation[2]] : null;
      const hand = p.P(...anchor);
      p.rot = torsoRotation;
      const base = arm(side, armPose);
      const bent = throughCurve(base.pts[0], [hand[0] + side * 27 * u, chinY + .10 * HH], hand);
      return {
        pts: base.pts.map(([x, y], i): P2 => [
          x + (bent[i][0] - x) * earCover,
          y + (bent[i][1] - y) * earCover,
        ]),
        inFront: true,
        prop,
      };
    }
    const reach = opts.reach?.side === side ? opts.reach : opts.offHand?.side === side ? opts.offHand : undefined;
    if (reach) {
      const base = arm(side, armPose).pts;
      const sh: P2 = base[0];
      const amt = reach.amount ?? 1;
      const tip = reach.lockTip && torsoRotation
        ? (() => {
            p.rot = [-torsoRotation[0], torsoRotation[1], torsoRotation[2]];
            const contact = p.P(...reach.tip);
            p.rot = torsoRotation;
            return contact;
          })()
        : reach.tip;
      const hand: P2 = [
        base[base.length - 1][0] * (1 - amt) + tip[0] * amt,
        base[base.length - 1][1] * (1 - amt) + tip[1] * amt,
      ];
      const mid: P2 = [(sh[0] + hand[0]) * 0.5 + side * 10 * u, (sh[1] + hand[1]) * 0.5 + 14 * u];
      return { pts: throughCurve(sh, mid, hand), inFront: true, prop };
    }
    const res = arm(side, armPose);
    const from = side < 0 ? opts.leftArmFrom : opts.rightArmFrom;
    const mixK = side < 0 ? opts.leftArmMix : opts.rightArmMix;
    if (from && from !== armPose && mixK !== undefined && Math.abs(mixK - 1) > 1e-3) {
      // Blend from the previous pose (k > 1 overshoots), and leave a short smear of where the arm just was.
      const prev = arm(side, from);
      const at = (k: number) => res.pts.map(([x, y], i): P2 => [prev.pts[i][0] + (x - prev.pts[i][0]) * k, prev.pts[i][1] + (y - prev.pts[i][1]) * k]);
      const ghosts = mixK > 0.12 && mixK < 0.92 ? [Math.max(0, mixK - 0.2), Math.max(0, mixK - 0.4)].map(at) : [];
      return { pts: at(mixK), inFront: res.inFront || prev.inFront || (!!prop && prop !== "none"), prop, ghosts };
    }
    return { ...res, inFront: res.inFront || (!!prop && prop !== "none"), prop };
  };

  const armL = buildArm(-1, leftPose, opts.leftProp);
  const armR = buildArm(1, rightPose, opts.rightProp);

  const drawArm = (a: { pts: P2[]; prop?: HandPropKind; ghosts?: P2[][] }, side: -1 | 1) => {
    const hand = a.pts[a.pts.length - 1];
    if (a.ghosts?.length) {
      // Smear: faint trailing copies of the arm on a fast move (one or two frames only).
      a.ghosts.forEach((gp, i) => {
        p.g.save();
        p.g.globalAlpha *= i === 0 ? 0.32 : 0.16;
        p.stroke(gp, 4.2 * u * B.limbs, INK);
        p.g.restore();
      });
    }
    p.stroke(a.pts, 5.0 * u * B.limbs, INK);
    if (a.prop && a.prop !== "none") drawHandProp2D(p, a.prop, hand, side, u, ow);
    const shape = side < 0 ? opts.leftHand : opts.rightHand;
    if (shape && shape !== "dot" && !(a.prop && a.prop !== "none")) drawHandShape(p, shape, a.pts, side, u);
    else p.dot(hand[0], hand[1], 5.4 * u * (B.limbs === 1 ? 1 : Math.sqrt(B.limbs)), INK);
  };

  // 2. BACK ARMS (behind pill torso)
  if (!opts.hideArms && !armL.inFront) drawArm(armL, -1);
  if (!opts.hideArms && !armR.inFront) drawArm(armR, 1);

  // 3. SLIM PILL TORSO + CLIPPED OUTFIT + GLOSSY SHEEN + THICK-THIN INK RING
  p.gradFill(tp, spec.outfit.primary, mul(spec.outfit.primary, SH_CLOTH), light, 0.25);
  if (!opts.rearView) {
    p.clip(tp, () => {
      if (TV) p.wrap = { cx: tcx, cy: tcy, rx: T.a, ry: Infinity, th: TV.body * 0.8 };
      drawOutfitDetails(p, spec.outfit, tcx, chinY - 0.18 * HH, torsoBot, T.a, u, facing);
      p.wrap = null;
    });
  } else if (spec.outfit.style === "overalls") {
    // Back of the overalls: seat panel plus straps crossing between the shoulder blades.
    const sec = spec.outfit.secondary ?? "#3f5f8f";
    const topY = chinY - 0.18 * HH, h = torsoBot - topY, lw = 2.2 * u;
    p.clip(tp, () => {
      p.poly([[tcx - T.a * 1.4, topY + h * 0.52], [tcx + T.a * 1.4, topY + h * 0.52],
        [tcx + T.a * 1.4, torsoBot + 10], [tcx - T.a * 1.4, torsoBot + 10]], sec, lw);
      for (const s of [-1, 1]) {
        p.band([[tcx + s * 0.62 * T.a, topY], [tcx - s * 0.22 * T.a, topY + h * 0.53]], sec, 9 * u, 1.1 * u);
      }
      p.dot(tcx, topY + h * 0.33, 3.4 * u, spec.outfit.accent ?? "#d5a166");
    });
  }
  drawTorsoGloss(p, tp, tcx, tcy, T.a, T.b, light);
  drawTorsoRim(p, tp, mix(spec.outfit.primary, "#ffffff", 0.45), light, 2.2 * u);
  p.inkRing(tp, ow, thick, 0.46, INK);

  // 4. FRONT ARMS (gesturing / holding props / reaching!)
  if (!opts.hideArms && armL.inFront) drawArm(armL, -1);
  if (!opts.hideArms && armR.inFront) drawArm(armR, 1);

  // 5. HEAD + HAIR + HAT + FACE + ACCESSORIES
  p.rot = headRotation;

  const hairStyle = spec.headgear?.hair ?? "none";
  const hairCol = spec.headgear?.hairColor ?? "#543628";
  const hatStyle = spec.headgear?.hat ?? "none";
  const hatCol = spec.headgear?.hatColor ?? "#263452";
  const hatBand = spec.headgear?.hatBand ?? "#f0c84b";

  // Back hair layer (e.g., bob)
  drawHairBack2D(p, hairStyle, hairCol, 300, hc, H, ow);

  // Head contour + smooth 3D glossy spherical shading + thick-thin plum ink ring
  const hp = blobPts(300, hc, H);
  const backOfHead = !TV && opts.rearView && hairStyle !== "none";
  drawGlossyHeadFill(p, hp, 300, hc, H, backOfHead ? hairCol : headFill,
    !backOfHead && isWhiteHead, light, opts.rearView ? 0 : opts.faceFlush ?? 0);
  if (TV && hairStyle !== "none") drawHairTurn(p, hairCol, hp, hc, H, TV.th, light, ow);
  p.inkRing(hp, ow, thick, 0.50, INK);

  if (TV) {
    const headWrap = { cx: 300, cy: hc, rx: H.a, ry: H.b, th: TV.feat };
    // Front-view hair detail (bangs, part) cross-fades out as the hair cap takes over.
    const capAlpha = 1 - smooth01(rad(6), rad(24), Math.abs(TV.th));
    if (hairStyle !== "none" && capAlpha > 0.01) {
      p.g.save();
      p.g.globalAlpha *= capAlpha;
      p.wrap = headWrap;
      drawHairFront2D(p, hairStyle === "bun" ? "parted" : hairStyle, hairCol, spec.headgear?.hairClip, hp, 300, hc, H, light, ow, 0);
      p.wrap = null;
      p.g.restore();
    }
    if (hairStyle === "bun") {
      // Bun rides the back of the skull: peeks over the crown from the front, sits high on the back from behind.
      const bu = (2 * H.a) / 100, crown = hc - H.b;
      const bx = 300 - TV.s * 34 * bu, by = crown - 12 * bu + (1 - TV.c) * 0.5 * 22 * bu;
      const sz = 1 + 0.22 * (1 - TV.c) * 0.5;
      p.ell(bx, by, 18 * bu * sz, 15 * bu * sz, hairCol, ow * 0.85);
      drawHairGloss(p, bx, by - 5 * bu, 10 * bu, 6 * bu, light, bu);
      const tieY = by + bu * (12 + 4 * (1 - TV.c) * 0.5) * sz;
      p.band([[bx - 13 * bu * sz, tieY], [bx + 13 * bu * sz, tieY]], "#e85a68", 4.5 * bu, 1.6 * bu, "round");
    }
    drawHat2D(p, hatStyle, hatCol, hatBand, 300, hc, H, light, ow, TV.s * 1.5);
    if (!TV.rear) {
      const hasBrim = ["police_cap", "bowler", "boater", "fedora", "baseball_cap", "hardhat"].includes(hatStyle);
      p.wrap = headWrap;
      p.clip(hp, () => opts.face ? drawFaceRig(p, hp, 300, hc, W, spec, opts, opts.face, blink, hasBrim) : drawFace2D(p, hp, 300, hc, W, spec, opts, blink, hasBrim));
      drawAccessories2D(p, spec, 300, hc, chinY, W, 0, ow);
      p.wrap = null;
    }
    if (earCover > 0) {
      p.rot = torsoRotation;
      for (const arm of [armL, armR]) p.dot(arm.pts[arm.pts.length - 1][0], arm.pts[arm.pts.length - 1][1], (5.4 + 1.8 * earCover) * u, INK);
    }
    p.rot = null;
    return;
  }

  // Front hair & hats
  if (!opts.rearView) drawHairFront2D(p, hairStyle, hairCol, spec.headgear?.hairClip, hp, 300, hc, H, light, ow, facing);
  else if (hairStyle === "bun") {
    // Back view: the bun sits high on the back of the head, over the hair cap, with its hair tie.
    const bu = (2 * H.a) / 100, crown = hc - H.b;
    p.ell(300, crown + 10 * bu, 22 * bu, 19 * bu, hairCol, ow * 0.85);
    drawHairGloss(p, 300, crown + 5 * bu, 12 * bu, 7 * bu, light, bu);
    p.band([[300 - 17 * bu, crown + 26 * bu], [300 + 17 * bu, crown + 26 * bu]], "#e85a68", 4.5 * bu, 1.6 * bu, "round");
  }
  drawHat2D(p, hatStyle, hatCol, hatBand, 300, hc, H, light, ow, facing);

  // Face drawn over head (so brows sit crisply even below hat brims!)
  if (!opts.rearView) {
    const hasBrim = ["police_cap", "bowler", "boater", "fedora", "baseball_cap", "hardhat"].includes(hatStyle);
    if (opts.face) drawFaceRig(p, hp, 300, hc, W, spec, opts, opts.face, blink, hasBrim);
    else drawFace2D(p, hp, 300, hc, W, spec, opts, blink, hasBrim);
    drawAccessories2D(p, spec, 300, hc, chinY, W, facing, ow);
  }

  if (earCover > 0) {
    p.rot = torsoRotation;
    for (const arm of [armL, armR]) {
      const [x, y] = arm.pts[arm.pts.length - 1];
      p.dot(x, y, (5.4 + 1.8 * earCover) * u, INK);
    }
  }
  p.rot = null;
}
