import timing from "./timing.json";

export const FPS = 30;
export const EV = timing;
export const FRAMES = Math.ceil(EV.end * FPS);

// Picture edits placed on the approved Rick's Clips take.
export const CUT = {
  hands: 1.63,
  glance: 4.93,
  petal: 7.23,
  brush: 8.01,
  hesitation: 10.55,
  screen: 18.03,
  scroll: 21.68,
  price: 23.50,
  linkArms: 28.90,
};

export function ease(start: number, end: number, time: number) {
  const x = Math.min(1, Math.max(0, (time - start) / (end - start)));
  return x * x * (3 - 2 * x);
}
