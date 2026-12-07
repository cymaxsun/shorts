// Kinetic Burned-In Captions for Remotion (1080x1920 vertical safe zone).
// Renders crisp all-white 1-word (rarely 2-word) punch chunks with paint-order dark outlines and 2-frame pop bounce.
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

const ARTICLES = new Set(["a", "an", "the"]);
const TINY_GLUE = new Set(["to", "of", "in", "on", "by", "at"]);
const alphaKey = (word: string) => word.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Split em/en-dash compound tokens proportionally across their timing span and strip quotes/dashes. */
function normalizeCaptionWords(words: readonly WordTiming[]): WordTiming[] {
  const expanded: WordTiming[] = [];
  for (const w of words) {
    // Drop quote marks and dialogue colons, but keep clock times such as 3:30.
    const raw = w.word.replace(/["“”]/g, "").replace(/(?<!\d):|:(?!\d)/g, "").trim();
    const parts = raw
      .split(/[—–]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length === 0) continue;
    if (parts.length === 1) {
      expanded.push({ word: parts[0], start: w.start, end: w.end });
      continue;
    }
    const totalChars = parts.reduce((sum, p) => sum + p.length, 0) || parts.length;
    const dur = Math.max(0, w.end - w.start);
    let cur = w.start;
    parts.forEach((part, idx) => {
      const next = idx === parts.length - 1 ? w.end : cur + dur * (part.length / totalChars);
      expanded.push({ word: part, start: cur, end: next });
      cur = next;
    });
  }
  return expanded;
}

/** Group word-level timestamps into crisp all-white chunks: 1 word at a time by default, rarely 2 (short article/glue pairs), never showing em/en dashes. */
export function buildCaptionChunks(
  words: readonly WordTiming[],
  opts: {
    maxChars?: number;
    maxWords?: number;
    pauseMs?: number;
    /** Pair short articles (a/an/the) or ultra-brief glue words with their following word when maxWords === 1 (default true). */
    pairShortGlue?: boolean;
    /** Words to isolate onto their own single-word punch chunk (rendered pure white unless accentColor is set). */
    soloWords?: readonly string[];
    /** Backwards-compatible alias for soloWords. */
    accentWords?: readonly string[];
    /** Optional color for soloWords/accentWords (omitted by default so all captions stay pure "#ffffff" white). */
    accentColor?: string;
  } = {},
): CaptionChunk[] {
  const maxChars = opts.maxChars ?? 14;
  const maxWords = opts.maxWords ?? 1;
  const pauseMs = opts.pauseMs ?? 220;
  const pairShortGlue = opts.pairShortGlue ?? true;
  const soloSet = new Set(
    [...(opts.soloWords ?? []), ...(opts.accentWords ?? [])].map(alphaKey),
  );
  const accentColor = opts.accentColor;

  const cleanWords = normalizeCaptionWords(words);
  const out: CaptionChunk[] = [];

  if (maxWords <= 1) {
    let i = 0;
    while (i < cleanWords.length) {
      const w = cleanWords[i];
      const key = alphaKey(w.word);
      const durMs = (w.end - w.start) * 1000;
      const isSolo = soloSet.has(key);
      if (pairShortGlue && !isSolo && i + 1 < cleanWords.length && !/[.!?,;:]$/.test(w.word)) {
        const nxt = cleanWords[i + 1];
        const nxtKey = alphaKey(nxt.word);
        const gapMs = (nxt.start - w.end) * 1000;
        const comb = `${w.word} ${nxt.word}`;
        const nxtIsSolo = soloSet.has(nxtKey);
        const pairArticle = ARTICLES.has(key) && gapMs <= 240 && comb.length <= maxChars + 1;
        const pairGlue =
          TINY_GLUE.has(key) &&
          !ARTICLES.has(nxtKey) &&
          durMs <= 100 &&
          gapMs <= 120 &&
          comb.length <= 10;
        if (!nxtIsSolo && (pairArticle || pairGlue)) {
          out.push({
            text: comb,
            startMs: Math.round(w.start * 1000),
            endMs: Math.round(nxt.end * 1000),
          });
          i += 2;
          continue;
        }
      }
      out.push({
        text: w.word,
        startMs: Math.round(w.start * 1000),
        endMs: Math.round(w.end * 1000),
        accent: isSolo && accentColor ? accentColor : undefined,
      });
      i += 1;
    }
  } else {
    let buf: WordTiming[] = [];
    const flush = () => {
      if (buf.length === 0) return;
      const text = buf.map((w) => w.word).join(" ").trim();
      if (text) {
        const hasSolo = buf.some((w) => soloSet.has(alphaKey(w.word)));
        out.push({
          text,
          startMs: Math.round(buf[0].start * 1000),
          endMs: Math.round(buf[buf.length - 1].end * 1000),
          accent: hasSolo && accentColor ? accentColor : undefined,
        });
      }
      buf = [];
    };

    for (const w of cleanWords) {
      const gapMs = buf.length > 0 ? (w.start - buf[buf.length - 1].end) * 1000 : 0;
      const prevEndsSentence = buf.length > 0 && /[.!?,:;]$/.test(buf[buf.length - 1].word);
      const nextText = [...buf.map((x) => x.word), w.word].join(" ");
      const isSolo = soloSet.has(alphaKey(w.word));

      if (
        buf.length > 0 &&
        (gapMs > pauseMs || prevEndsSentence || buf.length >= maxWords || nextText.length > maxChars || isSolo)
      ) {
        flush();
      }
      buf.push(w);
      if (isSolo) flush();
    }
    flush();
  }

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
