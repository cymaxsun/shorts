// In-set screens for the Blender EEVEE cut, drawn as PNG sequences that render_eevee.py maps onto
// the ECGScreen mesh and the frozen head revealed inside the hero neuro canister.
import React, {useLayoutEffect, useRef} from "react";
import {AbsoluteFill, useCurrentFrame} from "remotion";
import type {CalculateMetadataFunction} from "remotion";
import {BEATS, CRYO_FPS} from "./direction";

export type CryoScreenProps = {
  kind: "ecg" | "head";
  /** 0-based direction.ts frame drawn at sequence frame 0. */
  from: number;
  count: number;
};

const SIZE = {ecg: [512, 340], head: [512, 512]} as const;

export const calculateCryoScreenMetadata: CalculateMetadataFunction<CryoScreenProps> = ({props}) => ({
  durationInFrames: Math.max(1, props.count),
  fps: CRYO_FPS,
  width: SIZE[props.kind][0],
  height: SIZE[props.kind][1],
});

function drawEcg(g: CanvasRenderingContext2D, t: number) {
  const dead = t >= BEATS.flatline;
  g.fillStyle = "#101824";
  g.fillRect(0, 0, 512, 340);
  g.strokeStyle = "rgba(86, 178, 224, 0.14)";
  g.lineWidth = 1.5;
  for (let x = 0; x <= 512; x += 32) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 340);
    g.stroke();
  }
  for (let y = 0; y <= 340; y += 32) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(512, y);
    g.stroke();
  }

  g.fillStyle = dead ? "#f87171" : "#4ade80";
  g.font = "900 28px Arial, sans-serif";
  g.textAlign = "left";
  g.fillText(dead ? "ASYSTOLE" : "HR 72 BPM", 28, 46);
  g.textAlign = "right";
  g.fillStyle = dead ? "#fca5a5" : "#93c5fd";
  g.fillText(dead ? "FLATLINE" : "STANDBY", 484, 46);
  g.textAlign = "left";

  const baseY = 190;
  g.strokeStyle = dead ? "#ef4444" : "#4ade80";
  g.lineWidth = 6;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  for (let x = 26; x <= 486; x += 4) {
    const u = (x - 26) / 460;
    let dy = 0;
    if (!dead) {
      const beatPhase = ((u * 2.2 - t * 1.18) % 1 + 1) % 1;
      if (beatPhase > 0.15 && beatPhase < 0.24) dy = -14 * Math.sin(((beatPhase - 0.15) / 0.09) * Math.PI);
      else if (beatPhase >= 0.30 && beatPhase < 0.34) dy = 18 * Math.sin(((beatPhase - 0.30) / 0.04) * Math.PI);
      else if (beatPhase >= 0.34 && beatPhase < 0.40) dy = -96 * Math.sin(((beatPhase - 0.34) / 0.06) * Math.PI);
      else if (beatPhase >= 0.40 && beatPhase < 0.45) dy = 26 * Math.sin(((beatPhase - 0.40) / 0.05) * Math.PI);
      else if (beatPhase >= 0.56 && beatPhase < 0.70) dy = -20 * Math.sin(((beatPhase - 0.56) / 0.14) * Math.PI);
    } else {
      dy = Math.sin(u * 40 + t * 8) * 1.0;
    }
    if (x === 26) g.moveTo(x, baseY + dy);
    else g.lineTo(x, baseY + dy);
  }
  g.stroke();

  if (dead) {
    g.fillStyle = "rgba(239, 68, 68, 0.20)";
    g.fillRect(28, 250, 456, 58);
    g.fillStyle = "#fecaca";
    g.font = "900 28px Arial, sans-serif";
    g.textAlign = "center";
    g.fillText("LEGALLY DEAD • CLEAR", 256, 288);
    g.textAlign = "left";
  }
}

