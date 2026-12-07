// Renders the 2D hand-drawn StickActor art as a transparent PNG sequence for Blender EEVEE.
// Blender writes a per-frame pose track (already projected into the card's 600x1000 design space),
// Remotion draws each frame with the exact same `drawStickCharacter` used by the Three.js StickActor,
// and `scripts/blender_card.py` maps the PNG sequence onto a camera-facing card inside the 3D set.
import React, {useLayoutEffect, useRef} from "react";
import {AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame} from "remotion";
import type {CalculateMetadataFunction} from "remotion";
import {Pen} from "../../../templates/bridge/toon";
import {drawStickCharacter, type StickCharacterSpec, type StickPoseOpts} from "../stick2d";

export const CARD_CANVAS_SCALE = 1.25;
export const CARD_PX_W = Math.round(600 * CARD_CANVAS_SCALE);
export const CARD_PX_H = Math.round(1000 * CARD_CANVAS_SCALE);

export type StickCardTrack = {
  fps: number;
  /** Optional pixel scale over the 600x1000 design space (default 1.25 -> 750x1250). */
  scale?: number;
  spec: StickCharacterSpec;
  frames: (StickPoseOpts & {flipX?: boolean})[];
};

export type StickCardSequenceProps = {
  /** Track JSON path relative to `public/`, written by `blender_card.write_track`. */
  trackSrc: string;
};

const trackCache = new Map<string, Promise<StickCardTrack>>();
const loadTrack = (src: string) => {
  let pending = trackCache.get(src);
  if (!pending) {
    pending = fetch(staticFile(src)).then((r) => {
      if (!r.ok) throw new Error(`Missing stick card track ${src} (${r.status})`);
      return r.json() as Promise<StickCardTrack>;
    });
    trackCache.set(src, pending);
  }
  return pending;
};

export const calculateStickCardMetadata: CalculateMetadataFunction<StickCardSequenceProps> = async ({props}) => {
  const track = await loadTrack(props.trackSrc);
  const scale = track.scale ?? CARD_CANVAS_SCALE;
  return {
    durationInFrames: Math.max(1, track.frames.length),
    fps: track.fps,
    width: Math.round(600 * scale),
    height: Math.round(1000 * scale),
  };
};

export const StickCardSequence: React.FC<StickCardSequenceProps> = ({trackSrc}) => {
  const frame = useCurrentFrame();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const handle = delayRender(`Draw stick card ${frame}`);
    loadTrack(trackSrc).then((track) => {
      const canvas = canvasRef.current;
      if (!canvas) return continueRender(handle);
      const scale = track.scale ?? CARD_CANVAS_SCALE;
      canvas.width = Math.round(600 * scale);
      canvas.height = Math.round(1000 * scale);
      const g = canvas.getContext("2d")!;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      const pose = track.frames[Math.min(frame, track.frames.length - 1)];
      g.setTransform(scale, 0, 0, scale, 0, 0);
      if (pose.flipX) {
        g.translate(600, 0);
        g.scale(-1, 1);
      }
      drawStickCharacter(new Pen(g), track.spec, pose);
      continueRender(handle);
    }).catch((err) => cancelRender(err));
  }, [frame, trackSrc]);

  return (
    <AbsoluteFill style={{backgroundColor: "transparent"}}>
      <canvas ref={canvasRef} style={{width: "100%", height: "100%"}} />
    </AbsoluteFill>
  );
};
