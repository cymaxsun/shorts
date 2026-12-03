// Kinetic Burned-In Captions for Remotion (1080x1920 vertical safe zone).
// Renders crisp all-white 1-3 word punch chunks with paint-order dark outlines and 3-frame pop bounce.
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";

export type CaptionChunk = {
  text: string;
  startMs: number;
  endMs: number;
  /** Optional custom fill color (defaults to pure "#ffffff" white). */
  accent?: string;
};

export type WordTiming = {
  word: string;
  start: number; // seconds
  end: number;   // seconds
};

/** Group word-level timestamps into crisp 1-3 word all-white punch chunks (clears on pauses > 220ms). */
export function buildCaptionChunks(
  words: readonly WordTiming[],
  opts: {
    maxChars?: number;
    maxWords?: number;
    pauseMs?: number;
    /** Words to isolate onto their own single-word punch chunk (rendered pure white unless accentColor is set). */
    soloWords?: readonly string[];
    /** Backwards-compatible alias for soloWords. */
    accentWords?: readonly string[];
    /** Optional color for soloWords/accentWords (omitted by default so all captions stay pure "#ffffff" white). */
    accentColor?: string;
  } = {},
): CaptionChunk[] {
  const maxChars = opts.maxChars ?? 13;
  const maxWords = opts.maxWords ?? 2;
  const pauseMs = opts.pauseMs ?? 220;
  const soloSet = new Set(
    [...(opts.soloWords ?? []), ...(opts.accentWords ?? [])].map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, "")),
  );
  const accentColor = opts.accentColor;

  const out: CaptionChunk[] = [];
  let buf: WordTiming[] = [];

  const flush = () => {
    if (buf.length === 0) return;
    const text = buf.map((w) => w.word.replace(/["“”]/g, "")).join(" ").trim();
    if (text) {
      const hasSolo = buf.some((w) => soloSet.has(w.word.toLowerCase().replace(/[^a-z0-9]/g, "")));
      out.push({
        text,
        startMs: Math.round(buf[0].start * 1000),
        endMs: Math.round(buf[buf.length - 1].end * 1000),
        accent: hasSolo && accentColor ? accentColor : undefined,
      });
    }
    buf = [];
  };

  for (const w of words) {
    const clean = w.word.replace(/["“”]/g, "").trim();
    if (!clean) continue;
    const gapMs = buf.length > 0 ? (w.start - buf[buf.length - 1].end) * 1000 : 0;
    const prevEndsSentence = buf.length > 0 && /[.!?—,:;]$/.test(buf[buf.length - 1].word);
    const nextText = [...buf.map((x) => x.word), clean].join(" ");
    const isSolo = soloSet.has(clean.toLowerCase().replace(/[^a-z0-9]/g, ""));

    if (
      buf.length > 0 &&
      (gapMs > pauseMs || prevEndsSentence || buf.length >= maxWords || nextText.length > maxChars || isSolo)
    ) {
      flush();
    }
    buf.push({ ...w, word: clean });
    if (isSolo) flush();
  }
  flush();

  // Hold cleanly across tiny sub-160ms gaps between consecutive chunks so text doesn't flicker
  for (let i = 0; i + 1 < out.length; i++) {
    const gap = out[i + 1].startMs - out[i].endMs;
    if (gap > 0 && gap <= 160) out[i].endMs = out[i + 1].startMs;
  }
  return out;
}

export const KineticCaptions: React.FC<{
  chunks: readonly CaptionChunk[];
  /** Vertical anchor from top as % of frame height (default 70.3% -> Rick's Clips lower-center line). */
  topPct?: number;
  fontSize?: number;
}> = ({ chunks, topPct = 70.3, fontSize = 80 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowMs = (frame / fps) * 1000;

  let active: CaptionChunk | null = null;
  for (const c of chunks) {
    if (nowMs >= c.startMs && nowMs < c.endMs) {
      active = c;
      break;
    }
  }
  if (!active) return null;

  // Snappy 2-frame pop-in (0.93 -> 1.03 -> 1.00) matching reference rhythm without bouncy drift
  const ageFrames = Math.max(0, ((nowMs - active.startMs) / 1000) * fps);
  const scale = ageFrames < 1 ? 0.93 : ageFrames < 2 ? 1.03 : 1.0;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          top: `${topPct}%`,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          transform: `translateY(-50%) scale(${scale.toFixed(3)})`,
        }}
      >
        <div
          style={{
            maxWidth: "88%",
            textAlign: "center",
            fontFamily: "'Arial Black', 'Montserrat', 'Helvetica Neue', system-ui, sans-serif",
            fontWeight: 900,
            fontSize,
            lineHeight: 1.06,
            letterSpacing: "-0.022em",
            color: active.accent ?? "#ffffff",
            WebkitTextStroke: "11px #0d0d12",
            paintOrder: "stroke fill",
            textShadow: "0 3px 10px rgba(0, 0, 0, 0.48)",
            whiteSpace: "pre-wrap",
          }}
        >
          {active.text}
        </div>
      </div>
    </AbsoluteFill>
  );
};
