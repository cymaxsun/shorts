// 2D "X-ray" pass for Blender stick cards (Rick-style): the character becomes a solid translucent blue
// silhouette with a thick light-blue outline (no black ink), faint light-blue ghost lines for the drawing,
// and simple cartoon organs inside (pink brain, red heart, red vessels with glowing pulses flowing along them).
// Everything is in the card's 600x1000 design space; Blender writes it per frame as `pose.xray`.

type P2 = [number, number];

export type CardXray = {
  /** 0 = normal drawing, 1 = full X-ray. */
  a: number;
  /** Seconds, drives the flowing pulses. */
  t: number;
  /** Brain ellipse [cx, cy, rx, ry]. */
  brain?: [number, number, number, number];
  /** Heart [cx, cy, size]. */
  heart?: [number, number, number];
  /** Vessel polylines, each starting at the heart end so pulses flow outward. */
  paths?: P2[][];
  /** Vessel colour: 0 = blood red, 1 = empty (grey), 2 = antifreeze cyan (fractional values blend). */
  fluid?: number;
  /** Normalized coverage moving along the vessels and the subsequent cooling and glass treatment. */
  flow?: {blood: number; antifreeze: number; cool: number; glass: number; gleam: number};
};

const BODY_TOP = "rgba(132, 200, 246, 0.86)";
const BODY_BOT = "rgba(70, 150, 222, 0.86)";
const RIM = "#a9e0ff";

const mkCanvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mixRgb = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(lerp(v, b[i], t)));
const rgb = (c: number[], alpha = 1) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha})`;

const fluidColors = (fluid: number) => {
  const red = {core: [228, 40, 58], edge: [122, 16, 32], glow: [255, 190, 170]};
  const empty = {core: [150, 160, 178], edge: [92, 98, 116], glow: [220, 226, 236]};
  const cyan = {core: [70, 230, 255], edge: [20, 110, 160], glow: [210, 252, 255]};
  const [A, B, k] = fluid <= 1 ? [red, empty, fluid] : [empty, cyan, Math.min(1, fluid - 1)];
  return {core: mixRgb(A.core, B.core, k), edge: mixRgb(A.edge, B.edge, k), glow: mixRgb(A.glow, B.glow, k)};
};

const polyLength = (pts: P2[]) => {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
};

const pointAt = (pts: P2[], d: number): P2 => {
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const seg = Math.hypot(x1 - x0, y1 - y0);
    if (d <= seg) return [lerp(x0, x1, d / seg), lerp(y0, y1, d / seg)];
    d -= seg;
  }
  return pts[pts.length - 1];
};

const strokePath = (g: CanvasRenderingContext2D, pts: P2[]) => {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const last = pts[pts.length - 1];
  g.lineTo(last[0], last[1]);
  g.stroke();
};

const drawPerfusion = (
  g: CanvasRenderingContext2D,
  path: P2[],
  t: number,
  flow: NonNullable<CardXray["flow"]>,
) => {
  const length = polyLength(path);
  const bloodEnd = length * flow.blood;
  const fillEnd = length * flow.antifreeze;
  const red = fluidColors(0);
  const cyan = fluidColors(2);

  g.save();
  g.lineWidth = 15;
  g.strokeStyle = "#254d71";
  strokePath(g, path);
  g.lineWidth = 9;
  g.strokeStyle = "#658ba5";
  strokePath(g, path);

  // The colored strokes have moving ends, so the drain and refill travel across the body.
  const drawFluid = (end: number, color: string) => {
    if (end < 1) return;
    g.strokeStyle = color;
    g.setLineDash(end < length ? [end, length] : []);
    strokePath(g, path);
    g.setLineDash([]);
  };
  drawFluid(bloodEnd, rgb(red.core));
  drawFluid(fillEnd, rgb(mixRgb(cyan.core, [182, 241, 255], flow.glass)));

  const pulses = (end: number, distance: number, color: number[], opacity: number) => {
    const spacing = 42;
    g.shadowBlur = 6;
    g.shadowColor = rgb(color);
    for (let d = ((distance % spacing) + spacing) % spacing; d < end; d += spacing) {
      const [x, y] = pointAt(path, d);
      g.fillStyle = rgb(color, opacity * Math.min(1, d / 9, (end - d) / 9));
      g.beginPath();
      g.ellipse(x, y, 2.8, 3.4, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.shadowBlur = 0;
  };
  // Reverse the red pulses as the blood moves toward the pump.
  pulses(bloodEnd, -t * 115, red.glow, 1);
  pulses(fillEnd, t * 145, cyan.glow, 1 - flow.glass);

  if (flow.glass > 0) {
    g.lineWidth = 2.4;
    g.strokeStyle = rgb([235, 250, 255], flow.glass * 0.73);
    strokePath(g, path);
  }
  if (flow.gleam > 0 && flow.gleam < 1) {
    const d = length * flow.gleam;
    g.lineWidth = 6;
    g.strokeStyle = rgb([245, 254, 255], Math.min(1, d / 20, (length - d) / 20));
    g.shadowColor = "#a6efff";
    g.shadowBlur = 12;
    g.setLineDash([15, length]);
    g.lineDashOffset = -d;
    strokePath(g, path);
  }
  g.restore();
};

const drawBrain = (g: CanvasRenderingContext2D, [cx, cy, rx, ry]: [number, number, number, number]) => {
  g.beginPath();
  const n = 72;
  for (let i = 0; i <= n; i++) {
    const th = (i / n) * Math.PI * 2;
    const r = 1 + 0.07 * Math.sin(th * 7 + 0.6) + 0.04 * Math.sin(th * 13 + 1.7);
    const x = cx + Math.cos(th) * rx * r;
    const y = cy + Math.sin(th) * ry * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  const grad = g.createLinearGradient(cx, cy - ry, cx, cy + ry);
  grad.addColorStop(0, "#f8b6c6");
  grad.addColorStop(1, "#e28aa2");
  g.fillStyle = grad;
  g.fill();
  g.lineJoin = "round";
  g.lineWidth = 3.4;
  g.strokeStyle = "#8a2140";
  g.stroke();
  // Folds: a few soft squiggles.
  g.lineWidth = 2.2;
  g.strokeStyle = "#b8506e";
  g.lineCap = "round";
  const folds: P2[][] = [
    [[-0.55, -0.15], [-0.25, -0.45], [0.05, -0.2], [0.35, -0.42]],
    [[-0.6, 0.2], [-0.25, 0.05], [0.1, 0.3], [0.45, 0.08]],
    [[-0.1, -0.7], [0.1, -0.55], [0.0, -0.3]],
    [[0.55, -0.1], [0.7, 0.2], [0.5, 0.45]],
  ];
  for (const f of folds) strokePath(g, f.map(([u, v]) => [cx + u * rx, cy + v * ry] as P2));
};

const drawHeart = (g: CanvasRenderingContext2D, [cx, cy, s]: [number, number, number], fill: number[], edge: number[]) => {
  g.save();
  g.translate(cx, cy);
  g.rotate(-0.25);
  g.scale(s / 40, s / 40);
  g.beginPath();
  g.moveTo(0, 14);
  g.bezierCurveTo(-30, -6, -22, -34, 0, -20);
  g.bezierCurveTo(22, -34, 30, -6, 0, 14);
  g.closePath();
  g.fillStyle = rgb(fill);
  g.fill();
  g.lineWidth = 3.4;
  g.strokeStyle = rgb(edge);
  g.stroke();
  g.beginPath();
  g.ellipse(-9, -16, 5, 3, -0.6, 0, Math.PI * 2);
  g.fillStyle = "rgba(255,255,255,0.55)";
  g.fill();
  g.restore();
};

/**
 * Draws `src` (the normal character drawing, in pixels) onto `dst` blended toward the X-ray look by `xr.a`.
 * `toDesign` applies the same design-space transform the character was drawn with (scale + optional flip).
 */
export const composeCardXray = (
  dst: CanvasRenderingContext2D,
  src: HTMLCanvasElement,
  xr: CardXray,
  toDesign: (g: CanvasRenderingContext2D) => void,
  pxScale: number,
) => {
  const W = src.width;
  const H = src.height;
  const a = Math.max(0, Math.min(1, xr.a));
  dst.setTransform(1, 0, 0, 1, 0, 0);
  if (a < 1) {
    dst.globalAlpha = 1 - a;
    dst.drawImage(src, 0, 0);
  }
  if (a <= 0) {
    dst.globalAlpha = 1;
    return;
  }

  // Silhouette mask.
  const sil = mkCanvas(W, H);
  const sg = sil.getContext("2d")!;
  sg.drawImage(src, 0, 0);
  sg.globalCompositeOperation = "source-in";
  sg.fillStyle = "#000";
  sg.fillRect(0, 0, W, H);

  const X = mkCanvas(W, H);
  const xg = X.getContext("2d")!;

  // Thick light-blue outline: dilate the silhouette, cut the inside out.
  const rim = mkCanvas(W, H);
  const rg = rim.getContext("2d")!;
  const R = 5.5 * pxScale;
  for (let i = 0; i < 20; i++) {
    const th = (i / 20) * Math.PI * 2;
    rg.drawImage(sil, Math.cos(th) * R, Math.sin(th) * R);
  }
  rg.globalCompositeOperation = "source-in";
  rg.fillStyle = RIM;
  rg.fillRect(0, 0, W, H);

  // Body: solid translucent blue, lighter at the top.
  const body = mkCanvas(W, H);
  const bg = body.getContext("2d")!;
  bg.drawImage(sil, 0, 0);
  bg.globalCompositeOperation = "source-in";
  const grad = bg.createLinearGradient(0, 0, 0, H);
  const cool = xr.flow?.cool ?? 0;
  grad.addColorStop(0.25, cool > 0 ? rgb(mixRgb([132, 200, 246], [182, 227, 255], cool), 0.86) : BODY_TOP);
  grad.addColorStop(0.95, cool > 0 ? rgb(mixRgb([70, 150, 222], [91, 185, 235], cool), 0.86) : BODY_BOT);
  bg.fillStyle = grad;
  bg.fillRect(0, 0, W, H);

  xg.drawImage(rim, 0, 0);
  xg.globalCompositeOperation = "destination-out";
  xg.drawImage(sil, 0, 0);
  xg.globalCompositeOperation = "source-over";
  xg.drawImage(body, 0, 0);

  // Ghost lines: the dark ink of the drawing, recoloured pale blue and faint (hair strands, limbs, outline).
  const id = src.getContext("2d")!.getImageData(0, 0, W, H);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
    if (d[i + 3] > 0 && lum < 70) {
      d[i] = 200;
      d[i + 1] = 236;
      d[i + 2] = 255;
      d[i + 3] = d[i + 3] * 0.5;
    } else d[i + 3] = 0;
  }
  const ghost = mkCanvas(W, H);
  ghost.getContext("2d")!.putImageData(id, 0, 0);
  xg.drawImage(ghost, 0, 0);

  // Organs, in design space.
  xg.save();
  toDesign(xg);
  const col = fluidColors(xr.fluid ?? 0);
  xg.lineCap = "round";
  xg.lineJoin = "round";
  for (const p of xr.paths ?? []) {
    if (xr.flow) {
      drawPerfusion(xg, p, xr.t, xr.flow);
      continue;
    }
    xg.strokeStyle = rgb(col.edge);
    xg.lineWidth = 8.5;
    strokePath(xg, p);
    xg.strokeStyle = rgb(col.core);
    xg.lineWidth = 5;
    strokePath(xg, p);
  }
  if (xr.brain) drawBrain(xg, xr.brain);
  if (xr.heart) drawHeart(xg, xr.heart, col.core, col.edge);
  // Glowing pulses flowing outward from the heart along every vessel.
  xg.shadowColor = rgb(col.glow, 0.95);
  xg.shadowBlur = 10 * pxScale;
  for (const p of xr.flow ? [] : xr.paths ?? []) {
    const L = polyLength(p);
    const spacing = 70;
    for (let k = 0; k * spacing < L + spacing; k++) {
      const dd = ((xr.t * 120 + k * spacing) % (L + spacing)) - spacing * 0.5;
      if (dd < 0 || dd > L) continue;
      const [x, y] = pointAt(p, dd);
      const fade = Math.min(1, dd / 20, (L - dd) / 20);
      xg.globalAlpha = Math.max(0, fade);
      xg.fillStyle = rgb(col.glow);
      xg.beginPath();
      xg.arc(x, y, 3.6, 0, Math.PI * 2);
      xg.fill();
    }
  }
  xg.restore();

  // Soft outer glow, then onto the card.
  dst.globalAlpha = a;
  dst.shadowColor = "rgba(120, 200, 255, 0.55)";
  dst.shadowBlur = 16 * pxScale;
  dst.drawImage(X, 0, 0);
  dst.shadowBlur = 0;
  dst.shadowColor = "transparent";
  dst.globalAlpha = 1;
};
