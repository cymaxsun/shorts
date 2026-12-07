const DISSOLVE_FRAMES = 4;
const HALF_DISSOLVE = DISSOLVE_FRAMES / 2;

/** Shots are ordered from the latest start to the earliest. */
export function pictureLayers<Shot extends {start: number}>(frame: number, shots: readonly Shot[]) {
  const incomingIndex = shots.findIndex(({start}, index) => index < shots.length - 1 &&
    frame >= start - HALF_DISSOLVE && frame < start + HALF_DISSOLVE);
  if (incomingIndex !== -1) {
    const incoming = shots[incomingIndex];
    return [
      {shot: shots[incomingIndex + 1], opacity: 1},
      {shot: incoming, opacity: (frame - incoming.start + HALF_DISSOLVE + 1) / (DISSOLVE_FRAMES + 1)},
    ];
  }
  const active = shots.find(({start}) => frame >= start) ?? shots[shots.length - 1];
  return [{shot: active, opacity: 1}];
}
