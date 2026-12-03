import * as THREE from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {evalEase} from "../../lib/camera";

export function branchHighlights(parent: THREE.Object3D) {
  const geometry = new THREE.SphereGeometry(1, 14, 9);
  const blue = new THREE.Color("#abf4ff");
  const amber = new THREE.Color("#ffac51");
  const shade = new THREE.Color();
  const along = new THREE.Vector3();
  const droplets = Array.from({length: 6}, () => {
    const mat = new THREE.MeshBasicMaterial({color: blue, transparent: true, opacity: 0,
      depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending});
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.layers.set(NOINK);
    parent.add(mesh);
    return mesh;
  });
  const light = new THREE.PointLight(amber, 0, 1.25, 2);
  parent.add(light);
  const ramp = (t: number, a: number, b: number) => evalEase((t - a) / (b - a));

  return (t: number, branch: THREE.Vector3, tip: THREE.Vector3, watching: boolean) => {
    along.subVectors(tip, branch);
    const flow = watching ? ramp(t, 43.73, 44.42) * (1 - ramp(t, 46.24, 46.8)) : 0;
    const pulse = watching ? ramp(t, 46.25, 46.83) * (1 - ramp(t, 47.75, 48.32)) : 0;
    const shelter = watching ? ramp(t, 49.76, 50.32) * (1 - ramp(t, 52.14, 52.85)) : 0;
    light.position.copy(branch).addScaledVector(along, .35);
    light.position.z += .15;
    light.intensity = pulse * 4.4 + shelter * 1.65;
    droplets.forEach((mesh, i) => {
      const age = ((t - 43.65) * .87 + i / droplets.length) % 1;
      const heatAge = (t - 46.24 - i * .092) / 1.06;
      const warm = pulse * Math.max(0, 1 - Math.abs(heatAge - .44) * 1.8);
      const glint = flow * Math.sin(Math.PI * Math.max(0, age)) * .87;
      const strength = Math.max(glint, warm, shelter * .42);
      mesh.visible = strength > .015;
      if (!mesh.visible) return;
      const position = glint > warm ? .18 + .67 * age : .16 + i * .126;
      mesh.position.copy(branch).addScaledVector(along, position);
      mesh.position.z += .071 + (i % 3) * .017;
      mesh.position.y -= .021;
      mesh.material.color.copy(shade.copy(blue).lerp(amber, Math.max(warm, shelter * .9)));
      mesh.material.opacity = strength * .82;
      const radius = .013 + .032 * strength;
      mesh.scale.set(radius * 1.64, radius * .55, radius * .34);
      mesh.rotation.z = -.86;
    });
  };
}
