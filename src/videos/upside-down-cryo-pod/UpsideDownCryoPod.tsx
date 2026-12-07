import {useEffect, useLayoutEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {
  BloomEffect,
  BrightnessContrastEffect,
  HueSaturationEffect,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from "postprocessing";
import * as T from "three";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {CHAR} from "../../../templates/bridge/shade";
import {applyCamera, evalEase, evaluateCamera} from "../../lib/camera";
import {buildCaptionChunks, KineticCaptions} from "../../lib/captions";
import {
  buildEnvMap,
  createHybridInkPass,
  markNoInk,
  NOINK,
  noInkFallback,
  placePbrModel,
  stylizeModel,
  usePbrAssets,
  type PbrBundle,
} from "../../lib/pbr3d";
import {addLightShaft, useRemotionThreeSync} from "../../lib/smooth3d";
import {StickActor} from "../../lib/stick2d";
import {ComicParticles} from "../../lib/vfx";
import {BEATS, CAM_KEYS, CAM_KICKS, CAM_PUNCHES, CRYO_FPS, cryoWords} from "./direction";

const HDRI = "assets/pbr/hdri/citrus_orchard_puresky_1k.hdr";
const ASSETS = {
  models: [{id: "facility", path: "upside-down-cryo-pod/facility.glb"}],
  hdris: [HDRI],
};
const CAPTIONS = buildCaptionChunks(cryoWords);
const ramp = (t: number, a: number, b: number) => evalEase((t - a) / Math.max(0.001, b - a), "smooth");

function makeDirLight(
  root: T.Group,
  pos: [number, number, number],
  target: [number, number, number],
  color: string,
  intensity: number,
  shadowSize = 0,
) {
  const light = new T.DirectionalLight(color, intensity);
  light.position.set(...pos);
  light.target.position.set(...target);
  if (shadowSize > 0) {
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.camera.left = -shadowSize;
    light.shadow.camera.right = shadowSize;
    light.shadow.camera.top = shadowSize;
    light.shadow.camera.bottom = -shadowSize;
    light.shadow.camera.near = 0.2;
    light.shadow.camera.far = 16;
    light.shadow.normalBias = 0.025;
    light.shadow.bias = -0.0004;
    light.shadow.radius = 2.4;
  }
  root.add(light, light.target);
  return light;
}

function makePoint(root: T.Group, pos: [number, number, number], color: string, intensity: number, distance: number) {
  const p = new T.PointLight(color, intensity, distance, 1.6);
  p.position.set(...pos);
  root.add(p);
  return p;
}

function makeGlassMat(color: string, opacity: number, emissive = "#000000", emissiveIntensity = 0) {
  return new T.MeshPhysicalMaterial({
    color,
    emissive,
    emissiveIntensity,
    transparent: true,
    opacity,
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    depthWrite: false,
    envMapIntensity: 0.9,
    side: T.DoubleSide,
  });
}

function createLN2BodyMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.FrontSide,
    uniforms: {
      uTime: {value: 0},
      uBoil: {value: 0.5},
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBoil;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 2.1);

        // Deep cold sapphire base transitioning smoothly to icy turquoise near top rim
        vec3 colBot = vec3(0.05, 0.26, 0.48);
        vec3 colTop = vec3(0.20, 0.76, 0.94);
        vec3 col = mix(colBot, colTop, smoothstep(0.05, 0.96, vUv.y));

        // Animated cryogenic shimmer streaks + vigorous top boil band
        float caustic = sin(vWorldPos.x * 16.0 + uTime * 2.4 + sin(vWorldPos.y * 8.0 - uTime * 1.8));
        float effervescence = sin(vWorldPos.y * 34.0 - uTime * 5.2) * 0.5 + 0.5;
        col += vec3(0.10, 0.36, 0.48) * max(caustic, 0.0) * 0.32;
        float topRim = smoothstep(0.84, 1.0, vUv.y);
        col += vec3(0.28, 0.72, 0.88) * topRim * (0.28 + 0.24 * uBoil * effervescence);
        col += vec3(0.32, 0.84, 0.98) * fres * 0.52;

        float alpha = mix(0.26, 0.54, fres) + topRim * 0.10;
        gl_FragColor = vec4(min(col, vec3(1.05)), clamp(alpha, 0.0, 0.74));
      }
    `,
  });
}

function createLN2SurfaceMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uTime: {value: 0},
      uBoil: {value: 0.5},
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBoil;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ang = atan(p.y, p.x);

        // Concentric simmering wave rings + churning cellular boil interference
        float waveA = sin(r * 26.0 - uTime * 4.8 + 0.6 * sin(ang * 5.0 + uTime * 1.9));
        float waveB = cos(p.x * 18.0 + sin(p.y * 16.0 - uTime * 3.4) + uTime * 2.8);
        float boilMask = smoothstep(0.20, 0.95, 0.5 + 0.32 * waveA + 0.25 * waveB);

        vec3 base = vec3(0.18, 0.68, 0.90);
        vec3 foam = vec3(0.76, 0.96, 1.02);
        vec3 col = mix(base, foam, boilMask * (0.35 + 0.40 * uBoil));

        float rim = smoothstep(0.72, 0.98, r);
        col = mix(col, vec3(0.72, 0.95, 1.02), rim * 0.65);

        float alpha = (0.52 + 0.28 * boilMask + 0.16 * rim) * (1.0 - smoothstep(0.95, 1.01, r) * 0.4);
        gl_FragColor = vec4(min(col, vec3(1.06)), clamp(alpha, 0.0, 0.92));
      }
    `,
  });
}

