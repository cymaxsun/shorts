import * as THREE from "three";
import {evalEase} from "../../lib/camera";
import {EXPLANATION, HARVEST, WET_DETAIL} from "./direction";

const ease = (t: number, a: number, b: number) => evalEase((t - a) / (b - a));

export function blossomEffects(parent: THREE.Object3D) {
  const water = new THREE.MeshPhysicalMaterial({
    color: "#d3edff", roughness: .07, clearcoat: 1, transmission: .86,
    ior: 1.33, thickness: .016, emissive: "#387b9d", emissiveIntensity: .045,
  });
  const ice = new THREE.MeshPhysicalMaterial({
    color: "#e5f9ff", roughness: .08, clearcoat: 1, transmission: .79,
    transparent: true, opacity: 0, depthWrite: false, envMapIntensity: 1.3,
  });
  const bead = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), water);
  const beadOffset = new THREE.Vector3();
  const rim = new THREE.Group();
  const crystal = new THREE.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 8; i++) {
    const shard = new THREE.Mesh(crystal, ice);
    const angle = i * Math.PI * .4 + .34;
    const distance = .075 + .023 * (i % 3);
    shard.position.set(Math.cos(angle) * distance, Math.sin(angle) * distance, .025);
    shard.scale.set(.008 + .006 * (i % 3), .018, .007);
    shard.rotation.z = angle;
    rim.add(shard);
  }
  const warmth = new THREE.PointLight("#ffae56", 0, .66, 2);
  warmth.position.z = .105;
  rim.add(warmth);
  parent.add(bead, rim);

  return (t: number, at: THREE.Vector3) => {
    const firstFreeze = t >= 14.77 && t <= 17.15;
    const wetDetail = t >= EXPLANATION && t <= 43.06 || t >= WET_DETAIL && t < HARVEST;
    const runoff = firstFreeze || wetDetail;
    rim.visible = runoff;
    bead.visible = false;
    if (!runoff) return;
    const firstDrop = firstFreeze ? 14.77 : t < 43 ? 39.76 : WET_DETAIL;
    const age = Math.max(0, (t - firstDrop) % 1.13) / 1.13;
    const landing = ease(age, .08, .50);
    const freezing = ease(age, .46, .62);
    bead.visible = age < .65;
    if (firstFreeze) {
      beadOffset.set(.029, .24 * (1 - landing) - .024 * freezing, .068);
    } else {
      beadOffset.set(.05, -.062 - .22 * ease(age, .35, 1), .046);
      bead.visible = age > .15;
    }
    bead.position.copy(at).add(beadOffset);
    bead.scale.set(.014 + .013 * freezing, .025 - .019 * freezing, .014);
    rim.position.copy(at);
    ice.opacity = firstFreeze ? freezing * (1 - ease(age, .87, 1)) * .88 : .43 * (1 - ease(t, WET_DETAIL, HARVEST));
    warmth.intensity = wetDetail
      ? .04 + .28 * ease(age, .36, .64) * (1 - ease(age, .64, .98))
      : 0;
  };
}
