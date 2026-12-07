import type {Group, PerspectiveCamera} from "three";
import {StickActor, type StickActorPose, type StickCharacterSpec} from "../../lib/stick2d";

const styles: StickCharacterSpec[] = [
  {outfit: {style: "sweater", primary: "#ac423f", secondary: "#e6a177"}, headgear: {hair: "bun", hairColor: "#392c31", hairClip: "#e5ae59"}},
  {outfit: {style: "casual", primary: "#327b81", secondary: "#cbe1cc"}, headgear: {hair: "tuft", accessories: ["round_glasses"]}},
  {outfit: {style: "hoodie", primary: "#735582", secondary: "#d18bac"}, headgear: {hair: "curly", hairColor: "#352331"}},
  {outfit: {style: "sweater", primary: "#ba792a", secondary: "#efc26e"}, headgear: {hair: "parted", hairColor: "#443637"}},
  {outfit: {style: "casual", primary: "#44779d", secondary: "#e5c9a4"}, headgear: {hair: "bob", hairColor: "#592f29"}},
  {outfit: {style: "hoodie", primary: "#579267", secondary: "#aad3a1"}, headgear: {hat: "baseball_cap", hatColor: "#227068", hair: "spiky"}},
  {outfit: {style: "dress", primary: "#9e554b", secondary: "#e8c3a2"}, headgear: {hair: "bob", hairColor: "#393333"}},
  {outfit: {style: "casual", primary: "#7a657d", secondary: "#e4c884"}, headgear: {hat: "beanie", hatColor: "#4d506f"}},
];

export function makeVisitor(root: Group, index: number, scale = 1) {
  const actor = new StickActor({...styles[index % styles.length], seed: 63 + index * 11}, {scale});
  root.add(actor.root);
  return actor;
}

export function poseVisitor(actor: StickActor, camera: PerspectiveCamera, time: number, pose: StickActorPose) {
  actor.pose(camera, {t: time, facing: -1, look: -0.62, expr: "smile", ...pose});
}
