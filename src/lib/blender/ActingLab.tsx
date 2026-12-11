// ActingLab: preview one or more card tracks side by side with the narration, without rendering Blender.
// Each panel draws a StickCardSequence-style track (optionally with an acting script swapped in), so you can
// compare the current preset acting against a new acting pass, or iterate on beats quickly in Studio.
//
//   public/acting-lab/<name>.json = {
//     fps, start, end,                      // seconds on the narration clock (track frames carry `t`)
//     audio?: "short/mix.wav",              // played from `start`
//     words?: [{word, start, end}],         // optional caption line
//     zoom?: 1.15, focusY?: 360,            // design-space framing (600x1000 card, soles at y=975)
//     tScale?, tOffset?,                    // track clock vs audio clock (see ActingLabSpec)
//     panels: [{label, trackSrc, actingSrc?, stripActing?}]
//   }
import React, {useLayoutEffect, useRef} from "react";
import {AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame} from "remotion";
import type {CalculateMetadataFunction} from "remotion";
import {Pen} from "../../../templates/bridge/toon";
import {applyActing, drawStickCharacter, type ActingScript, type StickPoseOpts} from "../stick2d";
import type {StickCardTrack} from "./StickCardSequence";
import {FACES, resolveFace, type FaceName} from "../stick2d";
import type {ArmPose, HandShape, StickBuild, StickCharacterSpec, StickOutfit} from "../stick2d";

type LabPanel = {label: string; trackSrc: string; actingSrc?: string; stripActing?: boolean};
export type ActingLabSpec = {
  fps: number;
  start: number;
  end: number;
  audio?: string;
  words?: {word: string; start: number; end: number}[];
  zoom?: number;
  focusY?: number;
  /** Narration seconds per video second (default: derived from the first track's frame spacing). */
  tScale?: number;
  /** Track clock minus audio clock (e.g. 2.65 when the track runs in story time = voice time + 2.65). */
  tOffset?: number;
  panels: LabPanel[];
};
export type ActingLabProps = {labSrc: string};

const jsonCache = new Map<string, Promise<unknown>>();
const loadJson = <T,>(src: string): Promise<T> => {
  let p = jsonCache.get(src);
  if (!p) {
    p = fetch(staticFile(src)).then((r) => {
      if (!r.ok) throw new Error(`Missing ${src} (${r.status})`);
      return r.json();
    });
    jsonCache.set(src, p);
  }
  return p as Promise<T>;
};

type Loaded = {lab: ActingLabSpec; panels: {panel: LabPanel; track: StickCardTrack; acting?: ActingScript}[]};
const labCache = new Map<string, Promise<Loaded>>();
const loadLab = (src: string) => {
  let p = labCache.get(src);
  if (!p) {
    p = loadJson<ActingLabSpec>(src).then(async (lab) => ({
      lab,
      panels: await Promise.all(lab.panels.map(async (panel) => {
        const track = await loadJson<StickCardTrack>(panel.trackSrc);
        const acting = panel.actingSrc ? await loadJson<ActingScript>(panel.actingSrc) : panel.stripActing ? undefined : track.acting;
        return {panel, track, acting};
      })),
    }));
    labCache.set(src, p);
  }
  return p;
};

/** Some shorts retime narration (t = frame / FPS_T), so a video second spans more or less than one t-second. */
const tScaleOf = ({lab, panels}: Loaded) => {
  if (lab.tScale) return lab.tScale;
  const fr = panels[0]?.track.frames;
  const a = fr?.[0]?.t, b = fr?.[1]?.t;
  return a !== undefined && b !== undefined ? (b - a) * panels[0].track.fps : 1;
};

export const calculateActingLabMetadata: CalculateMetadataFunction<ActingLabProps> = async ({props}) => {
  const loaded = await loadLab(props.labSrc);
  const {lab} = loaded;
  return {durationInFrames: Math.max(1, Math.round((lab.end - lab.start) / tScaleOf(loaded) * lab.fps)), fps: lab.fps, width: 1080, height: 1920};
};

/** The track frame nearest narration time `t` (tracks store `t` per frame, ascending). */
function frameAt(track: StickCardTrack, t: number): StickPoseOpts | null {
  const fr = track.frames;
  if (!fr.length || fr[0].t === undefined || t < fr[0].t - 0.05 || t > fr[fr.length - 1].t! + 0.05) return null;
  let lo = 0, hi = fr.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (fr[mid].t! <= t) lo = mid; else hi = mid;
  }
  return Math.abs(fr[hi].t! - t) < Math.abs(fr[lo].t! - t) ? fr[hi] : fr[lo];
}

