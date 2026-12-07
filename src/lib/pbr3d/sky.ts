// Painted gradient sky dome in the reference style: saturated vertical gradients, a soft horizon glow,
// crisp dot stars and a glowing moon at night, and soft streaky clouds by day. Not photographic: it sits
// behind the PBR world like a matte painting and hands its horizon colour to the scene fog so distant
// ground melts into the sky without a seam.
import * as THREE from "three";

export type SkyPreset = {
  top: THREE.ColorRepresentation;
  mid: THREE.ColorRepresentation;
  horizon: THREE.ColorRepresentation;
  glow?: THREE.ColorRepresentation;      // warm/cool bloom on the horizon toward `glowDir`
  glowAmount?: number;
  stars?: number;                        // 0..1
  moon?: number;                         // 0..1
  clouds?: number;                       // 0..1 coverage
  cloudLit?: THREE.ColorRepresentation;
  cloudShade?: THREE.ColorRepresentation;
  exposure?: number;
};

export const SKY_PRESETS = {
  night: {top: "#0d1754", mid: "#1f339b", horizon: "#4a63c9", glow: "#7f9bff", glowAmount: .35,
    stars: 1, moon: 1, clouds: .16, cloudLit: "#5b70c4", cloudShade: "#24337f"},
  dawn: {top: "#3a4fae", mid: "#a68bd0", horizon: "#ffb59a", glow: "#ffd2a0", glowAmount: .9,
    stars: .18, clouds: .32, cloudLit: "#ffd6c4", cloudShade: "#9c7fb8"},
  day: {top: "#165ccc", mid: "#3d8ee6", horizon: "#8ec5ec", glow: "#ffffff", glowAmount: .2,
    clouds: .55, cloudLit: "#ffffff", cloudShade: "#a9c6e8"},
} satisfies Record<string, SkyPreset>;

const vertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const fragment = /* glsl */ `
uniform vec3 uTop, uMid, uHorizon, uGlow, uCloudLit, uCloudShade;
uniform vec3 uGlowDir, uMoonDir;
uniform float uGlowAmount, uStars, uMoon, uClouds, uTime, uExposure;
varying vec3 vDir;

float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.743); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), u.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.1, 9.3); a *= 0.5; }
  return v;
}

void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  float up = clamp(h, 0.0, 1.0);
  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.30, up));
  col = mix(col, uTop, smoothstep(0.25, 0.9, up));

  vec2 heading = normalize(d.xz + 1e-5);
  float toward = max(dot(heading, normalize(uGlowDir.xz)), 0.0);
  col += uGlow * uGlowAmount * pow(toward, 3.0) * exp(-max(h, 0.0) * 7.0);

  if (uStars > 0.0 && h > 0.02) {
    vec3 p = d * 150.0;
    vec3 cell = floor(p);
    float r = hash3(cell);
    if (r > 0.86) {
      vec3 centre = cell + 0.3 + 0.4 * vec3(hash3(cell + 3.1), hash3(cell + 7.7), hash3(cell + 1.9));
      float brightness = hash3(cell + 5.3);
      float size = 0.055 + 0.12 * brightness * brightness;
      float dist = length(p - centre);
      float twinkle = 0.92 + 0.08 * sin(uTime * (2.0 + 3.0 * r) + r * 40.0);
      float star = (1.0 - smoothstep(size * 0.22, size, dist)) * twinkle * mix(0.22, 1.65, brightness);
      col += vec3(1.0, 0.97, 0.92) * star * uStars * smoothstep(0.07, 0.27, h);
    }
  }

  if (uMoon > 0.0) {
    float m = dot(d, normalize(uMoonDir));
    float disc = smoothstep(0.99935, 0.99952, m);
    col += vec3(0.55, 0.66, 1.0) * uMoon * (0.35 * pow(max(m, 0.0), 900.0) + 0.18 * pow(max(m, 0.0), 90.0));
    col = mix(col, vec3(2.4, 2.3, 2.05), disc * uMoon);
  }

  if (uClouds > 0.0 && h > 0.0) {
    vec2 uv = d.xz / (h + 0.11);
    uv = vec2(uv.x * 0.42, uv.y * 1.25) + vec2(uTime * 0.012, 0.0);
    float n = fbm(uv * 0.75);
    float cover = smoothstep(1.0 - uClouds * 0.75, 1.12 - uClouds * 0.6, n);
    float shade = smoothstep(0.35, 0.9, fbm(uv * 0.75 + vec2(0.0, -0.18)));
    vec3 cloud = mix(uCloudLit, uCloudShade, shade * 0.75);
    col = mix(col, cloud, cover * smoothstep(0.0, 0.12, h) * 0.92);
  }

  col = mix(uHorizon, col, smoothstep(-0.025, 0.045, h));
  gl_FragColor = vec4(col * uExposure, 1.0);
}`;

