// High-res curved 3D face canvas renderer for Rick's Clips style 3D sphere heads.
// Renders crisp dark-plum vector faces onto a transparent 512x512 texture mapped across the front hemisphere.
// Supports 16 expressions, lip-sync visemes, 4-frame half-lid blinks, eye tracking, mustaches, and rage VFX.
import * as THREE from "three";

export const FACE_INK = "#1b1424";
const MOUTH_DARK = "#591e2a";
const TONGUE = "#eb6c78";

export type FaceExpr =
  | "deadpan"
  | "smile"
  | "grin"
  | "happy"
  | "laugh"
  | "smirk"
  | "skeptical"
  | "stern"
  | "angry"
  | "shock"
  | "nervous"
  | "unhinged"
  | "determined"
  | "dazed"
  | "pained"
  | "whisper";

export type TalkViseme = "none" | "closed" | "mid" | "wide" | "o" | "teeth";
export type MustacheKind = "none" | "handlebar" | "bushy" | "stubble" | "goatee";

export type FaceState = {
  expr: FaceExpr;
  blink?: number;        // 0 = open, 0.5 = half, 1 = shut
  lookX?: number;        // -1..1
  lookY?: number;        // -1..1
  talk?: TalkViseme;     // overrides mouth when speaking
  mustache?: MustacheKind;
  mustacheColor?: string;
  sweat?: boolean;
  brim?: boolean;        // lowers brows slightly under hat brims
};

type EyeKind = "lid" | "dot" | "small" | "happy" | "dash" | "squeeze" | "shock" | "spiral" | "manic";

type ExprSpec = {
  eyes: [EyeKind, EyeKind];
  browL: [number, number]; // [innerDy, outerDy] in px (positive = down)
  browR: [number, number];
  mouth: string;
  sweat?: boolean;
  rageShadow?: boolean;
};

const EXPRS: Record<FaceExpr, ExprSpec> = {
  deadpan:    { eyes: ["lid", "lid"],         browL: [0, -3],    browR: [0, -3],    mouth: "dash" },
  smile:      { eyes: ["dot", "dot"],         browL: [-4, -6],   browR: [-4, -6],   mouth: "smile" },
  grin:       { eyes: ["happy", "happy"],     browL: [-10, -10], browR: [-10, -10], mouth: "grin" },
  happy:      { eyes: ["happy", "happy"],     browL: [-8, -10],  browR: [-8, -10],  mouth: "smileWide" },
  laugh:      { eyes: ["squeeze", "squeeze"], browL: [-14, -14], browR: [-14, -14], mouth: "laugh" },
  smirk:      { eyes: ["lid", "lid"],         browL: [-10, -14], browR: [4, -4],    mouth: "smirk" },
  skeptical:  { eyes: ["lid", "dot"],         browL: [-14, -10], browR: [6, 0],     mouth: "dashTilt" },
  stern:      { eyes: ["lid", "lid"],         browL: [12, -8],   browR: [12, -8],   mouth: "frown" },
  angry:      { eyes: ["lid", "lid"],         browL: [18, -12],  browR: [18, -12],  mouth: "teeth" },
  shock:      { eyes: ["shock", "shock"],     browL: [-24, -18], browR: [-24, -18], mouth: "O" },
  nervous:    { eyes: ["small", "small"],     browL: [-10, 8],   browR: [-10, 8],   mouth: "wave", sweat: true },
  unhinged:   { eyes: ["manic", "manic"],     browL: [16, -14],  browR: [16, -14],  mouth: "manicGrin", rageShadow: true },
  determined: { eyes: ["dot", "dot"],         browL: [10, -6],   browR: [10, -6],   mouth: "smirk" },
  dazed:      { eyes: ["spiral", "spiral"],   browL: [-8, 6],    browR: [-8, 6],    mouth: "wave" },
  pained:     { eyes: ["squeeze", "lid"],     browL: [-8, 8],    browR: [-8, 8],    mouth: "teeth" },
  whisper:    { eyes: ["dash", "lid"],        browL: [4, -4],    browR: [4, -4],    mouth: "o" },
};

function taperLine(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, col = FACE_INK) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(x0 + nx * w0 * 0.5, y0 + ny * w0 * 0.5);
  g.lineTo(x1 + nx * w1 * 0.5, y1 + ny * w1 * 0.5);
  g.lineTo(x1 - nx * w1 * 0.5, y1 - ny * w1 * 0.5);
  g.lineTo(x0 - nx * w0 * 0.5, y0 - ny * w0 * 0.5);
  g.closePath();
  g.fill();
  g.beginPath(); g.arc(x0, y0, w0 * 0.5, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(x1, y1, w1 * 0.5, 0, Math.PI * 2); g.fill();
}