function createLN2Bubbles(parent: T.Object3D, count = 38) {
  const geo = new T.SphereGeometry(0.016, 10, 8);
  const mat = new T.MeshStandardMaterial({
    color: "#bceeff",
    emissive: "#5cd8ff",
    emissiveIntensity: 0.34,
    roughness: 0.12,
    metalness: 0.0,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const mesh = new T.InstancedMesh(geo, mat, count);
  mesh.layers.set(NOINK);
  mesh.renderOrder = 7;
  mesh.frustumCulled = false;
  parent.add(mesh);

  const hash = (i: number, s: number) => {
    const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const dummy = new T.Object3D();

  const update = (t: number, poolH: number, boilStrength: number) => {
    const hMax = Math.max(0.08, poolH - 0.02);
    for (let i = 0; i < count; i++) {
      const speed = 0.32 + hash(i, 1) * 0.42 + boilStrength * 0.22;
      const u = ((t * speed + hash(i, 2)) % 1 + 1) % 1;
      // Place bubbles in the outer tank zone, keeping clear of CenterNeuroColumn (x=0.14, z=0.08, r=0.23)
      const angle = hash(i, 3) * Math.PI * 2;
      const rad = 0.28 + hash(i, 4) * 0.41;
      let bx = Math.cos(angle) * rad + Math.sin(t * 5.2 + i) * 0.018;
      let bz = Math.sin(angle) * rad + Math.cos(t * 4.7 + i * 1.3) * 0.018;
      const dxCol = bx - 0.14;
      const dzCol = bz - 0.08;
      if (dxCol * dxCol + dzCol * dzCol < 0.27 * 0.27) {
        bx = -0.38 + (hash(i, 5) - 0.5) * 0.36;
        bz = (hash(i, 6) - 0.5) * 0.52;
      }
      const by = 0.34 + u * hMax;
      const sc = (0.55 + hash(i, 7) * 0.75) * Math.min(1.0, u / 0.12) * (u > 0.90 ? Math.max(0.01, (1 - u) / 0.10) * 1.3 : 1.0);
      dummy.position.set(bx, by, bz);
      dummy.scale.setScalar(Math.max(0.001, sc));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  return {
    update,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

class CryoVaporSystem {
  private readonly sprites: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = [];
  private readonly tex: T.CanvasTexture;
  private readonly geo: T.PlaneGeometry;
  private readonly seed: number;

  constructor(parent: T.Object3D, count = 18, baseSize = 0.42, seed = 10) {
    this.seed = seed;
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const g = canvas.getContext("2d")!;
    // Multi-lobe feathered cold vapor cloud with zero hard edges
    for (const [cx, cy, r, a] of [
      [64, 64, 54, 0.34],
      [44, 68, 36, 0.26],
      [84, 68, 36, 0.26],
      [64, 46, 38, 0.28],
    ]) {
      const grad = g.createRadialGradient(cx, cy, 2, cx, cy, r);
      grad.addColorStop(0, `rgba(226, 248, 255, ${a})`);
      grad.addColorStop(0.55, `rgba(202, 238, 255, ${a * 0.48})`);
      grad.addColorStop(1, "rgba(180, 230, 255, 0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    }
    this.tex = new T.CanvasTexture(canvas);
    this.tex.colorSpace = T.SRGBColorSpace;
    this.tex.minFilter = T.LinearFilter;
    this.tex.magFilter = T.LinearFilter;
    this.geo = new T.PlaneGeometry(baseSize, baseSize);

    for (let i = 0; i < count; i++) {
      const m = new T.Mesh(
        this.geo,
        new T.MeshBasicMaterial({
          map: this.tex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      );
      m.layers.set(NOINK);
      m.renderOrder = 8;
      m.visible = false;
      parent.add(m);
      this.sprites.push(m);
    }
  }

  update(
    cam: T.PerspectiveCamera,
    origin: [number, number, number],
    t: number,
    opts: {life?: number; spread?: number; rise?: number; drop?: number; maxOpacity?: number; gain?: number} = {},
  ) {
    const gain = opts.gain ?? 1.0;
    if (gain <= 0.01) {
      for (const m of this.sprites) m.visible = false;
      return;
    }
    const life = opts.life ?? 2.1;
    const spread = opts.spread ?? 0.48;
    const rise = opts.rise ?? 0.32;
    const drop = opts.drop ?? 0.24;
    const maxOp = (opts.maxOpacity ?? 0.28) * gain;
    const hash = (i: number, s: number) => {
      const v = Math.sin(i * 127.1 + (this.seed + s) * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };

    this.sprites.forEach((m, i) => {
      const off = hash(i, 3) * life;
      const age = ((t + off) % life + life) % life;
      const u = age / life;
      const ang = hash(i, 11) * Math.PI * 2;
      const spd = (0.42 + 0.58 * hash(i, 17)) * spread;
      const vx = Math.cos(ang) * spd;
      const vz = Math.sin(ang) * spd * 0.55;
      const vy = (0.5 + 0.6 * hash(i, 23)) * rise;

      m.visible = true;
      // Cold LN2 vapor rises gently out then curls downward over the frosted collar
      m.position.set(
        origin[0] + vx * age,
        origin[1] + vy * age - 0.5 * drop * age * age,
        origin[2] + vz * age,
      );
      m.quaternion.copy(cam.quaternion);
      m.rotateZ((hash(i, 29) - 0.5) * 1.4 * age);
      m.scale.setScalar(0.55 + u * 1.15);
      const fade = u < 0.22 ? u / 0.22 : Math.max(0, 1 - (u - 0.45) / 0.55);
      m.material.opacity = fade * maxOp;
    });
  }

  dispose() {
    this.tex.dispose();
    this.geo.dispose();
    for (const m of this.sprites) m.material.dispose();
  }
}

function createPulseDots(parent: T.Object3D, color: string, count: number) {
  const geo = new T.SphereGeometry(0.020, 10, 8);
  const mat = new T.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.05,
  });
  const mesh = new T.InstancedMesh(geo, mat, count);
  mesh.layers.set(NOINK);
  mesh.renderOrder = 7;
  mesh.frustumCulled = false;
  parent.add(mesh);
  const dummy = new T.Object3D();

  const update = (curve: T.CatmullRomCurve3, t: number, active: boolean, speed: number, radius = 1.0) => {
    mesh.visible = active;
    if (!active) return;
    for (let i = 0; i < count; i++) {
      const u = ((t * speed + i / count) % 1 + 1) % 1;
      curve.getPoint(u, dummy.position);
      const pop = Math.sin(Math.PI * Math.min(1, u * 5)) * Math.sin(Math.PI * Math.max(0, 1 - (u - 0.8) * 5));
      dummy.scale.setScalar(radius * (0.65 + 0.35 * (pop || 1)));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  return {
    update,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

function createEcgScreen() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 340;
  const g = canvas.getContext("2d")!;
  const tex = new T.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = T.SRGBColorSpace;
  tex.minFilter = T.LinearFilter;
  tex.magFilter = T.LinearFilter;
  let lastBucket = -1;

  const update = (t: number) => {
    const bucket = Math.floor(t * 30);
    if (bucket === lastBucket) return;
    lastBucket = bucket;
    const dead = t >= BEATS.flatline;

    g.fillStyle = "#101824";
    g.fillRect(0, 0, 512, 340);
    // Crisp dark medical grid
    g.strokeStyle = "rgba(86, 178, 224, 0.14)";
    g.lineWidth = 1.5;
    for (let x = 0; x <= 512; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 340);
      g.stroke();
    }
    for (let y = 0; y <= 340; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }

    // Generous safe inner margins (28px left/right) so text NEVER clips on edges
    g.fillStyle = dead ? "#f87171" : "#4ade80";
    g.font = "900 28px Arial, sans-serif";
    g.textAlign = "left";
    g.fillText(dead ? "ASYSTOLE" : "HR 72 BPM", 28, 46);
    g.textAlign = "right";
    g.fillStyle = dead ? "#fca5a5" : "#93c5fd";
    g.fillText(dead ? "FLATLINE" : "STANDBY", 484, 46);
    g.textAlign = "left";

    // Waveform trace
    const baseY = 190;
    g.strokeStyle = dead ? "#ef4444" : "#4ade80";
    g.lineWidth = 6;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    for (let x = 26; x <= 486; x += 4) {
      const u = (x - 26) / 460;
      let dy = 0;
      if (!dead) {
        const beatPhase = ((u * 2.2 - t * 1.18) % 1 + 1) % 1;
        if (beatPhase > 0.15 && beatPhase < 0.24) {
          dy = -14 * Math.sin(((beatPhase - 0.15) / 0.09) * Math.PI);
        } else if (beatPhase >= 0.30 && beatPhase < 0.34) {
          dy = 18 * Math.sin(((beatPhase - 0.30) / 0.04) * Math.PI);
        } else if (beatPhase >= 0.34 && beatPhase < 0.40) {
          dy = -96 * Math.sin(((beatPhase - 0.34) / 0.06) * Math.PI);
        } else if (beatPhase >= 0.40 && beatPhase < 0.45) {
          dy = 26 * Math.sin(((beatPhase - 0.40) / 0.05) * Math.PI);
        } else if (beatPhase >= 0.56 && beatPhase < 0.70) {
          dy = -20 * Math.sin(((beatPhase - 0.56) / 0.14) * Math.PI);
        }
      } else {
        dy = Math.sin(u * 40 + t * 8) * 1.0;
      }
      if (x === 26) g.moveTo(x, baseY + dy);
      else g.lineTo(x, baseY + dy);
    }
    g.stroke();

    if (dead) {
      g.fillStyle = "rgba(239, 68, 68, 0.20)";
      g.fillRect(28, 250, 456, 58);
      g.fillStyle = "#fecaca";
      g.font = "900 28px Arial, sans-serif";
      g.textAlign = "center";
      g.fillText("LEGALLY DEAD • CLEAR", 256, 288);
      g.textAlign = "left";
    }
    tex.needsUpdate = true;
  };
  return {tex, update};
}

function createNeuroViewport() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const g = canvas.getContext("2d")!;
  const tex = new T.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = T.SRGBColorSpace;
  tex.minFilter = T.LinearFilter;
  tex.magFilter = T.LinearFilter;
  let lastState = "";

  const update = (t: number) => {
    const blinkCycle = ((t + 1.2) % 3.6);
    const shut = blinkCycle < 0.14 ? 1 : 0;
    const bob = Math.round(Math.sin(t * 2.1) * 4);
    const key = `${shut}|${bob}`;
    if (key === lastState) return;
    lastState = key;

    // Deep frosted cryo chamber backdrop
    const bg = g.createRadialGradient(256, 236, 30, 256, 256, 250);
    bg.addColorStop(0, "#357c9e");
    bg.addColorStop(0.65, "#19435c");
    bg.addColorStop(1, "#0d2133");
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 512);

    const cx = 256;
    const cy = 248 + bob;
    const r = 136;

    // Neck collar stub inside neuro capsule
    g.fillStyle = "#527894";
    g.strokeStyle = "#221526";
    g.lineWidth = 10;
    g.beginPath();
    g.roundRect(cx - 56, cy + 106, 112, 92, 16);
    g.fill();
    g.stroke();

    // Pure-white #fdfbfc stickman head with smooth Gaussian far-edge shadow crescent
    g.save();
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = "#fdfbfc";
    g.fillRect(cx - r, cy - r, r * 2, r * 2);

    // Smooth feathered contour-offset shadow crescent
    g.filter = "blur(18px)";
    g.fillStyle = "rgba(116, 152, 194, 0.55)";
    g.beginPath();
    g.arc(cx + 22, cy + 14, r + 6, 0, Math.PI * 2);
    g.rect(cx + r + 30, cy - r - 30, -r * 2 - 60, r * 2 + 60);
    g.fill("evenodd");
    g.filter = "none";
    g.restore();

    // Dark-plum hand-drawn head outline
    g.strokeStyle = "#221526";
    g.lineWidth = 11;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();

    // Parted hair tuft on top
    g.fillStyle = "#36252a";
    g.strokeStyle = "#221526";
    g.lineWidth = 9;
    g.beginPath();
    g.ellipse(cx - 24, cy - r + 14, 64, 28, -0.25, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.ellipse(cx + 38, cy - r + 18, 48, 22, 0.25, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Twin hair-crown gloss highlights
    g.strokeStyle = "rgba(255,255,255,0.45)";
    g.lineWidth = 5;
    g.lineCap = "round";
    g.beginPath();
    g.arc(cx - 26, cy - r + 16, 38, -2.5, -1.3);
    g.stroke();

    // Deadpan eyes + brows + flat mouth
    g.strokeStyle = "#221526";
    g.fillStyle = "#221526";
    g.lineWidth = 8;
    for (const ex of [cx - 46, cx + 38]) {
      if (shut) {
        g.beginPath();
        g.moveTo(ex - 16, cy - 12);
        g.lineTo(ex + 16, cy - 12);
        g.stroke();
      } else {
        g.beginPath();
        g.ellipse(ex, cy - 14, 10, 15, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.arc(ex - 3, cy - 19, 3.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#221526";
      }
      // Subtle flat deadpan brow
      g.beginPath();
      g.moveTo(ex - 20, cy - 44);
      g.lineTo(ex + 18, cy - 42);
      g.stroke();
    }
    // Deadpan flat mouth
    g.beginPath();
    g.moveTo(cx - 28, cy + 48);
    g.quadraticCurveTo(cx, cy + 45, cx + 26, cy + 50);
    g.stroke();

    // Subtle frosted glass rim ring inside bezel
    const rim = g.createRadialGradient(256, 256, 188, 256, 256, 252);
    rim.addColorStop(0, "rgba(180, 238, 255, 0)");
    rim.addColorStop(1, "rgba(165, 228, 255, 0.45)");
    g.fillStyle = rim;
    g.fillRect(0, 0, 512, 512);

    tex.needsUpdate = true;
  };
  return {tex, update};
}

function buildFacility(bundle: PbrBundle) {
  const root = new T.Group();
  const set = placePbrModel(root, bundle.models, "facility", {centerXZ: false, ground: false});

  stylizeModel(set, {
    blurAlbedo: 0,
    normalFactor: 0.45,
    envMapIntensity: 0.44,
    matteRoughness: [0.54, 0.92],
    metalRoughness: [0.22, 0.44],
    skipNames: [
      "cyan-glow",
      "amber-glow",
      "glass-tint",
      "vitrified-glass",
      "ln2-pool",
      "blood-fluid",
      "antifreeze-fluid",
      "screen-ecg",
      "screen-neuro",
      "gauge-dial",
      "label-blood-wrap",
      "label-antifreeze-wrap",
      "outlet-duplex",
      "breaker-plate",
      "headwall-panel",
    ],
    onMaterial: (mat) => {
      // Keep light architectural tiles and frosted collars cleanly balanced in 0.38-0.50 luma range
      if (mat.name === "lab-tile" || mat.name === "linen-white") {
        mat.color.multiplyScalar(0.68);
      } else if (mat.name === "steel-frost" || mat.name === "lab-floor") {
        mat.color.multiplyScalar(0.76);
      } else if (mat.name === "steel-brushed") {
        mat.color.multiplyScalar(0.84);
      }
    },
  });

  const ecgScreen = createEcgScreen();
  const neuroViewport = createNeuroViewport();

  // Replace glass/fluid/screen/LN2 shader materials cleanly without transmission > 0 inside EffectComposer
  const clearGlass = makeGlassMat("#9ce0ff", 0.22, "#134866", 0.10);
  const vesselGlass = makeGlassMat("#bfeaff", 0.20);
  const iceShardMat = makeGlassMat("#b8eeff", 0.68, "#4ec8f5", 0.14);
  const vitrifiedMat = makeGlassMat("#2ec2eb", 0.84, "#157fa3", 0.22);
  const ln2BodyMat = createLN2BodyMaterial();
  const ln2SurfaceMat = createLN2SurfaceMaterial();
  const pumpLedMat = new T.MeshStandardMaterial({
    color: "#334155",
    emissive: "#000000",
    emissiveIntensity: 0,
    roughness: 0.25,
  });
  const breakerLedMat = new T.MeshStandardMaterial({
    color: "#ffbb66",
    emissive: "#ff9b3d",
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const berryBodyMats: T.MeshStandardMaterial[] = [];
  const berryBaseColor = new T.Color("#d93b42");
  const berryMushColor = new T.Color("#6e1820");
  const frostEmitColor = new T.Color("#67b8e8");

  set.traverse((obj) => {
    if (
      /^(LabFloor|PartitionGlass_|SciFiGlassCanopy|NeuroColTube|BloodVesselGlass|AntifreezeVesselGlass|VitrifiedChamberGlass|PumpWindow|PumpLoopTube|IVBag|IVLine|IceShard_|LN2PoolBody|LN2SurfaceDisc|LN2Meniscus)/.test(
        obj.name,
      )
    ) {
      markNoInk(obj);
      if (obj instanceof T.Mesh) obj.castShadow = false;
    }
    if (!(obj instanceof T.Mesh)) return;

    if (
      obj.name === "SciFiGlassCanopy" ||
      obj.name.startsWith("PartitionGlass_") ||
      obj.name === "IVBag" ||
      obj.name === "IVLine" ||
      obj.name === "PumpLoopTube"
    ) {
      obj.material = clearGlass;
      obj.renderOrder = 4;
    } else if (
      obj.name === "NeuroColTube" ||
      obj.name === "BloodVesselGlass" ||
      obj.name === "AntifreezeVesselGlass" ||
      obj.name === "VitrifiedChamberGlass" ||
      obj.name === "PumpWindow"
    ) {
      obj.material = vesselGlass;
      obj.renderOrder = 5;
    } else if (obj.name.startsWith("IceShard_")) {
      obj.material = iceShardMat;
      obj.renderOrder = 5;
    } else if (obj.name === "VitrifiedFillMesh") {
      markNoInk(obj);
      obj.material = vitrifiedMat;
      obj.renderOrder = 4;
    } else if (obj.name === "LN2PoolBody") {
      obj.material = ln2BodyMat;
      obj.renderOrder = 6;
    } else if (obj.name === "LN2SurfaceDisc") {
      obj.material = ln2SurfaceMat;
      obj.renderOrder = 7;
    } else if (obj.name === "BerryBody" && obj.material instanceof T.MeshStandardMaterial) {
      berryBodyMats.push(obj.material);
      berryBaseColor.copy(obj.material.color);
    } else if (obj.name === "PumpStatusLED") {
      obj.material = pumpLedMat;
    } else if (obj.name === "BreakerLED") {
      obj.material = breakerLedMat;
    } else if (obj.name === "ECGScreen") {
      markNoInk(obj);
      obj.material = new T.MeshBasicMaterial({map: ecgScreen.tex, side: T.DoubleSide});
    } else if (obj.name === "NeuroViewport") {
      markNoInk(obj);
      obj.material = new T.MeshBasicMaterial({map: neuroViewport.tex, side: T.DoubleSide});
    } else if (obj.material instanceof T.MeshStandardMaterial && obj.material.name === "antifreeze-fluid") {
      obj.material.emissiveIntensity = 0.24;
      obj.material.color.set("#36bede");
    }
  });

  const node = (name: string) => {
    const found = set.getObjectByName(name);
    if (!found) throw new Error(`Missing node in facility.glb: ${name}`);
    return found;
  };

  // Interactive prop references
  const hookHarness = node("HookHarnessPivot");
  const gurneyBlanket = node("GurneyBlanket");
  const ecgMonitor = node("ECGMonitor");
  ecgMonitor.position.x = 0.62;
  const strawberry = node("StrawberryHero");
  const strawberryMush = node("StrawberryMush");
  const iceCluster = node("IceCrystalCluster");
  const perfusionCart = node("PerfusionCart");
  const bloodFill = node("BloodFillPivot");
  const antifreezeFill = node("AntifreezeFillPivot");
  const vitrifiedFill = node("VitrifiedFillPivot");
  const pumpRotor = node("PumpRotor");
  const gaugeNeedle = node("CryoGaugeNeedle");
  const cutawayDewar = node("CutawayDewar");
  const ln2Pool = node("LN2Pool");
  const ln2Surface = node("LN2SurfaceGroup");
  const breakerToggle = node("BreakerTogglePivot");
  const danglingPlug = node("DanglingPlug");
  const valveWheel = node("RefillValveWheel");
  const rackFootPlate = node("RackFootPlate");

  // Animated perfusion pulse beads inside PerfusionCart local coordinates
  const bloodPulse = createPulseDots(perfusionCart, "#ff4d58", 5);
  const bloodCurve = new T.CatmullRomCurve3([
    new T.Vector3(-0.34, 0.12, 0.05),
    new T.Vector3(-0.23, 0.15, 0.06),
    new T.Vector3(-0.11, 0.24, 0.04),
  ]);
  const afPulse = createPulseDots(perfusionCart, "#7cf2ff", 10);
  const afCurve = new T.CatmullRomCurve3([
    new T.Vector3(0.34, 0.16, -0.10),
    new T.Vector3(0.24, 0.32, -0.06),
    new T.Vector3(0.13, 0.36, 0.01),
    new T.Vector3(0.02, 0.42, 0.01),
    new T.Vector3(-0.08, 0.24, 0.01),
    new T.Vector3(0.12, 0.22, 0.03),
    new T.Vector3(0.26, 0.11, -0.14),
    new T.Vector3(0.56, 0.14, -0.16),
    new T.Vector3(0.76, 0.48, -0.10),
    new T.Vector3(0.84, 0.62, 0.04),
  ]);

  // 2D StickActors (all placed on NOINK via StickActor constructor)
  // 1. Bay 1 Visitor admiring the sleek sci-fi pod
  const bay1Visitor = new StickActor(
    {
      seed: 101,
      outfit: {style: "casual", primary: "#4c7291", secondary: "#d8ab62", accent: "#2b3d4f"},
      headgear: {hair: "parted", hairColor: "#36252a"},
    },
    {scale: 0.94, at: [-6.02, 0.0, -0.35]},
  );

  // 2. HookHarness upside-down hero (waist pivot inside HookHarnessPivot at [-1.95, 1.45, -0.55])
  const harnessPivot = new T.Group();
  harnessPivot.position.copy(hookHarness.position);
  const harnessActor = new StickActor(
    {
      seed: 101,
      outfit: {style: "casual", primary: "#4c7291", secondary: "#d8ab62", accent: "#2b3d4f"},
      headgear: {hair: "parted", hairColor: "#36252a"},
    },
    {scale: 0.92},
  );
  harnessActor.root.position.set(0, -0.90, 0.06);
  harnessPivot.add(harnessActor.root);

  // 3. Bay 2A Standby Patient (head isolated on pillow against dark headboard; doctor behind mid-bed)
  const patientPivot = new T.Group();
  patientPivot.position.set(2.02, 0.99, -1.10);
  patientPivot.rotation.order = "YXZ";
  patientPivot.rotation.z = Math.PI / 2 - 0.24;
  patientPivot.rotation.x = -0.32;
  const patientActor = new StickActor(
    {
      seed: 101,
      outfit: {style: "casual", primary: "#4c7291", secondary: "#d8ab62", accent: "#2b3d4f"},
      headgear: {hair: "parted", hairColor: "#36252a"},
    },
    {scale: 0.82},
  );
  patientActor.root.position.set(0, -1.05, 0);
  patientPivot.add(patientActor.root);

  const doctorActor = new StickActor(
    {
      seed: 204,
      outfit: {style: "office", primary: "#eaeff5", secondary: "#395e7a", accent: "#233645"},
      headgear: {hair: "bob", hairColor: "#2d2228", accessories: ["round_glasses"]},
    },
    {scale: 0.98, at: [2.52, 0.0, -1.76]},
  );

  const labTech = new StickActor(
    {
      seed: 309,
      outfit: {style: "jumpsuit", primary: "#326378", secondary: "#72dfff", accent: "#e8b34f", label: "TECH"},
      headgear: {hair: "tuft", hairColor: "#35282c"},
    },
    {scale: 0.96, at: [3.92, 0.0, -0.78]},
  );

  // 4. Bay 3 Cutaway Patient (upside down inside CutawayDewar at [10.43, y, -1.24])
  const cutawayPivot = new T.Group();
  cutawayPivot.rotation.z = Math.PI;
  const cutawayActor = new StickActor(
    {
      seed: 101,
      outfit: {style: "casual", primary: "#4c7291", secondary: "#d8ab62", accent: "#2b3d4f"},
      headgear: {hair: "parted", hairColor: "#36252a"},
    },
    {scale: 0.88},
  );
  cutawayActor.root.position.set(0, -0.88, 0);
  cutawayPivot.add(cutawayActor.root);

  root.add(bay1Visitor.root, harnessPivot, patientPivot, doctorActor.root, labTech.root, cutawayPivot);

  // Feathered cold cryogenic vapor plumes + rising LN2 bubbles + ice shard splash (all NOINK)
  const ln2Bubbles = createLN2Bubbles(cutawayDewar, 38);
  const hookVapor = new CryoVaporSystem(root, 18, 0.54, 17);
  const cutawayTopVapor = new CryoVaporSystem(root, 20, 0.58, 42);
  const cutawaySurfaceVapor = new CryoVaporSystem(root, 16, 0.44, 88);
  const vitrifyVapor = new CryoVaporSystem(root, 12, 0.28, 104);
  const refillVapor = new CryoVaporSystem(root, 12, 0.32, 121);
  const berryBurst = new ComicParticles(root, "splash", 10, 0.13, 71);

  // Motivated warm-vs-cool lighting pools targeting median luma 0.38-0.50 & sat 0.40-0.49
  root.add(new T.HemisphereLight("#608ecc", "#161e2e", 0.34));

  makeDirLight(root, [-4.2, 4.5, 3.0], [-5.35, 0.9, -1.2], "#7ec0ff", 0.72, 3.8);
  makeDirLight(root, [2.2, 4.3, 3.2], [2.75, 1.0, -1.1], "#ffcf96", 0.78, 4.2);
  makeDirLight(root, [10.2, 4.6, 3.6], [10.85, 1.5, -1.5], "#78c8ff", 0.68, 4.6);

  // Bay 1 cyan sci-fi pod glow + warm counter bounce
  makePoint(root, [-5.35, 1.42, -0.95], "#32cfff", 2.1, 4.0);
  makePoint(root, [-4.3, 1.8, -0.2], "#ffbe7d", 1.1, 3.8);
  // Hook Dewar dramatic rim + hoist pool
  makePoint(root, [-1.5, 2.5, 0.2], "#9fd8ff", 2.2, 5.0);
  makePoint(root, [-0.4, 1.8, -0.4], "#ffa858", 1.4, 4.0);
  // Standby warm surgical light vs cool ECG monitor
  makePoint(root, [2.5, 2.25, -0.8], "#ffbf78", 2.9, 3.8);
  makePoint(root, [3.75, 1.65, -1.1], "#44bfff", 1.2, 3.2);
  // Vitrification bench crisp rim + warm strawberry highlight
  makePoint(root, [5.20, 1.95, -0.3], "#ffd09b", 2.1, 3.4);
  makePoint(root, [6.65, 2.15, -0.5], "#4ec9ff", 2.0, 3.5);
  // Bay 3 Cutaway: deep cyan bottom brain glow vs dynamic warm amber thaw light + crisp utility column rim
  const bottomCryoGlow = makePoint(root, [10.65, 0.72, -1.10], "#22bae8", 1.25, 3.2);
  const topThawGlow = makePoint(root, [10.45, 2.25, -1.05], "#ff8538", 0.35, 3.0);
  makePoint(root, [9.18, 1.42, -0.15], "#ffd099", 1.9, 3.2);
  makePoint(root, [12.10, 2.00, -0.35], "#ffc485", 2.0, 4.0);

  // Subtle volumetric light shafts over hero fixtures
  addLightShaft(root, {from: [-5.35, 4.15, -1.2], to: [-5.35, 0.4, -1.2], rTop: 0.45, rBot: 1.45, color: "#80e8ff", opacity: 0.10});
  addLightShaft(root, {from: [2.60, 2.38, -1.12], to: [2.60, 0.75, -1.12], rTop: 0.24, rBot: 0.95, color: "#ffd8a6", opacity: 0.13});
  addLightShaft(root, {from: [10.85, 4.15, -1.50], to: [10.85, 0.35, -1.50], rTop: 0.48, rBot: 1.50, color: "#84e8ff", opacity: 0.11});

  noInkFallback(root);

  return {
    root,
    ecgScreen,
    neuroViewport,
    hookHarness,
    gurneyBlanket,
    strawberry,
    strawberryMush,
    berryBodyMats,
    berryBaseColor,
    berryMushColor,
    frostEmitColor,
    iceCluster,
    bloodFill,
    antifreezeFill,
    vitrifiedFill,
    vitrifiedMat,
    pumpRotor,
    pumpLedMat,
    bloodPulse,
    bloodCurve,
    afPulse,
    afCurve,
    gaugeNeedle,
    ln2Pool,
    ln2Surface,
    ln2BodyMat,
    ln2SurfaceMat,
    ln2Bubbles,
    breakerToggle,
    breakerLedMat,
    danglingPlug,
    valveWheel,
    rackFootPlate,
    bay1Visitor,
    harnessPivot,
    harnessActor,
    patientPivot,
    patientActor,
    doctorActor,
    labTech,
    cutawayPivot,
    cutawayActor,
    hookVapor,
    cutawayTopVapor,
    cutawaySurfaceVapor,
    vitrifyVapor,
    refillVapor,
    berryBurst,
    bottomCryoGlow,
    topThawGlow,
  };
}

function CryoFacilityScene({assets, frame, fps}: {assets: PbrBundle; frame: number; fps: number}) {
  const {scene, gl, camera} = useThree();
  const cam = camera as T.PerspectiveCamera;
  const world = useMemo(() => buildFacility(assets), [assets]);
  const env = useMemo(() => buildEnvMap(gl, assets.hdris[HDRI]), [assets, gl]);
  const effects = useMemo(
    () => ({
      ink: createHybridInkPass(scene, cam, {
        color: "#1b1724",
        strength: 0.85,
        widthNear: 2.8,
        widthFar: 1.45,
        distNear: 2.0,
        distFar: 18.0,
        creaseScale: 0.58,
        concaveGain: 0.44,
        farOpacity: 0.55,
        fadeNear: 30,
        fadeFar: 90,
      }),
      lens: new LensBlur({maxCoC: 4.8, nearScale: 0.58}),
      bloom: new BloomEffect({luminanceThreshold: 1.08, intensity: 0.19, mipmapBlur: true}),
      tone: new ToneMappingEffect({mode: ToneMappingMode.ACES_FILMIC}),
      saturation: new HueSaturationEffect({saturation: 0.24}),
      contrast: new BrightnessContrastEffect({brightness: -0.055, contrast: 0.11}),
      vignette: new VignetteEffect({offset: 0.30, darkness: 0.30}),
    }),
    [scene, cam],
  );

  useLayoutEffect(() => {
    scene.environment = env;
    scene.environmentIntensity = 0.28;
    scene.fog = new T.Fog("#25364d", 11, 32);
    return () => {
      scene.environment = null;
      scene.fog = null;
      env.dispose();
    };
  }, [env, scene]);

  useEffect(
    () => () => {
      world.bay1Visitor.dispose();
      world.harnessActor.dispose();
      world.patientActor.dispose();
      world.doctorActor.dispose();
      world.labTech.dispose();
      world.cutawayActor.dispose();
      world.ecgScreen.tex.dispose();
      world.neuroViewport.tex.dispose();
      world.ln2BodyMat.dispose();
      world.ln2SurfaceMat.dispose();
      world.vitrifiedMat.dispose();
      world.pumpLedMat.dispose();
      world.breakerLedMat.dispose();
      world.ln2Bubbles.dispose();
      world.bloodPulse.dispose();
      world.afPulse.dispose();
      world.hookVapor.dispose();
      world.cutawayTopVapor.dispose();
      world.cutawaySurfaceVapor.dispose();
      world.vitrifyVapor.dispose();
      world.refillVapor.dispose();
      effects.ink.dispose();
    },
    [effects, world],
  );

  useLayoutEffect(() => {
    const tint = CHAR.uCharTint.value.clone();
    const away = CHAR.uSideTint.value.clone();
    return () => {
      CHAR.uCharTint.value.copy(tint);
      CHAR.uSideTint.value.copy(away);
    };
  }, []);

  const view = evaluateCamera(frame, CAM_KEYS, {
    fps,
    path: "spline",
    kicks: CAM_KICKS,
    punches: CAM_PUNCHES,
  });
  applyCamera(cam, view);
  cam.layers.enable(NOINK);
  effects.lens.focus = view.focusDist;
  effects.lens.cInf = view.cInf;

  const t = frame / fps;
  CHAR.uCharTint.value.set(0.95, 0.98, 1.02);
  CHAR.uSideTint.value.set(0.86, 0.90, 0.98);

  // Live 2D CanvasTextures
  world.ecgScreen.update(t);
  world.neuroViewport.update(t);

  // --- Beat 0: Hook Flip & Giant Thermos ---
  const flipP = ramp(t, BEATS.flipStart, BEATS.flipEnd);
  world.hookHarness.rotation.z = Math.PI * flipP;
  world.harnessPivot.rotation.z = Math.PI * flipP;

  world.bay1Visitor.pose(cam, {
    t,
    facing: 1,
    look: 0.72,
    expr: t < 2.2 ? "teeth_grin" : "smile",
    leftArm: "hip",
    rightArm: "point",
    light: -2.2,
  });
  world.harnessActor.pose(cam, {
    t,
    yaw: 0,
    showContact: false,
    facing: 0,
    expr: flipP < 0.25 ? "nervous" : flipP < 0.7 ? "shock" : "dazed",
    sweat: flipP > 0.35,
    leftArm: flipP > 0.2 ? "shrug" : "rest",
    rightArm: flipP > 0.2 ? "raise" : "rest",
    light: -2.2 + Math.PI * flipP,
  });

  // --- Beat 1: Polished Standby Hospital Bed Scene (chest breathing stops cleanly on flatline) ---
  const deadP = ramp(t, BEATS.flatline, BEATS.flatline + 0.65);
  const breath = Math.sin(t * 2.8) * (1 - deadP);
  world.gurneyBlanket.scale.y = 1.0 + 0.032 * breath;
  world.patientPivot.position.set(2.02, 0.99 + 0.005 * breath, -1.10);
  world.patientActor.pose(cam, {
    t,
    yaw: 0,
    showContact: false,
    hideLegs: true,
    blink: 1,
    expr: deadP > 0.5 ? "deadpan" : "nervous",
    reach: {side: -1, tip: [300, 610], amount: 1},
    offHand: {side: 1, tip: [300, 610], amount: 1},
    light: -1.8,
  });
  world.doctorActor.pose(cam, {
    t,
    facing: -1,
    look: -0.42,
    lookDown: 0.28,
    expr: deadP > 0.5 ? "deadpan" : "skeptical",
    leftArm: "rest",
    rightArm: "hold_prop",
    rightProp: "clipboard",
    light: -2.1,
  });

  // --- Beat 2: Strawberry Freeze -> Radial Ice Shards -> Mush Collapse + 3-Stage Perfusion Circuit ---
  const frostP = ramp(t, BEATS.strawberryFreeze, BEATS.strawberryShatter);
  const shardBurstP = ramp(t, BEATS.strawberryShatter - 0.15, BEATS.strawberryShatter + 0.55);
  const mushP = ramp(t, BEATS.strawberryMushStart, BEATS.strawberryMushEnd);

  const iceScale = Math.max(0.001, shardBurstP * (1 - mushP * 0.96));
  world.iceCluster.scale.setScalar(iceScale);
  world.iceCluster.position.y = 1.15 - 0.14 * mushP;
  world.iceCluster.visible = iceScale > 0.10 && mushP < 0.72;

  const berryScaleY = Math.max(0.06, 1.0 - 0.94 * mushP);
  const berryScaleXZ = 1.0 + 0.36 * mushP * (1 - mushP * 0.4);
  world.strawberry.scale.set(berryScaleXZ, berryScaleY, berryScaleXZ);
  world.strawberry.visible = mushP < 0.88;

  const mushScale = Math.max(0.001, mushP);
  world.strawberryMush.scale.set(mushScale, Math.max(0.001, 0.55 + 0.45 * mushP), mushScale);
  world.strawberryMush.visible = mushP > 0.01;

  for (const bMat of world.berryBodyMats) {
    bMat.color.copy(world.berryBaseColor).lerp(world.berryMushColor, mushP);
    bMat.emissive.copy(world.frostEmitColor);
    bMat.emissiveIntensity = 0.16 * frostP * (1 - mushP);
  }
  world.berryBurst.update(cam, [5.17, 1.18, -1.05], t - BEATS.strawberryShatter, {
    loop: false,
    life: 0.65,
    spread: 0.42,
    rise: 0.45,
    gravity: 2.2,
  });

  // Connected 3-Stage Perfusion & Vitrification Circuit
  const bloodDrainP = ramp(t, BEATS.bloodDrainStart, BEATS.bloodDrainEnd);
  const afPumpP = ramp(t, BEATS.antifreezePumpStart, BEATS.antifreezePumpEnd);
  const vitFillP = ramp(t, BEATS.antifreezePumpStart + 0.15, BEATS.antifreezePumpEnd + 0.10);
  const vitrifyCoolP = ramp(t, BEATS.vitrifyCoolStart, BEATS.vitrifyCoolEnd);

  world.bloodFill.scale.y = Math.max(0.06, 1.0 - 0.92 * bloodDrainP);
  world.antifreezeFill.scale.y = Math.max(0.18, 1.0 - 0.80 * afPumpP);
  world.vitrifiedFill.scale.y = Math.max(0.04, 0.04 + 0.96 * vitFillP);

  // Peristaltic pump spins throughout blood drain & antifreeze perfusion
  const pumpSpinP = ramp(t, BEATS.bloodDrainStart - 0.1, BEATS.bloodDrainStart + 0.2) *
    (1 - ramp(t, BEATS.antifreezePumpEnd, BEATS.antifreezePumpEnd + 0.4));
  world.pumpRotor.rotation.z = -t * 6.5 * (pumpSpinP > 0.02 ? 1 : 0);
  if (t >= BEATS.bloodDrainStart && t < BEATS.antifreezePumpStart + 0.1) {
    world.pumpLedMat.color.set("#ef4444");
    world.pumpLedMat.emissive.set("#ef4444");
    world.pumpLedMat.emissiveIntensity = 0.75;
  } else if (t >= BEATS.antifreezePumpStart + 0.1 && t <= BEATS.antifreezePumpEnd + 0.4) {
    world.pumpLedMat.color.set("#38e8ff");
    world.pumpLedMat.emissive.set("#38e8ff");
    world.pumpLedMat.emissiveIntensity = 0.80;
  } else {
    world.pumpLedMat.color.set("#334155");
    world.pumpLedMat.emissive.set("#000000");
    world.pumpLedMat.emissiveIntensity = 0;
  }

  world.bloodPulse.update(world.bloodCurve, t, t >= BEATS.bloodDrainStart && t <= BEATS.bloodDrainEnd, 1.25);
  world.afPulse.update(world.afCurve, t, t >= BEATS.antifreezePumpStart && t <= BEATS.antifreezePumpEnd + 0.15, 0.75);

  // Morph Vitrification Chamber contents smoothly into clear solid glass at -320°F
  world.vitrifiedMat.color.set("#2ec2eb").lerp(new T.Color("#c6f4ff"), vitrifyCoolP);
  world.vitrifiedMat.emissive.set("#157fa3").lerp(new T.Color("#8ae8ff"), vitrifyCoolP);
  world.vitrifiedMat.emissiveIntensity = 0.22 + 0.12 * vitrifyCoolP;
  world.vitrifiedMat.roughness = T.MathUtils.lerp(0.24, 0.04, vitrifyCoolP);
  world.vitrifiedMat.clearcoat = T.MathUtils.lerp(0.70, 1.0, vitrifyCoolP);
  world.vitrifiedMat.opacity = T.MathUtils.lerp(0.84, 0.72, vitrifyCoolP);

  // Gauge needle sweeps from +70°F (+2.18 rad) down to -320°F (-2.18 rad)
  world.gaugeNeedle.rotation.z = T.MathUtils.lerp(2.18, -2.18, vitrifyCoolP);

  // Continuous single-timeline LabTech position (walks to Bay 3 while camera focuses on CryoGauge 26.2..28.6s)
  const techMoveToBay3 = ramp(t, 26.2, 28.6);
  const techStepStandby = ramp(t, BEATS.flatline + 0.1, BEATS.flatline + 0.9);
  const techX = T.MathUtils.lerp(3.92 - 0.30 * techStepStandby, 11.82, techMoveToBay3);
  const techZ = T.MathUtils.lerp(-0.78, -0.52, techMoveToBay3);
  const valveReach =
    ramp(t, BEATS.refillStart - 0.45, BEATS.refillStart + 0.15) *
    (1 - ramp(t, BEATS.refillEnd, BEATS.refillEnd + 0.65));
  world.valveWheel.rotation.z = -Math.PI * 3.5 * ramp(t, BEATS.refillStart, BEATS.refillEnd);

  world.labTech.pose(cam, {
    at: [techX, 0.0, techZ],
    t,
    facing: techMoveToBay3 > 0.5 ? 1 : -1,
    look: techMoveToBay3 > 0.5 ? 0.62 : -0.72,
    expr: t > BEATS.refillStart ? "determined" : "deadpan",
    leftArm: "rest",
    rightArm: "rest",
    reachWorld:
      valveReach > 0.02
        ? {side: 1, target: [12.10, 1.48, -0.94], amount: valveReach, lockTip: true}
        : undefined,
    light: -2.2,
  });

  // --- Beat 3: Unplugged Industrial Utility Column + Breaker OFF Flip ---
  const plugSwayEnv = ramp(t, 32.6, 33.4) * (1 - ramp(t, 35.0, 35.8));
  world.danglingPlug.rotation.z = 0.08 * Math.sin(t * 3.1) * plugSwayEnv;
  const breakerP = ramp(t, BEATS.breakerFlip - 0.05, BEATS.breakerFlip + 0.07);
  world.breakerToggle.rotation.x = T.MathUtils.lerp(0.0, 1.44, breakerP);
  world.breakerLedMat.color.set("#ffbb66").lerp(new T.Color("#1e2631"), breakerP);
  world.breakerLedMat.emissive.set("#ff9b3d").lerp(new T.Color("#000000"), breakerP);
  world.breakerLedMat.emissiveIntensity = 0.85 * (1 - breakerP);

  // --- Beat 3 & 4: Head-First Lowering & Top-Down Boil-Off ---
  const lowerP = ramp(t, BEATS.lowerStart, BEATS.lowerEnd);
  const cutawayY = T.MathUtils.lerp(3.45, 1.20, lowerP);
  world.cutawayPivot.position.set(10.43, cutawayY, -1.24);
  world.rackFootPlate.position.y = Math.max(1.96, cutawayY + 0.76);

  // Continuous single curve for LN2 liquid height (tank local bottom = 0.32m)
  const preDip = ramp(t, 37.5, 41.0);
  const refillUp = ramp(t, BEATS.refillStart, BEATS.refillEnd);
  const finalDrop = ramp(t, BEATS.boilDropStart, BEATS.boilDropEnd);
  const poolH = 1.94 - 0.14 * preDip + 0.36 * refillUp - 1.20 * finalDrop;
  world.ln2Pool.scale.y = poolH;
  world.ln2Surface.position.y = 0.32 + poolH;

  // Custom GLSL LN2 fluid & simmering meniscus uniforms + rising 3D bubbles
  const boilGain = 0.45 + 0.55 * ramp(t, 37.5, 40.5) * (1 - ramp(t, 54.0, 55.2));
  world.ln2BodyMat.uniforms.uTime.value = t;
  world.ln2BodyMat.uniforms.uBoil.value = boilGain;
  world.ln2SurfaceMat.uniforms.uTime.value = t;
  world.ln2SurfaceMat.uniforms.uBoil.value = boilGain;
  world.ln2Bubbles.update(t, poolH, boilGain);

  // Dynamic thaw glow as feet emerge above sinking liquid (48.0..54.5s)
  const thawExpose = ramp(t, 47.2, 50.8) * (1 - ramp(t, 54.5, 56.5));
  world.topThawGlow.intensity = 0.35 + 3.8 * thawExpose;
  world.bottomCryoGlow.intensity = 1.15 + 0.75 * ramp(t, 49.5, 53.5);

  world.cutawayActor.pose(cam, {
    t,
    yaw: 0,
    showContact: false,
    facing: 0,
    expr: thawExpose > 0.4 ? "nervous" : "deadpan",
    blink: 1,
    leftArm: "rest",
    rightArm: "rest",
    light: -2.2 + Math.PI,
  });

  // Feathered cold cryogenic vapor plumes (heavy curl over collars + clear fade before neuro closeup)
  const surfVaporFade = 1 - ramp(t, 53.8, 54.8);
  const vitVaporGain = ramp(t, 26.2, 26.8) * (1 - ramp(t, 29.4, 30.0));
  const refillVaporGain = ramp(t, 41.1, 41.5) * (1 - ramp(t, 42.9, 43.4));
  world.hookVapor.update(cam, [-0.65, 3.06, -1.85], t, {life: 2.1, spread: 0.48, rise: 0.32, drop: 0.28, maxOpacity: 0.44});
  world.cutawayTopVapor.update(cam, [10.85, 3.08, -1.55], t, {
    life: 2.2,
    spread: 0.58,
    rise: 0.34,
    drop: 0.26,
    maxOpacity: 0.38 + 0.14 * boilGain,
  });
  world.cutawaySurfaceVapor.update(cam, [10.50, 0.34 + poolH, -1.35], t, {
    life: 1.5,
    spread: 0.40,
    rise: 0.22,
    drop: -0.06,
    maxOpacity: 0.40,
    gain: surfVaporFade,
  });
  world.vitrifyVapor.update(cam, [6.89, 1.08, -1.07], t, {
    life: 1.4,
    spread: 0.26,
    rise: 0.12,
    drop: 0.20,
    maxOpacity: 0.36,
    gain: vitVaporGain,
  });
  world.refillVapor.update(cam, [10.95, 3.04, -1.50], t, {
    life: 1.3,
    spread: 0.30,
    rise: 0.18,
    drop: 0.18,
    maxOpacity: 0.40,
    gain: refillVaporGain,
  });

  useRemotionThreeSync(frame, "CryoFacility scene update");

  return (
    <>
      <primitive object={world.root} dispose={null} />
      <EffectComposer multisampling={4}>
        <primitive object={effects.ink} />
        <primitive object={effects.lens.pre} />
        <primitive object={effects.lens.main} />
        <primitive object={effects.bloom} />
        <primitive object={effects.tone} />
        <primitive object={effects.saturation} />
        <primitive object={effects.contrast} />
        <primitive object={effects.vignette} />
      </EffectComposer>
    </>
  );
}

export function UpsideDownCryoPod() {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const assets = usePbrAssets(ASSETS);
  if (!assets) return null;

  return (
    <AbsoluteFill style={{backgroundColor: "#1a2538"}}>
      <ThreeCanvas
        width={width}
        height={height}
        gl={{
          antialias: false,
          stencil: false,
          preserveDrawingBuffer: true,
          powerPreference: "high-performance",
        }}
        camera={{near: 0.05, far: 60, fov: 44}}
        shadows="percentage"
      >
        <CryoFacilityScene assets={assets} frame={frame} fps={fps} />
      </ThreeCanvas>
      <Audio src={staticFile("upside-down-cryo-pod/mix.wav")} />
      <KineticCaptions chunks={CAPTIONS} topPct={70.3} fontSize={80} />
    </AbsoluteFill>
  );
}
