import { interpolate } from "remotion";

export const FPS = 30;
export const TOTAL = 1841;
export type Vec = [number, number, number];
export type SetName = "bay" | "slice" | "ramp" | "port" | "dig" | "ramen";
type Camera = { pos: Vec; look: Vec; fov: number; roll?: number };
type Shot = {
  id: string;
  a: number;
  set: SetName;
  light: "day" | "golden";
  start: Camera;
  end: Camera;
  blur?: number;
  glide?: [start: number, length: number];
  dissolve?: number;
};

const view = (pos: Vec, look: Vec, fov: number, roll = 0): Camera => ({pos, look, fov, roll});
const at = (seconds: number) => Math.round(seconds * FPS);
export const SHOTS: Shot[] = [
  {id:"under the ship", a:0, set:"slice", light:"day",
    start:view([11,8.0,19],[-.7,1.87,-1.3],45,-3.6), end:view([9.2,8.1,27],[.13,-3.25,-.52],45,-1.7), glide:[20,26]},
  {id:"descent", a:at(3.70), set:"ramp", light:"day",
    start:view([-3.90,3.85,13.5],[-.20,1.6,.5],43,-2.4), end:view([-1.68,1.51,-9.9],[-1.15,.60,-14.8],43,.80), glide:[71,66], dissolve:7},
  {id:"shipping lanes", a:at(9.46), set:"port", light:"day",
    start:view([-6.72,3.55,12.9],[-3,3.31,-3.1],45,-3.1), end:view([-7.1,4.06,10.9],[1.1,4.72,-14],44,-2.2), glide:[39,38], dissolve:7},
  {id:"haneda", a:at(12.30), set:"port", light:"day",
    start:view([-7.1,4.06,10.9],[1.1,4.72,-14],44,-2.2), end:view([-2.10,5.20,9.85],[13.30,6.55,-31.6],38,1.4), glide:[0,34]},
  {id:"pressure", a:at(17.62), set:"dig", light:"day",
    start:view([-2.65,2.5,11],[-.57,1.98,1.85],44,-4.2), end:view([-2.65,2.7,9.0],[-.46,2.16,1.5],43,-2.5), glide:[40,38], blur:8, dissolve:8},
  {id:"the cutter", a:at(22.48), set:"dig", light:"day",
    start:view([-2.65,2.7,9.0],[-.46,2.16,1.5],43,-2.5), end:view([-1.18,2.68,6.2],[.16,2.17,0],45,2.6), glide:[14,37], blur:8},
  {id:"slurry", a:at(27.51), set:"dig", light:"day",
    start:view([-1.18,2.68,6.2],[.16,2.17,0],45,2.6), end:view([2.42,2.41,6.28],[2.13,1.83,.55],42,-3.4), glide:[6,37], blur:10},
  {id:"concrete rings", a:at(33.60), set:"dig", light:"day",
    start:view([.69,2.41,6.0],[-.34,2.42,-1.41],45,3.5), end:view([.47,3.38,4.57],[.03,3.05,-4.78],44,-1.8), glide:[18,42], blur:6, dissolve:8},
  {id:"daylight", a:at(40.70), set:"ramp", light:"golden",
    start:view([-2.45,1.28,7.30],[-1.04,1.04,-9.4],43,-1.8), end:view([-3.82,2.28,9.12],[-1.36,1.53,-3.8],42,-3), glide:[31,38], dissolve:8},
  {id:"Umihotaru", a:at(44.46), set:"bay", light:"golden",
    start:view([-26.8,18.5,33],[-10.50,6.70,0],43,-3.4), end:view([-16,13.50,30],[-3.20,5.65,0],45,-1.5), glide:[25,37], dissolve:8},
  {id:"over the bay", a:at(47.0), set:"bay", light:"golden",
    start:view([-16,13.50,30],[-3.20,5.65,0],45,-1.5), end:view([18,11.45,26],[11.0,4.96,0],43,2.4), glide:[0,55]},
  {id:"three levels", a:at(54.51), set:"bay", light:"golden",
    start:view([18,11.45,26],[11.0,4.96,0],43,2.4), end:view([-10.8,9.24,15],[-11.62,6.65,0],44,-2.2), glide:[0,67]},
  {id:"ramen", a:at(58.09), set:"ramen", light:"golden",
    start:view([2.3,2.77,5.35],[.07,1.89,0],44,1.9), end:view([.65,2.42,3.65],[0,1.93,0],42,2.1), glide:[20,36], blur:12, dissolve:8},
];

export const clamp = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (t: number) => {const x = clamp(t); return x * x * (3 - 2 * x);};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixVec = (a: Vec, b: Vec, t: number): Vec => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export function shotAt(frame: number) {
  const upcoming = SHOTS.findIndex((shot) => shot.a > frame);
  const index = upcoming < 0 ? SHOTS.length - 1 : Math.max(upcoming - 1, 0);
  const shot = SHOTS[index];
  const next = SHOTS[index + 1]?.a ?? TOTAL;
  let anchor=index;
  while (anchor>0 && !SHOTS[anchor].dissolve && SHOTS[anchor-1].set===shot.set) anchor--;
  return {...shot, b:next, lightAnchor:SHOTS[anchor].start};
}

export function approachJet(time:number):Vec {
  const progress=clamp((time-11.9)/5.75);
  return [-7.0+progress*31.5,14.5-progress*4.25,-31.35-progress*.96];
}

export function cameraAt(shot: ReturnType<typeof shotAt>, frame: number) {
  const progress = clamp((frame - shot.a) / (shot.b - shot.a));
  const [start, length] = shot.glide ?? [0, 1];
  const glide = shot.glide ? smooth((frame - shot.a - start) / length) : progress;
  const move = shot.glide ? glide * .84 + progress * .16 : progress;
  const {start:a, end:b} = shot;
  const jolt = (hit: number, amount: number) => {
    const d = frame - at(hit);
    return d >= 0 && d < 7 ? (-1) ** d * (1 - d / 7) ** 2 * amount : 0;
  };
  const airMove = shot.id==="haneda" ? smooth((frame-shot.a)/35) : 0;
  const airPosition = approachJet(frame/FPS);
  const look = shot.id==="haneda"
    ? mixVec(a.look, [airPosition[0]+.45,airPosition[1]-.55,airPosition[2]], airMove)
    : mixVec(a.look, b.look, move);
  return {
    pos:mixVec(a.pos, b.pos, move),
    look,
    fov:mix(a.fov, b.fov, move),
    roll:mix(a.roll ?? 0, b.roll ?? 0, move) + jolt(25.70, 1.15) + jolt(38.1, .73) + jolt(60.18, .48),
  };
}

export function layersAt(frame: number) {
  const shot = shotAt(frame);
  const local = frame - shot.a;
  if (!shot.dissolve || local >= shot.dissolve) return [{shot, alpha:1, frame}];
  const alpha = interpolate(local, [0, shot.dissolve], [0.12, 1]);
  return [{shot:shotAt(shot.a - 1), alpha:1, frame:shot.a - 1}, {shot, alpha, frame}];
}
