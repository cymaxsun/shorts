import * as THREE from "three";
import {placePbrModel, type PbrBundle} from "../../lib/pbr3d";
import {placeMesh} from "../../lib/smooth3d";
import {litSurface, printTexture, sign, thinGlass} from "./setPieces";
import {makeVisitor, poseVisitor} from "./visitors";

const OFFICES = [
  {x: -4.1, name: "EAST TOWER", color: "#184f48", trim: "#275b4d", staff: 3},
  {x: 5.10, name: "SKYLINE OBSERVATORY", color: "#203d63", trim: "#29476f", staff: 4},
] as const;

export function dressTicketOffices(root: THREE.Group, assets: PbrBundle) {
  const offices = OFFICES.map(({x, name, color, trim, staff}) => {
    const office = placePbrModel(root, assets.models, "ticketOffice", {
      at: [x, 0, -0.18], centerXZ: false, ground: false,
    });
    office.traverse(object => {
      if (!(object instanceof THREE.Mesh) || !(object.material instanceof THREE.MeshStandardMaterial)) return;
      const material = object.material;
      if (object.name === "Enamel") {
        material.color.set(trim);
        material.roughnessMap = assets.materials.wall.roughnessMap;
        material.normalMap = assets.materials.wall.normalMap;
        material.normalScale.setScalar(0.13);
      }
      if (object.name === "Timber") {
        material.map = assets.materials.oak.map;
        material.normalMap = assets.materials.oak.normalMap;
        material.roughnessMap = assets.materials.oak.roughnessMap;
        material.normalScale.setScalar(0.24);
        material.color.set("#c99868");
      }
      if (object.name === "Terrazzo") {
        material.map = assets.materials.deck.map;
        material.roughnessMap = assets.materials.deck.roughnessMap;
        material.normalMap = assets.materials.deck.normalMap;
        material.normalScale.setScalar(0.3);
      }
    });

    sign(office, name, 2.93, 0.28, [0, 2.592, 0.981], color, "#fff0c8", "bold 77px Arial");
    sign(office, "OBSERVATION DECK  •  TICKETS", 2.13, 0.105, [0, 2.432, 0.983], color, "#ffda91", "bold 80px Arial");
    sign(office, "TICKETS  售票", 0.83, 0.252, [0, 0.66, 1.024], "#f6dc9f", "#233434", "bold 80px Arial");
    const hours = printTexture(360, 470, ctx => {
      ctx.fillStyle = "#f7e9cb";
      ctx.fillRect(0, 0, 360, 470);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 360, 76);
      ctx.fillStyle = "#fff8db";
      ctx.textAlign = "center";
      ctx.font = "bold 36px Arial";
      ctx.fillText("ADMISSION", 180, 49);
      ctx.fillStyle = "#303735";
      ctx.font = "bold 57px Arial";
      ctx.fillText("09–22", 180, 158);
      ctx.font = "bold 24px Arial";
      ctx.fillText("OPEN DAILY", 180, 202);
      ctx.textAlign = "left";
      for (const [i, line] of ["GENERAL", "CHILD", "LAST ENTRY 21:30"].entries()) {
        ctx.fillRect(24, 237 + i * 62, 312, 2);
        ctx.fillText(line, 24, 276 + i * 62);
      }
    });
    placeMesh(office, new THREE.PlaneGeometry(0.30, 0.39),
      new THREE.MeshStandardMaterial({map: hours, roughness: 0.8}), [1.18, 1.72, 0.99], false, false);
    for (const side of [-1, 1]) {
      const glass = placeMesh(office, new THREE.PlaneGeometry(0.56, 1.05), thinGlass("#97bfcc", 0.18),
        [side * 1.454, 1.68, 0.55], false, false);
      glass.rotation.y = Math.PI / 2;
    }
    placeMesh(office, new THREE.PlaneGeometry(2.22, 0.10), litSurface("#ffe2b0", 0.22),
      [0, 2.25, 0.73], false, false).rotation.x = Math.PI / 2;
    const warm = new THREE.PointLight("#ffdba9", 8.7, 2.7, 2);
    warm.position.set(0.10, 2.18, 0.68);
    office.add(warm);
    const clerk = makeVisitor(root, staff, 1.0);
    return {clerk, x};
  });

  return (camera: THREE.PerspectiveCamera, time: number) => {
    for (const {clerk, x} of offices) {
      poseVisitor(clerk, camera, time, {
        at: [x - 0.59, 0.144, 0.33], facing: 1, look: 0.68,
        expr: x < 0 && time > 26.1 ? "skeptical" : "smile",
        lookDown: 0.24 + 0.12 * Math.sin(time * 2.4),
        reachWorld: {side: 1, target: [x - 0.12, 1.18, 0.79], amount: 0.8},
      });
    }
  };
}
