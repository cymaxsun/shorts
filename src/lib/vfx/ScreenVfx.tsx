// Screen-space 2D Comic VFX overlays rendered cleanly above <ThreeCanvas> in Remotion:
// radial comic speed lines, rage pulse vignette, 4-frame flash transitions, and spring-pop comic callout badges.
import React from "react";
import { AbsoluteFill } from "remotion";

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Dynamic radial anime/comic speed lines around the portrait frame perimeter (jitters on 2s!). */
export const SpeedLines: React.FC<{
  frame: number;
  opacity?: number;
  color?: string;
  count?: number;
}> = ({ frame, opacity = 0, color = "#ffffff", count = 34 }) => {
  if (opacity <= 0.01) return null;
  // Hold jitter on 2s (15fps hand-drawn energy!)
  const step = Math.floor(frame / 2);
  const cx = 540, cy = 960;
  const lines = [];
  for (let i = 0; i < count; i++) {
    const baseAng = (i / count) * Math.PI * 2;
    const ang = baseAng + (hh(i, step) - 0.5) * 0.06;
    const rIn = 460 + hh(i, step + 7) * 260;
    const rOut = 1240;
    const w = 10 + hh(i, step + 13) * 18;
    const perp = ang + Math.PI / 2;
    const x0 = cx + Math.cos(ang) * rIn;
    const y0 = cy + Math.sin(ang) * rIn;
    const x1 = cx + Math.cos(ang) * rOut + Math.cos(perp) * w;
    const y1 = cy + Math.sin(ang) * rOut + Math.sin(perp) * w;
    const x2 = cx + Math.cos(ang) * rOut - Math.cos(perp) * w;
    const y2 = cy + Math.sin(ang) * rOut - Math.sin(perp) * w;
    lines.push(<polygon key={i} points={`${x0.toFixed(1)},${y0.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`} fill={color} />);
  }
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity }}>
      <svg viewBox="0 0 1080 1920" width="100%" height="100%" style={{ display: "block" }}>
        {lines}
      </svg>
    </AbsoluteFill>
  );
};

/** Pulsing dark-crimson rage / tension edge vignette. */
export const RageVignette: React.FC<{ intensity?: number; color?: string }> = ({
  intensity = 0,
  color = "rgba(185, 18, 34, 0.72)",
}) => {
  if (intensity <= 0.01) return null;
  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        opacity: intensity,
        background: `radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 44%, ${color} 100%)`,
      }}
    />
  );
};

/** 4-frame hook/twist flash overlay. */
export const FlashOverlay: React.FC<{ opacity: number; color?: string }> = ({ opacity, color = "#fff6e0" }) => {
  if (opacity <= 0.01) return null;
  return <AbsoluteFill style={{ pointerEvents: "none", background: color, opacity }} />;
};

/** Spring-pop comic callout badge (for punchy numbers, dates, or visual gag stamps like "$6,006.13" or "1988"). */
export const ComicCallout: React.FC<{
  text: string;
  subtext?: string;
  ageFrames: number;
  durationFrames?: number;
  top?: number;
  bg?: string;
  fg?: string;
  rotateDeg?: number;
}> = ({
  text,
  subtext,
  ageFrames,
  durationFrames = 45,
  top = 220,
  bg = "#ffd644",
  fg = "#1d1424",
  rotateDeg = -3,
}) => {
  if (ageFrames < 0 || ageFrames > durationFrames) return null;
  let scale = 1;
  if (ageFrames < 5) {
    const t = ageFrames / 5;
    scale = t < 0.6 ? (t / 0.6) * 1.16 : 1.16 - ((t - 0.6) / 0.4) * 0.16;
  } else if (durationFrames - ageFrames < 4) {
    scale = Math.max(0.01, (durationFrames - ageFrames) / 4);
  }
  return (
    <AbsoluteFill style={{ pointerEvents: "none", alignItems: "center", justifyContent: "flex-start", paddingTop: top }}>
      <div
        style={{
          transform: `rotate(${rotateDeg}deg) scale(${scale.toFixed(3)})`,
          background: bg,
          color: fg,
          border: "8px solid #1d1424",
          borderRadius: 24,
          padding: "16px 34px",
          boxShadow: "0 12px 0 #1d1424",
          fontFamily: "'Arial Black', 'Impact', system-ui, sans-serif",
          textAlign: "center",
          lineHeight: 1.05,
        }}
      >
        <div style={{ fontSize: 64, fontWeight: 900, letterSpacing: "-0.02em" }}>{text}</div>
        {subtext ? (
          <div style={{ fontSize: 28, fontWeight: 800, opacity: 0.85, marginTop: 4, textTransform: "uppercase" }}>
            {subtext}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