export type StylizedSky = {
  mesh: THREE.Mesh;
  horizon: THREE.Color;
  /** Blend between two presets (0 = a, 1 = b), follow the camera, and return the fog colour. */
  update: (cam: THREE.Camera, t: number, a: SkyPreset, b?: SkyPreset, mix?: number) => THREE.Color;
};

export function createStylizedSky({
  radius = 70, moonDir = [-.42, .36, -1] as [number, number, number], glowDir = [-.3, 0, -1] as [number, number, number],
} = {}): StylizedSky {
  const uniforms = {
    uTop: {value: new THREE.Color()}, uMid: {value: new THREE.Color()}, uHorizon: {value: new THREE.Color()},
    uGlow: {value: new THREE.Color()}, uCloudLit: {value: new THREE.Color()}, uCloudShade: {value: new THREE.Color()},
    uGlowDir: {value: new THREE.Vector3(...glowDir)}, uMoonDir: {value: new THREE.Vector3(...moonDir)},
    uGlowAmount: {value: 0}, uStars: {value: 0}, uMoon: {value: 0}, uClouds: {value: 0},
    uTime: {value: 0}, uExposure: {value: 1},
  };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader: vertex, fragmentShader: fragment,
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 32), material);
  mesh.renderOrder = -1000;
  mesh.frustumCulled = false;
  const tmp = new THREE.Color();
  const blendColor = (target: THREE.Color, a?: THREE.ColorRepresentation, b?: THREE.ColorRepresentation, k = 0) => {
    target.set(a ?? "#000000");
    if (b !== undefined && k > 0) target.lerp(tmp.set(b), k);
  };
  const blend = (a = 0, b = a, k = 0) => a + (b - a) * k;
  return {
    mesh,
    horizon: uniforms.uHorizon.value,
    update(cam, t, a, b, k = 0) {
      mesh.position.copy(cam.position);
      const bb = b ?? a;
      blendColor(uniforms.uTop.value, a.top, bb.top, k);
      blendColor(uniforms.uMid.value, a.mid, bb.mid, k);
      blendColor(uniforms.uHorizon.value, a.horizon, bb.horizon, k);
      blendColor(uniforms.uGlow.value, a.glow ?? a.horizon, bb.glow ?? bb.horizon, k);
      blendColor(uniforms.uCloudLit.value, a.cloudLit ?? "#ffffff", bb.cloudLit ?? "#ffffff", k);
      blendColor(uniforms.uCloudShade.value, a.cloudShade ?? "#9aaacc", bb.cloudShade ?? "#9aaacc", k);
      uniforms.uGlowAmount.value = blend(a.glowAmount, bb.glowAmount, k);
      uniforms.uStars.value = blend(a.stars, bb.stars, k);
      uniforms.uMoon.value = blend(a.moon, bb.moon, k);
      uniforms.uClouds.value = blend(a.clouds, bb.clouds, k);
      uniforms.uExposure.value = blend(a.exposure ?? 1, bb.exposure ?? 1, k);
      uniforms.uTime.value = t;
      return uniforms.uHorizon.value;
    },
  };
}
