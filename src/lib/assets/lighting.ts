// Unified Rick's Clips Scene Lighting, Sky, Fog & Volumetric Light Shaft Kit.
// Ensures EVERY short uses matching twoTone() world shadows, crisp Character3D shading,
// saturated gradient skies, real cast shadows, and motivated light pools/shafts.
import * as THREE from "three";
import { TONE, CHAR, untone } from "../../../templates/bridge/shade";
import { NOINK } from "../../../templates/bridge/ink";
import { setChar3DLight } from "../character3d/shader";

export type SceneMood = "day" | "golden" | "interior_warm" | "interior_cool" | "night";

type C3 = [number, number, number];
type MoodPreset = {
  sunAz: number; sunEl: number;
  lit: C3; shade: C3; lift: C3; lambert: number; sideK: number; term: number; sat: number;
  skyColors: [string, string, string, string];
  skyStops: [number, number, number];
  fogColor: string; fogNear: number; fogFar: number;
  sunCol: string; sunIntensity: number;
  hemiSky: string; hemiGround: string; hemiIntensity: number;
};

export const MOODS: Record<SceneMood, MoodPreset> = {
  day: {
    sunAz: 62, sunEl: 46,
    lit: [1.56, 1.50, 1.38], shade: [0.46, 0.48, 0.64], lift: [0.04, 0.05, 0.10],
    lambert: 0.34, sideK: 0.85, term: 0.22, sat: 1.08,
    skyColors: ["#c8e2fc", "#7cbcf8", "#3588eb", "#1862d4"],
    skyStops: [0.05, 0.24, 0.56],
    fogColor: "#b8d7f5", fogNear: 28, fogFar: 260,
    sunCol: "#fff5e4", sunIntensity: 2.6,
    hemiSky: "#d8ecff", hemiGround: "#b29c7e", hemiIntensity: 0.55,
  },
  golden: {
    sunAz: 14, sunEl: 10,
    lit: [1.58, 0.86, 0.42], shade: [0.22, 0.20, 0.44], lift: [0.05, 0.05, 0.15],
    lambert: 0.32, sideK: 0.82, term: 0.10, sat: 1.12,
    skyColors: ["#ffd28c", "#f6a57c", "#cf7b8e", "#5b4886"],
    skyStops: [0.06, 0.22, 0.52],
    fogColor: "#f4bc8a", fogNear: 24, fogFar: 240,
    sunCol: "#ffb56b", sunIntensity: 4.5,
    hemiSky: "#e0b0ba", hemiGround: "#6f5378", hemiIntensity: 0.5,
  },
  interior_warm: {
    sunAz: 52, sunEl: 54,
    lit: [1.46, 1.34, 1.16], shade: [0.44, 0.41, 0.56], lift: [0.03, 0.03, 0.07],
    lambert: 0.38, sideK: 0.84, term: 0.28, sat: 1.04,
    skyColors: ["#f7e0c0", "#e6c39c", "#b89cb8", "#59557d"],
    skyStops: [0.08, 0.25, 0.55],
    fogColor: "#c8b3a4", fogNear: 35, fogFar: 180,
    sunCol: "#ffe6c4", sunIntensity: 2.4,
    hemiSky: "#ffebd4", hemiGround: "#685a73", hemiIntensity: 0.65,
  },
  interior_cool: {
    sunAz: 48, sunEl: 58,
    lit: [1.44, 1.48, 1.52], shade: [0.44, 0.48, 0.64], lift: [0.03, 0.04, 0.08],
    lambert: 0.36, sideK: 0.86, term: 0.26, sat: 1.02,
    skyColors: ["#d4ecff", "#9bc7f2", "#5a8ec9", "#2e548a"],
    skyStops: [0.08, 0.25, 0.55],
    fogColor: "#a9c3dd", fogNear: 35, fogFar: 180,
    sunCol: "#eef6ff", sunIntensity: 2.4,
    hemiSky: "#d8ebff", hemiGround: "#5d687d", hemiIntensity: 0.65,
  },
  night: {
    sunAz: 42, sunEl: 38,
    lit: [0.78, 0.86, 1.24], shade: [0.16, 0.17, 0.38], lift: [0.02, 0.02, 0.08],
    lambert: 0.35, sideK: 0.80, term: 0.24, sat: 1.05,
    skyColors: ["#3c487c", "#263166", "#161d46", "#0b102a"],
    skyStops: [0.08, 0.26, 0.60],
    fogColor: "#263060", fogNear: 18, fogFar: 160,
    sunCol: "#a8c4ff", sunIntensity: 1.8,
    hemiSky: "#4c5c9c", hemiGround: "#1c1a32", hemiIntensity: 0.45,
  },
};

export class StylizedRig {
  public readonly sun: THREE.DirectionalLight;
  public readonly hemi: THREE.HemisphereLight;
  public readonly sky: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;

