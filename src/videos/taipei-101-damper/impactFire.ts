import * as THREE from "three";
import {FIRE_IGNITION_TIME} from "./storyDirection";

const BOX_MIN = new THREE.Vector3(-14.0, 0, -9.1);
const BOX_MAX = new THREE.Vector3(15.5, 35.0, 11.5);

const vertexShader = /* glsl */ `
  out vec3 localPoint;
  void main() {
    localPoint = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D noiseVolume;
  uniform vec3 anchor, lower, upper;
  uniform float age;
  in vec3 localPoint;

  float haze(vec3 p) {
    return texture(noiseVolume, p).r;
  }

  float lobe(vec3 p, vec3 center, vec3 radii) {
    return 1.0 - length((p - center) / radii);
  }

  void main() {
    vec3 eye = cameraPosition - anchor;
    vec3 ray = normalize(localPoint - eye);
    vec3 a = (lower - eye) / ray;
    vec3 b = (upper - eye) / ray;
    vec3 entry = min(a, b);
    vec3 exit = max(a, b);
    float start = max(0.0, max(entry.x, max(entry.y, entry.z)));
    float end = min(exit.x, min(exit.y, exit.z));
    if (end <= start) discard;
    const int steps = 36;
    float stepLen = (end - start) / float(steps);
    vec4 result = vec4(0.0);
    float spread = 1.0 - exp(-age * 5.3);
    float high = 1.0 - exp(-age * 1.7);
    float flash = 1.0 - smoothstep(0.17, 0.93, age);
    float ash = smoothstep(0.12, 0.68, age);
    float towerRise = 1.0 - exp(-max(0.0, age - 0.10) * 3.8);
    float towerHeat = smoothstep(0.10, 0.28, age) * (1.0 - smoothstep(0.48, 1.36, age));
    for (int i = 0; i < steps; i++) {
      vec3 p = eye + ray * (start + (float(i) + 0.5) * stepLen);
      vec3 swirls = p * 0.065 - vec3(age * 0.15, age * 0.24, 0.0);
      float billows = haze(swirls)
        + 0.47 * haze(swirls * 2.43 + vec3(0.21, age * -0.08, 0.43))
        + 0.19 * haze(swirls * 6.5 + vec3(0.53, 0.19, age * 0.075)) - 0.80;

      float blast = lobe(p, vec3(0.8 * spread, 1.25 + 6.4 * spread, 1.5 * spread),
        vec3(0.9 + 10.1 * spread, 0.9 + 6.1 * spread, 0.9 + 5.9 * spread));
      float flare = lobe(p, vec3(5.9 * spread, 1.47, 2.5 * spread),
        vec3(1.4 + 6.3 * spread, 0.8 + 2.3 * spread, 0.7 + 3.7 * spread));
      vec3 flicker = vec3(sin(age * 11.7) * 0.45, age * 2.1, -age);
      float fireFront = lobe(p + flicker, vec3(2.4, 1.82, 4.3),
        vec3(7.6, 3.9, 3.15));
      float fireSide = lobe(p + flicker * 0.54, vec3(7.4, 2.65, 1.0),
        vec3(4.9, 5.4, 3.45));
      float fireCore = lobe(p + flicker * 0.32, vec3(0.2, 3.8, 1.16),
        vec3(6.1, 7.0, 5.6));
      float groundFire = max(max(fireFront, fireSide), fireCore);
      float risingFlames = lobe(p, vec3(0.24 + 1.1 * towerRise, 2.6 + 13.4 * towerRise, -0.4),
        vec3(3.4 + 5.1 * towerRise, 1.6 + 9.0 * towerRise, 1.7 + 4.3 * towerRise));
      float fire = max(max(blast, flare) + billows * 0.69, 0.0) * flash
        + max(0.0, groundFire + billows * 0.93 - 0.16) * 0.95 * spread
        + max(0.0, risingFlames + billows * 1.04 - 0.09) * towerHeat * 1.55;

      float head = lobe(p, vec3(0.8 + 3.9 * high, 3.1 + 20.7 * high, 0.9 + 2.7 * high),
        vec3(2.0 + high * 9.6, 1.2 + high * 5.6, 2.2 + high * 4.0));
      float column = lobe(p, vec3(0.6 + high * 3.0, 1.8 + 10.5 * high, 2.2),
        vec3(1.2 + high * 5.5, 1.4 + high * 10.2, 1.0 + high * 3.9));
      float smoke = max(0.0, max(head, column) + billows * 1.14 - 0.06) * ash;
      float density = fire * 2.05 + smoke * 2.32;
      if (density < 0.006) continue;

      float hot = clamp(fire * (1.76 + flash * 0.42) + billows * 0.68, 0.0, 1.0);
      vec3 orange = mix(vec3(1.55, 0.085, 0.009), vec3(2.63, 0.64, 0.034), smoothstep(0.03, 0.68, hot));
      vec3 flame = mix(orange, vec3(3.1, 1.84, 0.26), smoothstep(0.58, 1.0, hot));
      vec3 soot = mix(vec3(0.035, 0.024, 0.023), vec3(0.22, 0.112, 0.062),
        clamp((0.57 - p.y * 0.032) + billows * 0.42 + flash * 0.19, 0.0, 1.0));
      float glow = clamp(fire * 3.8 / max(0.004, fire * 3.8 + smoke * 1.4), 0.0, 1.0);
      vec3 color = mix(soot, flame, glow);
      float opacity = 1.0 - exp(-density * stepLen);
      result.rgb += (1.0 - result.a) * opacity * color;
      result.a += (1.0 - result.a) * opacity;
      if (result.a > 0.99) break;
    }
    if (result.a < 0.004) discard;
    gl_FragColor = vec4(result.rgb / result.a, result.a);
  }
`;

