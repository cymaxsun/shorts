export type CardFrost = {
  /** Waterline in upright card coordinates. The character below it is frosted. */
  edge: number;
  melt: number;
};

// Frost on the hair, temples, collar and exposed seams. Coordinates are in the card's 600×1000 space.
const crystals = [
  [254, 312, 19, -0.2], [286, 304, 29, 0.45], [336, 318, 21, -0.4],
  [215, 355, 27, 0.9], [199, 391, 24, 1.1], [398, 360, 21, -0.6],
  [395, 408, 25, -0.8], [235, 445, 25, 0.7], [367, 445, 20, -0.9],
  [256, 487, 25, -0.2], [344, 500, 30, 0.55], [270, 539, 17, -0.55],
  [352, 571, 22, 0.5], [249, 598, 25, -0.35], [271, 661, 20, 0.1],
  [250, 782, 19, -0.1], [341, 825, 20, 0.1], [245, 943, 17, 0.1], [348, 924, 18, -0.1],
];

const opacity = (v: number) => Math.max(0, Math.min(1, v));

export function drawCardFrost(g: CanvasRenderingContext2D, {edge, melt}: CardFrost) {
  if (edge < 260) return;
  g.save();
  g.globalCompositeOperation = "source-atop";
  const wash = g.createLinearGradient(0, edge - 75, 0, edge + 20);
  wash.addColorStop(0, "rgba(154, 216, 250, 0.48)");
  wash.addColorStop(1, "rgba(154, 216, 250, 0)");
  g.fillStyle = wash;
  g.fillRect(0, 0, 600, 1000);

  g.lineCap = "round";
  g.lineJoin = "round";
  for (const [x, y, size, angle] of crystals) {
    const coverage = opacity((edge - y) / 74);
    if (coverage === 0) continue;
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.strokeStyle = `rgba(225, 248, 255, ${coverage * 0.93})`;
    g.lineWidth = 4.4;
    g.beginPath();
    g.moveTo(0, size * 0.5);
    g.lineTo(0, -size * 0.5);
    g.moveTo(-size * 0.4, -size * 0.2);
    g.lineTo(0, size * 0.07);
    g.lineTo(size * 0.32, -size * 0.25);
    g.stroke();
    g.fillStyle = `rgba(250, 254, 255, ${coverage * 0.85})`;
    g.beginPath();
    g.ellipse(size * 0.34, size * 0.34, 3.8, 2.5, -0.7, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // Wet glints follow the retreating frost line on the exposed side of the suit and legs.
  if (melt > 0) {
    for (const [x, shift] of [[250, 36], [342, 60], [254, 118], [340, 155]]) {
      const y = edge + shift;
      const strength = melt * opacity((989 - y) / 27);
      g.fillStyle = `rgba(221, 248, 255, ${0.84 * strength})`;
      g.beginPath();
      g.moveTo(x, y - 10);
      g.quadraticCurveTo(x - 9, y + 4, x, y + 6);
      g.quadraticCurveTo(x + 8, y + 4, x, y - 10);
      g.fill();
    }
  }
  g.restore();
}
