import {evalEase, type V3} from "../../lib/camera";

type Step = {landAt: number; distance: number; clearance?: number};
type Contact = {ankle: V3; toe: V3};

export function footfallTrack(start: number, from: V3, to: V3, steps: readonly Step[], stance = .15) {
  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  const length = Math.hypot(dx, dz);
  const fx = dx / length;
  const fz = dz / length;
  const footAt = (side: number, amount: number, lift = 0): Contact => {
    const x = from[0] + dx * amount + fz * side * stance;
    const z = from[2] + dz * amount - fx * side * stance;
    const y = .017 + lift;
    return {ankle: [x, y, z], toe: [x + fx * .11 + fz * side * .024, y, z + fz * .11 - fx * side * .024]};
  };

  return (t: number) => {
    const positions = [0, 0];
    const feet = [footAt(-1, 0), footAt(1, 0)];
    let phase = 0;
    let lift = 0;
    let previous = start;
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      if (t <= previous) break;
      const index = i % 2;
      const side = index * 2 - 1;
      const time = Math.min(1, (t - previous) / (step.landAt - previous));
      const movement = evalEase(time);
      const distance = positions[index] + (step.distance - positions[index]) * movement;
      lift = time < 1 ? Math.sin(time * Math.PI) * (step.clearance ?? .085) : 0;
      feet[index] = footAt(side, distance, lift);
      positions[index] = distance;
      phase = (i + time) * .5;
      if (t < step.landAt) break;
      previous = step.landAt;
    }

    const center = (positions[0] + positions[1]) * .5;
    const at: V3 = [from[0] + dx * center, Math.min(.022, lift * .10), from[2] + dz * center];
    return {at, feet, phase, walking: t > start && t < steps[steps.length - 1].landAt};
  };
}
