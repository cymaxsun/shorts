// Stylized-3D + Hybrid Ink look-dev & set-dressing layer for Rjukan Sun Mirrors.
// Keeps all real 3D hero models (heliostats, town hall, houses, gondola, helicopter, pram,
// furniture) while replacing photoreal textures/foliage, adding storybook set dressing,
// winter ridge continuity, parting clouds, and sculptural warm-vs-cool lighting.
import * as T from "three";
import {
  addSnowDrift,
  addStylizedBoulder,
  addStylizedPine,
  createStylizedSky,
  markNoInk,
  NOINK,
  noInkFallback,
  stylizeModel,
  stylizedCobblestoneMat,
  stylizedGrassMat,
  stylizedRugMat,
  stylizedSnowMat,
  stylizedWallpaperMat,
  stylizedWoodPlankMat,
  type PbrBundle,
  type SkyPreset,
} from "../../lib/pbr3d";
import {addLightShaft, rbox} from "../../lib/smooth3d";
import {MIRROR_REVEAL, SUN_BREAK, type Location} from "./direction";

export const HYBRID_SKIES: Record<"ridgeDay" | "ridgeWinter" | "valleyDay" | "valleyWinter" | "sunBreak", SkyPreset> = {
  ridgeDay: {
    top: "#1b5cc4",
    mid: "#55a0eb",
    horizon: "#d2e8fb",
    glow: "#ffd39c",
    glowAmount: 0.50,
    clouds: 0.60,
    cloudLit: "#fff7ea",
    cloudShade: "#8fb3de",
  },
  ridgeWinter: {
    top: "#1c54b8",
    mid: "#5c9be3",
    horizon: "#dce9f8",
    glow: "#ffe1a6",
    glowAmount: 0.78,
    clouds: 0.45,
    cloudLit: "#fff8ec",
    cloudShade: "#8ca8d4",
  },
  valleyDay: {
    top: "#2059ad",
    mid: "#669ed8",
    horizon: "#cbe0f5",
    glow: "#ffdfb4",
    glowAmount: 0.34,
    clouds: 0.56,
    cloudLit: "#fff6ea",
    cloudShade: "#85a3cf",
  },
  valleyWinter: {
    top: "#294282",
    mid: "#5674b4",
    horizon: "#c0d0ea",
    glow: "#e6b8d2",
    glowAmount: 0.26,
    clouds: 0.78,
    cloudLit: "#d6dff2",
    cloudShade: "#5a6ea4",
    exposure: 0.97,
  },
  sunBreak: {
    top: "#2158b5",
    mid: "#6ca3e3",
    horizon: "#f2dfce",
    glow: "#ffd494",
    glowAmount: 0.76,
    clouds: 0.48,
    cloudLit: "#fff4e0",
    cloudShade: "#7c98c8",
  },
};

function makeFramedPicture(
  parent: T.Object3D,
  w: number,
  h: number,
  at: [number, number, number],
  draw: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void,
  frameColor = "#4e3020",
) {
  const cw = 384;
  const ch = Math.round((384 * h) / w);
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d")!;
  draw(ctx, cw, ch);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const group = new T.Group();
  group.position.set(at[0], at[1], at[2]);
  const frameMat = new T.MeshStandardMaterial({color: frameColor, roughness: 0.72, envMapIntensity: 0.3});
  rbox(group, [w + 0.12, h + 0.12, 0.06], [0, 0, 0], frameMat, 0.014);
  const art = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({map, roughness: 0.85, envMapIntensity: 0.15}),
  );
  art.position.z = 0.036;
  group.add(art);
  parent.add(group);
  return group;
}

function addWoodenChair(parent: T.Object3D, x: number, z: number, rotY: number, wood: T.Material, cushion: T.Material) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  rbox(g, [0.48, 0.06, 0.46], [0, 0.48, 0], wood, 0.015);
  rbox(g, [0.42, 0.05, 0.40], [0, 0.525, 0], cushion, 0.018);
  for (const dx of [-0.19, 0.19]) {
    for (const dz of [-0.18, 0.18]) {
      rbox(g, [0.055, 0.46, 0.055], [dx, 0.23, dz], wood, 0.01);
    }
    rbox(g, [0.055, 0.52, 0.055], [dx, 0.74, -0.18], wood, 0.01);
  }
  rbox(g, [0.44, 0.11, 0.045], [0, 0.94, -0.18], wood, 0.012);
  rbox(g, [0.40, 0.07, 0.04], [0, 0.76, -0.18], wood, 0.01);
  parent.add(g);
}

function addCurtains(parent: T.Object3D, centerX: number, z: number) {
  const fabric = new T.MeshStandardMaterial({color: "#7b3940", roughness: 0.88, envMapIntensity: 0.2});
  const rodMat = new T.MeshStandardMaterial({color: "#3f2920", roughness: 0.65, metalness: 0.2});
  const tieMat = new T.MeshStandardMaterial({color: "#d9a959", roughness: 0.55, metalness: 0.25});
  rbox(parent, [4.2, 0.065, 0.065], [centerX, 3.60, z], rodMat, 0.02);
  for (const side of [-1, 1]) {
    const px = centerX + side * 1.88;
    for (let f = 0; f < 3; f++) {
      const mesh = new T.Mesh(new T.CylinderGeometry(0.11, 0.14, 2.25, 10), fabric);
      mesh.position.set(px - side * f * 0.15, 2.46, z + (f % 2) * 0.03);
      mesh.scale.set(0.95, 1, 0.55);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
    }
    rbox(parent, [0.42, 0.065, 0.16], [px - side * 0.15, 2.08, z + 0.03], tieMat, 0.02);
  }
}