function strokeCurve(g: CanvasRenderingContext2D, pts: [number, number][], w: number, col = FACE_INK) {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
}

function drawDMouth(g: CanvasRenderingContext2D, cx: number, y: number, rx: number, ry: number, tongue = false, teethDividers = false) {
  g.save();
  g.beginPath();
  g.ellipse(cx, y, rx, ry, 0, 0, Math.PI);
  g.closePath();
  g.fillStyle = MOUTH_DARK;
  g.fill();
  g.clip();
  // Upper white teeth band
  g.fillStyle = "#ffffff";
  g.fillRect(cx - rx - 2, y - 1, rx * 2 + 4, Math.max(10, ry * 0.34));
  if (teethDividers) {
    g.strokeStyle = FACE_INK;
    g.lineWidth = 3.5;
    for (const f of [-0.5, 0, 0.5]) {
      g.beginPath();
      g.moveTo(cx + f * rx, y);
      g.lineTo(cx + f * rx, y + ry * 0.36);
      g.stroke();
    }
  }
  if (tongue) {
    g.fillStyle = TONGUE;
    g.beginPath();
    g.ellipse(cx + rx * 0.12, y + ry * 0.72, rx * 0.48, ry * 0.34, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  // Crisp outline around the D mouth
  g.strokeStyle = FACE_INK;
  g.lineWidth = 9.5;
  g.lineJoin = "round";
  g.beginPath();
  g.ellipse(cx, y, rx, ry, 0, 0, Math.PI);
  g.closePath();
  g.stroke();
}

function drawFaceCanvas(g: CanvasRenderingContext2D, st: FaceState) {
  const S = 512;
  g.clearRect(0, 0, S, S);
  const spec = EXPRS[st.expr];
  const blink = st.blink ?? 0;
  const lx = (st.lookX ?? 0) * 14;
  const ly = (st.lookY ?? 0) * 10;

  // Center of the spherical face patch (slightly lower so hats/hair frame cleanly)
  const cx = 256;
  const cy = 272;

  // Rick's Clips "unhinged rage" brow shadow & red veins (feathered ellipse -> zero hard UV box edges!)
  if (spec.rageShadow) {
    g.save();
    g.translate(cx, 180);
    g.scale(1.15, 0.72);
    const gr = g.createRadialGradient(0, 0, 20, 0, 0, 175);
    gr.addColorStop(0, "rgba(32, 10, 22, 0.78)");
    gr.addColorStop(0.55, "rgba(62, 14, 28, 0.44)");
    gr.addColorStop(1, "rgba(80, 18, 28, 0.0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, 175, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // Subtle crimson anger ticks near temples
    strokeCurve(g, [[116, 176], [142, 198], [136, 220]], 5.5, "#c72434");
    strokeCurve(g, [[396, 176], [370, 198], [376, 220]], 5.5, "#c72434");
  }

  // Tight close-set Rick's Clips eye spacing (~0.24 W measured!) -> cool deadpan stick-figure look
  const eyeGap = spec.eyes[0] === "shock" || spec.eyes[0] === "manic" ? 44 : 52;
  const eyeY = cy - 12;
  const browBaseY = eyeY - (st.brim ? 52 : 66);

  for (const side of [-1, 1] as const) {
    const ex = cx + side * eyeGap;
    const kind: EyeKind = blink >= 0.9 ? "dash" : spec.eyes[side < 0 ? 0 : 1];
    const px = ex + lx;
    const py = eyeY + ly;

    if (kind === "dot") {
      g.fillStyle = FACE_INK;
      g.beginPath();
      g.ellipse(px, py, 19, 26, 0, 0, Math.PI * 2);
      g.fill();
      if (blink >= 0.35 && blink < 0.9) {
        g.clearRect(ex - 40, eyeY - 40, 80, 38);
        strokeCurve(g, [[ex - 34, eyeY - 2], [ex + 34, eyeY - 2]], 13);
      }
    } else if (kind === "small") {
      g.fillStyle = FACE_INK;
      g.beginPath();
      g.ellipse(px, py, 14, 20, 0, 0, Math.PI * 2);
      g.fill();
    } else if (kind === "lid") {
      g.fillStyle = FACE_INK;
      g.beginPath();
      g.ellipse(px, py - 2, 27, 25, 0, 0, Math.PI);
      g.closePath();
      g.fill();
      strokeCurve(g, [[ex - 38, py - 2], [ex + 38, py - 2]], 13.5);
    } else if (kind === "happy") {
      g.strokeStyle = FACE_INK;
      g.lineWidth = 14.5;
      g.lineCap = "round";
      g.beginPath();
      g.ellipse(ex, eyeY + 10, 34, 26, 0, Math.PI * 1.10, Math.PI * 1.90);
      g.stroke();
    } else if (kind === "dash") {
      strokeCurve(g, [[ex - 34, eyeY + 2], [ex + 34, eyeY + 2]], 13.5);
    } else if (kind === "squeeze") {
      strokeCurve(g, [[ex + side * 26, eyeY - 20], [ex - side * 24, eyeY], [ex + side * 26, eyeY + 20]], 13.5);
    } else if (kind === "shock" || kind === "manic") {
      g.fillStyle = "#ffffff";
      g.strokeStyle = FACE_INK;
      g.lineWidth = 11.5;
      g.beginPath();
      g.arc(ex, eyeY, 41, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      if (kind === "manic") {
        strokeCurve(g, [[ex - 35, eyeY - 9], [ex - 18, eyeY - 2]], 4.0, "#d82230");
        strokeCurve(g, [[ex + 35, eyeY + 7], [ex + 20, eyeY + 2]], 4.0, "#d82230");
      }
      g.fillStyle = FACE_INK;
      g.beginPath();
      g.arc(px - side * 4, py + 2, kind === "manic" ? 9 : 11, 0, Math.PI * 2);
      g.fill();
    } else if (kind === "spiral") {
      const pts: [number, number][] = [];
      for (let t = 0.8; t < 16; t += 0.45) {
        pts.push([ex + Math.cos(t * 0.95) * t * 2.1, eyeY + Math.sin(t * 0.95) * t * 2.1]);
      }
      strokeCurve(g, pts, 8.5);
    }

    // Tapered expressive eyebrows (bold hand-inked strokes close to eyes)
    const [dIn, dOut] = side < 0 ? spec.browL : spec.browR;
    if (kind === "shock") {
      g.strokeStyle = FACE_INK;
      g.lineWidth = 13;
      g.lineCap = "round";
      g.beginPath();
      g.ellipse(ex, browBaseY - 6, 28, 11, 0, Math.PI * 1.12, Math.PI * 1.88);
      g.stroke();
    } else {
      taperLine(
        g,
        ex - side * 26, browBaseY + dIn,
        ex + side * 28, browBaseY + dOut,
        17, 9,
        spec.rageShadow ? "#120912" : FACE_INK,
      );
    }
  }

  // Optional facial hair (placed just above mouth)
  const my = cy + 84;
  const mCol = st.mustacheColor ?? "#362621";
  if (st.mustache === "handlebar") {
    for (const side of [-1, 1]) {
      strokeCurve(g, [
        [cx, my - 26],
        [cx + side * 38, my - 22],
        [cx + side * 72, my - 10],
        [cx + side * 86, my - 26],
      ], 17, mCol);
    }
  } else if (st.mustache === "bushy") {
    g.fillStyle = mCol;
    g.strokeStyle = FACE_INK;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(cx - 72, my - 8);
    g.quadraticCurveTo(cx, my - 56, cx + 72, my - 8);
    g.quadraticCurveTo(cx, my - 20, cx - 72, my - 8);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (st.mustache === "stubble") {
    g.fillStyle = "rgba(40, 28, 36, 0.32)";
    for (let i = -4; i <= 4; i++) {
      g.beginPath();
      g.arc(cx + i * 16, my + 24 + (Math.abs(i) % 2) * 8, 3.5, 0, Math.PI * 2);
      g.fill();
    }
  } else if (st.mustache === "goatee") {
    g.fillStyle = mCol;
    g.beginPath();
    g.ellipse(cx, my + 34, 24, 16, 0, 0, Math.PI);
    g.fill();
  }

  // Mouth (viseme override when talking!)
  const talk = st.talk && st.talk !== "none" ? st.talk : null;
  const mouthKey = talk
    ? ({ closed: "dash", mid: "talkMid", wide: "laugh", o: "o", teeth: "teeth" }[talk])
    : spec.mouth;

  switch (mouthKey) {
    case "dash":
      strokeCurve(g, [[cx - 26, my], [cx + 26, my - 4]], 11.5);
      break;
    case "dashTilt":
      strokeCurve(g, [[cx - 28, my + 5], [cx + 28, my - 7]], 11.5);
      break;
    case "frown":
      g.strokeStyle = FACE_INK; g.lineWidth = 11.5; g.lineCap = "round";
      g.beginPath(); g.ellipse(cx, my + 18, 30, 16, 0, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
      break;
    case "smirk":
      g.strokeStyle = FACE_INK; g.lineWidth = 11.5; g.lineCap = "round";
      g.beginPath(); g.ellipse(cx + 6, my - 14, 34, 20, -0.1, Math.PI * 0.08, Math.PI * 0.84); g.stroke();
      break;
    case "smile":
      g.strokeStyle = FACE_INK; g.lineWidth = 12; g.lineCap = "round";
      g.beginPath(); g.ellipse(cx, my - 14, 38, 22, 0, Math.PI * 0.12, Math.PI * 0.88); g.stroke();
      break;
    case "smileWide":
      g.strokeStyle = FACE_INK; g.lineWidth = 12; g.lineCap = "round";
      g.beginPath(); g.ellipse(cx, my - 18, 52, 28, 0, Math.PI * 0.10, Math.PI * 0.90); g.stroke();
      break;
    case "grin":
      drawDMouth(g, cx, my - 16, 54, 38, false, false);
      break;
    case "talkMid":
      drawDMouth(g, cx, my - 10, 38, 26, true, false);
      break;
    case "laugh":
      drawDMouth(g, cx, my - 16, 66, 48, true, false);
      break;
    case "manicGrin":
      drawDMouth(g, cx, my - 14, 74, 42, false, true);
      break;
    case "o":
      g.fillStyle = MOUTH_DARK; g.strokeStyle = FACE_INK; g.lineWidth = 10;
      g.beginPath(); g.ellipse(cx, my + 2, 18, 22, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      break;
    case "O":
      g.fillStyle = MOUTH_DARK; g.strokeStyle = FACE_INK; g.lineWidth = 10.5;
      g.beginPath(); g.ellipse(cx, my + 12, 34, 44, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      break;
    case "wave": {
      const pts: [number, number][] = [];
      for (let i = 0; i <= 14; i++) {
        pts.push([cx - 42 + i * 6, my + Math.sin(i * 1.15) * 7.5]);
      }
      strokeCurve(g, pts, 10.5);
      break;
    }
    case "teeth": {
      g.fillStyle = "#ffffff"; g.strokeStyle = FACE_INK; g.lineWidth = 9.5; g.lineJoin = "round";
      g.beginPath();
      g.roundRect(cx - 52, my - 18, 104, 38, 14);
      g.fill(); g.stroke();
      g.lineWidth = 5;
      for (const k of [-26, 0, 26]) {
        g.beginPath(); g.moveTo(cx + k, my - 18); g.lineTo(cx + k, my + 20); g.stroke();
      }
      g.beginPath(); g.moveTo(cx - 52, my + 1); g.lineTo(cx + 52, my + 1); g.stroke();
      break;
    }
  }

  // Sweat drop on temple for nervous/panic beats
  if (st.sweat || spec.sweat) {
    const sx = cx + 142, sy = cy - 72;
    g.fillStyle = "#8fd9ff";
    g.strokeStyle = FACE_INK;
    g.lineWidth = 7.5;
    g.beginPath();
    g.moveTo(sx, sy - 30);
    g.bezierCurveTo(sx + 22, sy + 6, sx + 22, sy + 28, sx, sy + 28);
    g.bezierCurveTo(sx - 22, sy + 28, sx - 22, sy + 6, sx, sy - 30);
    g.closePath();
    g.fill();
    g.stroke();
  }
}

export class FaceTexturePool {
  private cv: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  public tex: THREE.CanvasTexture;
  private lastKey = "";

  constructor() {
    this.cv = document.createElement("canvas");
    this.cv.width = 512;
    this.cv.height = 512;
    this.g = this.cv.getContext("2d")!;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.update({ expr: "deadpan" });
  }

  update(st: FaceState) {
    const q = (v = 0) => Math.round(v * 10);
    const key = `${st.expr}|${st.blink ?? 0}|${q(st.lookX)}|${q(st.lookY)}|${st.talk ?? "none"}|${st.mustache ?? "none"}|${st.mustacheColor ?? ""}|${st.sweat ? 1 : 0}|${st.brim ? 1 : 0}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    drawFaceCanvas(this.g, st);
    this.tex.needsUpdate = true;
  }

  dispose() {
    this.tex.dispose();
  }
}
