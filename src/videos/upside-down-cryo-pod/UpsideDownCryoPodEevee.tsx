// Finishing pass for the Blender EEVEE cut (render.sh master -> public/upside-down-cryo-pod/eevee-render.mp4):
// mastered mix + locked 70.3% kinetic captions. The set, lighting, VFX and 2D stick cards all render in Blender.
import React from "react";
import {BlenderShort} from "../../lib/blender";
import {buildCaptionChunks} from "../../lib/captions";
import {cryoWords} from "./direction";

const CAPTIONS = buildCaptionChunks(cryoWords);

export const UpsideDownCryoPodEevee: React.FC = () => (
  <BlenderShort
    videoSrc="upside-down-cryo-pod/eevee-render.mp4"
    audioSrc="upside-down-cryo-pod/mix.wav"
    captions={CAPTIONS}
  />
);