const Panel: React.FC<{labSrc: string; index: number; t: number; w: number; h: number}> = ({labSrc, index, t, w, h}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const handle = delayRender(`acting lab panel ${index}`);
    loadLab(labSrc).then(({lab, panels}) => {
      const c = ref.current;
      if (!c) return continueRender(handle);
      const {track, acting} = panels[index];
      c.width = w * 2;
      c.height = h * 2;
      const g = c.getContext("2d")!;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      const raw = frameAt(track, t);
      if (raw) {
        const pose = acting ? {...raw, ...applyActing(acting, raw, track.spec.seed ?? 17)} : {...raw};
        const zoom = (lab.zoom ?? 1.15) * (h * 2) / 1000;
        const focusY = lab.focusY ?? 380;
        g.setTransform(zoom, 0, 0, zoom, (w * 2) / 2 - 300 * zoom, (h * 2) * 0.45 - focusY * zoom);
        drawStickCharacter(new Pen(g), track.spec, pose);
      }
      continueRender(handle);
    }).catch((e) => cancelRender(e));
  }, [labSrc, index, t, w, h]);
  return <canvas ref={ref} style={{width: w, height: h}} />;
};

export const ActingLab: React.FC<ActingLabProps> = ({labSrc}) => {
  const frame = useCurrentFrame();
  const [loaded, setLoaded] = React.useState<Loaded | null>(null);
  const [handle] = React.useState(() => delayRender("acting lab spec"));
  React.useEffect(() => {
    loadLab(labSrc).then((l) => { setLoaded(l); continueRender(handle); }).catch((e) => cancelRender(e));
  }, [labSrc, handle]);
  if (!loaded) return null;
  const {lab} = loaded;
  const ts = tScaleOf(loaded);
  const t = lab.start + (frame / lab.fps) * ts;
  const n = lab.panels.length;
  const w = Math.floor(1080 / n), h = 1500;
  const word = lab.words?.find((x) => t >= x.start && t < x.end + 0.12)?.word ?? "";
  return (
    <AbsoluteFill style={{background: "linear-gradient(#dcd6cc, #b9b2a6)", fontFamily: "Helvetica, Arial, sans-serif"}}>
      {lab.audio ? <Audio src={staticFile(lab.audio)} trimBefore={Math.round(((lab.start - (lab.tOffset ?? 0)) / ts) * lab.fps)} /> : null}
      <div style={{position: "absolute", top: 160, left: 0, display: "flex"}}>
        {lab.panels.map((p, i) => (
          <div key={i} style={{width: w, height: h, position: "relative", borderLeft: i ? "4px solid #222" : undefined}}>
            <Panel labSrc={labSrc} index={i} t={t} w={w} h={h} />
          </div>
        ))}
      </div>
      <div style={{position: "absolute", top: 50, left: 0, width: 1080, display: "flex"}}>
        {lab.panels.map((p, i) => (
          <div key={i} style={{width: w, textAlign: "center", fontSize: 52, fontWeight: 800, color: "#1d1a22"}}>{p.label}</div>
        ))}
      </div>
      <div style={{position: "absolute", top: 1700, width: 1080, textAlign: "center", fontSize: 84, fontWeight: 900,
        color: "#fff", WebkitTextStroke: "10px #0d0d12", paintOrder: "stroke"}}>{word}</div>
      <div style={{position: "absolute", top: 1840, width: 1080, textAlign: "center", fontSize: 30, color: "#333"}}>
        {t.toFixed(2)} s
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// ActingSheet: a reference sheet of every named face, arm pose and hand shape (front and turned).
// ---------------------------------------------------------------------------------------------

const SHEET_SPEC: StickCharacterSpec = {
  seed: 7, outfit: {style: "office", primary: "#2e3d57", secondary: "#e8e2d4", accent: "#a23a3a"},
  headgear: {hair: "tuft", hairColor: "#35282c"},
};

type Cell = {label: string; pose: StickPoseOpts; focusY: number; zoom: number; spec?: StickCharacterSpec};

const BODY_BUILDS: StickBuild[] = ["adult", "stout", "tall", "kid", "slim", "big", "pear", "broad", "lanky", "petite", "elder", "round_kid"];
const OUTFITS: StickOutfit[] = [
  {style: "office", primary: "#2e3d57", secondary: "#e8e2d4", accent: "#a23a3a"},
  {style: "tweed_suit", primary: "#7b5a3c", secondary: "#e8e2d4", accent: "#3a5a8a"},
  {style: "hoodie", primary: "#2f7a64", secondary: "#e9a23b"},
  {style: "sweater", primary: "#b8443c", secondary: "#f1e6cf"},
  {style: "overalls", primary: "#e6c04a", secondary: "#3f5f8f", accent: "#d5a166"},
  {style: "jumpsuit", primary: "#d8792f", secondary: "#2d2d33", label: "4417"},
  {style: "skisuit", primary: "#c93b3b", secondary: "#f2f2f2", label: "12"},
  {style: "guard", primary: "#2e3f66", secondary: "#c7b98f", accent: "#e8c04a"},
  {style: "prisoner", primary: "#e98a2c", label: "4417"},
  {style: "chef", primary: "#f4f1ea", secondary: "#2d2d33"},
  {style: "dress", primary: "#8a4fa0", secondary: "#f0d7e8"},
  {style: "casual", primary: "#3d7fbf", secondary: "#2b2f3a"},
];
const bodySpec = (build: StickBuild, i: number, outfit = OUTFITS[i % OUTFITS.length]): StickCharacterSpec => ({
  seed: 3 + i * 5, build, outfit,
  headgear: {hair: (["tuft", "parted", "curly", "bob", "spiky", "none"] as const)[i % 6], hairColor: ["#35282c", "#6b3f22", "#c0612b", "#2a2a2a"][i % 4]},
});

export const ActingSheet: React.FC<{page: "faces" | "arms" | "bodies" | "outfits"}> = ({page}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const cells: Cell[] = page === "bodies"
    ? [0, 40, 90].flatMap((turn) => BODY_BUILDS.map((build, i) => ({
        label: turn ? `${build} ${turn}°` : build, spec: bodySpec(build, i),
        pose: {t: 0, idle: "hold" as const, blink: 0, face: resolveFace("smile"), turn: turn || undefined,
          leftArm: (i % 3 === 1 ? "hip" : "rest") as ArmPose, rightArm: (i % 4 === 2 ? "point" : "rest") as ArmPose},
        focusY: 600, zoom: 0.82,
      })))
    : page === "outfits"
    ? (["big", "pear", "broad"] as StickBuild[]).flatMap((build) => OUTFITS.map((outfit, i) => ({
        label: `${build} ${outfit.style}`, spec: bodySpec(build, i, outfit),
        pose: {t: 0, idle: "hold" as const, blink: 0, face: resolveFace("smile"), turn: i % 3 === 2 ? 40 : undefined,
          leftArm: (i % 2 ? "cross" : "rest") as ArmPose, rightArm: (i % 4 === 0 ? "shrug" : "rest") as ArmPose},
        focusY: 600, zoom: 0.82,
      })))
    : page === "faces"
    ? (Object.keys(FACES) as FaceName[]).map((n) => ({label: n, pose: {t: 0, idle: "hold", blink: 0, face: resolveFace(n)}, focusY: 330, zoom: 2.4}))
    : (["rest", "point", "point_up", "chin", "palm_out", "both_up", "raise", "shrug", "hip", "cross"] as ArmPose[]).flatMap((arm) => {
        const hand: HandShape | undefined = arm === "point" || arm === "point_up" ? "point" : arm === "palm_out" ? "palm" : arm === "raise" ? "thumb" : undefined;
        return [0, -34, 34].map((turn) => ({
          label: `${arm}${turn ? ` ${turn}°` : ""}`,
          pose: {t: 0, idle: "hold" as const, blink: 0, face: resolveFace("smile"), leftArm: arm, rightArm: "rest" as ArmPose, leftHand: hand, turn},
          focusY: 480, zoom: 1.25,
        }));
      });
  const cols = 6;
  const cw = 1080 / cols, ch = page === "faces" ? 270 : page === "bodies" || page === "outfits" ? 320 : 360;
  useLayoutEffect(() => {
    const c = ref.current!;
    c.width = 2160;
    c.height = 3840;
    const g = c.getContext("2d")!;
    g.fillStyle = "#d9d3c9";
    g.fillRect(0, 0, c.width, c.height);
    cells.forEach((cell, i) => {
      const x0 = (i % cols) * cw * 2, y0 = Math.floor(i / cols) * ch * 2;
      g.save();
      g.beginPath();
      g.rect(x0, y0, cw * 2, ch * 2);
      g.clip();
      const z = cell.zoom * (ch * 2) / 1000;
      g.setTransform(z, 0, 0, z, x0 + cw - 300 * z, y0 + ch * 0.9 - cell.focusY * z);
      drawStickCharacter(new Pen(g), cell.spec ?? SHEET_SPEC, cell.pose);
      g.restore();
      g.fillStyle = "#1d1a22";
      g.font = `bold ${page === "bodies" || page === "outfits" ? 24 : 30}px Helvetica`;
      g.fillText(cell.label, x0 + 14, y0 + ch * 2 - 16);
    });
  }, [page]);
  return <canvas ref={ref} style={{width: 1080, height: 1920}} />;
};