  constructor(parent: THREE.Object3D, shadowSize = 4096) {
    this.sun = new THREE.DirectionalLight("#fff5e4", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    this.sun.shadow.bias = -0.0003;
    this.sun.shadow.normalBias = 0.02;
    parent.add(this.sun, this.sun.target);

    this.hemi = new THREE.HemisphereLight("#d8ecff", "#b29c7e", 0.55);
    parent.add(this.hemi);

    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        c0: { value: new THREE.Color() },
        c1: { value: new THREE.Color() },
        c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() },
        stops: { value: new THREE.Vector3(0.05, 0.24, 0.56) },
      },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 c0, c1, c2, c3; uniform vec3 stops; varying vec3 vD;
        void main(){
          float h = clamp(vD.y, 0.0, 1.0);
          vec3 col = mix(c0, c1, smoothstep(0.0, stops.x, h));
          col = mix(col, c2, smoothstep(stops.x, stops.y, h));
          col = mix(col, c3, smoothstep(stops.y, stops.z, h));
          gl_FragColor = vec4(col, 1.0);
        }`,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(650, 32, 20), this.skyMat);
    this.sky.layers.set(NOINK);
    parent.add(this.sky);
  }

  apply(
    mood: SceneMood,
    cam: THREE.PerspectiveCamera,
    focus: THREE.Vector3,
    scene: THREE.Scene,
    opts: { shadowExtent?: number; showSky?: boolean; sunAz?: number; sunEl?: number } = {},
  ) {
    const P = MOODS[mood];
    const dir = new THREE.Vector3();
    cam.getWorldDirection(dir);
    let fx = dir.x, fz = dir.z;
    const fl = Math.hypot(fx, fz) || 1;
    fx /= fl; fz /= fl;

    const az = THREE.MathUtils.degToRad(opts.sunAz ?? P.sunAz);
    const el = THREE.MathUtils.degToRad(opts.sunEl ?? P.sunEl);
    const hx = fx * Math.cos(az) - fz * Math.sin(az);
    const hz = fz * Math.cos(az) + fx * Math.sin(az);
    const sunDir = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();

    const ext = opts.shadowExtent ?? 12;
    this.sun.color.set(P.sunCol);
    this.sun.intensity = P.sunIntensity;
    this.sun.position.copy(focus).addScaledVector(sunDir, 60);
    this.sun.target.position.copy(focus);
    this.sun.target.updateMatrixWorld();
    const sc = this.sun.shadow.camera;
    sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext;
    sc.near = 1; sc.far = 140;
    sc.updateProjectionMatrix();

    this.hemi.color.set(P.hemiSky);
    this.hemi.groundColor.set(P.hemiGround);
    this.hemi.intensity = P.hemiIntensity;

    // Sync twoTone() world uniforms + Character3D uniforms together!
    TONE.uLitCol.value.set(...P.lit);
    TONE.uShadeCol.value.set(...P.shade);
    TONE.uShadeLift.value.set(...P.lift);
    TONE.uLambert.value = P.lambert;
    TONE.uSideK.value = P.sideK;
    TONE.uTerm.value = P.term;
    TONE.uSat.value = P.sat;
    // Sync 2D cardShade() character lighting uniforms with the active scene mood!
    if (mood === "day") {
      CHAR.uCharTint.value.set(1.0, 0.98, 0.97); CHAR.uCharShade.value = 0.88; CHAR.uGrad.value = 0.04; CHAR.uBodyGrad.value = 0.14; CHAR.uSideTint.value.set(0.92, 0.91, 0.97);
    } else if (mood === "golden") {
      CHAR.uCharTint.value.set(1.04, 0.90, 0.78); CHAR.uCharShade.value = 0.82; CHAR.uGrad.value = 0.08; CHAR.uBodyGrad.value = 0.22; CHAR.uSideTint.value.set(0.86, 0.82, 0.96);
    } else if (mood === "interior_warm") {
      CHAR.uCharTint.value.set(1.02, 0.96, 0.89); CHAR.uCharShade.value = 0.85; CHAR.uGrad.value = 0.05; CHAR.uBodyGrad.value = 0.16; CHAR.uSideTint.value.set(0.90, 0.88, 0.96);
    } else if (mood === "interior_cool") {
      CHAR.uCharTint.value.set(0.97, 0.99, 1.02); CHAR.uCharShade.value = 0.86; CHAR.uGrad.value = 0.05; CHAR.uBodyGrad.value = 0.16; CHAR.uSideTint.value.set(0.90, 0.92, 0.98);
    } else {
      CHAR.uCharTint.value.set(0.76, 0.80, 0.96); CHAR.uCharShade.value = 0.74; CHAR.uGrad.value = 0.09; CHAR.uBodyGrad.value = 0.24; CHAR.uSideTint.value.set(0.72, 0.76, 0.94);
    }
    setChar3DLight(mood);

    this.sky.visible = opts.showSky !== false;
    this.sky.position.copy(cam.position);
    P.skyColors.forEach((hex, idx) => untone(hex, this.skyMat.uniforms[`c${idx}`].value));
    this.skyMat.uniforms.stops.value.set(...P.skyStops);

    const fogCol = untone(P.fogColor, new THREE.Color());
    if (!scene.fog) scene.fog = new THREE.Fog(fogCol, P.fogNear, P.fogFar);
    else {
      const f = scene.fog as THREE.Fog;
      f.color.copy(fogCol);
      f.near = P.fogNear;
      f.far = P.fogFar;
    }
  }
}

/** Soft additive volumetric light shaft cone (for Rick's Clips window rays, skylights, lamps!). */
export function addLightShaft(
  parent: THREE.Object3D,
  opts: {
    from: [number, number, number];
    to: [number, number, number];
    rTop?: number;
    rBot?: number;
    color?: string;
    opacity?: number;
  },
): THREE.Mesh {
  const a = new THREE.Vector3(...opts.from);
  const b = new THREE.Vector3(...opts.to);
  const delta = b.clone().sub(a);
  const len = delta.length();
  const geo = new THREE.CylinderGeometry(opts.rTop ?? 0.35, opts.rBot ?? 1.4, len, 24, 1, true);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uCol: { value: new THREE.Color(opts.color ?? "#fff0c4") },
      uOp: { value: opts.opacity ?? 0.16 },
    },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uCol; uniform float uOp;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        float edge = pow(abs(dot(vN, vV)), 1.5);
        float fade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
        gl_FragColor = vec4(uCol, edge * fade * uOp);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).addScaledVector(delta, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), delta.normalize());
  mesh.layers.set(NOINK);
  mesh.renderOrder = 4;
  parent.add(mesh);
  return mesh;
}
