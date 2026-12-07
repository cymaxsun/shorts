import * as THREE from "three";
import {rbox, type XYZ} from "../../lib/smooth3d";

export function printedProp(text: string, detail: string, paper: string, ink: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.strokeRect(15, 15, 482, 226);
  ctx.lineWidth = 2;
  ctx.strokeRect(25, 25, 462, 206);
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.font = "bold 83px Georgia";
  ctx.fillText(text, 256, 145, 435);
  ctx.font = "bold 26px Arial";
  ctx.fillText(detail, 256, 199, 425);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({map, roughness: 0.83});
  return new THREE.Mesh(new THREE.PlaneGeometry(2, 1), material);
}

export function draftKey(parent: THREE.Group, at: XYZ, metal: THREE.MeshStandardMaterial, room = false) {
  const key = new THREE.Group();
  key.position.set(...at);
  parent.add(key);

  const head = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.026, 8, 24), metal);
  head.position.x = -0.085;
  head.castShadow = true;
  key.add(head);
  rbox(key, [0.24, 0.052, 0.027], [0.074, 0, 0], metal, 0.012, 2);
  rbox(key, [0.033, 0.048, 0.026], [0.137, -0.027, 0], metal, 0.006, 2);
  rbox(key, [0.034, 0.032, 0.026], [0.182, -0.025, 0], metal, 0.006, 2);

  if (room) {
    const fob = printedProp("ROOM", "MOTEL OFFICE", "#b74736", "#fff0d3");
    fob.scale.setScalar(0.17);
    fob.position.set(-0.27, 0.04, 0.024);
    fob.rotation.z = -0.17;
    key.add(fob);
  }
  return key;
}