function addPicketFence(parent: T.Object3D, x1: number, z1: number, x2: number, z2: number, snow: T.Material) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  const g = new T.Group();
  g.position.set(x1, 0, z1);
  g.rotation.y = yaw;
  const paint = new T.MeshStandardMaterial({color: "#dce3ee", roughness: 0.82, envMapIntensity: 0.25});
  const count = Math.max(3, Math.floor(len / 0.32));
  for (let i = 0; i <= count; i++) {
    const z = (i / count) * len;
    rbox(g, [0.055, 0.88, 0.11], [0, 0.44, z], paint, 0.01);
  }
  rbox(g, [0.075, 0.08, len + 0.08], [0, 0.72, len / 2], paint, 0.012);
  rbox(g, [0.075, 0.08, len + 0.08], [0, 0.28, len / 2], paint, 0.012);
  rbox(g, [0.13, 0.07, len + 0.1], [0, 0.90, len / 2], snow, 0.03);
  parent.add(g);
}

/** Stylized fluffy multi-lobe evergreen bush for town planter boxes (replaces hidden photo shrub_01). */
function addStylizedBush(parent: T.Object3D, x: number, y: number, z: number, scale = 1, seed = 1) {
  const g = new T.Group();
  g.position.set(x, y, z);
  const c1 = new T.MeshStandardMaterial({color: seed % 2 ? "#3b7557" : "#447e5c", roughness: 0.88, flatShading: true});
  const c2 = new T.MeshStandardMaterial({color: "#4e8a64", roughness: 0.88, flatShading: true});
  const lobes: [dx: number, dy: number, dz: number, r: number, hi: boolean][] = [
    [0, 0.22, 0, 0.26, true],
    [-0.17, 0.14, 0.08, 0.20, false],
    [0.18, 0.15, -0.06, 0.19, false],
    [0.04, 0.14, 0.16, 0.18, true],
    [-0.08, 0.16, -0.15, 0.19, false],
  ];
  for (const [dx, dy, dz, r, hi] of lobes) {
    const m = new T.Mesh(new T.IcosahedronGeometry(r * scale, 1), hi ? c2 : c1);
    m.position.set(dx * scale, dy * scale, dz * scale);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
  parent.add(g);
  return g;
}

/** Soft additive 4-point solar starburst sprite texture for "The mirrors caught the sun". */
function starburstTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  // Warm golden radial core
  const rad = ctx.createRadialGradient(128, 128, 4, 128, 128, 118);
  rad.addColorStop(0.0, "rgba(255, 255, 240, 1.0)");
  rad.addColorStop(0.18, "rgba(255, 236, 170, 0.88)");
  rad.addColorStop(0.45, "rgba(255, 200, 96, 0.28)");
  rad.addColorStop(1.0, "rgba(255, 185, 70, 0.0)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 256, 256);
  // Crisp 4-point diamond flare rays
  for (const angle of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(angle);
    const len = angle === 0 || angle === Math.PI / 2 ? 124 : 72;
    const wid = angle === 0 || angle === Math.PI / 2 ? 11 : 6;
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, "rgba(255, 235, 175, 0)");
    g.addColorStop(0.5, "rgba(255, 252, 228, 0.92)");
    g.addColorStop(1, "rgba(255, 235, 175, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, len, wid, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/** Soft, painterly multi-puff cloud sprite texture (avoids glossy capsule look at 0:44). */
function paintedCloudTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  // Soft cool underside puffs
  const underPuffs: [x: number, y: number, rx: number, ry: number][] = [
    [135, 165, 86, 52],
    [245, 172, 110, 56],
    [358, 166, 94, 50],
  ];
  for (const [x, y, rx, ry] of underPuffs) {
    const g = ctx.createRadialGradient(x, y, 8, x, y, rx);
    g.addColorStop(0, "rgba(176, 194, 224, 0.94)");
    g.addColorStop(0.68, "rgba(186, 203, 232, 0.78)");
    g.addColorStop(1, "rgba(186, 203, 232, 0.0)");
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Fluffy sunlit cream-white top puffs
  const topPuffs: [x: number, y: number, rx: number, ry: number][] = [
    [118, 138, 76, 54],
    [192, 106, 94, 68],
    [282, 98, 102, 72],
    [368, 128, 82, 58],
    [240, 136, 106, 56],
  ];
  for (const [x, y, rx, ry] of topPuffs) {
    const g = ctx.createRadialGradient(x, y - 14, 10, x, y, rx);
    g.addColorStop(0, "rgba(255, 252, 244, 0.98)");
    g.addColorStop(0.62, "rgba(238, 244, 252, 0.88)");
    g.addColorStop(1, "rgba(232, 240, 252, 0.0)");
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/** Painterly parting winter clouds + radiant sunbreak beams for "Then, the clouds parted" (0:43-0:45). */
function addPartingClouds(root: T.Group): (t: number) => void {
  const group = new T.Group();
  group.visible = false;
  root.add(group);

  const cloudTex = paintedCloudTexture();
  const makeBank = (side: -1 | 1, zOff: number, yOff: number, w: number, h: number, tint: string) => {
    const mat = new T.MeshBasicMaterial({
      map: cloudTex,
      color: tint,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const plane = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    plane.position.set(side * (w * 0.24), 24.8 + yOff, -25 + zOff);
    plane.lookAt(-3.5, 2.5, 6.6);
    markNoInk(plane);
    group.add(plane);
    return {mesh: plane, side, baseX: side * (w * 0.24)};
  };

  const banks = [
    makeBank(-1, 0, -0.4, 22, 11.5, "#f0f4fc"),
    makeBank(1, -0.8, 0.3, 23, 12.0, "#eef3fc"),
    makeBank(-1, -4.5, 3.8, 26, 13.0, "#e1e9f8"),
    makeBank(1, -5.0, 4.0, 26, 13.0, "#e1e9f8"),
  ];

  const sunOrb = new T.Mesh(
    new T.PlaneGeometry(15.5, 15.5),
    new T.MeshBasicMaterial({
      map: starburstTexture(),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  sunOrb.position.set(1.2, 26.2, -33.5);
  sunOrb.lookAt(-3.5, 2.5, 6.6);
  markNoInk(sunOrb);
  group.add(sunOrb);

  const shafts = [
    addLightShaft(group, {from: [1.2, 26.2, -33.0], to: [-3.2, 7.5, -18.5], rTop: 1.5, rBot: 5.4, color: "#ffe3a3", opacity: 0}),
    addLightShaft(group, {from: [1.2, 26.2, -33.0], to: [4.8, 7.2, -18.5], rTop: 1.3, rBot: 4.9, color: "#ffd88a", opacity: 0}),
  ];

  return (t: number) => {
    const active = t >= 42.2 && t <= 45.4;
    group.visible = active;
    if (!active) return;
    const part = T.MathUtils.smoothstep(t, SUN_BREAK - 0.95, SUN_BREAK + 0.45);
    const rays = T.MathUtils.smoothstep(t, SUN_BREAK - 0.42, SUN_BREAK + 0.35);
    for (const b of banks) {
      b.mesh.position.x = b.baseX + b.side * (part * 10.5);
    }
    (sunOrb.material as T.MeshBasicMaterial).opacity = rays * 0.96;
    shafts.forEach((s, i) => {
      const mat = s.material as T.ShaderMaterial;
      mat.uniforms.uOp.value = rays * (i === 0 ? 0.18 : 0.14);
    });
  };
}

/** Bright stylized alpine panorama for the ridge mirrors' CubeCamera reflection (supports autumn OR winter snow!). */
export function buildStylizedReflectionLandscape(winter = false) {
  const root = new T.Group();
  const sky = createStylizedSky({radius: 420, glowDir: [-0.28, 0.34, 0.88]});
  const cam = new T.PerspectiveCamera();
  cam.position.set(0, 3.8, 1.1);
  sky.update(cam, 0, {
    top: winter ? "#1c54bd" : "#1c60cc",
    mid: winter ? "#5fa2ec" : "#54a0eb",
    horizon: winter ? "#dcebfa" : "#c2e2fb",
    glow: "#ffe4b5",
    glowAmount: winter ? 0.82 : 0.62,
    clouds: winter ? 0.52 : 0.72,
    cloudLit: "#ffffff",
    cloudShade: "#86b0e0",
  });
  root.add(sky.mesh);

  const makeRidgeRange = (z: number, hScale: number, color: string, snowColor: string, seed: number, snowStart: number) => {
    const geo = new T.PlaneGeometry(280, 56, 36, 12);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const cRock = new T.Color(color);
    const cSnow = new T.Color(snowColor);
    const tmp = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const normY = (y + 28) / 56;
      const crest =
        (0.55 +
          0.26 * Math.sin(x * 0.032 + seed) +
          0.16 * Math.cos(x * 0.068 - seed * 1.4) +
          0.09 * Math.sin(x * 0.115 + seed * 0.7)) *
        hScale;
      const worldY = normY * crest - 8;
      pos.setXYZ(i, x, worldY, Math.sin(x * 0.04 + seed) * 6);
      const snowMix = T.MathUtils.smoothstep(normY, snowStart, snowStart + 0.22);
      tmp.copy(cRock).lerp(cSnow, snowMix).toArray(cols, i * 3);
    }
    geo.computeVertexNormals();
    geo.setAttribute("color", new T.BufferAttribute(cols, 3));
    const mat = new T.MeshStandardMaterial({vertexColors: true, roughness: 0.9, flatShading: true, side: T.DoubleSide});
    const m = new T.Mesh(geo, mat);
    m.position.set(0, 0, z);
    root.add(m);
  };

  if (winter) {
    makeRidgeRange(155, 58, "#93b2d9", "#f6faff", 1.1, 0.25);
    makeRidgeRange(112, 36, "#7d9fc9", "#eef5ff", 2.7, 0.22);
    makeRidgeRange(74, 20, "#6d8fb8", "#e5effc", 4.2, 0.18);
  } else {
    makeRidgeRange(155, 58, "#7da3cf", "#f3f8ff", 1.1, 0.68);
    makeRidgeRange(112, 36, "#5c84b0", "#e6f1fc", 2.7, 0.68);
    makeRidgeRange(74, 20, "#4c7d68", "#7aa67f", 4.2, 0.74);
  }

  const nearGround = new T.Mesh(
    new T.PlaneGeometry(80, 64),
    winter ? stylizedSnowMat({key: "refl_snow", repeat: [6, 5]}) : stylizedGrassMat({key: "refl_ridge", repeat: [6, 5]}),
  );
  nearGround.rotation.x = -Math.PI / 2;
  nearGround.position.set(0, -0.35, 22);
  root.add(nearGround);

  for (const [x, z, h] of [[-5.6, 17, 5.4], [-9.2, 22, 6.8], [5.8, 18, 5.6], [9.4, 24, 6.9]]) {
    addStylizedPine(root, {at: [x, -0.35, z], height: h, color: "#2d604e", snowCap: true, castShadow: false});
  }

  const cloudMat = new T.MeshBasicMaterial({color: "#ffffff"});
  const cloudShade = new T.MeshBasicMaterial({color: "#d4e6f8"});
  for (const [cx, cy, cz, s] of [[-26, 48, 130, 1.05], [14, 58, 145, 1.25], [28, 38, 125, 0.85]]) {
    const cg = new T.Group();
    cg.position.set(cx, cy, cz);
    for (const [dx, dy, r] of [[-7, 0, 5.5], [0, 2.8, 7.5], [7.5, 0.4, 6.0], [-1.5, -1.8, 5.2]]) {
      const puff = new T.Mesh(new T.SphereGeometry(r * s, 12, 10), dy < 0 ? cloudShade : cloudMat);
      puff.position.set(dx * s, dy * s, 0);
      puff.scale.set(1.25, 0.72, 0.6);
      cg.add(puff);
    }
    root.add(cg);
  }

  const hemi = new T.HemisphereLight("#d4ebff", winter ? "#a6bfe0" : "#6f9864", 1.28);
  const sun = new T.DirectionalLight("#ffe6ba", 2.7);
  sun.position.set(-28, 42, 40);
  root.add(hemi, sun);
  return root;
}

/** Replace the helicopter's smudgy AI diffuse map with a razor-sharp object-space alpine livery + clean glossy windows. */
function makeHelicopterMaterial() {
  const mat = new T.MeshStandardMaterial({
    name: "Helicopter livery",
    color: "#ffffff",
    roughness: 0.44,
    metalness: 0.12,
    envMapIntensity: 0.35,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vHeliPos;
        varying vec3 vHeliNorm;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vHeliPos = position;
        vHeliNorm = normalize(normal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vHeliPos;
        varying vec3 vHeliNorm;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 p = vHeliPos;
        vec3 n = normalize(vHeliNorm);
        // Proper linear-space colors (sRGB^2.2) so hues stay rich & punchy under ACES Filmic!
        vec3 bodyCol = vec3(0.88, 0.46, 0.032);        // rich alpine rescue yellow-gold
        vec3 stripeCol = vec3(0.48, 0.024, 0.022);     // bold crimson rescue stripe
        vec3 darkMetal = vec3(0.032, 0.040, 0.052);    // crisp gunmetal skids & rotor
        // Bold crimson-red rescue stripe along lower cabin beltline & tail boom
        float cabinBelt = smoothstep(-0.185, -0.175, p.y) * (1.0 - smoothstep(-0.115, -0.105, p.y))
          * smoothstep(-0.20, -0.16, p.z) * (1.0 - smoothstep(0.62, 0.66, p.z));
        float boomBelt = smoothstep(0.065, 0.075, p.y) * (1.0 - smoothstep(0.115, 0.125, p.y))
          * smoothstep(-0.68, -0.64, p.z) * (1.0 - smoothstep(-0.18, -0.14, p.z));
        vec3 paint = mix(bodyCol, stripeCol, clamp(cabinBelt + boomBelt, 0.0, 1.0));
        // Dark gunmetal skids (strictly below fuselage belly) & rotor mast/blades
        float isSkid = 1.0 - smoothstep(-0.375, -0.355, p.y);
        float isRotor = smoothstep(0.36, 0.38, p.y);
        paint = mix(paint, darkMetal, clamp(isSkid + isRotor, 0.0, 1.0));

        // Razor-sharp cockpit windshield + side pilot window + rear cabin window (tucked cleanly inside roof/pillar lines!)
        float ax = abs(p.x);
        // Front curved windshield
        vec2 wfP = vec2((p.z - 0.62) / 0.19, (p.y - 0.055) / 0.145);
        float frontWin = (1.0 - smoothstep(0.86, 0.94, length(max(abs(wfP) - vec2(0.32, 0.28), 0.0)) + 0.50))
          * smoothstep(0.14, 0.32, n.z) * (1.0 - smoothstep(0.21, 0.26, ax));
        // Side pilot door window
        vec2 spP = vec2((p.z - 0.37) / 0.13, (p.y - 0.055) / 0.095);
        float sidePilot = (1.0 - smoothstep(0.70, 0.78, length(max(abs(spP) - vec2(0.42, 0.36), 0.0)) + 0.42))
          * smoothstep(0.45, 0.68, abs(n.x)) * smoothstep(0.16, 0.22, ax);
        // Rear side passenger window
        vec2 srP = vec2((p.z - 0.10) / 0.10, (p.y - 0.055) / 0.088);
        float sideRear = (1.0 - smoothstep(0.70, 0.78, length(max(abs(srP) - vec2(0.38, 0.34), 0.0)) + 0.42))
          * smoothstep(0.55, 0.75, abs(n.x)) * smoothstep(0.16, 0.22, ax);

        float winMask = clamp(max(frontWin, max(sidePilot, sideRear)), 0.0, 1.0);
        // Crisp dark charcoal window gasket border
        float winRim = clamp(
          smoothstep(0.08, 0.38, winMask) * (1.0 - smoothstep(0.68, 0.94, winMask)),
          0.0, 1.0
        );
        // Deep glossy navy-tinted cockpit glass + crisp diagonal sky reflection streak
        float glint = smoothstep(0.075, 0.0, abs((p.z * 1.15 - p.y * 1.35) - 0.34)) * 0.42
          + smoothstep(0.04, 0.0, abs((p.z * 1.15 - p.y * 1.35) - 0.16)) * 0.24;
        vec3 glassCol = vec3(0.018, 0.036, 0.072) + vec3(0.24, 0.44, 0.72) * glint;

        paint = mix(paint, vec3(0.015, 0.018, 0.025), winRim);
        diffuseColor.rgb = mix(paint, glassCol, smoothstep(0.45, 0.72, winMask));`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        // Keep windows sleek & glossy while painted hull stays crisp satin
        float axR = abs(vHeliPos.x);
        float isWinRough = smoothstep(-0.02, 0.02, vHeliPos.y) * (1.0 - smoothstep(0.19, 0.23, vHeliPos.y))
          * smoothstep(-0.02, 0.04, vHeliPos.z) * (1.0 - smoothstep(0.75, 0.80, vHeliPos.z))
          * max(smoothstep(0.25, 0.45, vHeliNorm.z), smoothstep(0.55, 0.75, abs(vHeliNorm.x)) * smoothstep(0.16, 0.22, axR));
        roughnessFactor = mix(0.42, 0.14, isWinRough);`,
      );
  };
  mat.customProgramCacheKey = () => "rjukan-heli-livery-v1";
  return mat;
}
export type HybridStyleResult = {
  tick?: (t: number) => void;
  yard?: T.MeshStandardMaterial;
};

/**
 * Transform a built Rjukan scene into the Stylized-3D + Hybrid Ink look.
 * For `town`, call this BEFORE `addTownWeather` so the advancing shadow line and
 * winter snow accumulation work natively on the stylized surfaces!
 */
export function applyHybridStyle(root: T.Group, _assets: PbrBundle, location: Location): HybridStyleResult {
  const toHide: T.Object3D[] = [];
  root.traverse((obj) => {
    const n = (obj.name || "").toLowerCase();
    if (
      n.includes("boulder") ||
      n.includes("shrub") ||
      n.includes("pine_tree") ||
      n.includes("tree_small")
    ) {
      toHide.push(obj);
    }
    if (obj instanceof T.InstancedMesh && location === "ridge") {
      const geo = obj.geometry;
      if (geo && geo.attributes.position && geo.attributes.position.count < 120) {
        toHide.push(obj);
      }
    }
  });
  for (const obj of toHide) obj.visible = false;

  const grassMat = stylizedGrassMat({key: "rjukan_ridge", repeat: [5, 4]});
  const woodFloorMat = stylizedWoodPlankMat({
    key: "rjukan_floor",
    palette: ["#be8452", "#b37846", "#c68d5b", "#ab7140"],
    seamColor: "#4a2c1c",
    repeat: [4.5, 4.8],
    roughness: 0.76,
    planks: 8,
  });
  const woodTableMat = stylizedWoodPlankMat({
    key: "rjukan_table",
    palette: ["#a96e3f", "#9e6336", "#b27646"],
    seamColor: "#422515",
    repeat: [1.5, 1.0],
    roughness: 0.70,
    planks: 6,
  });
  const tableLegMat = new T.MeshStandardMaterial({color: "#9a633a", roughness: 0.72, envMapIntensity: 0.28});
  // Refined lower-saturation Nordic slate-periwinkle cobblestones (no electric-blue pop)
  const cobbleMat = stylizedCobblestoneMat({
    key: "rjukan_plaza_v3",
    palette: ["#9aa6b8", "#a4afc1", "#919eb2", "#adb7c8", "#97a3b6"],
    grout: "#727f94",
    snowDusting: 0.62,
    repeat: [14.5, 11.5],
    roughness: 0.88,
  });
  const snowMat = stylizedSnowMat({
    key: "rjukan_snow",
    baseColor: "#dce6f5",
    driftColor: "#b8cae3",
    highlightColor: "#f5f9ff",
    repeat: [9, 7],
  });
  const valleyGrassMat = stylizedGrassMat({
    key: "rjukan_valley_yard",
    baseColor: "#7ca260",
    lightStroke: "#97bc75",
    darkStroke: "#5c7f4b",
    repeat: [28, 18],
  });

  let tick: ((t: number) => void) | undefined;
  let yardOut: T.MeshStandardMaterial | undefined;

  if (location === "ridge") {
    const heliMat = makeHelicopterMaterial();
    // Apply clean object-space livery onto helicopter hull & rotor blades (eliminates smudgy AI window texture!)
    root.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      const isHeliHull = obj.name === "Mesh" || (obj.parent && obj.parent.name === "Mesh");
      if (isHeliHull && !(obj.geometry instanceof T.RingGeometry)) {
        obj.material = heliMat;
      }
    });

    // Preserve heliostat's sculpted dual-tone gold/steel materials & helicopter's clean procedural livery!
    stylizeModel(root, {
      normalFactor: 0.14,
      blurAlbedo: 1.4,
      saturate: 1.14,
      brightness: 1.03,
      envMapIntensity: 0.72,
      skipNames: [
        "Silvered glass",
        "Antique gold",
        "Gold ornament",
        "Galvanized steel",
        "Painted motor housing",
        "Concrete foot",
        "Stone foundation",
        "Helicopter livery",
      ],
    });

    let ridgeGroundMesh: T.Mesh | null = null;
    const ridgeAutumnMat = grassMat.clone();
    const ridgeWinterMat = stylizedSnowMat({
      key: "rjukan_ridge_winter_v2",
      baseColor: "#c5d6ee",
      driftColor: "#9eb8dc",
      highlightColor: "#e6f0fc",
      repeat: [6, 5],
    });

    root.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      const geo = obj.geometry;
      if (geo instanceof T.PlaneGeometry && geo.parameters.width >= 50) {
        ridgeAutumnMat.vertexColors = Boolean(geo.attributes.color);
        obj.material = ridgeAutumnMat;
        obj.layers.set(NOINK);
        ridgeGroundMesh = obj;
      }
      if (obj.position.z < -40 || (obj.parent && obj.parent.position.z < -40)) {
        markNoInk(obj);
      }
    });

    const ridgePines: [x: number, y: number, z: number, h: number, snow: boolean][] = [
      [-9.2, -0.1, -3.5, 6.2, true],
      [-10.6, -0.2, -4.4, 4.9, true],
      [-6.8, -0.6, -5.8, 5.4, true],
      [9.4, -0.05, -3.6, 5.9, true],
      [11.2, -0.2, -4.6, 4.6, true],
      [6.9, -0.5, -5.5, 5.1, true],
      [-3.2, -1.3, -7.2, 4.8, true],
      [2.8, -1.2, -7.0, 5.0, true],
    ];
    for (const [x, y, z, h, snow] of ridgePines) {
      addStylizedPine(root, {at: [x, y, z], height: h, snowCap: snow, color: "#346a52", rotY: x * 0.7});
    }
    const ridgeRocks: [x: number, y: number, z: number, r: number, seed: number][] = [
      [-4.1, 0.0, 5.2, 0.72, 1],
      [3.35, 0.0, 6.1, 0.56, 2],
      [-7.4, 0.1, 6.6, 0.92, 3],
      [8.6, 0.05, 5.9, 0.84, 4],
      [-6.5, 0.0, 2.1, 0.45, 5],
      [8.4, 0.0, 2.8, 0.55, 6],
    ];
    for (const [x, y, z, r, seed] of ridgeRocks) {
      addStylizedBoulder(root, {at: [x, y, z], radius: r, color: "#7f8fa6", snowTop: true, seed});
    }

    // Dramatic golden volumetric bounce beams + 4-point starburst flares for "The mirrors caught the sun" (0:45-0:46)!
    const flareTex = starburstTexture();
    const mirrorSpots: [x: number, y: number, z: number, tx: number, tz: number][] = [
      [-5.10, 4.35, -1.42, -3.0, 14.0],
      [0.25, 4.35, 0.38, 1.5, 16.5],
      [5.39, 4.35, -1.08, 6.4, 14.5],
    ];
    const bounceBeams = mirrorSpots.map(([mx, my, mz, tx, tz]) =>
      addLightShaft(root, {
        from: [mx, my, mz],
        to: [tx, -0.5, tz],
        rTop: 1.05,
        rBot: 3.1,
        color: "#ffbe42",
        opacity: 0,
      }),
    );
    const flareSprites = mirrorSpots.map(([mx, my, mz]) => {
      const m = new T.Mesh(
        new T.PlaneGeometry(3.8, 3.8),
        new T.MeshBasicMaterial({
          map: flareTex,
          color: "#ffe08c",
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      m.position.set(mx + 0.18, my + 0.35, mz + 0.72);
      m.lookAt(6.2, 4.5, 21.0);
      markNoInk(m);
      root.add(m);
      return m;
    });

    // Sculptural 3/4 raking sunlight + restrained cool ambient + crisp alpine rim light
    root.traverse((obj) => {
      if (obj instanceof T.HemisphereLight) {
        obj.color.set("#9ec7f7");
        obj.groundColor.set("#364954");
        obj.intensity = 0.40;
      } else if (obj instanceof T.DirectionalLight && obj.castShadow) {
        obj.color.set("#ffdfa8");
        obj.intensity = 3.25;
        obj.position.set(-28, 21, 12);
        obj.shadow.mapSize.set(2048, 2048);
        obj.shadow.bias = -0.0004;
        obj.shadow.normalBias = 0.012;
      } else if (obj instanceof T.DirectionalLight && !obj.castShadow) {
        obj.color.set("#8bc0ff");
        obj.intensity = 0.92;
        obj.position.set(19, 15, -12);
      }
    });

    tick = (t: number) => {
      const isWinter = t > 25;
      if (ridgeGroundMesh) {
        const want = isWinter ? ridgeWinterMat : ridgeAutumnMat;
        if (ridgeGroundMesh.material !== want) {
          ridgeGroundMesh.material = want;
        }
      }
      mirrorSpots.forEach((_, i) => {
        const start = MIRROR_REVEAL + 0.12 + i * 0.16;
        const catchK = isWinter ? T.MathUtils.smoothstep(t, start, start + 0.55) : 0;
        const pulse = catchK * (0.68 + 0.32 * Math.exp(-Math.pow((t - (start + 0.48)) / 0.28, 2)));
        const beamMat = bounceBeams[i].material as T.ShaderMaterial;
        bounceBeams[i].visible = catchK > 0.01;
        beamMat.uniforms.uOp.value = catchK * 0.13;
        const flare = flareSprites[i];
        flare.visible = catchK > 0.01;
        (flare.material as T.MeshBasicMaterial).opacity = Math.min(0.82, pulse * 0.78);
        const s = 0.65 + 0.45 * pulse;
        flare.scale.set(s, s, 1);
      });
    };
  }

  if (location === "plans" || location === "petition") {
    stylizeModel(root, {
      normalFactor: 0.14,
      blurAlbedo: 1.5,
      saturate: 1.12,
      brightness: 1.04,
      envMapIntensity: 0.45,
    });

    root.traverse((obj) => {
      if (obj instanceof T.PointLight) {
        obj.color.set("#ffd49b");
        obj.intensity = 19;
        obj.distance = 12;
      } else if (obj instanceof T.DirectionalLight && !obj.castShadow && obj.position.z < -4) {
        obj.color.set("#8bbaff");
        obj.intensity = 1.45;
      } else if (obj instanceof T.HemisphereLight) {
        obj.color.set("#a9c4eb");
        obj.groundColor.set("#634c46");
        obj.intensity = 0.56;
      }
      if (!(obj instanceof T.Mesh)) return;
      const geo = obj.geometry;
      if (geo instanceof T.PlaneGeometry && Math.abs(geo.parameters.width - 11.7) < 0.5) {
        obj.material = woodFloorMat;
        obj.layers.set(NOINK);
      }
      const isTransparent = !Array.isArray(obj.material) && obj.material.transparent;
      if (
        !isTransparent &&
        geo instanceof T.PlaneGeometry &&
        (Math.abs(obj.position.z + 5.41) < 0.08 || Math.abs(Math.abs(obj.position.x) - 5.88) < 0.15) &&
        geo.parameters.height < 5
      ) {
        const isLowerStrip = obj.position.y < 1.1 && geo.parameters.height < 1.8;
        const wMat = isLowerStrip
          ? stylizedWallpaperMat({
              key: "rjukan_hall_low",
              wallColor: "#8ea8ab",
              stripeColor: "#809ba0",
              motifColor: "#698489",
              wainscotColor: "#6d4d3a",
              wainscotRatio: 0.96,
              repeat: [Math.max(1, geo.parameters.width / 2.8), 1],
            })
          : stylizedWallpaperMat({
              key: "rjukan_hall_up",
              wallColor: "#8ea8ab",
              stripeColor: "#809ba0",
              motifColor: "#698489",
              wainscotColor: "#6d4d3a",
              wainscotRatio: geo.parameters.height > 3.5 ? 0.34 : 0.0,
              repeat: [Math.max(1, geo.parameters.width / 3.0), 1],
            });
        obj.material = wMat;
      }
      if (Math.abs(obj.position.x) < 1.3 && Math.abs(obj.position.z) < 0.7 && obj.position.y > 0.3 && obj.position.y < 0.92) {
        const box = new T.Box3().setFromObject(obj);
        const sz = new T.Vector3();
        box.getSize(sz);
        if (sz.x > 2.0) {
          obj.material = woodTableMat;
        } else if (sz.y > 0.65 && sz.x < 0.2) {
          obj.material = tableLegMat;
        }
      }
      if (geo instanceof T.PlaneGeometry && geo.parameters.width > 100) {
        obj.material = snowMat;
        obj.layers.set(NOINK);
      }
      if (obj.position.z < -8) {
        markNoInk(obj);
      }
    });

    const rug = new T.Mesh(
      new T.PlaneGeometry(4.2, 3.1),
      stylizedRugMat(["#6f383b", "#c5a779", "#486070", "#9e6b4a"]),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.05, 0.025, 0.15);
    rug.receiveShadow = true;
    rug.layers.set(NOINK);
    root.add(rug);

    addCurtains(root, -2.03, -5.18);
    addCurtains(root, 2.03, -5.18);

    makeFramedPicture(root, 1.15, 0.85, [-4.86, 2.52, -5.33], (ctx, w, h) => {
      ctx.fillStyle = "#efe3c8";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#8cb592";
      ctx.fillRect(14, 14, w - 28, h - 28);
      ctx.strokeStyle = "#5b89c4";
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(14, h * 0.62);
      ctx.bezierCurveTo(w * 0.35, h * 0.48, w * 0.65, h * 0.72, w - 14, h * 0.56);
      ctx.stroke();
      ctx.fillStyle = "#6c7f99";
      for (const [mx, my, mw, mh] of [[75, 118, 86, 66], [190, 108, 104, 78], [295, 120, 80, 62]]) {
        ctx.beginPath();
        ctx.moveTo(mx - mw / 2, my);
        ctx.lineTo(mx, my - mh);
        ctx.lineTo(mx + mw / 2, my);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#f2f7ff";
        ctx.beginPath();
        ctx.moveTo(mx - mw * 0.2, my - mh * 0.6);
        ctx.lineTo(mx, my - mh);
        ctx.lineTo(mx + mw * 0.2, my - mh * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#6c7f99";
      }
      ctx.fillStyle = "#3a2b22";
      ctx.font = "bold 24px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("RJUKAN VALLEY", w / 2, h - 26);
    });

    makeFramedPicture(root, 1.05, 1.25, [4.86, 2.52, -5.33], (ctx, w, h) => {
      ctx.fillStyle = "#f4ead4";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#7c583a";
      ctx.lineWidth = 6;
      ctx.strokeRect(18, 18, w - 36, h - 36);
      ctx.fillStyle = "#e6a73c";
      ctx.beginPath();
      ctx.arc(w / 2, 108, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3c2d23";
      ctx.font = "bold 28px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("TOWN COUNCIL", w / 2, 195);
      ctx.fillStyle = "#7a6a5a";
      for (let i = 0; i < 6; i++) ctx.fillRect(62, 235 + i * 28, w - 124, 9);
    });

    const cushionMat = new T.MeshStandardMaterial({color: "#8c3b3d", roughness: 0.85});
    addWoodenChair(root, -0.35, -1.08, 0.14, woodTableMat, cushionMat);
    addWoodenChair(root, 0.58, -1.12, -0.22, woodTableMat, cushionMat);
  }

  if (location === "town") {
    const cozyHousePalette = ["#d47c67", "#5a9a9e", "#d6a95b", "#779e7c", "#9b87b3", "#c98b6b"];
    let houseIdx = 0;

    stylizeModel(root, {
      normalFactor: 0.14,
      blurAlbedo: 1.4,
      saturate: 1.16,
      brightness: 1.04,
      envMapIntensity: 0.52,
      onMaterial: (mat) => {
        if (mat.name === "windows_town-hall" || mat.name === "lamp_warm") {
          mat.color.set("#ffdf9a");
          mat.emissive = new T.Color("#ffad47");
          mat.emissiveIntensity = 1.15;
          mat.roughness = 0.25;
        } else if (mat.name === "clock_face") {
          mat.emissive = new T.Color("#ffe7b8");
          mat.emissiveIntensity = 0.28;
        } else if (mat.name === "ashlar_town-hall" || mat.name === "trim_town-hall") {
          mat.color.set("#d8d3c8");
        } else if (mat.name === "village-house_0") {
          mat.color.set(cozyHousePalette[houseIdx++ % cozyHousePalette.length]);
        } else if (mat.name === "old-pram_hood_pbr") {
          // Hide torn vintage pram hood mesh (we mount a crisp clean canopy in world.ts)
          mat.visible = false;
        }
      },
    });

    valleyGrassMat.vertexColors = true;
    yardOut = valleyGrassMat;

    root.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      if (obj.material instanceof T.ShaderMaterial) return;
      const geo = obj.geometry;
      if (geo instanceof T.PlaneGeometry && Math.abs(geo.parameters.width - 35) < 1 && Math.abs(geo.parameters.height - 27) < 1) {
        obj.material = cobbleMat;
        obj.layers.set(NOINK);
        return;
      }
      if (geo instanceof T.PlaneGeometry && geo.parameters.width > 200) {
        obj.material = valleyGrassMat;
        obj.layers.set(NOINK);
        return;
      }
      if (geo instanceof T.PlaneGeometry && geo.parameters.width > 1.5 && obj.rotation.x < -1.2 && obj.position.y < 0.05) {
        const w = geo.parameters.width;
        const h = geo.parameters.height;
        const stripMat = cobbleMat.clone();
        if (stripMat.map) {
          stripMat.map = stripMat.map.clone();
          stripMat.map.repeat.set(Math.max(1, w * 0.42), Math.max(1, h * 0.42));
          stripMat.map.needsUpdate = true;
        }
        obj.material = stripMat;
        obj.layers.set(NOINK);
      }
      if (obj.position.z < -36 || obj.position.x < -62 || obj.position.x > 55) {
        markNoInk(obj);
      }
    });

    // Add clean stone curbs bordering the main road edges so roads never slice raw 90° into lawns (0:03-0:05)
    const curbMat = new T.MeshStandardMaterial({color: "#b7c1d1", roughness: 0.86, envMapIntensity: 0.25});
    rbox(root, [55.6, 0.14, 0.24], [-45.25, 0.07, 3.46], curbMat, 0.02);
    rbox(root, [55.6, 0.14, 0.24], [-45.25, 0.07, 14.80], curbMat, 0.02);
    rbox(root, [118.0, 0.14, 0.24], [0, 0.07, -15.65], curbMat, 0.02);
    rbox(root, [118.0, 0.14, 0.24], [0, 0.07, -20.75], curbMat, 0.02);

    // Populate the planter boxes with cute stylized evergreen bushes (fixes bare brown blocks at 0:06 & 0:10!)
    const planterCoords: [number, number][] = [
      [-34, 3.5], [-26.8, 3.95], [-18.8, 5.1], [-15.4, 11.4],
      [-9.8, -9.3], [9.2, -8.5], [17.4, 6.1], [23.6, 9.1], [11.95, 13.8],
    ];
    planterCoords.forEach(([px, pz], idx) => {
      addStylizedBush(root, px, 0.42, pz, 1.05 + (idx % 3) * 0.12, idx + 1);
    });

    const squarePines: [x: number, z: number, h: number, snow: boolean][] = [
      [-10.6, -13.4, 5.2, true],
      [11.8, -11.9, 5.4, true],
      [-13.2, 2.8, 4.8, true],
      [15.6, -5.2, 5.1, true],
      [-17.4, -10.5, 4.9, true],
      [19.5, -16.5, 5.8, true],
      [-23.0, -17.0, 5.5, true],
      [-14.5, -24.0, 6.0, true],
      [14.2, -23.5, 5.9, true],
      [-6.5, -26.5, 5.2, true],
      [7.2, -26.0, 5.4, true],
      [-33.4, 5.0, 4.4, false],
      [-19.2, 16.0, 4.3, false],
      [-10.9, 16.0, 4.9, false],
      [14.1, 13.6, 5.2, true],
    ];
    const snowCapMeshes: T.Mesh[] = [];
    for (const [x, z, h, snow] of squarePines) {
      const tree = addStylizedPine(root, {at: [x, 0, z], height: h, snowCap: snow, color: "#2d6054", rotY: x * 0.4});
      tree.traverse((c) => {
        if (c instanceof T.Mesh && c.material instanceof T.MeshStandardMaterial && c.material.color.getHexString() === "e5eefc") {
          snowCapMeshes.push(c);
        }
      });
    }

    const winterDrifts = new T.Group();
    const drifts: [x: number, z: number, sx: number, sy: number, sz: number, ry: number][] = [
      [-11.8, -11.4, 5.2, 0.55, 2.6, 0.15],
      [11.5, -11.2, 5.4, 0.52, 2.5, -0.12],
      [-15.2, -5.4, 4.8, 0.48, 2.8, 0.4],
      [15.4, -7.2, 4.6, 0.46, 2.4, -0.35],
      [-8.8, -14.8, 4.2, 0.42, 2.2, 0.08],
      [9.1, -14.5, 4.4, 0.44, 2.1, -0.1],
      [-7.2, 3.2, 3.6, 0.34, 1.8, 0.25],
      [7.8, 2.5, 3.8, 0.36, 1.9, -0.22],
    ];
    for (const [x, z, sx, sy, sz, ry] of drifts) {
      addSnowDrift(winterDrifts, {at: [x, 0.02, z], size: [sx, sy, sz], rotY: ry, material: snowMat});
    }
    root.add(winterDrifts);

    addPicketFence(root, -16.0, -14.6, -7.8, -14.6, snowMat);
    addPicketFence(root, 8.0, -14.6, 16.5, -14.6, snowMat);

    const glowWin = new T.MeshStandardMaterial({
      color: "#ffe3a3",
      emissive: new T.Color("#ffac42"),
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });
    const rightWinGroup = new T.Group();
    rightWinGroup.position.set(17.5, 0, -14);
    rightWinGroup.rotation.y = -0.17;
    for (const [wx, wy] of [[-1.6, 2.0], [1.6, 2.0], [-1.6, 4.4], [0, 4.4], [1.6, 4.4]]) {
      const pane = new T.Mesh(new T.PlaneGeometry(0.76, 1.05), glowWin);
      pane.position.set(wx, wy, 3.55);
      rightWinGroup.add(pane);
    }
    root.add(rightWinGroup);

    for (const [lx, lz] of [[-10.55, -10.1], [8.7, -9.9]]) {
      const lampLight = new T.PointLight("#ffbc6e", 14, 11, 1.7);
      lampLight.position.set(lx, 3.1, lz);
      lampLight.layers.enable(3);
      root.add(lampLight);
    }

    root.traverse((obj) => {
      if (obj instanceof T.HemisphereLight) {
        obj.color.set("#799ed9");
        obj.groundColor.set("#364974");
        obj.intensity = 0.54;
      } else if (obj instanceof T.DirectionalLight && obj.castShadow) {
        obj.color.set("#99bce8");
        obj.intensity = 0.40;
      } else if (obj instanceof T.DirectionalLight && !obj.castShadow) {
        obj.color.set("#6d8cc8");
        obj.intensity = 0.34;
      } else if (obj instanceof T.SpotLight) {
        obj.color.set("#ffca68");
        obj.angle = 0.22;
        obj.penumbra = 0.40;
      }
    });

    const tickClouds = addPartingClouds(root);
    tick = (t: number) => {
      const isWinter = t > 13.5;
      winterDrifts.visible = isWinter;
      for (const cap of snowCapMeshes) cap.visible = isWinter;
      tickClouds(t);
    };
  }

  noInkFallback(root);
  return {tick, yard: yardOut};
}
