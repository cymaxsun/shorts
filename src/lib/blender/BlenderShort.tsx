// Thin Remotion finishing compositor for Blender EEVEE renders:
// pairs <OffthreadVideo> with mastered audio, locked 70.3% KineticCaptions, and optional 4-frame flashes.
import React from "react";
import {AbsoluteFill, Audio, OffthreadVideo, staticFile, useCurrentFrame} from "remotion";
import {flashOpacityAt} from "../camera";
import {KineticCaptions, type CaptionChunk} from "../captions";
import {FlashOverlay} from "../vfx";

export type BlenderShortProps = {
  /** Path relative to `public/`, e.g. "blender-workbench/eevee-render.mp4". */
  videoSrc: string;
  /** Optional path relative to `public/` for mastered audio/voiceover. */
  audioSrc?: string;
  /** Optional audio playback volume (default 1.0). */
  audioVolume?: number;
  /** Optional word-aligned captions (locked at 70.3% lower-center safe zone). */
  captions?: readonly CaptionChunk[];
  /** Optional caption vertical baseline % (default locked at 70.3). */
  captionTopPct?: number;
  /** Optional caption font size in px (default 80). */
  captionFontSize?: number;
  /** Optional frame indices triggering a 4-frame transition flash. */
  flashFrames?: readonly number[];
  /** Optional flash color (default "#fff6e0"). */
  flashColor?: string;
  /** Optional extra 2D editorial overlays above the video and below captions. */
  children?: React.ReactNode;
};

/** Composite a Blender EEVEE render with mastered audio, flashes, and locked kinetic captions. */
export const BlenderShort: React.FC<BlenderShortProps> = ({
  videoSrc,
  audioSrc,
  audioVolume = 1,
  captions,
  captionTopPct = 70.3,
  captionFontSize = 80,
  flashFrames,
  flashColor = "#fff6e0",
  children,
}) => {
  const frame = useCurrentFrame();
  const flashOpacity = flashFrames && flashFrames.length > 0 ? flashOpacityAt(frame, flashFrames) : 0;

  return (
    <AbsoluteFill style={{backgroundColor: "#0e1320"}}>
      <OffthreadVideo
        src={staticFile(videoSrc)}
        muted
        style={{width: "100%", height: "100%", objectFit: "cover"}}
      />
      {audioSrc ? <Audio src={staticFile(audioSrc)} volume={audioVolume} /> : null}
      {children}
      {flashOpacity > 0.01 ? <FlashOverlay opacity={flashOpacity} color={flashColor} /> : null}
      {captions && captions.length > 0 ? (
        <KineticCaptions chunks={captions} topPct={captionTopPct} fontSize={captionFontSize} />
      ) : null}
    </AbsoluteFill>
  );
};
