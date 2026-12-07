import * as THREE from "three";
import {placeMesh, rbox} from "../../lib/smooth3d";

export const DAY_SKY = {
  top: "#1473ca", mid: "#368fdb", horizon: "#73bbe1",
  glow: "#fff0ba", glowAmount: 0.25, clouds: 0.64, cloudLit: "#fff3dc", cloudShade: "#91b6dd",
};
export const DAY_GRADE = {brightness: 0.019, contrast: 0.096, saturation: 0.25};

export function metal(color: string, roughness = 0.48, metalness = 0.38) {
  return new THREE.MeshStandardMaterial({color, roughness, metalness});
}

export function litSurface(color: string, intensity = 0.65) {
  return new THREE.MeshStandardMaterial({color, emissive: color, emissiveIntensity: intensity, roughness: 0.5});
}

export function thinGlass(color = "#a9d8e4", opacity = 0.14) {
  return new THREE.MeshPhysicalMaterial({
    color, opacity, transparent: true, depthWrite: false, roughness: 0.23, side: THREE.DoubleSide, metalness: 0.24,
  });
}

export function printTexture(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function sign(
  root: THREE.Group, text: string, width: number, height: number,
  at: [number, number, number], background: string, foreground: string, font = "bold 76px Arial",
) {
  const map = printTexture(768, 144, (ctx) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 768, 144);
    ctx.fillStyle = foreground;
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 384, 74, 705);
  });
  return placeMesh(root, new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.19}), at, false, false);
}

export function daylight(root: THREE.Group, pos: [number, number, number], span: number) {
  const sun = new THREE.DirectionalLight("#ffe3b4", 2.72);
  sun.position.set(...pos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.024;
  Object.assign(sun.shadow.camera, {left: -span, right: span, top: span, bottom: -span, near: 0.3, far: span * 4});
  sun.shadow.camera.updateProjectionMatrix();
  const ambient = new THREE.HemisphereLight("#a4cbf1", "#777087", 0.61);
  root.add(sun, sun.target, ambient);
  return {sun, ambient};
}

export function windowBay(root: THREE.Group, x: number, y: number, z: number, width: number, height: number,
  frame: THREE.Material, glass: THREE.Material) {
  for (const end of [-1, 1]) {
    rbox(root, [0.089, height + 0.08, 0.16], [x + end * width / 2, y, z], frame, 0.016, 2, false);
    rbox(root, [width, 0.076, 0.16], [x, y + end * height / 2, z], frame, 0.016, 2, false);
  }
  placeMesh(root, new THREE.PlaneGeometry(width - 0.045, height - 0.045), glass, [x, y, z], false, false);
}