/** The stored 2D stick head (same hand-drawn portrait as the cast), eyes shut, drawn in normal ink. */
function drawStickHead(g: CanvasRenderingContext2D, cx: number, cy: number) {
  const r = 136;
  const ink = "#221526";
  g.clearRect(0, 0, 512, 512);
  g.lineCap = "round";
  g.lineJoin = "round";
  // Neck stub into the canister mount.
  g.fillStyle = "#d9d9d9";
  g.strokeStyle = ink;
  g.lineWidth = 10;
  g.beginPath();
  g.roundRect(cx - 44, cy + 112, 88, 90, 14);
  g.fill();
  g.stroke();
  // Head.
  g.fillStyle = "#fdfbfc";
  g.lineWidth = 11;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // Parted hair tufts (mid-gray so the X-ray reads them as denser tissue, not solid bone).
  g.fillStyle = "#8a7f82";
  g.lineWidth = 9;
  for (const [ex, ey, rx, ry, rot] of [[-24, 14, 64, 28, -0.25], [38, 18, 48, 22, 0.25]]) {
    g.beginPath();
    g.ellipse(cx + ex, cy - r + ey, rx, ry, rot, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  // Closed eyes, flat brows, flat mouth: asleep in storage.
  g.strokeStyle = ink;
  g.lineWidth = 8;
  for (const ex of [cx - 46, cx + 38]) {
    g.beginPath();
    g.moveTo(ex - 17, cy - 14);
    g.quadraticCurveTo(ex, cy - 4, ex + 17, cy - 14);
    g.stroke();
    g.beginPath();
    g.moveTo(ex - 20, cy - 44);
    g.lineTo(ex + 18, cy - 42);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(cx - 28, cy + 48);
  g.quadraticCurveTo(cx, cy + 45, cx + 26, cy + 50);
  g.stroke();
}

/** The stored head inside the neuro canister, revealed through a cut-away circle on "head": the cast's own
 *  colored 2D head, eyes shut, frozen solid: icy tint, rime creeping in from the edges, frost sparkle. */
function drawFrozenHead(g: CanvasRenderingContext2D, t: number) {
  const cx = 256;
  const cy = 226;
  const r = 136;
  drawStickHead(g, cx, cy);

  // Icy wash: cold blue multiply over the drawing, stronger toward the rim.
  g.save();
  g.globalCompositeOperation = "source-atop";
  const wash = g.createRadialGradient(cx - 30, cy - 40, 30, cx, cy, r + 40);
  wash.addColorStop(0, "rgba(150, 205, 240, 0.22)");
  wash.addColorStop(1, "rgba(90, 160, 220, 0.55)");
  g.fillStyle = wash;
  g.fillRect(0, 0, 512, 512);

  // Rime: soft white frost feathering in from the outline, plus crystal specks.
  g.globalCompositeOperation = "source-atop";
  const rime = g.createRadialGradient(cx, cy, r * 0.55, cx, cy, r + 8);
  rime.addColorStop(0, "rgba(240, 250, 255, 0)");
  rime.addColorStop(1, "rgba(240, 250, 255, 0.75)");
  g.fillStyle = rime;
  g.fillRect(0, 0, 512, 512);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 140; i++) {
    const a = rnd() * Math.PI * 2;
    const d = r * (0.62 + 0.42 * Math.sqrt(rnd()));
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d;
    const s = 1.5 + rnd() * 3.5;
    const tw = 0.55 + 0.45 * Math.sin(t * 5 + i * 1.7);
    g.fillStyle = `rgba(255, 255, 255, ${0.55 * tw})`;
    g.beginPath();
    g.moveTo(x, y - s);
    g.lineTo(x + s * 0.35, y);
    g.lineTo(x, y + s);
    g.lineTo(x - s * 0.35, y);
    g.closePath();
    g.fill();
  }
  // Frosted brows and lashes: thin white crystal lines along the ink.
  g.strokeStyle = "rgba(235, 248, 255, 0.7)";
  g.lineWidth = 2.5;
  g.lineCap = "round";
  for (const ex of [cx - 46, cx + 38]) {
    g.beginPath();
    g.moveTo(ex - 18, cy - 47);
    g.lineTo(ex + 17, cy - 45);
    g.stroke();
  }
  g.restore();
}

export const CryoScreenSequence: React.FC<CryoScreenProps> = ({kind, from}) => {
  const frame = useCurrentFrame();
  const ref = useRef<HTMLCanvasElement>(null);
  const [w, h] = SIZE[kind];

  useLayoutEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    const t = (from + frame) / CRYO_FPS;
    if (kind === "ecg") drawEcg(g, t);
    else drawFrozenHead(g, t);
  }, [frame, from, kind]);

  return (
    <AbsoluteFill>
      <canvas ref={ref} width={w} height={h} style={{width: "100%", height: "100%"}} />
    </AbsoluteFill>
  );
};