function makeNoiseVolume() {
  const size = 32;
  const voxels = new Uint8Array(size ** 3);
  let seed = 9147;
  for (let i = 0; i < voxels.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    voxels[i] = seed >>> 24;
  }
  const texture = new THREE.Data3DTexture(voxels, size, size, size);
  texture.format = THREE.RedFormat;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function buildImpactFire(root: THREE.Group, landing: THREE.Vector3) {
  const size = BOX_MAX.clone().sub(BOX_MIN);
  const center = BOX_MAX.clone().add(BOX_MIN).multiplyScalar(0.5);
  const geometry = new THREE.BoxGeometry(size.x, size.y, size.z).translate(center.x, center.y, center.z);
  const origin = landing.clone().add(new THREE.Vector3(0.0, 0.04, 2.15));
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader,
    uniforms: {
      noiseVolume: {value: makeNoiseVolume()}, age: {value: 0},
      anchor: {value: origin}, lower: {value: BOX_MIN}, upper: {value: BOX_MAX},
    },
    transparent: true, depthWrite: false,
  });
  const fire = new THREE.Mesh(geometry, material);
  fire.name = "Impact fire and rising smoke";
  fire.position.copy(origin);
  fire.renderOrder = 4;
  root.add(fire);

  const flash = new THREE.PointLight("#ffcf86", 0, 24, 2);
  flash.position.copy(origin).add(new THREE.Vector3(0, 3.4, 2.1));
  const glow = new THREE.PointLight("#ff771f", 0, 19, 2);
  glow.position.copy(origin).add(new THREE.Vector3(5.2, 2.8, 1.75));
  root.add(flash, glow);

  return (time: number) => {
    const age = time - FIRE_IGNITION_TIME;
    fire.visible = age >= 0;
    material.uniforms.age.value = age;
    const active = Number(age >= 0);
    const seconds = Math.max(0, age);
    flash.intensity = active * 690 * (1 - Math.exp(-seconds * 35)) * Math.exp(-seconds * 9.1);
    glow.intensity = active * (65 + 28 * Math.sin(age * 17.7) + 15 * Math.sin(age * 49.6));
  };
}
