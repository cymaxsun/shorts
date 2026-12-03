import {interpolate} from "remotion";

type Point = readonly [number, number, number];
type Camera = {position: Point; target: Point; fov: number; roll: number};
export type LabView = Camera & {
  id: "hook" | "setup" | "escort" | "replacement" | "notice" | "blockade" | "relay" | "friday" | "grab" | "empty" | "write" | "sign";
  local: number;
  blur: number;
  clock?: number;
  variant?: number;
};

export const PREVIEW_FPS = 30;

const camera = (position: Point, target: Point, fov: number, roll = 0): Camera => ({position, target, fov, roll});

const shots = [
  {id: "hook", start: 0, length: 100, blur: 11,
    from: camera([-.08, .43, .23], [-1.02, .44, -1.69], 40, -.06),
    to: camera([.17, 1.49, 5.93], [.19, 1.53, -2.31], 48, -.025)},
  {id: "setup", start: 100, length: 90, blur: 2,
    from: camera([.10, 2.57, 7.18], [-.05, 1.93, -2.21], 51),
    to: camera([-.06, 2.52, 6.88], [-.05, 2.08, -2.34], 51)},
  {id: "replacement", start: 190, length: 90, blur: 8,
    from: camera([.94, 1.53, 2.15], [1.77, 1.35, -3.53], 40, -.035),
    to: camera([.7, 1.51, 2.05], [1.64, 1.34, -3.45], 40)},
  {id: "blockade", start: 280, length: 90, blur: 4,
    from: camera([.13, 2.07, 6.22], [-.19, 1.77, -1.32], 50, .015),
    to: camera([-.15, 2.01, 5.96], [-.18, 1.72, -1.31], 50)},
  {id: "friday", start: 370, length: 90, blur: 5,
    from: camera([.78, 1.66, 5.75], [-.09, 1.45, -.87], 46, -.025),
    to: camera([.9, 1.64, 5.38], [-.02, 1.42, -.94], 46)},
  {id: "empty", start: 460, length: 75, blur: 8,
    from: camera([.62, 1.74, 1.41], [2.03, 1.35, -4.45], 37),
    to: camera([.68, 1.69, 1.12], [2.13, 1.28, -4.52], 37)},
  {id: "sign", start: 535, length: 94, blur: 5,
    from: camera([-.5, .65, 1.92], [-.94, .58, -1.73], 39, .025),
    to: camera([-.39, 1.32, 4.15], [-.95, 1.84, -2.39], 42, .025)},
] as const;

export const PREVIEW_FRAMES = 629;

const tween = (from: Point, to: Point, amount: number): Point => [
  from[0] + (to[0] - from[0]) * amount,
  from[1] + (to[1] - from[1]) * amount,
  from[2] + (to[2] - from[2]) * amount,
];

export function previewShotAt(frame: number): LabView {
  const shot = shots.find(({start, length}) => frame >= start && frame < start + length) ?? shots[0];
  const local = frame - shot.start;
  const linear = local / (shot.length - 1);
  // The opening is already moving when the first image appears.
  const move = shot.id === "hook" ? 1 - (1 - linear) ** 2.5 : linear * linear * (3 - 2 * linear);
  return {
    id: shot.id,
    local,
    blur: shot.blur,
    position: tween(shot.from.position, shot.to.position, move),
    target: tween(shot.from.target, shot.to.target, move),
    fov: interpolate(move, [0, 1], [shot.from.fov, shot.to.fov]),
    roll: interpolate(move, [0, 1], [shot.from.roll, shot.to.roll]),
  };
}
